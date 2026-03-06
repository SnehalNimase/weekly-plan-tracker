using System.ComponentModel.DataAnnotations;

namespace WeeklyPlanner.Core.DTOs;

public class CycleMemberInputDto
{
    [Required]
    public Guid TeamMemberId { get; set; }

    [Range(0, 100)] public decimal FeaturePercent { get; set; }
    [Range(0, 100)] public decimal BugPercent { get; set; }
    [Range(0, 100)] public decimal TechDebtPercent { get; set; }
    [Range(0, 100)] public decimal ResearchPercent { get; set; }
    [Range(0, 100)] public decimal OtherPercent { get; set; }
}
