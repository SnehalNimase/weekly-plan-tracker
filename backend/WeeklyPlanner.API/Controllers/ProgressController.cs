using Microsoft.AspNetCore.Mvc;
using WeeklyPlanner.Core.DTOs;
using WeeklyPlanner.Core.Interfaces;
using WeeklyPlanner.Core.Models;

namespace WeeklyPlanner.API.Controllers;

[ApiController]
[Route("api/progress")]
[Produces("application/json")]
public class ProgressController : ControllerBase
{
    private readonly IProgressRepository _repository;

    public ProgressController(IProgressRepository repository)
    {
        _repository = repository;
    }

    /// <summary>
    /// 25. Update the status of a task assignment.
    /// Validates the status transition and saves a history entry.
    /// </summary>
    [HttpPost]
    [ProducesResponseType(typeof(ProgressEntry), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> UpdateProgress([FromBody] UpdateProgressDto dto)
    {
        var (entry, error) = await _repository.UpdateProgressAsync(dto);

        if (entry == null && error == "Task assignment not found.")
            return NotFound(new { message = error });

        if (error != null)
            return BadRequest(new { message = error });

        return CreatedAtAction(nameof(GetHistory), new { taskAssignmentId = entry!.TaskAssignmentId }, entry);
    }

    /// <summary>
    /// 26. Get the full progress history for a task assignment (newest first).
    /// IMPORTANT: This route must be declared before /{taskAssignmentId} to avoid ambiguity with /my
    /// </summary>
    [HttpGet("my")]
    [ProducesResponseType(typeof(IEnumerable<TaskAssignment>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> GetMyProgress([FromQuery] Guid cycleMemberId)
    {
        if (cycleMemberId == Guid.Empty)
            return BadRequest(new { message = "cycleMemberId is required." });

        var assignments = await _repository.GetMyProgressAsync(cycleMemberId);
        return Ok(assignments);
    }

    /// <summary>
    /// 27. Get all history entries for a specific task assignment (newest first).
    /// </summary>
    [HttpGet("{taskAssignmentId:guid}")]
    [ProducesResponseType(typeof(IEnumerable<ProgressEntry>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetHistory(Guid taskAssignmentId)
    {
        var history = await _repository.GetHistoryAsync(taskAssignmentId);
        return Ok(history);
    }
}
