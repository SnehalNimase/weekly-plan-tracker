using System.ComponentModel.DataAnnotations;

namespace WeeklyPlanner.Core.DTOs;

public class ClaimBacklogItemDto
{
    /// <summary>The planning cycle ID</summary>
    [Required]
    public Guid CycleId { get; set; }

    /// <summary>The team member's ID (TeamMember.Id, not CycleMember.Id)</summary>
    [Required]
    public Guid MemberId { get; set; }

    [Required]
    public Guid BacklogItemId { get; set; }

    [Required]
    [Range(0.5, 30, ErrorMessage = "Planned hours must be between 0.5 and 30.")]
    public decimal PlannedHours { get; set; }
}
