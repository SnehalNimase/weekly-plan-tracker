using Microsoft.AspNetCore.Mvc;
using WeeklyPlanner.Core.DTOs;
using WeeklyPlanner.Core.Interfaces;

namespace WeeklyPlanner.API.Controllers;

[ApiController]
[Route("api/dashboard")]
[Produces("application/json")]
public class DashboardController : ControllerBase
{
    private readonly IDashboardService _service;

    public DashboardController(IDashboardService service)
    {
        _service = service;
    }

    /// <summary>
    /// 28. Get the full dashboard summary for a planning cycle.
    /// Includes totalCapacity, totalCompletedHours, task counts, category breakdown, and member breakdown.
    /// </summary>
    [HttpGet("{cycleId:guid}")]
    [ProducesResponseType(typeof(DashboardSummaryDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetSummary(Guid cycleId)
    {
        var summary = await _service.GetSummaryAsync(cycleId);
        if (summary == null)
            return NotFound(new { message = $"Cycle with ID {cycleId} not found." });

        return Ok(summary);
    }
}
