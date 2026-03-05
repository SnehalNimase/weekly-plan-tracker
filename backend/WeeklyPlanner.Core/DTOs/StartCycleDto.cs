using System.ComponentModel.DataAnnotations;

namespace WeeklyPlanner.Core.DTOs;

public class StartCycleDto
{
    [Required]
    public DateTime WeekStartDate { get; set; }
}
