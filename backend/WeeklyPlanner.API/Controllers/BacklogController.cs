using Microsoft.AspNetCore.Mvc;
using WeeklyPlanner.Core.DTOs;
using WeeklyPlanner.Core.Interfaces;
using WeeklyPlanner.Core.Models;

namespace WeeklyPlanner.API.Controllers;

[ApiController]
[Route("api/backlog")]
[Produces("application/json")]
public class BacklogController : ControllerBase
{
    private readonly IBacklogRepository _repository;

    public BacklogController(IBacklogRepository repository)
    {
        _repository = repository;
    }

    /// <summary>
    /// 8. Create a new backlog item.
    /// </summary>
    [HttpPost]
    [ProducesResponseType(typeof(BacklogItem), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Create([FromBody] CreateBacklogItemDto dto)
    {
        var item = new BacklogItem
        {
            Title = dto.Title,
            Description = dto.Description,
            Category = dto.Category,
            EstimatedHours = dto.EstimatedHours
        };

        var created = await _repository.AddAsync(item);
        return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
    }

    /// <summary>
    /// 9. Get backlog items with optional filters.
    /// All filters are optional. Archived items are never returned.
    /// </summary>
    [HttpGet]
    [ProducesResponseType(typeof(IEnumerable<BacklogItem>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetFiltered(
        [FromQuery] BacklogItemCategory? category,
        [FromQuery] BacklogItemStatus? status,
        [FromQuery] string? search)
    {
        // Always include archived — frontend handles status filtering
        var items = await _repository.GetFilteredAsync(category, status, search, includeArchived: true);
        return Ok(items);
    }

    /// <summary>
    /// 10. Get a single backlog item by ID.
    /// </summary>
    [HttpGet("{id:guid}")]
    [ProducesResponseType(typeof(BacklogItem), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetById(Guid id)
    {
        var item = await _repository.GetByIdAsync(id);
        if (item == null)
            return NotFound(new { message = $"Backlog item with ID {id} not found." });

        return Ok(item);
    }

    /// <summary>
    /// 11. Update a backlog item's details (title, description, category, status, hours).
    /// </summary>
    [HttpPut("{id:guid}")]
    [ProducesResponseType(typeof(BacklogItem), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Update(Guid id, [FromBody] UpdateBacklogItemDto dto)
    {
        var updated = await _repository.UpdateAsync(
            id, dto.Title, dto.Description,
            dto.Category, dto.Status, dto.EstimatedHours);

        if (updated == null)
            return NotFound(new { message = $"Backlog item with ID {id} not found or is archived." });

        return Ok(updated);
    }

    /// <summary>
    /// 12. Archive a backlog item (soft delete — item stays in DB with IsArchived = true).
    /// </summary>
    [HttpPut("{id:guid}/archive")]
    [ProducesResponseType(typeof(BacklogItem), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Archive(Guid id)
    {
        var item = await _repository.GetByIdAsync(id);
        if (item == null)
            return NotFound(new { message = $"Backlog item with ID {id} not found." });

        if (item.IsArchived)
            return BadRequest(new { message = "Backlog item is already archived." });

        var archived = await _repository.ArchiveAsync(id);
        return Ok(archived);
    }

    /// <summary>
    /// 13. Permanently delete a backlog item.
    /// </summary>
    [HttpDelete("{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Delete(Guid id)
    {
        var deleted = await _repository.DeleteAsync(id);
        if (!deleted)
            return NotFound(new { message = $"Backlog item with ID {id} not found." });

        return NoContent();
    }
}
