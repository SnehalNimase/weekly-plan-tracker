namespace WeeklyPlanner.Core.Models;

public class ProgressEntry
{
    public Guid Id { get; set; }

    // FK → TaskAssignment
    public Guid TaskAssignmentId { get; set; }
    public TaskAssignment TaskAssignment { get; set; } = null!;

    public BacklogItemStatus FromStatus { get; set; }
    public BacklogItemStatus ToStatus { get; set; }

    // Optional note from the member
    public string? Note { get; set; }

    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
