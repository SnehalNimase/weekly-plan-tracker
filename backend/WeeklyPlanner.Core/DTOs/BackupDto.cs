using WeeklyPlanner.Core.Models;

namespace WeeklyPlanner.Core.DTOs;

// ─── Top-level backup envelope ────────────────────────────────────────────────
public class BackupDto
{
    public string AppName { get; set; } = "WeeklyPlanTracker";
    public int DataVersion { get; set; } = 1;
    public DateTime ExportedAt { get; set; } = DateTime.UtcNow;
    public BackupDataDto Data { get; set; } = new();
}

public class BackupDataDto
{
    public List<TeamMemberBackupDto> TeamMembers { get; set; } = new();
    public List<BacklogItemBackupDto> BacklogItems { get; set; } = new();
    public List<PlanningCycleBackupDto> PlanningCycles { get; set; } = new();
    public List<CycleMemberBackupDto> CycleMembers { get; set; } = new();
    public List<TaskAssignmentBackupDto> TaskAssignments { get; set; } = new();
    public List<MemberPlanBackupDto> MemberPlans { get; set; } = new();
    public List<ProgressEntryBackupDto> ProgressEntries { get; set; } = new();
}

// ─── Per-entity backup DTOs ───────────────────────────────────────────────────

public class TeamMemberBackupDto
{
    public Guid Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public bool IsActive { get; set; }
    public bool IsLead { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class BacklogItemBackupDto
{
    public Guid Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string Category { get; set; } = "Feature";
    public string Status { get; set; } = "NotStarted";
    public decimal EstimatedHours { get; set; }
    public bool IsArchived { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class PlanningCycleBackupDto
{
    public Guid Id { get; set; }
    public DateTime WeekStartDate { get; set; }
    public string Status { get; set; } = "Setup";
    public DateTime CreatedAt { get; set; }
}

public class CycleMemberBackupDto
{
    public Guid Id { get; set; }
    public Guid CycleId { get; set; }
    public Guid TeamMemberId { get; set; }
    public decimal CapacityHours { get; set; }
    public decimal FeaturePercent { get; set; }
    public decimal BugPercent { get; set; }
    public decimal TechDebtPercent { get; set; }
    public decimal ResearchPercent { get; set; }
    public decimal OtherPercent { get; set; }
}

public class TaskAssignmentBackupDto
{
    public Guid Id { get; set; }
    public Guid CycleMemberId { get; set; }
    public Guid BacklogItemId { get; set; }
    public decimal PlannedHours { get; set; }
    public DateTime CreatedAt { get; set; }
}

public class MemberPlanBackupDto
{
    public Guid Id { get; set; }
    public Guid CycleMemberId { get; set; }
    public bool IsReady { get; set; }
    public DateTime? MarkedReadyAt { get; set; }
}

public class ProgressEntryBackupDto
{
    public Guid Id { get; set; }
    public Guid TaskAssignmentId { get; set; }
    public string FromStatus { get; set; } = "NotStarted";
    public string ToStatus { get; set; } = "NotStarted";
    public string? Note { get; set; }
    public DateTime UpdatedAt { get; set; }
}
