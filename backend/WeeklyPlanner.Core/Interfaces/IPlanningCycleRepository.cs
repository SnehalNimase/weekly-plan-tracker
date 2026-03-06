using WeeklyPlanner.Core.DTOs;
using WeeklyPlanner.Core.Models;

namespace WeeklyPlanner.Core.Interfaces;

public interface IPlanningCycleRepository
{
    // 14. Start new week — validates Tuesday date, no active cycle
    Task<(PlanningCycle? Cycle, string? Error)> StartAsync(StartCycleDto dto);

    // 15. Setup cycle — assign members + category percentages
    Task<(PlanningCycle? Cycle, string? Error)> SetupAsync(Guid cycleId, SetupCycleDto dto);

    // 16. Open planning — Setup → Planning
    Task<(PlanningCycle? Cycle, string? Error)> OpenPlanningAsync(Guid cycleId);

    // 17. Get active cycle (any state except Completed/Cancelled)
    Task<PlanningCycle?> GetActiveAsync();

    // 18. Freeze plan — validates 30h per member + 100% per member → Planning → Frozen
    Task<(PlanningCycle? Cycle, string? Error)> FreezeAsync(Guid cycleId);

    // 19. Finish week — Frozen → Completed
    Task<(PlanningCycle? Cycle, string? Error)> CompleteAsync(Guid cycleId);

    // 20. Cancel planning — any active state → Cancelled
    Task<(bool Success, string? Error)> CancelAsync(Guid cycleId);

    // 29. Get history — all Completed and Cancelled cycles, newest first
    Task<IEnumerable<PlanningCycle>> GetHistoryAsync();

    // Get a single cycle by ID
    Task<PlanningCycle?> GetByIdAsync(Guid cycleId);
}
