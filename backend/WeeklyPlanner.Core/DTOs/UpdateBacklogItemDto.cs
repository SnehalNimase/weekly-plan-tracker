using System.ComponentModel.DataAnnotations;
using WeeklyPlanner.Core.Models;

namespace WeeklyPlanner.Core.DTOs;

public class UpdateBacklogItemDto
{
    [Required]
    [MaxLength(200)]
    public string Title { get; set; } = string.Empty;

    public string? Description { get; set; }

    [Required]
    public BacklogItemCategory Category { get; set; }

    [Required]
    public BacklogItemStatus Status { get; set; }

    [Required]
    [Range(0.5, 1000, ErrorMessage = "Estimated hours must be at least 0.5.")]
    public decimal EstimatedHours { get; set; }
}
