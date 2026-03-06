using WeeklyPlanner.Core.DTOs;
using WeeklyPlanner.Core.Models;

namespace WeeklyPlanner.Core.Interfaces;

public interface IAssignmentRepository
{
    // 21. Claim a backlog item for a member in an active cycle
    Task<(TaskAssignment? Assignment, string? BacklogTitle, string? Error)> ClaimAsync(ClaimBacklogItemDto dto);

    // 22. Update planned hours on an existing assignment
    Task<(TaskAssignment? Assignment, string? Error)> UpdateHoursAsync(Guid assignmentId, decimal plannedHours);

    // 23. Remove an assignment (also resets MemberPlan.IsReady = false)
    Task<(bool Success, string? Error)> RemoveAsync(Guid assignmentId);

    // 24. Mark a member's plan as ready
    Task<(MemberPlan? Plan, string? Error)> MarkReadyAsync(Guid cycleMemberId);
}
