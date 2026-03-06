using Microsoft.EntityFrameworkCore;
using WeeklyPlanner.Core.DTOs;
using WeeklyPlanner.Core.Interfaces;
using WeeklyPlanner.Core.Models;
using WeeklyPlanner.Infrastructure.Data;

namespace WeeklyPlanner.Infrastructure.Repositories;

public class PlanningCycleRepository : IPlanningCycleRepository
{
    private readonly WeeklyPlannerDbContext _db;

    public PlanningCycleRepository(WeeklyPlannerDbContext db)
    {
        _db = db;
    }

    // ── 14. Start a new cycle ────────────────────────────────────────
    public async Task<(PlanningCycle? Cycle, string? Error)> StartAsync(StartCycleDto dto)
    {
        // Validate: must be a Tuesday (DayOfWeek == 2)
        if (dto.WeekStartDate.DayOfWeek != DayOfWeek.Tuesday)
            return (null, "Planning must start on a Tuesday.");

        // Validate: no active cycle already exists
        var existing = await _db.PlanningCycles
            .AnyAsync(c => c.Status != CycleStatus.Completed && c.Status != CycleStatus.Cancelled);
        if (existing)
            return (null, "There is already an active planning cycle.");

        var cycle = new PlanningCycle
        {
            Id            = Guid.NewGuid(),
            WeekStartDate = dto.WeekStartDate.Date,
            Status        = CycleStatus.Setup,
            CreatedAt     = DateTime.UtcNow,
        };

        _db.PlanningCycles.Add(cycle);
        await _db.SaveChangesAsync();
        return (cycle, null);
    }

    // ── 15. Setup: assign members + category percentages ────────────
    public async Task<(PlanningCycle? Cycle, string? Error)> SetupAsync(Guid cycleId, SetupCycleDto dto)
    {
        var cycle = await _db.PlanningCycles
            .Include(c => c.Members)
            .FirstOrDefaultAsync(c => c.Id == cycleId);

        if (cycle == null)          return (null, "Cycle not found.");
        if (cycle.Status != CycleStatus.Setup)
            return (null, $"Cycle is in '{cycle.Status}' state and cannot be set up.");
        if (dto.Members == null || dto.Members.Count == 0)
            return (null, "At least one member is required.");

        // Validate all referenced team members exist
        var memberIds = dto.Members.Select(m => m.TeamMemberId).ToList();
        var validMembers = await _db.TeamMembers
            .Where(t => memberIds.Contains(t.Id) && t.IsActive)
            .Select(t => t.Id)
            .ToListAsync();

        var invalidIds = memberIds.Except(validMembers).ToList();
        if (invalidIds.Any())
            return (null, "One or more members are invalid or inactive.");

        // Remove old CycleMembers (re-setup)
        _db.CycleMembers.RemoveRange(cycle.Members);

        // Create new CycleMembers
        var newMembers = dto.Members.Select(m => new CycleMember
        {
            Id              = Guid.NewGuid(),
            CycleId         = cycleId,
            TeamMemberId    = m.TeamMemberId,
            CapacityHours   = 30m,
            FeaturePercent  = m.FeaturePercent,
            BugPercent      = m.BugPercent,
            TechDebtPercent = m.TechDebtPercent,
            ResearchPercent = m.ResearchPercent,
            OtherPercent    = m.OtherPercent,
        }).ToList();

        _db.CycleMembers.AddRange(newMembers);
        await _db.SaveChangesAsync();

        // Reload with members
        cycle.Members = newMembers;
        return (cycle, null);
    }

    // ── 16. Open planning ─────────────────────────────────────────────
    public async Task<(PlanningCycle? Cycle, string? Error)> OpenPlanningAsync(Guid cycleId)
    {
        var cycle = await _db.PlanningCycles
            .Include(c => c.Members)
            .FirstOrDefaultAsync(c => c.Id == cycleId);

        if (cycle == null)  return (null, "Cycle not found.");
        if (cycle.Status != CycleStatus.Setup)
            return (null, $"Can only open a cycle in Setup state (current: {cycle.Status}).");
        if (!cycle.Members.Any())
            return (null, "No members enrolled. Run setup first.");

        cycle.Status = CycleStatus.Planning;
        await _db.SaveChangesAsync();
        return (cycle, null);
    }

    // ── 17. Get active cycle ─────────────────────────────────────────
    public async Task<PlanningCycle?> GetActiveAsync()
    {
        return await _db.PlanningCycles
            .Include(c => c.Members)
            .FirstOrDefaultAsync(c =>
                c.Status != CycleStatus.Completed &&
                c.Status != CycleStatus.Cancelled);
    }

    // ── 18. Freeze plan ──────────────────────────────────────────────
    public async Task<(PlanningCycle? Cycle, string? Error)> FreezeAsync(Guid cycleId)
    {
        var cycle = await _db.PlanningCycles
            .Include(c => c.Members)
            .FirstOrDefaultAsync(c => c.Id == cycleId);

        if (cycle == null)  return (null, "Cycle not found.");
        if (cycle.Status != CycleStatus.Planning)
            return (null, $"Can only freeze a cycle in Planning state (current: {cycle.Status}).");

        cycle.Status = CycleStatus.Frozen;
        await _db.SaveChangesAsync();
        return (cycle, null);
    }

    // ── 19. Complete cycle ───────────────────────────────────────────
    public async Task<(PlanningCycle? Cycle, string? Error)> CompleteAsync(Guid cycleId)
    {
        var cycle = await _db.PlanningCycles
            .FirstOrDefaultAsync(c => c.Id == cycleId);

        if (cycle == null)  return (null, "Cycle not found.");
        if (cycle.Status != CycleStatus.Frozen)
            return (null, $"Can only complete a Frozen cycle (current: {cycle.Status}).");

        cycle.Status = CycleStatus.Completed;
        await _db.SaveChangesAsync();
        return (cycle, null);
    }

    // ── 20. Cancel cycle ─────────────────────────────────────────────
    public async Task<(bool Success, string? Error)> CancelAsync(Guid cycleId)
    {
        var cycle = await _db.PlanningCycles
            .FirstOrDefaultAsync(c => c.Id == cycleId);

        if (cycle == null)  return (false, "Cycle not found.");
        if (cycle.Status == CycleStatus.Completed || cycle.Status == CycleStatus.Cancelled)
            return (false, "Cycle is already finished.");

        cycle.Status = CycleStatus.Cancelled;
        await _db.SaveChangesAsync();
        return (true, null);
    }

    // ── 29. History ──────────────────────────────────────────────────
    public async Task<IEnumerable<PlanningCycle>> GetHistoryAsync()
    {
        return await _db.PlanningCycles
            .Include(c => c.Members)
            .Where(c => c.Status == CycleStatus.Completed || c.Status == CycleStatus.Frozen)
            .OrderByDescending(c => c.WeekStartDate)
            .ToListAsync();
    }

    // ── Get cycle by ID ──────────────────────────────────────────────
    public async Task<PlanningCycle?> GetByIdAsync(Guid cycleId)
    {
        return await _db.PlanningCycles
            .Include(c => c.Members)
            .FirstOrDefaultAsync(c => c.Id == cycleId);
    }
}
