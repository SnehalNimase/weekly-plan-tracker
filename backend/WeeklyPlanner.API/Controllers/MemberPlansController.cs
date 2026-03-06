using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using WeeklyPlanner.Core.Interfaces;
using WeeklyPlanner.Core.Models;
using WeeklyPlanner.Infrastructure.Data;

namespace WeeklyPlanner.API.Controllers;

[ApiController]
[Route("api/member-plans")]
[Produces("application/json")]
public class MemberPlansController : ControllerBase
{
    private readonly IAssignmentRepository _repository;
    private readonly WeeklyPlannerDbContext _db;

    public MemberPlansController(IAssignmentRepository repository, WeeklyPlannerDbContext db)
    {
        _repository = repository;
        _db = db;
    }

    /// <summary>
    /// Mark a member's plan as ready.
    /// Accepts { cycleId, memberId } — resolves CycleMember internally.
    /// </summary>
    [HttpPut("ready")]
    [ProducesResponseType(typeof(MemberPlan), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> MarkReady([FromBody] MarkReadyDto dto)
    {
        // Resolve CycleMember from cycleId + memberId (same as Claim pattern)
        var cycleMember = await _db.CycleMembers
            .Include(cm => cm.Cycle)
            .FirstOrDefaultAsync(cm => cm.CycleId == dto.CycleId && cm.TeamMemberId == dto.MemberId);

        if (cycleMember == null)
            return NotFound(new { message = "You are not enrolled in this planning cycle." });

        var (plan, error) = await _repository.MarkReadyAsync(cycleMember.Id);

        if (plan == null && error == "Cycle member not found.")
            return NotFound(new { message = error });

        if (error != null)
            return BadRequest(new { message = error });

        return Ok(new {
            id            = plan!.Id,
            cycleMemberId = plan.CycleMemberId,
            isReady       = plan.IsReady,
            markedReadyAt = plan.MarkedReadyAt,
        });
    }
}

/// <summary>DTO for marking a plan ready via cycleId + memberId</summary>
public class MarkReadyDto
{
    public Guid CycleId  { get; set; }
    public Guid MemberId { get; set; }
}
