using Microsoft.EntityFrameworkCore;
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

    // 1. Create Member
    public async Task<TeamMember> AddAsync(TeamMember member)
    {
        member.Id = Guid.NewGuid();
        member.CreatedAt = DateTime.UtcNow;
        member.IsActive = true;

        // First member ever created automatically becomes Team Lead
        bool anyExists = await _context.TeamMembers.AnyAsync();
        member.IsLead = !anyExists;

        _context.TeamMembers.Add(member);
        await _context.SaveChangesAsync();
        return member;
    }

    // 2. Get All Active Members
    public async Task<IEnumerable<TeamMember>> GetAllActiveAsync()
    {
        return await _context.TeamMembers
            .Where(m => m.IsActive)
            .OrderBy(m => m.Name)
            .ToListAsync();
    }

    // 3. Get Member By Id
    public async Task<TeamMember?> GetByIdAsync(Guid id)
    {
        return await _context.TeamMembers.FindAsync(id);
    }

    // 4. Update Name
    public async Task<TeamMember?> UpdateNameAsync(Guid id, string newName)
    {
        var member = await _context.TeamMembers.FindAsync(id);
        if (member == null) return null;

        member.Name = newName;
        await _context.SaveChangesAsync();
        return member;
    }

    // 5. Make Lead
    public async Task<TeamMember?> MakeLeadAsync(Guid id)
    {
        var member = await _context.TeamMembers.FindAsync(id);
        if (member == null || !member.IsActive) return null;

        // Remove lead from any existing lead first (only one lead at a time)
        var currentLead = await _context.TeamMembers
            .Where(m => m.IsLead && m.Id != id)
            .FirstOrDefaultAsync();

        if (currentLead != null)
        {
            currentLead.IsLead = false;
        }

        member.IsLead = true;
        await _context.SaveChangesAsync();
        return member;
    }

    // 6. Deactivate
    public async Task<TeamMember?> DeactivateAsync(Guid id)
    {
        var member = await _context.TeamMembers.FindAsync(id);
        if (member == null || !member.IsActive) return null;

        member.IsActive = false;
        member.IsLead = false; // Lead cannot be inactive
        await _context.SaveChangesAsync();
        return member;
    }

    // 7. Reactivate
    public async Task<TeamMember?> ReactivateAsync(Guid id)
    {
        var member = await _context.TeamMembers.FindAsync(id);
        if (member == null || member.IsActive) return null;

        member.IsActive = true;
        await _context.SaveChangesAsync();
        return member;
    }

    // Helper: Check if member is in an active cycle
    // NOTE: When PlanningCycle entity is added later, this will query CycleMembers table.
    // For now it returns false (no cycles exist yet).
    public async Task<bool> IsMemberInActiveCycleAsync(Guid memberId)
    {
        // Placeholder until PlanningCycle is implemented
        return await Task.FromResult(false);
    }
}
