using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Text.Json;
using WeeklyPlanner.Core.DTOs;
using WeeklyPlanner.Core.Models;
using WeeklyPlanner.Infrastructure.Data;

namespace WeeklyPlanner.API.Controllers;

/// <summary>
/// Data utility endpoints: Export / Import / Seed / Reset
/// </summary>
[ApiController]
[Route("api")]
[Produces("application/json")]
public class DataController : ControllerBase
{
    private readonly WeeklyPlannerDbContext _db;
    private static readonly JsonSerializerOptions _jsonOpts = new()
    {
        WriteIndented = true,
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
    };

    public DataController(WeeklyPlannerDbContext db)
    {
        _db = db;
    }

    // ─────────────────────────────────────────────────────────────────────────
    // 1. EXPORT — GET /api/export
    // ─────────────────────────────────────────────────────────────────────────
    /// <summary>Download a full JSON backup of all application data.</summary>
    [HttpGet("export")]
    [ProducesResponseType(typeof(BackupDto), StatusCodes.Status200OK)]
    public async Task<IActionResult> Export()
    {
        var backup = new BackupDto
        {
            ExportedAt = DateTime.UtcNow,
            Data = new BackupDataDto
            {
                TeamMembers = await _db.TeamMembers
                    .Select(m => new TeamMemberBackupDto
                    {
                        Id = m.Id,
                        Name = m.Name,
                        IsActive = m.IsActive,
                        IsLead = m.IsLead,
                        CreatedAt = m.CreatedAt
                    }).ToListAsync(),

                BacklogItems = await _db.BacklogItems
                    .Select(b => new BacklogItemBackupDto
                    {
                        Id = b.Id,
                        Title = b.Title,
                        Description = b.Description,
                        Category = b.Category.ToString(),
                        Status = b.Status.ToString(),
                        EstimatedHours = b.EstimatedHours,
                        IsArchived = b.IsArchived,
                        CreatedAt = b.CreatedAt
                    }).ToListAsync(),

                PlanningCycles = await _db.PlanningCycles
                    .Select(c => new PlanningCycleBackupDto
                    {
                        Id = c.Id,
                        WeekStartDate = c.WeekStartDate,
                        Status = c.Status.ToString(),
                        CreatedAt = c.CreatedAt
                    }).ToListAsync(),

                CycleMembers = await _db.CycleMembers
                    .Select(cm => new CycleMemberBackupDto
                    {
                        Id = cm.Id,
                        CycleId = cm.CycleId,
                        TeamMemberId = cm.TeamMemberId,
                        CapacityHours = cm.CapacityHours,
                        FeaturePercent = cm.FeaturePercent,
                        BugPercent = cm.BugPercent,
                        TechDebtPercent = cm.TechDebtPercent,
                        ResearchPercent = cm.ResearchPercent,
                        OtherPercent = cm.OtherPercent
                    }).ToListAsync(),

                TaskAssignments = await _db.TaskAssignments
                    .Select(ta => new TaskAssignmentBackupDto
                    {
                        Id = ta.Id,
                        CycleMemberId = ta.CycleMemberId,
                        BacklogItemId = ta.BacklogItemId,
                        PlannedHours = ta.PlannedHours,
                        CreatedAt = ta.CreatedAt
                    }).ToListAsync(),

                MemberPlans = await _db.MemberPlans
                    .Select(mp => new MemberPlanBackupDto
                    {
                        Id = mp.Id,
                        CycleMemberId = mp.CycleMemberId,
                        IsReady = mp.IsReady,
                        MarkedReadyAt = mp.MarkedReadyAt
                    }).ToListAsync(),

                ProgressEntries = await _db.ProgressEntries
                    .Select(pe => new ProgressEntryBackupDto
                    {
                        Id = pe.Id,
                        TaskAssignmentId = pe.TaskAssignmentId,
                        FromStatus = pe.FromStatus.ToString(),
                        ToStatus = pe.ToStatus.ToString(),
                        Note = pe.Note,
                        UpdatedAt = pe.UpdatedAt
                    }).ToListAsync()
            }
        };

        var json = JsonSerializer.Serialize(backup, _jsonOpts);
        var filename = $"WeeklyPlanTracker_Backup_{DateTime.UtcNow:yyyyMMdd_HHmmss}.json";
        return File(System.Text.Encoding.UTF8.GetBytes(json), "application/json", filename);
    }

