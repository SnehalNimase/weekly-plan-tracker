using Microsoft.EntityFrameworkCore;
using WeeklyPlanner.Core.DTOs;
using WeeklyPlanner.Core.Interfaces;
using WeeklyPlanner.Core.Models;
using WeeklyPlanner.Infrastructure.Data;

namespace WeeklyPlanner.Infrastructure.Repositories;

public class AssignmentRepository : IAssignmentRepository
{
    private readonly WeeklyPlannerDbContext _context;

    public AssignmentRepository(WeeklyPlannerDbContext context)
    {
        _context = context;
    }

    // ─── 21. Claim Backlog Item ───────────────────────────────────────────────

    public async Task<(TaskAssignment? Assignment, string? BacklogTitle, string? Error)> ClaimAsync(ClaimBacklogItemDto dto)
    {
        // Resolve the CycleMember from CycleId + MemberId (what the frontend sends)
        var cycleMember = await _context.CycleMembers
            .Include(cm => cm.Cycle)
            .FirstOrDefaultAsync(cm => cm.CycleId == dto.CycleId && cm.TeamMemberId == dto.MemberId);

        if (cycleMember == null)
            return (null, null, "You are not enrolled in this planning cycle. Please contact your Team Lead.");

        // Cycle must be in Planning state
        if (cycleMember.Cycle.Status != CycleStatus.Planning)
            return (null, null, "Assignments can only be made when the cycle is in Planning state.");

        // Backlog item must exist and not be archived
        var backlogItem = await _context.BacklogItems.FindAsync(dto.BacklogItemId);
        if (backlogItem == null || backlogItem.IsArchived)
            return (null, null, "Backlog item not found or is archived.");

        // Validation 1: 0.5-hour increments
        if (dto.PlannedHours % 0.5m != 0)
            return (null, null, "Planned hours must be in 0.5-hour increments (e.g. 0.5, 1.0, 1.5).");

        // Validation 2: No duplicate claim in the same cycle
        var duplicate = await _context.TaskAssignments
            .AnyAsync(a => a.CycleMemberId == cycleMember.Id
                        && a.BacklogItemId == dto.BacklogItemId);
        if (duplicate)
            return (null, null, "You have already claimed this backlog item in the current cycle.");

        // Validation 3: 30h total cap
        var currentTotal = await _context.TaskAssignments
            .Where(a => a.CycleMemberId == cycleMember.Id)
            .SumAsync(a => (decimal?)a.PlannedHours) ?? 0m;

        if (currentTotal + dto.PlannedHours > cycleMember.CapacityHours)
            return (null, null, $"Adding {dto.PlannedHours}h would exceed your {cycleMember.CapacityHours}h weekly capacity. " +
                          $"You have {cycleMember.CapacityHours - currentTotal}h remaining.");

        // Validation 4: Category budget
        var categoryBudget = GetCategoryBudget(cycleMember, backlogItem.Category);
        var categoryUsed = await _context.TaskAssignments
            .Where(a => a.CycleMemberId == cycleMember.Id)
            .Join(_context.BacklogItems,
                a => a.BacklogItemId,
                b => b.Id,
                (a, b) => new { a.PlannedHours, b.Category })
            .Where(x => x.Category == backlogItem.Category)
            .SumAsync(x => (decimal?)x.PlannedHours) ?? 0m;

        if (categoryUsed + dto.PlannedHours > categoryBudget)
            return (null, null, $"Adding {dto.PlannedHours}h to {backlogItem.Category} would exceed your " +
                          $"{categoryBudget}h budget for that category. " +
                          $"You have {categoryBudget - categoryUsed}h remaining.");

        // Create assignment
        var assignment = new TaskAssignment
        {
            Id = Guid.NewGuid(),
            CycleMemberId = cycleMember.Id,
            BacklogItemId = dto.BacklogItemId,
            PlannedHours = dto.PlannedHours,
            CreatedAt = DateTime.UtcNow
        };
        _context.TaskAssignments.Add(assignment);

        // Auto-create MemberPlan if first assignment
        var planExists = await _context.MemberPlans
            .AnyAsync(p => p.CycleMemberId == cycleMember.Id);
        if (!planExists)
        {
            _context.MemberPlans.Add(new MemberPlan
            {
                Id = Guid.NewGuid(),
                CycleMemberId = cycleMember.Id,
                IsReady = false
            });
        }

        await _context.SaveChangesAsync();
        return (assignment, backlogItem.Title, null);
    }

    // ─── 22. Update Assignment Hours ──────────────────────────────────────────

