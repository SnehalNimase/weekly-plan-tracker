using Microsoft.AspNetCore.Mvc;
using WeeklyPlanner.Core.DTOs;
using WeeklyPlanner.Core.Interfaces;
using WeeklyPlanner.Core.Models;

namespace WeeklyPlanner.API.Controllers;

[ApiController]
[Route("api/assignments")]
[Produces("application/json")]
public class AssignmentsController : ControllerBase
{
    private readonly IAssignmentRepository _repository;

    public AssignmentsController(IAssignmentRepository repository)
    {
        _repository = repository;
    }

    /// <summary>
    /// 21. Claim a backlog item for a member in an active planning cycle.
    /// Validates: 0.5 increments, 30h cap, category budget, no duplicates.
    /// </summary>
    [HttpPost]
    [ProducesResponseType(typeof(TaskAssignment), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Claim([FromBody] ClaimBacklogItemDto dto)
    {
        var (assignment, error) = await _repository.ClaimAsync(dto);
        if (error != null)
            return BadRequest(new { message = error });

        return CreatedAtAction(nameof(Claim), new { id = assignment!.Id }, assignment);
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
