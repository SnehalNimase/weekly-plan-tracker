namespace WeeklyPlanner.Core.Models;

public class PlanningCycle
{
    public Guid Id { get; set; }
    public DateTime WeekStartDate { get; set; }
    public CycleStatus Status { get; set; } = CycleStatus.Setup;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    // Navigation property
    public List<CycleMember> Members { get; set; } = new();
}