    public async Task<(TaskAssignment? Assignment, string? Error)> UpdateHoursAsync(Guid assignmentId, decimal plannedHours)
    {
        var assignment = await _context.TaskAssignments
            .Include(a => a.CycleMember)
                .ThenInclude(cm => cm.Cycle)
            .Include(a => a.BacklogItem)
            .FirstOrDefaultAsync(a => a.Id == assignmentId);

        if (assignment == null)
            return (null, "Assignment not found.");

        if (assignment.CycleMember.Cycle.Status != CycleStatus.Planning)
            return (null, "Assignments can only be updated when the cycle is in Planning state.");

        // Validation 1: 0.5 increments
        if (plannedHours % 0.5m != 0)
            return (null, "Planned hours must be in 0.5-hour increments.");

        // Validation 2: 30h cap (exclude the current assignment's hours from the total)
        var otherTotal = await _context.TaskAssignments
            .Where(a => a.CycleMemberId == assignment.CycleMemberId && a.Id != assignmentId)
            .SumAsync(a => (decimal?)a.PlannedHours) ?? 0m;

        if (otherTotal + plannedHours > assignment.CycleMember.CapacityHours)
            return (null, $"This update would exceed your {assignment.CycleMember.CapacityHours}h weekly capacity. " +
                          $"You have {assignment.CycleMember.CapacityHours - otherTotal}h available.");

        // Validation 3: Category budget (exclude self)
        var categoryBudget = GetCategoryBudget(assignment.CycleMember, assignment.BacklogItem.Category);
        var categoryOtherUsed = await _context.TaskAssignments
            .Where(a => a.CycleMemberId == assignment.CycleMemberId && a.Id != assignmentId)
            .Join(_context.BacklogItems,
                a => a.BacklogItemId,
                b => b.Id,
                (a, b) => new { a.PlannedHours, b.Category })
            .Where(x => x.Category == assignment.BacklogItem.Category)
            .SumAsync(x => (decimal?)x.PlannedHours) ?? 0m;

        if (categoryOtherUsed + plannedHours > categoryBudget)
            return (null, $"This update would exceed your {categoryBudget}h budget for {assignment.BacklogItem.Category}. " +
                          $"You have {categoryBudget - categoryOtherUsed}h remaining.");

        assignment.PlannedHours = plannedHours;

        // Reset ready state — plan changed
        var plan = await _context.MemberPlans
            .FirstOrDefaultAsync(p => p.CycleMemberId == assignment.CycleMemberId);
        if (plan != null) plan.IsReady = false;

        await _context.SaveChangesAsync();
        return (assignment, null);
    }

    // ─── 23. Remove Assignment ────────────────────────────────────────────────

    public async Task<(bool Success, string? Error)> RemoveAsync(Guid assignmentId)
    {
        var assignment = await _context.TaskAssignments
            .Include(a => a.CycleMember).ThenInclude(cm => cm.Cycle)
            .FirstOrDefaultAsync(a => a.Id == assignmentId);

        if (assignment == null)
            return (false, "Assignment not found.");

        if (assignment.CycleMember.Cycle.Status != CycleStatus.Planning)
            return (false, "Assignments can only be removed when the cycle is in Planning state.");

        _context.TaskAssignments.Remove(assignment);

        // Reset plan ready state
        var plan = await _context.MemberPlans
            .FirstOrDefaultAsync(p => p.CycleMemberId == assignment.CycleMemberId);
        if (plan != null) plan.IsReady = false;

        await _context.SaveChangesAsync();
        return (true, null);
    }

    // ─── 24. Mark Plan Ready ─────────────────────────────────────────────────

    public async Task<(MemberPlan? Plan, string? Error)> MarkReadyAsync(Guid cycleMemberId)
    {
        var cycleMember = await _context.CycleMembers
            .Include(cm => cm.Cycle)
            .FirstOrDefaultAsync(cm => cm.Id == cycleMemberId);

        if (cycleMember == null)
            return (null, "Cycle member not found.");

        if (cycleMember.Cycle.Status != CycleStatus.Planning)
            return (null, "Plans can only be marked ready when the cycle is in Planning state.");

        var plan = await _context.MemberPlans
            .FirstOrDefaultAsync(p => p.CycleMemberId == cycleMemberId);

        if (plan == null)
            return (null, "No assignments found. Please claim at least one backlog item before marking your plan ready.");

        var hasAssignments = await _context.TaskAssignments
            .AnyAsync(a => a.CycleMemberId == cycleMemberId);
        if (!hasAssignments)
            return (null, "No assignments found. Please claim at least one backlog item before marking your plan ready.");

        plan.IsReady = true;
        plan.MarkedReadyAt = DateTime.UtcNow;
        await _context.SaveChangesAsync();
        return (plan, null);
    }

    // ─── Helper ───────────────────────────────────────────────────────────────

    private static decimal GetCategoryBudget(CycleMember cm, BacklogItemCategory category) => category switch
    {
        BacklogItemCategory.Feature  => cm.FeatureHours,
        BacklogItemCategory.Bug      => cm.BugHours,
        BacklogItemCategory.TechDebt => cm.TechDebtHours,
        BacklogItemCategory.Research => cm.ResearchHours,
        BacklogItemCategory.Other    => cm.OtherHours,
        _                            => 0m
    };
}
