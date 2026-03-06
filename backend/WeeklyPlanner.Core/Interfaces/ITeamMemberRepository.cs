using WeeklyPlanner.Core.Models;

namespace WeeklyPlanner.Core.Interfaces;

public interface ITeamMemberRepository
{
    // Create
    Task<TeamMember> AddAsync(TeamMember member);

    // Read
    Task<IEnumerable<TeamMember>> GetAllActiveAsync();
    Task<TeamMember?> GetByIdAsync(Guid id);

    // Update
    Task<TeamMember?> UpdateNameAsync(Guid id, string newName);
    Task<TeamMember?> MakeLeadAsync(Guid id);
    Task<TeamMember?> DeactivateAsync(Guid id);
    Task<TeamMember?> ReactivateAsync(Guid id);

    // Check helper for deactivation validation
    Task<bool> IsMemberInActiveCycleAsync(Guid memberId);
}
