using Microsoft.AspNetCore.Mvc;
using WeeklyPlanner.Core.Interfaces;
using WeeklyPlanner.Core.Models;

namespace WeeklyPlanner.API.Controllers;

[ApiController]
[Route("api/member-plans")]
[Produces("application/json")]
public class MemberPlansController : ControllerBase
{
    private readonly IAssignmentRepository _repository;

    public MemberPlansController(IAssignmentRepository repository)
    {
        _repository = repository;
    }

    /// <summary>
    /// 24. Mark a member's plan as ready for the active cycle.
    /// The {id} is the CycleMemberId (not MemberPlan.Id).
    /// Requires at least one backlog item to be claimed first.
    /// </summary>
    [HttpPut("{id:guid}/ready")]
    [ProducesResponseType(typeof(MemberPlan), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> MarkReady(Guid id)
    {
        var (plan, error) = await _repository.MarkReadyAsync(id);

        if (plan == null && error == "Cycle member not found.")
            return NotFound(new { message = error });

        if (error != null)
            return BadRequest(new { message = error });

        return Ok(plan);
    }
}
