using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using WeeklyPlanner.Core.DTOs;
using WeeklyPlanner.Core.Interfaces;
using WeeklyPlanner.Core.Models;
using WeeklyPlanner.Infrastructure.Data;

namespace WeeklyPlanner.API.Controllers;

[ApiController]
[Route("api/assignments")]
[Produces("application/json")]
public class AssignmentsController : ControllerBase
{
    private readonly IAssignmentRepository _repository;
    private readonly WeeklyPlannerDbContext _db;

    public AssignmentsController(IAssignmentRepository repository, WeeklyPlannerDbContext db)
    {
        _repository = repository;
        _db = db;
    }

    // GET /api/cycles/{cycleId}/members/{memberId}/assignments
    [HttpGet("/api/cycles/{cycleId:guid}/members/{memberId:guid}/assignments")]
    public async Task<IActionResult> GetMemberAssignments(Guid cycleId, Guid memberId)
    {
        var cycleMember = await _db.CycleMembers
            .FirstOrDefaultAsync(cm => cm.CycleId == cycleId && cm.TeamMemberId == memberId);
        if (cycleMember == null)
            return Ok(Array.Empty<object>());

        var assignments = await _db.TaskAssignments
            .Include(a => a.BacklogItem)
            .Where(a => a.CycleMemberId == cycleMember.Id)
            .Select(a => new {
                id                = a.Id,
                cycleMemberId     = a.CycleMemberId,
                backlogItemId     = a.BacklogItemId,
                backlogItemTitle  = a.BacklogItem.Title,
                category          = a.BacklogItem.Category.ToString(),
                plannedHours      = a.PlannedHours,
                createdAt         = a.CreatedAt,
            })
            .ToListAsync();

        return Ok(assignments);
    }

    // GET /api/cycles/{cycleId}/assignments
    [HttpGet("/api/cycles/{cycleId:guid}/assignments")]
    public async Task<IActionResult> GetAllCycleAssignments(Guid cycleId)
    {
        var memberIds = await _db.CycleMembers
            .Where(cm => cm.CycleId == cycleId)
            .Select(cm => cm.Id)
            .ToListAsync();

        var assignments = await _db.TaskAssignments
            .Include(a => a.BacklogItem)
            .Include(a => a.CycleMember).ThenInclude(cm => cm.TeamMember)
            .Where(a => memberIds.Contains(a.CycleMemberId))
            .Select(a => new {
                id                = a.Id,
                cycleMemberId     = a.CycleMemberId,
                backlogItemId     = a.BacklogItemId,
                backlogItemTitle  = a.BacklogItem.Title,
                category          = a.BacklogItem.Category.ToString(),
                plannedHours      = a.PlannedHours,
                memberName        = a.CycleMember.TeamMember.Name,
                memberId          = a.CycleMember.TeamMemberId,
                createdAt         = a.CreatedAt,
            })
            .ToListAsync();

        return Ok(assignments);
    }

    // GET /api/cycles/{cycleId}/members/{memberId}/plan
    [HttpGet("/api/cycles/{cycleId:guid}/members/{memberId:guid}/plan")]
    public async Task<IActionResult> GetMemberPlan(Guid cycleId, Guid memberId)
    {
        var cycleMember = await _db.CycleMembers
            .FirstOrDefaultAsync(cm => cm.CycleId == cycleId && cm.TeamMemberId == memberId);

        // Always return 200 — if not in cycle, return empty plan so forkJoin doesn't fail
        if (cycleMember == null)
            return Ok(new { id = Guid.Empty, cycleMemberId = Guid.Empty, isReady = false, markedReadyAt = (DateTime?)null });

        var plan = await _db.MemberPlans
            .FirstOrDefaultAsync(p => p.CycleMemberId == cycleMember.Id);

        return Ok(new {
            id            = plan?.Id ?? Guid.Empty,
            cycleMemberId = cycleMember.Id,   // always the CycleMember PK
            isReady       = plan?.IsReady ?? false,
            markedReadyAt = plan?.MarkedReadyAt,
        });
    }

    /// <summary>
    /// 21. Claim a backlog item for a member in an active planning cycle.
    /// Validates: 0.5 increments, 30h cap, category budget, no duplicates.
    /// </summary>
    [HttpPost]
    [ProducesResponseType(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Claim([FromBody] ClaimBacklogItemDto dto)
    {
        var (assignment, backlogTitle, error) = await _repository.ClaimAsync(dto);
        if (error != null)
            return BadRequest(new { message = error });

        // Return a clean DTO — never return raw EF entities (causes circular reference)
        return Created("", new {
            id               = assignment!.Id,
            cycleMemberId    = assignment.CycleMemberId,
            backlogItemId    = assignment.BacklogItemId,
            backlogItemTitle = backlogTitle,
            plannedHours     = assignment.PlannedHours,
            isCompleted      = false,
            createdAt        = assignment.CreatedAt,
        });
    }

    /// <summary>
    /// 22. Update the planned hours for an existing assignment.
    /// Validates: 0.5 increments, 30h cap (excluding self), category budget (excluding self).
    /// </summary>
    [HttpPut("{id:guid}")]
    [ProducesResponseType(typeof(TaskAssignment), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> UpdateHours(Guid id, [FromBody] UpdateAssignmentDto dto)
    {
        var (assignment, error) = await _repository.UpdateHoursAsync(id, dto.PlannedHours);

        if (assignment == null && error == "Assignment not found.")
            return NotFound(new { message = error });

        if (error != null)
            return BadRequest(new { message = error });

        return Ok(assignment);
    }

    /// <summary>
    /// 23. Remove an assignment. Also resets the member's plan to "not ready".
    /// </summary>
    [HttpDelete("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Remove(Guid id)
    {
        var (success, error) = await _repository.RemoveAsync(id);

        if (!success && error == "Assignment not found.")
            return NotFound(new { message = error });

        if (error != null)
            return BadRequest(new { message = error });

        return NoContent();
    }
}
