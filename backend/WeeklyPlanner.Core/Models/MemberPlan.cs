namespace WeeklyPlanner.Core.Models;

public class MemberPlan
{
    public Guid Id { get; set; }

    // FK → CycleMember (one MemberPlan per member per cycle)
    public Guid CycleMemberId { get; set; }
    public CycleMember CycleMember { get; set; } = null!;

    public bool IsReady { get; set; } = false;
    public DateTime? MarkedReadyAt { get; set; }
}
