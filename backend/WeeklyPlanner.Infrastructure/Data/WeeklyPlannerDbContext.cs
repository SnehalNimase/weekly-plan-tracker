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

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<TeamMember>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.Property(e => e.Name).IsRequired().HasMaxLength(100);
            entity.Property(e => e.Email).IsRequired().HasMaxLength(200);
            entity.Property(e => e.Role).IsRequired().HasMaxLength(100);
        });
    }
}
