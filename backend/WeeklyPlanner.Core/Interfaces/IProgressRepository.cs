using WeeklyPlanner.Core.DTOs;
using WeeklyPlanner.Core.Models;

namespace WeeklyPlanner.Core.Interfaces;

public interface IProgressRepository
{
    // 25. Update progress (validates transition, saves history, updates BacklogItem.Status)
    Task<(ProgressEntry? Entry, string? Error)> UpdateProgressAsync(UpdateProgressDto dto);

    // 26. Get all history entries for a specific task assignment (newest first)
    Task<IEnumerable<ProgressEntry>> GetHistoryAsync(Guid taskAssignmentId);

    // 27. Get all assignments + current status for a member in the active cycle
    Task<IEnumerable<TaskAssignment>> GetMyProgressAsync(Guid cycleMemberId);
}
