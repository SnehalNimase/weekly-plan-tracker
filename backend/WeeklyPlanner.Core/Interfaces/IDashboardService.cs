using WeeklyPlanner.Core.DTOs;

namespace WeeklyPlanner.Core.Interfaces;

public interface IDashboardService
{
    Task<DashboardSummaryDto?> GetSummaryAsync(Guid cycleId);
}
