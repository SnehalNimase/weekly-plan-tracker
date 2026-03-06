using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using WeeklyPlanner.Core.DTOs;
using WeeklyPlanner.Core.Interfaces;
using WeeklyPlanner.Core.Models;
using WeeklyPlanner.Infrastructure.Data;

namespace WeeklyPlanner.Api.Controllers;

[ApiController]
[Route("api/cycles")]
public class CyclesController : ControllerBase
{
    private readonly IPlanningCycleRepository _repo;
    private readonly WeeklyPlannerDbContext _db;

    public CyclesController(IPlanningCycleRepository repo, WeeklyPlannerDbContext db)
    {
        _repo = repo;
        _db = db;
    }

    // GET /api/cycles/active
    [HttpGet("active")]
    public async Task<IActionResult> GetActive()
    {
        var cycle = await _repo.GetActiveAsync();
        if (cycle == null) return NotFound(new { message = "No active planning cycle." });
        return Ok(await MapCycleAsync(cycle));
    }

    // GET /api/cycles/history
    [HttpGet("history")]
    public async Task<IActionResult> GetHistory()
    {
        var cycles = await _repo.GetHistoryAsync();
        var mapped = new List<object>();
        foreach (var c in cycles) mapped.Add(await MapCycleAsync(c));
        return Ok(mapped);
    }

    // GET /api/cycles/{id}
    [HttpGet("{id:guid}")]
    public async Task<IActionResult> GetById(Guid id)
    {
        var cycle = await _repo.GetByIdAsync(id);
        if (cycle == null) return NotFound(new { message = "Cycle not found." });
        return Ok(await MapCycleAsync(cycle));
    }

    // GET /api/cycles/{id}/progress  (used by FreezeReview + ProgressComponent)
    [HttpGet("{id:guid}/progress")]
    public async Task<IActionResult> GetProgress(Guid id)
    {
        var cycle = await _db.PlanningCycles
            .Include(c => c.Members).ThenInclude(m => m.TeamMember)
            .FirstOrDefaultAsync(c => c.Id == id);

        if (cycle == null) return NotFound(new { message = "Cycle not found." });

        var memberData = new List<object>();
        foreach (var cm in cycle.Members)
        {
            var assignments = await _db.TaskAssignments
                .Include(a => a.BacklogItem)
                .Where(a => a.CycleMemberId == cm.Id)
                .ToListAsync();

            var plan = await _db.MemberPlans
                .FirstOrDefaultAsync(p => p.CycleMemberId == cm.Id);

            // Get latest progress entry per assignment
            var assignmentIds = assignments.Select(a => a.Id).ToList();
            var latestEntries = await _db.ProgressEntries
                .Where(pe => assignmentIds.Contains(pe.TaskAssignmentId))
                .GroupBy(pe => pe.TaskAssignmentId)
                .Select(g => g.OrderByDescending(pe => pe.UpdatedAt).First())
                .ToListAsync();

            var entryMap = latestEntries.ToDictionary(pe => pe.TaskAssignmentId);

            var totalPlanned = assignments.Sum(a => a.PlannedHours);

            memberData.Add(new
            {
                memberId       = cm.TeamMemberId,
                cycleMemberId  = cm.Id,
                memberName     = cm.TeamMember.Name,
                isLead         = cm.TeamMember.IsLead,
                plannedHours   = totalPlanned,
                completedHours = 0m,   // no ActualHours field yet
                isReady        = plan?.IsReady ?? false,
                assignments    = assignments.Select(a => new
                {
                    id            = a.Id,
                    backlogItemId = a.BacklogItemId,
                    title         = a.BacklogItem.Title,
                    category      = a.BacklogItem.Category.ToString(),
                    plannedHours  = a.PlannedHours,
                    status        = entryMap.ContainsKey(a.Id)
                                        ? entryMap[a.Id].ToStatus.ToString()
                                        : "NotStarted",
                }),
            });
        }

        return Ok(new
        {
            cycleId        = cycle.Id,
            weekStartDate  = cycle.WeekStartDate.ToString("yyyy-MM-dd"),
            status         = cycle.Status.ToString(),
            members        = memberData,
        });
    }

