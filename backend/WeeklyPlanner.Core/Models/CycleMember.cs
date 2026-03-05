namespace WeeklyPlanner.Core.Models;

public class CycleMember
{
    public Guid Id { get; set; }

    // FK → PlanningCycle
    public Guid CycleId { get; set; }
    public PlanningCycle Cycle { get; set; } = null!;

    // FK → TeamMember
    public Guid TeamMemberId { get; set; }
    public TeamMember TeamMember { get; set; } = null!;

    // Always 30h per member per week
    public decimal CapacityHours { get; set; } = 30m;

    // Budget breakdown (must sum to 100)
    public decimal FeaturePercent { get; set; }
    public decimal BugPercent { get; set; }
    public decimal TechDebtPercent { get; set; }
    public decimal ResearchPercent { get; set; }
    public decimal OtherPercent { get; set; }

    // Computed helper (not stored in DB)
    public decimal TotalPercent => FeaturePercent + BugPercent + TechDebtPercent + ResearchPercent + OtherPercent;

    // Computed budget hours per category
    public decimal FeatureHours => CapacityHours * FeaturePercent / 100;
    public decimal BugHours => CapacityHours * BugPercent / 100;
    public decimal TechDebtHours => CapacityHours * TechDebtPercent / 100;
    public decimal ResearchHours => CapacityHours * ResearchPercent / 100;
    public decimal OtherHours => CapacityHours * OtherPercent / 100;
}
