using Microsoft.EntityFrameworkCore;
using WeeklyPlanner.Core.Models;
using WeeklyPlanner.Infrastructure.Data;
using WeeklyPlanner.Infrastructure.Repositories;

namespace WeeklyPlanner.Tests;

public class TeamMemberRepositoryTests
{
    private WeeklyPlannerDbContext CreateInMemoryContext()
    {
        var options = new DbContextOptionsBuilder<WeeklyPlannerDbContext>()
            .UseInMemoryDatabase(databaseName: Guid.NewGuid().ToString())
            .Options;
        return new WeeklyPlannerDbContext(options);
    }

    [Fact]
    public async Task AddAsync_ShouldReturnMemberWithGeneratedId()
    {
        using var context = CreateInMemoryContext();
        var repo = new TeamMemberRepository(context);
        var member = new TeamMember { Name = "Alice", Email = "alice@example.com", Role = "Developer" };

        var result = await repo.AddAsync(member);

        Assert.NotEqual(Guid.Empty, result.Id);
        Assert.Equal("Alice", result.Name);
        Assert.Equal("alice@example.com", result.Email);
        Assert.Equal("Developer", result.Role);
    }

    [Fact]
    public async Task AddAsync_ShouldAssignUniqueIds()
    {
        using var context = CreateInMemoryContext();
        var repo = new TeamMemberRepository(context);
        var member1 = new TeamMember { Name = "Alice", Email = "alice@example.com", Role = "Dev" };
        var member2 = new TeamMember { Name = "Bob", Email = "bob@example.com", Role = "QA" };

        var result1 = await repo.AddAsync(member1);
        var result2 = await repo.AddAsync(member2);

        Assert.NotEqual(result1.Id, result2.Id);
    }
}