    // POST /api/cycles/start
    [HttpPost("start")]
    public async Task<IActionResult> Start([FromBody] StartCycleDto dto)
    {
        if (!ModelState.IsValid) return BadRequest(ModelState);
        var (cycle, error) = await _repo.StartAsync(dto);
        if (error != null) return BadRequest(new { message = error });
        return Ok(await MapCycleAsync(cycle!));
    }

    // PUT /api/cycles/{id}/setup
    [HttpPut("{id:guid}/setup")]
    public async Task<IActionResult> Setup(Guid id, [FromBody] SetupCycleDto dto)
    {
        if (!ModelState.IsValid) return BadRequest(ModelState);
        var (cycle, error) = await _repo.SetupAsync(id, dto);
        if (error != null) return BadRequest(new { message = error });
        return Ok(await MapCycleAsync(cycle!));
    }

    // PUT /api/cycles/{id}/open
    [HttpPut("{id:guid}/open")]
    public async Task<IActionResult> Open(Guid id)
    {
        var (cycle, error) = await _repo.OpenPlanningAsync(id);
        if (error != null) return BadRequest(new { message = error });
        return Ok(await MapCycleAsync(cycle!));
    }

    // PUT /api/cycles/{id}/freeze
    [HttpPut("{id:guid}/freeze")]
    public async Task<IActionResult> Freeze(Guid id)
    {
        var (cycle, error) = await _repo.FreezeAsync(id);
        if (error != null) return BadRequest(new { message = error });
        return Ok(await MapCycleAsync(cycle!));
    }

    // PUT /api/cycles/{id}/complete
    [HttpPut("{id:guid}/complete")]
    public async Task<IActionResult> Complete(Guid id)
    {
        var (cycle, error) = await _repo.CompleteAsync(id);
        if (error != null) return BadRequest(new { message = error });
        return Ok(await MapCycleAsync(cycle!));
    }

    // DELETE /api/cycles/{id}
    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Cancel(Guid id)
    {
        var (success, error) = await _repo.CancelAsync(id);
        if (!success) return BadRequest(new { message = error });
        return NoContent();
    }

    // ── Helper: build category budgets from member % allocations ──────
    private async Task<object> MapCycleAsync(PlanningCycle c)
    {
        // Ensure members are loaded
        if (!c.Members.Any())
        {
            c.Members = await _db.CycleMembers
                .Where(cm => cm.CycleId == c.Id)
                .ToListAsync();
        }

        // Aggregate per-category budgets across all members
        var categories = new[] { "Feature", "Bug", "TechDebt", "Research", "Other" };
        var categoryBudgets = categories
            .Select(cat =>
            {
                decimal pct = cat switch
                {
                    "Feature"  => c.Members.FirstOrDefault()?.FeaturePercent  ?? 0,
                    "Bug"      => c.Members.FirstOrDefault()?.BugPercent       ?? 0,
                    "TechDebt" => c.Members.FirstOrDefault()?.TechDebtPercent  ?? 0,
                    "Research" => c.Members.FirstOrDefault()?.ResearchPercent  ?? 0,
                    "Other"    => c.Members.FirstOrDefault()?.OtherPercent     ?? 0,
                    _          => 0m,
                };
                var totalCapacity = c.Members.Count * 30m;
                return new
                {
                    id           = Guid.Empty,
                    cycleId      = c.Id,
                    categoryName = cat,
                    percentage   = pct,
                    budgetHours  = Math.Round(pct / 100m * totalCapacity, 1),
                };
            })
            .Where(b => b.percentage > 0)
            .ToList();

        return new
        {
            id               = c.Id,
            weekStartDate    = c.WeekStartDate.ToString("yyyy-MM-dd"),
            status           = MapStatus(c.Status),
            activeMembers    = c.Members.Count,
            totalBudgetHours = c.Members.Count * 30,
            categoryBudgets,
            createdAt        = c.CreatedAt,
        };
    }

    private static string MapStatus(CycleStatus s) => s switch
    {
        CycleStatus.Setup      => "Open",
        CycleStatus.Planning   => "Open",
        CycleStatus.Frozen     => "Frozen",
        CycleStatus.Completed  => "Completed",
        CycleStatus.Cancelled  => "Completed",
        _                      => s.ToString(),
    };
}
