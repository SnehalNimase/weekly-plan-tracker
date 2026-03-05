using System.ComponentModel.DataAnnotations;

namespace WeeklyPlanner.Core.DTOs;

public class SetupCycleDto
{
    [Required]
    [MinLength(1, ErrorMessage = "At least one member is required.")]
    public List<CycleMemberInputDto> Members { get; set; } = new();
}
