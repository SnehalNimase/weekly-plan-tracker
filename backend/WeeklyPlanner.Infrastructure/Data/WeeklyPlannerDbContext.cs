using Microsoft.EntityFrameworkCore;
using WeeklyPlanner.Core.Models;

namespace WeeklyPlanner.Infrastructure.Data;

public class WeeklyPlannerDbContext : DbContext
{
    public WeeklyPlannerDbContext(DbContextOptions<WeeklyPlannerDbContext> options)
        : base(options)
    {
    }

    public DbSet<TeamMember> TeamMembers { get; set; }
    public DbSet<BacklogItem> BacklogItems { get; set; }
    public DbSet<PlanningCycle> PlanningCycles { get; set; }
    public DbSet<CycleMember> CycleMembers { get; set; }
    public DbSet<TaskAssignment> TaskAssignments { get; set; }
    public DbSet<MemberPlan> MemberPlans { get; set; }
    public DbSet<ProgressEntry> ProgressEntries { get; set; }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        // ── TeamMember ────────────────────────────────────────────────────────
        modelBuilder.Entity<TeamMember>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.Property(e => e.Name).IsRequired().HasMaxLength(100);
            entity.Property(e => e.IsActive).IsRequired().HasDefaultValue(true);
            entity.Property(e => e.IsLead).IsRequired().HasDefaultValue(false);
            entity.Property(e => e.CreatedAt).IsRequired();
        });

        // ── BacklogItem ───────────────────────────────────────────────────────
        modelBuilder.Entity<BacklogItem>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.Property(e => e.Title).IsRequired().HasMaxLength(200);
            entity.Property(e => e.Description).HasMaxLength(2000);
            entity.Property(e => e.Category).IsRequired().HasConversion<string>();
            entity.Property(e => e.Status).IsRequired().HasConversion<string>();
            entity.Property(e => e.EstimatedHours).IsRequired().HasColumnType("decimal(5,1)");
            entity.Property(e => e.IsArchived).IsRequired().HasDefaultValue(false);
            entity.Property(e => e.CreatedAt).IsRequired();
        });

        // ── PlanningCycle ─────────────────────────────────────────────────────
        modelBuilder.Entity<PlanningCycle>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.Property(e => e.Status).IsRequired().HasConversion<string>();
            entity.Property(e => e.WeekStartDate).IsRequired();
            entity.Property(e => e.CreatedAt).IsRequired();
        });

        // ── CycleMember ───────────────────────────────────────────────────────
        modelBuilder.Entity<CycleMember>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.Property(e => e.CapacityHours).IsRequired().HasColumnType("decimal(5,1)");
            entity.Property(e => e.FeaturePercent).IsRequired().HasColumnType("decimal(5,2)");
            entity.Property(e => e.BugPercent).IsRequired().HasColumnType("decimal(5,2)");
            entity.Property(e => e.TechDebtPercent).IsRequired().HasColumnType("decimal(5,2)");
            entity.Property(e => e.ResearchPercent).IsRequired().HasColumnType("decimal(5,2)");
            entity.Property(e => e.OtherPercent).IsRequired().HasColumnType("decimal(5,2)");

            // Ignore computed properties — not stored in DB
            entity.Ignore(e => e.TotalPercent);
            entity.Ignore(e => e.FeatureHours);
            entity.Ignore(e => e.BugHours);
            entity.Ignore(e => e.TechDebtHours);
            entity.Ignore(e => e.ResearchHours);
            entity.Ignore(e => e.OtherHours);

            entity.HasOne(e => e.Cycle)
                  .WithMany(c => c.Members)
                  .HasForeignKey(e => e.CycleId)
                  .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(e => e.TeamMember)
                  .WithMany()
                  .HasForeignKey(e => e.TeamMemberId)
                  .OnDelete(DeleteBehavior.Restrict);

            // One member can only be in a cycle once
            entity.HasIndex(e => new { e.CycleId, e.TeamMemberId }).IsUnique();
        });

        // ── TaskAssignment ────────────────────────────────────────────────────
        modelBuilder.Entity<TaskAssignment>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.Property(e => e.PlannedHours).IsRequired().HasColumnType("decimal(5,1)");
            entity.Property(e => e.CreatedAt).IsRequired();

            entity.HasOne(e => e.CycleMember)
                  .WithMany()
                  .HasForeignKey(e => e.CycleMemberId)
                  .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(e => e.BacklogItem)
                  .WithMany()
                  .HasForeignKey(e => e.BacklogItemId)
                  .OnDelete(DeleteBehavior.Restrict);

            // Cannot claim the same backlog item twice in the same cycle
            entity.HasIndex(e => new { e.CycleMemberId, e.BacklogItemId }).IsUnique();
        });

        // ── MemberPlan ────────────────────────────────────────────────────────
        modelBuilder.Entity<MemberPlan>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.Property(e => e.IsReady).IsRequired().HasDefaultValue(false);

            entity.HasOne(e => e.CycleMember)
                  .WithMany()
                  .HasForeignKey(e => e.CycleMemberId)
                  .OnDelete(DeleteBehavior.Cascade);

            // One plan per cycle member
            entity.HasIndex(e => e.CycleMemberId).IsUnique();
        });

        // ── ProgressEntry ─────────────────────────────────────────────────────
        modelBuilder.Entity<ProgressEntry>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.Property(e => e.FromStatus).IsRequired().HasConversion<string>();
            entity.Property(e => e.ToStatus).IsRequired().HasConversion<string>();
            entity.Property(e => e.Note).HasMaxLength(500);
            entity.Property(e => e.UpdatedAt).IsRequired();

            entity.HasOne(e => e.TaskAssignment)
                  .WithMany()
                  .HasForeignKey(e => e.TaskAssignmentId)
                  .OnDelete(DeleteBehavior.Cascade);
        });
    }
}
