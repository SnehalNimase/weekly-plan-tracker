using Microsoft.EntityFrameworkCore;
using WeeklyPlanner.Core.DTOs;
using WeeklyPlanner.Core.Interfaces;
using WeeklyPlanner.Core.Models;
using WeeklyPlanner.Infrastructure.Data;

namespace WeeklyPlanner.Infrastructure.Repositories;

public class DashboardService : IDashboardService
{
    private readonly WeeklyPlannerDbContext _context;

    public DashboardService(WeeklyPlannerDbContext context)
    {
        _context = context;
    }

    public async Task<DashboardSummaryDto?> GetSummaryAsync(Guid cycleId)
    {
        // ── Query 1: Load the cycle ───────────────────────────────────────────
        var cycle = await _context.PlanningCycles
            .FirstOrDefaultAsync(c => c.Id == cycleId);

        if (cycle == null) return null;

        // ── Query 2: Load all CycleMembers with their TeamMember + MemberPlan ─
        var cycleMembers = await _context.CycleMembers
            .Include(cm => cm.TeamMember)
            .Where(cm => cm.CycleId == cycleId)
            .ToListAsync();

        if (!cycleMembers.Any())
        {
            return new DashboardSummaryDto
            {
                CycleId = cycleId,
                WeekStartDate = cycle.WeekStartDate,
                Status = cycle.Status
            };
        }

        var cycleMemberIds = cycleMembers.Select(cm => cm.Id).ToList();

        // ── Query 3: Load all assignments + backlog items for this cycle ───────
        var assignments = await _context.TaskAssignments
            .Include(a => a.BacklogItem)
            .Where(a => cycleMemberIds.Contains(a.CycleMemberId))
            .ToListAsync();

        // ── Query 4: Load MemberPlan ready states ─────────────────────────────
        var memberPlans = await _context.MemberPlans
            .Where(p => cycleMemberIds.Contains(p.CycleMemberId))
            .ToDictionaryAsync(p => p.CycleMemberId, p => p.IsReady);

        // ── Aggregate top-level totals ────────────────────────────────────────
        var totalCapacity = cycleMembers.Sum(cm => cm.CapacityHours);
        var totalPlanned = assignments.Sum(a => a.PlannedHours);
        var completedAssignments = assignments.Where(a => a.BacklogItem.Status == BacklogItemStatus.Completed).ToList();
        var totalCompleted = completedAssignments.Sum(a => a.PlannedHours);

        // ── Category Breakdown ────────────────────────────────────────────────
        var allCategories = Enum.GetValues<BacklogItemCategory>();

        var categoryBreakdown = allCategories.Select(cat =>
        {
            var catAssignments = assignments.Where(a => a.BacklogItem.Category == cat).ToList();
            var budgetHours = cycleMembers.Sum(cm => GetCategoryBudget(cm, cat));

            return new CategoryBreakdownDto
            {
                Category = cat,
                BudgetHours = budgetHours,
                PlannedHours = catAssignments.Sum(a => a.PlannedHours),
                CompletedHours = catAssignments
                    .Where(a => a.BacklogItem.Status == BacklogItemStatus.Completed)
                    .Sum(a => a.PlannedHours),
                TaskCount = catAssignments.Count
            };
        })
        .Where(c => c.TaskCount > 0 || c.BudgetHours > 0) // Only include relevant categories
        .ToList();

        // ── Member Breakdown ──────────────────────────────────────────────────
        var memberBreakdown = cycleMembers.Select(cm =>
        {
            var memberAssignments = assignments.Where(a => a.CycleMemberId == cm.Id).ToList();
            var memberCompleted = memberAssignments.Where(a => a.BacklogItem.Status == BacklogItemStatus.Completed).ToList();

            return new MemberBreakdownDto
            {
                MemberId = cm.TeamMemberId,
                MemberName = cm.TeamMember.Name,
                CapacityHours = cm.CapacityHours,
                PlannedHours = memberAssignments.Sum(a => a.PlannedHours),
                CompletedHours = memberCompleted.Sum(a => a.PlannedHours),
                TasksDone = memberAssignments.Count(a => a.BacklogItem.Status == BacklogItemStatus.Completed),
                TasksInProgress = memberAssignments.Count(a => a.BacklogItem.Status == BacklogItemStatus.InProgress),
                TasksBlocked = memberAssignments.Count(a => a.BacklogItem.Status == BacklogItemStatus.Blocked),
                TasksNotStarted = memberAssignments.Count(a => a.BacklogItem.Status == BacklogItemStatus.NotStarted),
                PlanReady = memberPlans.TryGetValue(cm.Id, out var ready) && ready
            };
        })
        .OrderBy(m => m.MemberName)
        .ToList();

        return new DashboardSummaryDto
        {
            CycleId = cycleId,
            WeekStartDate = cycle.WeekStartDate,
            Status = cycle.Status,
            TotalCapacity = totalCapacity,
            TotalPlannedHours = totalPlanned,
            TotalCompletedHours = totalCompleted,
            TasksDone = assignments.Count(a => a.BacklogItem.Status == BacklogItemStatus.Completed),
            TasksInProgress = assignments.Count(a => a.BacklogItem.Status == BacklogItemStatus.InProgress),
            TasksBlocked = assignments.Count(a => a.BacklogItem.Status == BacklogItemStatus.Blocked),
            TasksNotStarted = assignments.Count(a => a.BacklogItem.Status == BacklogItemStatus.NotStarted),
            CategoryBreakdown = categoryBreakdown,
            MemberBreakdown = memberBreakdown
        };
    }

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
