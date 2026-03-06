namespace WeeklyPlanner.Core.Models;

public class BacklogItem
{
    public Guid Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public BacklogItemCategory Category { get; set; } = BacklogItemCategory.Feature;
    public BacklogItemStatus Status { get; set; } = BacklogItemStatus.NotStarted;
    public decimal EstimatedHours { get; set; }
    public bool IsArchived { get; set; } = false;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