    // ─────────────────────────────────────────────────────────────────────────
    // 2. IMPORT — POST /api/import
    // ─────────────────────────────────────────────────────────────────────────
    /// <summary>
    /// Upload a backup JSON and replace all database data.
    /// The body must be a valid WeeklyPlanTracker backup (appName + dataVersion).
    /// </summary>
    [HttpPost("import")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> Import([FromBody] BackupDto backup)
    {
        // Validate envelope
        if (backup.AppName != "WeeklyPlanTracker")
            return BadRequest(new { message = "Invalid backup file: appName must be 'WeeklyPlanTracker'." });

        if (backup.DataVersion != 1)
            return BadRequest(new { message = $"Unsupported backup version: {backup.DataVersion}. Expected 1." });

        if (backup.Data == null)
            return BadRequest(new { message = "Backup data section is missing." });

        // Clear in FK-safe order
        await ClearAllTablesAsync();

        // Insert in FK-safe order (parents before children)
        await _db.TeamMembers.AddRangeAsync(backup.Data.TeamMembers.Select(m => new TeamMember
        {
            Id = m.Id, Name = m.Name, IsActive = m.IsActive, IsLead = m.IsLead, CreatedAt = m.CreatedAt
        }));

        await _db.BacklogItems.AddRangeAsync(backup.Data.BacklogItems.Select(b => new BacklogItem
        {
            Id = b.Id,
            Title = b.Title,
            Description = b.Description,
            Category = Enum.Parse<BacklogItemCategory>(b.Category),
            Status = Enum.Parse<BacklogItemStatus>(b.Status),
            EstimatedHours = b.EstimatedHours,
            IsArchived = b.IsArchived,
            CreatedAt = b.CreatedAt
        }));

        await _db.PlanningCycles.AddRangeAsync(backup.Data.PlanningCycles.Select(c => new PlanningCycle
        {
            Id = c.Id,
            WeekStartDate = c.WeekStartDate,
            Status = Enum.Parse<CycleStatus>(c.Status),
            CreatedAt = c.CreatedAt
        }));

        await _db.CycleMembers.AddRangeAsync(backup.Data.CycleMembers.Select(cm => new CycleMember
        {
            Id = cm.Id, CycleId = cm.CycleId, TeamMemberId = cm.TeamMemberId,
            CapacityHours = cm.CapacityHours,
            FeaturePercent = cm.FeaturePercent, BugPercent = cm.BugPercent,
            TechDebtPercent = cm.TechDebtPercent, ResearchPercent = cm.ResearchPercent,
            OtherPercent = cm.OtherPercent
        }));

        await _db.TaskAssignments.AddRangeAsync(backup.Data.TaskAssignments.Select(ta => new TaskAssignment
        {
            Id = ta.Id, CycleMemberId = ta.CycleMemberId, BacklogItemId = ta.BacklogItemId,
            PlannedHours = ta.PlannedHours, CreatedAt = ta.CreatedAt
        }));

        await _db.MemberPlans.AddRangeAsync(backup.Data.MemberPlans.Select(mp => new MemberPlan
        {
            Id = mp.Id, CycleMemberId = mp.CycleMemberId,
            IsReady = mp.IsReady, MarkedReadyAt = mp.MarkedReadyAt
        }));

        await _db.ProgressEntries.AddRangeAsync(backup.Data.ProgressEntries.Select(pe => new ProgressEntry
        {
            Id = pe.Id, TaskAssignmentId = pe.TaskAssignmentId,
            FromStatus = Enum.Parse<BacklogItemStatus>(pe.FromStatus),
            ToStatus = Enum.Parse<BacklogItemStatus>(pe.ToStatus),
            Note = pe.Note, UpdatedAt = pe.UpdatedAt
        }));

        await _db.SaveChangesAsync();
        return Ok(new { message = "Data imported successfully." });
    }

    // ─────────────────────────────────────────────────────────────────────────
    // 3. SEED — POST /api/seed
    // ─────────────────────────────────────────────────────────────────────────
    /// <summary>Populate the app with demo team members and backlog items.</summary>
    [HttpPost("seed")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> Seed()
    {
        // Wipe existing data first so seed is idempotent
        await ClearAllTablesAsync();

        // ── Team Members ──────────────────────────────────────────────────────
        var alice  = new TeamMember { Id = Guid.NewGuid(), Name = "Alice Chen",    IsLead = true,  IsActive = true, CreatedAt = DateTime.UtcNow };
        var bob    = new TeamMember { Id = Guid.NewGuid(), Name = "Bob Martinez",  IsLead = false, IsActive = true, CreatedAt = DateTime.UtcNow };
        var carol  = new TeamMember { Id = Guid.NewGuid(), Name = "Carol Singh",   IsLead = false, IsActive = true, CreatedAt = DateTime.UtcNow };
        var dave   = new TeamMember { Id = Guid.NewGuid(), Name = "Dave Kim",      IsLead = false, IsActive = true, CreatedAt = DateTime.UtcNow };

        await _db.TeamMembers.AddRangeAsync(alice, bob, carol, dave);

        // ── Backlog Items ─────────────────────────────────────────────────────
        var backlogs = new[]
        {
            new BacklogItem { Id = Guid.NewGuid(), Title = "Customer onboarding redesign",       Category = BacklogItemCategory.Feature,   EstimatedHours = 8m,  CreatedAt = DateTime.UtcNow },
            new BacklogItem { Id = Guid.NewGuid(), Title = "Fix billing invoice formatting",      Category = BacklogItemCategory.Bug,       EstimatedHours = 2m,  CreatedAt = DateTime.UtcNow },
            new BacklogItem { Id = Guid.NewGuid(), Title = "Customer feedback dashboard",         Category = BacklogItemCategory.Feature,   EstimatedHours = 6m,  CreatedAt = DateTime.UtcNow },
            new BacklogItem { Id = Guid.NewGuid(), Title = "Migrate database to PostgreSQL 16",   Category = BacklogItemCategory.TechDebt,  EstimatedHours = 10m, CreatedAt = DateTime.UtcNow },
            new BacklogItem { Id = Guid.NewGuid(), Title = "Remove deprecated API endpoints",     Category = BacklogItemCategory.TechDebt,  EstimatedHours = 3m,  CreatedAt = DateTime.UtcNow },
            new BacklogItem { Id = Guid.NewGuid(), Title = "Add unit tests for payment module",   Category = BacklogItemCategory.TechDebt,  EstimatedHours = 5m,  CreatedAt = DateTime.UtcNow },
            new BacklogItem { Id = Guid.NewGuid(), Title = "Experiment with LLM-based search",    Category = BacklogItemCategory.Research,  EstimatedHours = 4m,  CreatedAt = DateTime.UtcNow },
            new BacklogItem { Id = Guid.NewGuid(), Title = "Evaluate new caching strategy",       Category = BacklogItemCategory.Research,  EstimatedHours = 3m,  CreatedAt = DateTime.UtcNow },
            new BacklogItem { Id = Guid.NewGuid(), Title = "Build internal CLI tool",             Category = BacklogItemCategory.Feature,   EstimatedHours = 7m,  CreatedAt = DateTime.UtcNow },
            new BacklogItem { Id = Guid.NewGuid(), Title = "Client SSO integration",              Category = BacklogItemCategory.Feature,   EstimatedHours = 8m,  CreatedAt = DateTime.UtcNow },
        };

        await _db.BacklogItems.AddRangeAsync(backlogs);
        await _db.SaveChangesAsync();

        return Ok(new { message = "Sample data seeded successfully.", teamMembers = 4, backlogItems = backlogs.Length });
    }

    // ─────────────────────────────────────────────────────────────────────────
    // 4. RESET — DELETE /api/reset
    // ─────────────────────────────────────────────────────────────────────────
    /// <summary>Delete all records from every table. This cannot be undone.</summary>
    [HttpDelete("reset")]
    [ProducesResponseType(StatusCodes.Status200OK)]
    public async Task<IActionResult> Reset()
    {
        await ClearAllTablesAsync();
        return Ok(new { message = "All data has been reset." });
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Shared helper — delete in FK-safe order
    // ─────────────────────────────────────────────────────────────────────────
    private async Task ClearAllTablesAsync()
    {
        _db.ProgressEntries.RemoveRange(_db.ProgressEntries);
        _db.TaskAssignments.RemoveRange(_db.TaskAssignments);
        _db.MemberPlans.RemoveRange(_db.MemberPlans);
        _db.CycleMembers.RemoveRange(_db.CycleMembers);
        _db.PlanningCycles.RemoveRange(_db.PlanningCycles);
        _db.BacklogItems.RemoveRange(_db.BacklogItems);
        _db.TeamMembers.RemoveRange(_db.TeamMembers);
        await _db.SaveChangesAsync();
    }
}
