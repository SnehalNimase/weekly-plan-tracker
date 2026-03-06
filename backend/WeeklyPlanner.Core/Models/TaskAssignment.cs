namespace WeeklyPlanner.Core.Models;

public class TaskAssignment
{
    public Guid Id { get; set; }

    // FK → CycleMember (ties claim to both member AND cycle)
    public Guid CycleMemberId { get; set; }
    public CycleMember CycleMember { get; set; } = null!;

    // FK → BacklogItem
    public Guid BacklogItemId { get; set; }
    public BacklogItem BacklogItem { get; set; } = null!;

    // Planned hours — must be 0.5 increments, cannot exceed 30h total or category budget
    public decimal PlannedHours { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
