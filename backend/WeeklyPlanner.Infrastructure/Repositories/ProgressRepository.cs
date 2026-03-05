using Microsoft.EntityFrameworkCore;
using WeeklyPlanner.Core.DTOs;
using WeeklyPlanner.Core.Interfaces;
using WeeklyPlanner.Core.Models;
using WeeklyPlanner.Infrastructure.Data;

namespace WeeklyPlanner.Infrastructure.Repositories;

public class ProgressRepository : IProgressRepository
{
    private readonly WeeklyPlannerDbContext _context;

    public ProgressRepository(WeeklyPlannerDbContext context)
    {
        _context = context;
    }

    // ─── 25. Update Progress ──────────────────────────────────────────────────

    public async Task<(ProgressEntry? Entry, string? Error)> UpdateProgressAsync(UpdateProgressDto dto)
    {
        // Load assignment → backlog item (need current status)
        var assignment = await _context.TaskAssignments
            .Include(a => a.BacklogItem)
            .Include(a => a.CycleMember)
                .ThenInclude(cm => cm.Cycle)
            .FirstOrDefaultAsync(a => a.Id == dto.TaskAssignmentId);

        if (assignment == null)
            return (null, "Task assignment not found.");

        // Cycle must still be active (Planning or Frozen)
        var cycleStatus = assignment.CycleMember.Cycle.Status;
        if (cycleStatus == CycleStatus.Completed || cycleStatus == CycleStatus.Cancelled)
            return (null, "Cannot update progress on a completed or cancelled cycle.");

        var fromStatus = assignment.BacklogItem.Status;
        var toStatus = dto.NewStatus;

        // No-op check
        if (fromStatus == toStatus)
            return (null, $"Task is already in '{toStatus}' status.");

        // ── Transition validation ─────────────────────────────────────────────
        var validationError = ValidateTransition(fromStatus, toStatus);
        if (validationError != null)
            return (null, validationError);

        // ── Atomic: update BacklogItem.Status + append ProgressEntry ─────────
        assignment.BacklogItem.Status = toStatus;

        var entry = new ProgressEntry
        {
            Id = Guid.NewGuid(),
            TaskAssignmentId = dto.TaskAssignmentId,
            FromStatus = fromStatus,
            ToStatus = toStatus,
            Note = dto.Note,
            UpdatedAt = DateTime.UtcNow
        };
        _context.ProgressEntries.Add(entry);

        await _context.SaveChangesAsync();
        return (entry, null);
    }

    // ─── 26. Get Task History ─────────────────────────────────────────────────

    public async Task<IEnumerable<ProgressEntry>> GetHistoryAsync(Guid taskAssignmentId)
    {
        return await _context.ProgressEntries
            .Where(e => e.TaskAssignmentId == taskAssignmentId)
            .OrderByDescending(e => e.UpdatedAt)
            .ToListAsync();
    }

    // ─── 27. Get My Progress (Active Cycle) ───────────────────────────────────

    public async Task<IEnumerable<TaskAssignment>> GetMyProgressAsync(Guid cycleMemberId)
    {
        return await _context.TaskAssignments
            .Include(a => a.BacklogItem)
            .Where(a => a.CycleMemberId == cycleMemberId)
            .OrderBy(a => a.BacklogItem.Category)
            .ThenBy(a => a.BacklogItem.Title)
            .ToListAsync();
    }

    // ─── Transition Matrix ────────────────────────────────────────────────────

    private static readonly Dictionary<BacklogItemStatus, HashSet<BacklogItemStatus>> AllowedTransitions = new()
    {
        [BacklogItemStatus.NotStarted] = new()
        {
            BacklogItemStatus.InProgress,
            BacklogItemStatus.Blocked
            // ❌ NotStarted → Completed is intentionally EXCLUDED
        },
        [BacklogItemStatus.InProgress] = new()
        {
            BacklogItemStatus.Completed,
            BacklogItemStatus.Blocked,
            BacklogItemStatus.NotStarted  // un-start
        },
        [BacklogItemStatus.Blocked] = new()
        {
            BacklogItemStatus.InProgress,
            BacklogItemStatus.NotStarted
        },
        [BacklogItemStatus.Completed] = new()
        {
            BacklogItemStatus.InProgress  // reopen only
            // ❌ Completed → Blocked excluded
        }
    };

    private static string? ValidateTransition(BacklogItemStatus from, BacklogItemStatus to)
    {
        if (AllowedTransitions.TryGetValue(from, out var allowed) && allowed.Contains(to))
            return null; // Valid

        return $"Invalid status transition: cannot move from '{from}' to '{to}'. " +
               GetTransitionHint(from);
    }

    private static string GetTransitionHint(BacklogItemStatus from) => from switch
    {
        BacklogItemStatus.NotStarted => "From NotStarted, you can move to: InProgress or Blocked.",
        BacklogItemStatus.InProgress => "From InProgress, you can move to: Completed, Blocked, or NotStarted.",
        BacklogItemStatus.Blocked    => "From Blocked, you can move to: InProgress or NotStarted.",
        BacklogItemStatus.Completed  => "From Completed, you can only reopen to InProgress.",
        _                            => string.Empty
    };
}
