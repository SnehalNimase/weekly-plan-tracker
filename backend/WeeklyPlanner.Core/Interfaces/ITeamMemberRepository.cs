using WeeklyPlanner.Core.Models;

namespace WeeklyPlanner.Core.Interfaces;

public interface ITeamMemberRepository
{
    Task<TeamMember> AddAsync(TeamMember member);
}
