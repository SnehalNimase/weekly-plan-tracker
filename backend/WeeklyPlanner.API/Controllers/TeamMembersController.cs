using Microsoft.AspNetCore.Mvc;
using WeeklyPlanner.Core.DTOs;
using WeeklyPlanner.Core.Interfaces;
using WeeklyPlanner.Core.Models;

namespace WeeklyPlanner.API.Controllers;

[ApiController]
[Route("api/team-members")]
[Produces("application/json")]
public class TeamMembersController : ControllerBase
{
    private readonly ITeamMemberRepository _repository;

    public TeamMembersController(ITeamMemberRepository repository)
    {
        _repository = repository;
    }

    /// <summary>
    /// 1. Create a new team member.
    /// </summary>
    [HttpPost]
    [ProducesResponseType(typeof(TeamMember), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> CreateMember([FromBody] CreateTeamMemberDto dto)
    {
        var member = new TeamMember
        {
            Name = dto.Name
        };

        var created = await _repository.AddAsync(member);
        return CreatedAtAction(nameof(GetById), new { id = created.Id }, created);
    }

    /// <summary>
    /// 2. Get all active team members.
    /// </summary>
    [HttpGet]
    [ProducesResponseType(typeof(IEnumerable<TeamMember>), StatusCodes.Status200OK)]
    public async Task<IActionResult> GetAllActive()
    {
        var members = await _repository.GetAllActiveAsync();
        return Ok(members);
    }

    /// <summary>
    /// 3. Get a team member by ID.
    /// </summary>
    [HttpGet("{id:guid}")]
    [ProducesResponseType(typeof(TeamMember), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> GetById(Guid id)
    {
        var member = await _repository.GetByIdAsync(id);
        if (member == null)
            return NotFound(new { message = $"Team member with ID {id} not found." });

        return Ok(member);
    }

    /// <summary>
    /// 4. Update a team member's name.
    /// </summary>
    [HttpPut("{id:guid}")]
    [ProducesResponseType(typeof(TeamMember), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> UpdateName(Guid id, [FromBody] UpdateTeamMemberDto dto)
    {
        var updated = await _repository.UpdateNameAsync(id, dto.Name);
        if (updated == null)
            return NotFound(new { message = $"Team member with ID {id} not found." });

        return Ok(updated);
    }

    /// <summary>
    /// 5. Make a team member the lead (demotes previous lead automatically).
    /// </summary>
    [HttpPut("{id:guid}/make-lead")]
    [ProducesResponseType(typeof(TeamMember), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> MakeLead(Guid id)
    {
        var member = await _repository.GetByIdAsync(id);
        if (member == null)
            return NotFound(new { message = $"Team member with ID {id} not found." });

        if (!member.IsActive)
            return BadRequest(new { message = "Cannot make an inactive member the lead." });

        var updated = await _repository.MakeLeadAsync(id);
        return Ok(updated);
    }

    /// <summary>
    /// 6. Deactivate a team member.
    /// </summary>
    [HttpPut("{id:guid}/deactivate")]
    [ProducesResponseType(typeof(TeamMember), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Deactivate(Guid id)
    {
        var member = await _repository.GetByIdAsync(id);
        if (member == null)
            return NotFound(new { message = $"Team member with ID {id} not found." });

        if (!member.IsActive)
            return BadRequest(new { message = "Member is already inactive." });

        // ⚠ Critical validation: cannot deactivate if member is in an active cycle
        var inActiveCycle = await _repository.IsMemberInActiveCycleAsync(id);
        if (inActiveCycle)
            return BadRequest(new { message = "Cannot deactivate a member who is part of an active planning cycle." });

        var deactivated = await _repository.DeactivateAsync(id);
        return Ok(deactivated);
    }

    /// <summary>
    /// 7. Reactivate a previously deactivated team member.
    /// </summary>
    [HttpPut("{id:guid}/reactivate")]
    [ProducesResponseType(typeof(TeamMember), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Reactivate(Guid id)
    {
        var member = await _repository.GetByIdAsync(id);
        if (member == null)
            return NotFound(new { message = $"Team member with ID {id} not found." });

        if (member.IsActive)
            return BadRequest(new { message = "Member is already active." });

        var reactivated = await _repository.ReactivateAsync(id);
        return Ok(reactivated);
    }
}
