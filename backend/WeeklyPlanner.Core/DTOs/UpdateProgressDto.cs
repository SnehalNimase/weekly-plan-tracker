using System.ComponentModel.DataAnnotations;
using WeeklyPlanner.Core.Models;

namespace WeeklyPlanner.Core.DTOs;

public class UpdateProgressDto
{
    [Required]
    public Guid TaskAssignmentId { get; set; }

    [Required]
    public BacklogItemStatus NewStatus { get; set; }

    [MaxLength(500)]
    public string? Note { get; set; }
}
