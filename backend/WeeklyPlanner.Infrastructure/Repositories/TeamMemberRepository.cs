using WeeklyPlanner.Core.Interfaces;
using WeeklyPlanner.Core.Models;
using WeeklyPlanner.Infrastructure.Data;

namespace WeeklyPlanner.Infrastructure.Repositories;

public class TeamMemberRepository : ITeamMemberRepository
{
    private readonly WeeklyPlannerDbContext _context;

    public TeamMemberRepository(WeeklyPlannerDbContext context)
    {
        _context = context;
    }

    public async Task<TeamMember> AddAsync(TeamMember member)
    {
        member.Id = Guid.NewGuid();
        _context.TeamMembers.Add(member);
        await _context.SaveChangesAsync();
        return member;
    }
}
