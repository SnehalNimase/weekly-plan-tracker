namespace WeeklyPlanner.Core.DTOs;

public class MemberBreakdownDto
{
    public Guid MemberId { get; set; }
    public string MemberName { get; set; } = string.Empty;
    public decimal CapacityHours { get; set; }    // Always 30
    public decimal PlannedHours { get; set; }     // Sum of all claimed PlannedHours
    public decimal CompletedHours { get; set; }   // Sum of PlannedHours for Completed tasks
    public int TasksDone { get; set; }
    public int TasksInProgress { get; set; }
    public int TasksBlocked { get; set; }
    public int TasksNotStarted { get; set; }
    public bool PlanReady { get; set; }           // From MemberPlan.IsReady
}
