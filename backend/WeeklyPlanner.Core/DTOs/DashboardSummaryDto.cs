using WeeklyPlanner.Core.Models;

namespace WeeklyPlanner.Core.DTOs;

public class DashboardSummaryDto
{
    public Guid CycleId { get; set; }
    public DateTime WeekStartDate { get; set; }
    public CycleStatus Status { get; set; }

    // Top-level totals
    public decimal TotalCapacity { get; set; }       // Sum of all member.CapacityHours
    public decimal TotalPlannedHours { get; set; }   // Sum of all TaskAssignment.PlannedHours
    public decimal TotalCompletedHours { get; set; } // Sum of PlannedHours where Status = Completed

    // Task counts
    public int TasksDone { get; set; }
    public int TasksInProgress { get; set; }
    public int TasksBlocked { get; set; }
    public int TasksNotStarted { get; set; }
    public int TotalTasks => TasksDone + TasksInProgress + TasksBlocked + TasksNotStarted;

    // Breakdowns
    public List<CategoryBreakdownDto> CategoryBreakdown { get; set; } = new();
    public List<MemberBreakdownDto> MemberBreakdown { get; set; } = new();
}
