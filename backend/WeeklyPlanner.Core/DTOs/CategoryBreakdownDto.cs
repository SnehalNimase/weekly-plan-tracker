using WeeklyPlanner.Core.Models;

namespace WeeklyPlanner.Core.DTOs;

public class CategoryBreakdownDto
{
    public BacklogItemCategory Category { get; set; }
    public decimal BudgetHours { get; set; }      // Total hours budgeted across all members
    public decimal PlannedHours { get; set; }     // Total hours claimed for tasks in this category
    public decimal CompletedHours { get; set; }   // Hours from completed tasks only
    public int TaskCount { get; set; }            // Number of assignments in this category
}
