using Microsoft.AspNetCore.Mvc;
using WeeklyPlanner.Core.DTOs;
using WeeklyPlanner.Core.Interfaces;
using WeeklyPlanner.Core.Models;

namespace WeeklyPlanner.API.Controllers;

[ApiController]
[Route("api/team-members")]
public class TeamMembersController : ControllerBase
{
    private readonly ITeamMemberRepository _repository;

    public TeamMembersController(ITeamMemberRepository repository)
    {
        _repository = repository;
    }

    /// <summary>
    /// Adds a new team member.
    /// </summary>
    [HttpPost]
    [ProducesResponseType(typeof(TeamMember), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> AddMember([FromBody] CreateTeamMemberDto dto)
    {
        var member = new TeamMember
        {
            Name = dto.Name,
            Email = dto.Email,
            Role = dto.Role
        };

        var created = await _repository.AddAsync(member);

        return CreatedAtAction(nameof(AddMember), new { id = created.Id }, created);
    }
}
