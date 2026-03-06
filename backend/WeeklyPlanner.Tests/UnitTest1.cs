using Microsoft.EntityFrameworkCore;
using WeeklyPlanner.Core.DTOs;
using WeeklyPlanner.Core.Interfaces;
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

    // --- 1. Create Member ----------------------------------------------------

    [Fact]
    public async Task AddAsync_ShouldReturnMemberWithGeneratedId()
    {
        using var context = CreateInMemoryContext();
        var repo = new TeamMemberRepository(context);
        var member = new TeamMember { Name = "Alice" };

        var result = await repo.AddAsync(member);

        Assert.NotEqual(Guid.Empty, result.Id);
        Assert.Equal("Alice", result.Name);
        Assert.True(result.IsActive);
        Assert.True(result.IsLead);   // First member auto-promoted to Lead
    }

    [Fact]
    public async Task AddAsync_ShouldAssignUniqueIds()
    {
        using var context = CreateInMemoryContext();
        var repo = new TeamMemberRepository(context);
        var member1 = new TeamMember { Name = "Alice" };
        var member2 = new TeamMember { Name = "Bob" };

        var result1 = await repo.AddAsync(member1);
        var result2 = await repo.AddAsync(member2);

        Assert.NotEqual(result1.Id, result2.Id);
    }

    // --- 2. Get All Active Members -------------------------------------------

    [Fact]
    public async Task GetAllActiveAsync_ShouldReturnOnlyActiveMembers()
    {
        using var context = CreateInMemoryContext();
        var repo = new TeamMemberRepository(context);

        var alice = await repo.AddAsync(new TeamMember { Name = "Alice" });
        var bob   = await repo.AddAsync(new TeamMember { Name = "Bob" });
        await repo.DeactivateAsync(bob.Id);

        var activeMembers = await repo.GetAllActiveAsync();

        Assert.Single(activeMembers);
        Assert.Equal("Alice", activeMembers.First().Name);
    }

    // --- 3. Get By Id --------------------------------------------------------

    [Fact]
    public async Task GetByIdAsync_ShouldReturnCorrectMember()
    {
        using var context = CreateInMemoryContext();
        var repo = new TeamMemberRepository(context);
        var created = await repo.AddAsync(new TeamMember { Name = "Alice" });

        var found = await repo.GetByIdAsync(created.Id);

        Assert.NotNull(found);
        Assert.Equal("Alice", found.Name);
    }

    [Fact]
    public async Task GetByIdAsync_ShouldReturnNull_WhenNotFound()
    {
        using var context = CreateInMemoryContext();
        var repo = new TeamMemberRepository(context);

        var result = await repo.GetByIdAsync(Guid.NewGuid());

        Assert.Null(result);
    }

    // --- 4. Update Name ------------------------------------------------------

    [Fact]
    public async Task UpdateNameAsync_ShouldUpdateMemberName()
    {
        using var context = CreateInMemoryContext();
        var repo = new TeamMemberRepository(context);
        var created = await repo.AddAsync(new TeamMember { Name = "Alice" });

        var updated = await repo.UpdateNameAsync(created.Id, "Alice Smith");

        Assert.NotNull(updated);
        Assert.Equal("Alice Smith", updated!.Name);
    }

    [Fact]
    public async Task UpdateNameAsync_ShouldReturnNull_WhenMemberNotFound()
    {
        using var context = CreateInMemoryContext();
        var repo = new TeamMemberRepository(context);

        var result = await repo.UpdateNameAsync(Guid.NewGuid(), "Ghost");

        Assert.Null(result);
    }

    // --- 5. Make Lead --------------------------------------------------------

    [Fact]
    public async Task MakeLeadAsync_ShouldSetIsLead_AndDemotePreviousLead()
    {
        using var context = CreateInMemoryContext();
        var repo = new TeamMemberRepository(context);
        var alice = await repo.AddAsync(new TeamMember { Name = "Alice" });
        var bob   = await repo.AddAsync(new TeamMember { Name = "Bob" });

        await repo.MakeLeadAsync(alice.Id);
        await repo.MakeLeadAsync(bob.Id);

        var updatedAlice = await repo.GetByIdAsync(alice.Id);
        var updatedBob   = await repo.GetByIdAsync(bob.Id);

        Assert.False(updatedAlice!.IsLead);  // Alice demoted
        Assert.True(updatedBob!.IsLead);     // Bob is now lead
    }

    [Fact]
    public async Task MakeLeadAsync_ShouldReturnNull_WhenMemberIsInactive()
    {
        using var context = CreateInMemoryContext();
        var repo = new TeamMemberRepository(context);
        var created = await repo.AddAsync(new TeamMember { Name = "Alice" });
        await repo.DeactivateAsync(created.Id);

        var result = await repo.MakeLeadAsync(created.Id);

        Assert.Null(result);
    }

    // --- 6. Deactivate -------------------------------------------------------

    [Fact]
    public async Task DeactivateAsync_ShouldSetIsActiveFalse()
    {
        using var context = CreateInMemoryContext();
        var repo = new TeamMemberRepository(context);
        var created = await repo.AddAsync(new TeamMember { Name = "Alice" });

        var deactivated = await repo.DeactivateAsync(created.Id);

        Assert.NotNull(deactivated);
        Assert.False(deactivated!.IsActive);
        Assert.False(deactivated!.IsLead);
    }

    [Fact]
    public async Task DeactivateAsync_ShouldReturnNull_WhenAlreadyInactive()
    {
        using var context = CreateInMemoryContext();
        var repo = new TeamMemberRepository(context);
        var created = await repo.AddAsync(new TeamMember { Name = "Alice" });
        await repo.DeactivateAsync(created.Id);

        var result = await repo.DeactivateAsync(created.Id);

        Assert.Null(result);
    }

    // --- 7. Reactivate -------------------------------------------------------

    [Fact]
    public async Task ReactivateAsync_ShouldSetIsActiveTrue()
    {
        using var context = CreateInMemoryContext();
        var repo = new TeamMemberRepository(context);
        var created = await repo.AddAsync(new TeamMember { Name = "Alice" });
        await repo.DeactivateAsync(created.Id);

        var reactivated = await repo.ReactivateAsync(created.Id);

        Assert.NotNull(reactivated);
        Assert.True(reactivated!.IsActive);
    }

    [Fact]
    public async Task ReactivateAsync_ShouldReturnNull_WhenAlreadyActive()
    {
        using var context = CreateInMemoryContext();
        var repo = new TeamMemberRepository(context);
        var created = await repo.AddAsync(new TeamMember { Name = "Alice" });

        var result = await repo.ReactivateAsync(created.Id);

        Assert.Null(result);
    }
}

public class BacklogRepositoryTests
{
    private WeeklyPlannerDbContext CreateInMemoryContext()
    {
        var options = new DbContextOptionsBuilder<WeeklyPlannerDbContext>()
            .UseInMemoryDatabase(databaseName: Guid.NewGuid().ToString())
            .Options;
        return new WeeklyPlannerDbContext(options);
    }

    // --- 8. Create -----------------------------------------------------------

    [Fact]
    public async Task AddAsync_ShouldReturnItemWithGeneratedId()
    {
        using var context = CreateInMemoryContext();
        var repo = new BacklogRepository(context);
        var item = new BacklogItem { Title = "Build login", Category = BacklogItemCategory.Feature, EstimatedHours = 3 };

        var result = await repo.AddAsync(item);

        Assert.NotEqual(Guid.Empty, result.Id);
        Assert.Equal("Build login", result.Title);
        Assert.Equal(BacklogItemStatus.NotStarted, result.Status);
        Assert.False(result.IsArchived);
    }

    // --- 9. Get Filtered -----------------------------------------------------

    [Fact]
    public async Task GetFilteredAsync_NoFilters_ShouldReturnAllNonArchived()
    {
        using var context = CreateInMemoryContext();
        var repo = new BacklogRepository(context);
        await repo.AddAsync(new BacklogItem { Title = "A", Category = BacklogItemCategory.Feature, EstimatedHours = 1 });
        await repo.AddAsync(new BacklogItem { Title = "B", Category = BacklogItemCategory.Bug, EstimatedHours = 2 });
        var archived = await repo.AddAsync(new BacklogItem { Title = "C", Category = BacklogItemCategory.Other, EstimatedHours = 1 });
        await repo.ArchiveAsync(archived.Id);

        var results = await repo.GetFilteredAsync(null, null, null);

        Assert.Equal(2, results.Count());
    }

    [Fact]
    public async Task GetFilteredAsync_ByCategory_ShouldReturnMatchingItems()
    {
        using var context = CreateInMemoryContext();
        var repo = new BacklogRepository(context);
        await repo.AddAsync(new BacklogItem { Title = "Feature task", Category = BacklogItemCategory.Feature, EstimatedHours = 2 });
        await repo.AddAsync(new BacklogItem { Title = "Bug fix", Category = BacklogItemCategory.Bug, EstimatedHours = 1 });

        var results = await repo.GetFilteredAsync(BacklogItemCategory.Feature, null, null);

        Assert.Single(results);
        Assert.Equal("Feature task", results.First().Title);
    }

    [Fact]
    public async Task GetFilteredAsync_ByStatus_ShouldReturnMatchingItems()
    {
        using var context = CreateInMemoryContext();
        var repo = new BacklogRepository(context);
        var item1 = await repo.AddAsync(new BacklogItem { Title = "A", Category = BacklogItemCategory.Feature, EstimatedHours = 1 });
        await repo.AddAsync(new BacklogItem { Title = "B", Category = BacklogItemCategory.Bug, EstimatedHours = 1 });

        // Update item1 to InProgress
        await repo.UpdateAsync(item1.Id, item1.Title, null, item1.Category, BacklogItemStatus.InProgress, item1.EstimatedHours);

        var results = await repo.GetFilteredAsync(null, BacklogItemStatus.InProgress, null);

        Assert.Single(results);
        Assert.Equal("A", results.First().Title);
    }

    [Fact]
    public async Task GetFilteredAsync_BySearch_ShouldReturnMatchingItems()
    {
        using var context = CreateInMemoryContext();
        var repo = new BacklogRepository(context);
        await repo.AddAsync(new BacklogItem { Title = "Add login page", Category = BacklogItemCategory.Feature, EstimatedHours = 2 });
        await repo.AddAsync(new BacklogItem { Title = "Fix null pointer", Category = BacklogItemCategory.Bug, EstimatedHours = 1 });

        var results = await repo.GetFilteredAsync(null, null, "login");

        Assert.Single(results);
        Assert.Contains("login", results.First().Title.ToLower());
    }

    // --- 10. Get By Id -------------------------------------------------------

    [Fact]
    public async Task GetByIdAsync_ShouldReturnCorrectItem()
    {
        using var context = CreateInMemoryContext();
        var repo = new BacklogRepository(context);
        var created = await repo.AddAsync(new BacklogItem { Title = "Fix bug", Category = BacklogItemCategory.Bug, EstimatedHours = 1.5m });

        var found = await repo.GetByIdAsync(created.Id);

        Assert.NotNull(found);
        Assert.Equal("Fix bug", found!.Title);
    }

    // --- 11. Update ----------------------------------------------------------

    [Fact]
    public async Task UpdateAsync_ShouldUpdateAllFields()
    {
        using var context = CreateInMemoryContext();
        var repo = new BacklogRepository(context);
        var created = await repo.AddAsync(new BacklogItem { Title = "Old title", Category = BacklogItemCategory.Feature, EstimatedHours = 2 });

        var updated = await repo.UpdateAsync(created.Id, "New title", "desc", BacklogItemCategory.Bug, BacklogItemStatus.InProgress, 5);

        Assert.NotNull(updated);
        Assert.Equal("New title", updated!.Title);
        Assert.Equal(BacklogItemCategory.Bug, updated.Category);
        Assert.Equal(BacklogItemStatus.InProgress, updated.Status);
        Assert.Equal(5, updated.EstimatedHours);
    }

    [Fact]
    public async Task UpdateAsync_ShouldReturnNull_WhenArchived()
    {
        using var context = CreateInMemoryContext();
        var repo = new BacklogRepository(context);
        var created = await repo.AddAsync(new BacklogItem { Title = "Task", Category = BacklogItemCategory.Feature, EstimatedHours = 1 });
        await repo.ArchiveAsync(created.Id);

        var result = await repo.UpdateAsync(created.Id, "New title", null, BacklogItemCategory.Feature, BacklogItemStatus.NotStarted, 1);

        Assert.Null(result);
    }

    // --- 12. Archive ---------------------------------------------------------

    [Fact]
    public async Task ArchiveAsync_ShouldSetIsArchivedTrue()
    {
        using var context = CreateInMemoryContext();
        var repo = new BacklogRepository(context);
        var created = await repo.AddAsync(new BacklogItem { Title = "Task", Category = BacklogItemCategory.Feature, EstimatedHours = 1 });

        var archived = await repo.ArchiveAsync(created.Id);

        Assert.NotNull(archived);
        Assert.True(archived!.IsArchived);
    }

    // --- 13. Delete ----------------------------------------------------------

    [Fact]
    public async Task DeleteAsync_ShouldRemoveItemPermanently()
    {
        using var context = CreateInMemoryContext();
        var repo = new BacklogRepository(context);
        var created = await repo.AddAsync(new BacklogItem { Title = "Task", Category = BacklogItemCategory.Feature, EstimatedHours = 1 });

        var deleted = await repo.DeleteAsync(created.Id);
        var found = await repo.GetByIdAsync(created.Id);

        Assert.True(deleted);
        Assert.Null(found);
    }

    [Fact]
    public async Task DeleteAsync_ShouldReturnFalse_WhenNotFound()
    {
        using var context = CreateInMemoryContext();
        var repo = new BacklogRepository(context);

        var deleted = await repo.DeleteAsync(Guid.NewGuid());

        Assert.False(deleted);
    }
}

public class AssignmentRepositoryTests
{
    private WeeklyPlannerDbContext CreateInMemoryContext()
    {
        var options = new DbContextOptionsBuilder<WeeklyPlannerDbContext>()
            .UseInMemoryDatabase(databaseName: Guid.NewGuid().ToString())
            .Options;
        return new WeeklyPlannerDbContext(options);
    }

    // Shared helper — creates a CycleMember in a Planning-state cycle
    private async Task<(CycleMember CycleMember, BacklogItem BacklogItem)> SetupPlanningCycleAsync(
        WeeklyPlannerDbContext context,
        decimal featurePercent = 100, decimal bugPercent = 0,
        decimal techDebt = 0, decimal research = 0, decimal other = 0)
    {
        var member = new TeamMember { Id = Guid.NewGuid(), Name = "Alice", IsActive = true, CreatedAt = DateTime.UtcNow };
        context.TeamMembers.Add(member);

        var cycle = new PlanningCycle
        {
            Id = Guid.NewGuid(),
            WeekStartDate = DateTime.UtcNow,
            Status = CycleStatus.Planning,
            CreatedAt = DateTime.UtcNow
        };
        context.PlanningCycles.Add(cycle);

        var cycleMember = new CycleMember
        {
            Id = Guid.NewGuid(),
            CycleId = cycle.Id,
            TeamMemberId = member.Id,
            CapacityHours = 30,
            FeaturePercent = featurePercent,
            BugPercent = bugPercent,
            TechDebtPercent = techDebt,
            ResearchPercent = research,
            OtherPercent = other
        };
        context.CycleMembers.Add(cycleMember);

        var backlogItem = new BacklogItem
        {
            Id = Guid.NewGuid(),
            Title = "Task A",
            Category = BacklogItemCategory.Feature,
            Status = BacklogItemStatus.NotStarted,
            EstimatedHours = 5,
            IsArchived = false,
            CreatedAt = DateTime.UtcNow
        };
        context.BacklogItems.Add(backlogItem);

        await context.SaveChangesAsync();
        return (cycleMember, backlogItem);
    }

    // --- 21. Claim -----------------------------------------------------------

    [Fact]
    public async Task Claim_ShouldCreateAssignmentAndMemberPlan()
    {
        using var context = CreateInMemoryContext();
        var (cm, item) = await SetupPlanningCycleAsync(context);
        var repo = new AssignmentRepository(context);

        var dto = new ClaimBacklogItemDto { CycleId = cm.CycleId, MemberId = cm.TeamMemberId, BacklogItemId = item.Id, PlannedHours = 2.5m };
        var (assignment, _, error) = await repo.ClaimAsync(dto);

        Assert.Null(error);
        Assert.NotNull(assignment);
        Assert.Equal(2.5m, assignment!.PlannedHours);

        // MemberPlan auto-created
        var plan = await context.MemberPlans.FirstOrDefaultAsync(p => p.CycleMemberId == cm.Id);
        Assert.NotNull(plan);
        Assert.False(plan!.IsReady);
    }

    [Fact]
    public async Task Claim_ShouldFail_WhenHoursNotHalfIncrement()
    {
        using var context = CreateInMemoryContext();
        var (cm, item) = await SetupPlanningCycleAsync(context);
        var repo = new AssignmentRepository(context);

        var dto = new ClaimBacklogItemDto { CycleId = cm.CycleId, MemberId = cm.TeamMemberId, BacklogItemId = item.Id, PlannedHours = 1.3m };
        var (assignment, _, error) = await repo.ClaimAsync(dto);

        Assert.Null(assignment);
        Assert.Contains("0.5", error);
    }

    [Fact]
    public async Task Claim_ShouldFail_WhenExceeds30hCap()
    {
        using var context = CreateInMemoryContext();
        var (cm, item) = await SetupPlanningCycleAsync(context);
        var repo = new AssignmentRepository(context);

        // Claim 28h first
        var dto1 = new ClaimBacklogItemDto { CycleId = cm.CycleId, MemberId = cm.TeamMemberId, BacklogItemId = item.Id, PlannedHours = 28m };
        await repo.ClaimAsync(dto1);

        // Now try to add 3h more (would total 31h)
        var item2 = new BacklogItem { Id = Guid.NewGuid(), Title = "B", Category = BacklogItemCategory.Feature, EstimatedHours = 3, CreatedAt = DateTime.UtcNow };
        context.BacklogItems.Add(item2);
        await context.SaveChangesAsync();

        var dto2 = new ClaimBacklogItemDto { CycleId = cm.CycleId, MemberId = cm.TeamMemberId, BacklogItemId = item2.Id, PlannedHours = 3m };
        var (assignment, _, error) = await repo.ClaimAsync(dto2);

        Assert.Null(assignment);
        Assert.Contains("capacity", error);
    }

    [Fact]
    public async Task Claim_ShouldFail_WhenExceedsCategoryBudget()
    {
        using var context = CreateInMemoryContext();
        // Feature budget = 50% of 30h = 15h
        var (cm, item) = await SetupPlanningCycleAsync(context, featurePercent: 50, bugPercent: 50);
        var repo = new AssignmentRepository(context);

        // Claim 14h Feature first
        var dto1 = new ClaimBacklogItemDto { CycleId = cm.CycleId, MemberId = cm.TeamMemberId, BacklogItemId = item.Id, PlannedHours = 14m };
        await repo.ClaimAsync(dto1);

        // Try to claim 2h more Feature (total 16h > 15h budget)
        var item2 = new BacklogItem { Id = Guid.NewGuid(), Title = "B", Category = BacklogItemCategory.Feature, EstimatedHours = 2, CreatedAt = DateTime.UtcNow };
        context.BacklogItems.Add(item2);
        await context.SaveChangesAsync();

        var dto2 = new ClaimBacklogItemDto { CycleId = cm.CycleId, MemberId = cm.TeamMemberId, BacklogItemId = item2.Id, PlannedHours = 2m };
        var (assignment, _, error) = await repo.ClaimAsync(dto2);

        Assert.Null(assignment);
        Assert.Contains("budget", error);
    }

    [Fact]
    public async Task Claim_ShouldFail_WhenDuplicateItem()
    {
        using var context = CreateInMemoryContext();
        var (cm, item) = await SetupPlanningCycleAsync(context);
        var repo = new AssignmentRepository(context);

        var dto = new ClaimBacklogItemDto { CycleId = cm.CycleId, MemberId = cm.TeamMemberId, BacklogItemId = item.Id, PlannedHours = 2m };
        await repo.ClaimAsync(dto);             // First claim — success
        var (again, _, error) = await repo.ClaimAsync(dto); // Duplicate

        Assert.Null(again);
        Assert.Contains("already claimed", error);
    }

    // --- 22. Update Hours ----------------------------------------------------

    [Fact]
    public async Task UpdateHours_ShouldUpdate_WhenValid()
    {
        using var context = CreateInMemoryContext();
        var (cm, item) = await SetupPlanningCycleAsync(context);
        var repo = new AssignmentRepository(context);

        var (created, _, _) = await repo.ClaimAsync(new ClaimBacklogItemDto { CycleId = cm.CycleId, MemberId = cm.TeamMemberId, BacklogItemId = item.Id, PlannedHours = 2m });
        var (updated, error) = await repo.UpdateHoursAsync(created!.Id, 4.5m);

        Assert.Null(error);
        Assert.Equal(4.5m, updated!.PlannedHours);
    }

    [Fact]
    public async Task UpdateHours_ShouldFail_WhenExceedsRemaining()
    {
        using var context = CreateInMemoryContext();
        var (cm, item) = await SetupPlanningCycleAsync(context);
        var repo = new AssignmentRepository(context);

        var (created, _, _) = await repo.ClaimAsync(new ClaimBacklogItemDto { CycleId = cm.CycleId, MemberId = cm.TeamMemberId, BacklogItemId = item.Id, PlannedHours = 2m });
        var (updated, error) = await repo.UpdateHoursAsync(created!.Id, 31m); // 31 > 30 cap

        Assert.Null(updated);
        Assert.Contains("capacity", error);
    }

    // --- 23. Remove ----------------------------------------------------------

    [Fact]
    public async Task Remove_ShouldDeleteAssignment_AndResetReadyState()
    {
        using var context = CreateInMemoryContext();
        var (cm, item) = await SetupPlanningCycleAsync(context);
        var repo = new AssignmentRepository(context);

        var (created, _, _) = await repo.ClaimAsync(new ClaimBacklogItemDto { CycleId = cm.CycleId, MemberId = cm.TeamMemberId, BacklogItemId = item.Id, PlannedHours = 3m });
        await repo.MarkReadyAsync(cm.Id); // Mark ready first

        var (success, error) = await repo.RemoveAsync(created!.Id);
        var plan = await context.MemberPlans.FirstOrDefaultAsync(p => p.CycleMemberId == cm.Id);

        Assert.True(success);
        Assert.Null(error);
        Assert.False(plan!.IsReady); // Reset to not-ready
    }

    // --- 24. Mark Ready ------------------------------------------------------

    [Fact]
    public async Task MarkReady_ShouldSetIsReadyTrue()
    {
        using var context = CreateInMemoryContext();
        var (cm, item) = await SetupPlanningCycleAsync(context);
        var repo = new AssignmentRepository(context);

        await repo.ClaimAsync(new ClaimBacklogItemDto { CycleId = cm.CycleId, MemberId = cm.TeamMemberId, BacklogItemId = item.Id, PlannedHours = 4m });
        var (plan, error) = await repo.MarkReadyAsync(cm.Id);

        Assert.Null(error);
        Assert.NotNull(plan);
        Assert.True(plan!.IsReady);
        Assert.NotNull(plan.MarkedReadyAt);
    }
}

public class ProgressRepositoryTests
{
    private WeeklyPlannerDbContext CreateInMemoryContext()
    {
        var options = new DbContextOptionsBuilder<WeeklyPlannerDbContext>()
            .UseInMemoryDatabase(databaseName: Guid.NewGuid().ToString())
            .Options;
        return new WeeklyPlannerDbContext(options);
    }

    // Creates a full setup: Planning cycle ? CycleMember ? TaskAssignment with BacklogItem
    private async Task<TaskAssignment> SetupAssignmentAsync(
        WeeklyPlannerDbContext context,
        BacklogItemStatus initialStatus = BacklogItemStatus.NotStarted)
    {
        var member = new TeamMember { Id = Guid.NewGuid(), Name = "Alice", IsActive = true, CreatedAt = DateTime.UtcNow };
        context.TeamMembers.Add(member);

        var cycle = new PlanningCycle { Id = Guid.NewGuid(), WeekStartDate = DateTime.UtcNow, Status = CycleStatus.Planning, CreatedAt = DateTime.UtcNow };
        context.PlanningCycles.Add(cycle);

        var cm = new CycleMember { Id = Guid.NewGuid(), CycleId = cycle.Id, TeamMemberId = member.Id, CapacityHours = 30, FeaturePercent = 100 };
        context.CycleMembers.Add(cm);

        var item = new BacklogItem { Id = Guid.NewGuid(), Title = "Task", Category = BacklogItemCategory.Feature, Status = initialStatus, EstimatedHours = 4, CreatedAt = DateTime.UtcNow };
        context.BacklogItems.Add(item);

        var assignment = new TaskAssignment { Id = Guid.NewGuid(), CycleMemberId = cm.Id, BacklogItemId = item.Id, PlannedHours = 4, CreatedAt = DateTime.UtcNow };
        context.TaskAssignments.Add(assignment);

        await context.SaveChangesAsync();
        return assignment;
    }

    // --- 25. Update Progress -------------------------------------------------

    [Fact]
    public async Task UpdateProgress_ShouldSaveHistoryEntry_AndUpdateStatus()
    {
        using var context = CreateInMemoryContext();
        var assignment = await SetupAssignmentAsync(context);
        var repo = new ProgressRepository(context);

        var dto = new UpdateProgressDto { TaskAssignmentId = assignment.Id, NewStatus = BacklogItemStatus.InProgress, Note = "Starting now" };
        var (entry, error) = await repo.UpdateProgressAsync(dto);

        Assert.Null(error);
        Assert.NotNull(entry);
        Assert.Equal(BacklogItemStatus.NotStarted, entry!.FromStatus);
        Assert.Equal(BacklogItemStatus.InProgress, entry.ToStatus);
        Assert.Equal("Starting now", entry.Note);

        // BacklogItem.Status should be updated
        var updatedItem = await context.BacklogItems.FindAsync(assignment.BacklogItemId);
        Assert.Equal(BacklogItemStatus.InProgress, updatedItem!.Status);
    }

    [Fact]
    public async Task UpdateProgress_ShouldFail_WhenNotStartedToCompleted()
    {
        using var context = CreateInMemoryContext();
        var assignment = await SetupAssignmentAsync(context, BacklogItemStatus.NotStarted);
        var repo = new ProgressRepository(context);

        var dto = new UpdateProgressDto { TaskAssignmentId = assignment.Id, NewStatus = BacklogItemStatus.Completed };
        var (entry, error) = await repo.UpdateProgressAsync(dto);

        Assert.Null(entry);
        Assert.Contains("Invalid status transition", error);
        Assert.Contains("NotStarted", error);
    }

    [Fact]
    public async Task UpdateProgress_ShouldFail_WhenCompletedToBlocked()
    {
        using var context = CreateInMemoryContext();
        var assignment = await SetupAssignmentAsync(context, BacklogItemStatus.Completed);
        var repo = new ProgressRepository(context);

        var dto = new UpdateProgressDto { TaskAssignmentId = assignment.Id, NewStatus = BacklogItemStatus.Blocked };
        var (entry, error) = await repo.UpdateProgressAsync(dto);

        Assert.Null(entry);
        Assert.Contains("Invalid status transition", error);
    }

    [Fact]
    public async Task UpdateProgress_ShouldFail_WhenSameStatus()
    {
        using var context = CreateInMemoryContext();
        var assignment = await SetupAssignmentAsync(context, BacklogItemStatus.InProgress);
        var repo = new ProgressRepository(context);

        var dto = new UpdateProgressDto { TaskAssignmentId = assignment.Id, NewStatus = BacklogItemStatus.InProgress };
        var (entry, error) = await repo.UpdateProgressAsync(dto);

        Assert.Null(entry);
        Assert.Contains("already in", error);
    }

    [Theory]
    [InlineData(BacklogItemStatus.NotStarted, BacklogItemStatus.InProgress)]
    [InlineData(BacklogItemStatus.NotStarted, BacklogItemStatus.Blocked)]
    [InlineData(BacklogItemStatus.InProgress, BacklogItemStatus.Completed)]
    [InlineData(BacklogItemStatus.InProgress, BacklogItemStatus.Blocked)]
    [InlineData(BacklogItemStatus.InProgress, BacklogItemStatus.NotStarted)]
    [InlineData(BacklogItemStatus.Blocked, BacklogItemStatus.InProgress)]
    [InlineData(BacklogItemStatus.Completed, BacklogItemStatus.InProgress)]
    public async Task UpdateProgress_ShouldSucceed_AllValidTransitions(
        BacklogItemStatus from, BacklogItemStatus to)
    {
        using var context = CreateInMemoryContext();
        var assignment = await SetupAssignmentAsync(context, from);
        var repo = new ProgressRepository(context);

        var dto = new UpdateProgressDto { TaskAssignmentId = assignment.Id, NewStatus = to };
        var (entry, error) = await repo.UpdateProgressAsync(dto);

        Assert.Null(error);
        Assert.NotNull(entry);
        Assert.Equal(from, entry!.FromStatus);
        Assert.Equal(to, entry.ToStatus);
    }

    // --- 26. Get History -----------------------------------------------------

    [Fact]
    public async Task GetHistory_ShouldReturnEntriesNewestFirst()
    {
        using var context = CreateInMemoryContext();
        var assignment = await SetupAssignmentAsync(context);
        var repo = new ProgressRepository(context);

        await repo.UpdateProgressAsync(new UpdateProgressDto { TaskAssignmentId = assignment.Id, NewStatus = BacklogItemStatus.InProgress });
        await repo.UpdateProgressAsync(new UpdateProgressDto { TaskAssignmentId = assignment.Id, NewStatus = BacklogItemStatus.Blocked });

        var history = (await repo.GetHistoryAsync(assignment.Id)).ToList();

        Assert.Equal(2, history.Count);
        Assert.Equal(BacklogItemStatus.Blocked, history[0].ToStatus);   // newest first
        Assert.Equal(BacklogItemStatus.InProgress, history[1].ToStatus);
    }

    [Fact]
    public async Task GetHistory_ShouldReturnEmpty_WhenNoUpdates()
    {
        using var context = CreateInMemoryContext();
        var assignment = await SetupAssignmentAsync(context);
        var repo = new ProgressRepository(context);

        var history = await repo.GetHistoryAsync(assignment.Id);

        Assert.Empty(history);
    }

    // --- 27. Get My Progress -------------------------------------------------

    [Fact]
    public async Task GetMyProgress_ShouldReturnAllAssignmentsForCycleMember()
    {
        using var context = CreateInMemoryContext();
        var assignment = await SetupAssignmentAsync(context);
        var repo = new ProgressRepository(context);

        // Add a 2nd item for the same member
        var item2 = new BacklogItem { Id = Guid.NewGuid(), Title = "Task 2", Category = BacklogItemCategory.Bug, Status = BacklogItemStatus.NotStarted, EstimatedHours = 2, CreatedAt = DateTime.UtcNow };
        context.BacklogItems.Add(item2);
        var assign2 = new TaskAssignment { Id = Guid.NewGuid(), CycleMemberId = assignment.CycleMemberId, BacklogItemId = item2.Id, PlannedHours = 2, CreatedAt = DateTime.UtcNow };
        context.TaskAssignments.Add(assign2);
        await context.SaveChangesAsync();

        var results = await repo.GetMyProgressAsync(assignment.CycleMemberId);

        Assert.Equal(2, results.Count());
    }
}

public class DashboardServiceTests
{
    private WeeklyPlannerDbContext CreateInMemoryContext()
    {
        var options = new DbContextOptionsBuilder<WeeklyPlannerDbContext>()
            .UseInMemoryDatabase(databaseName: Guid.NewGuid().ToString())
            .Options;
        return new WeeklyPlannerDbContext(options);
    }

    // Builds a full cycle: 2 members, 3 tasks with mixed statuses
    private async Task<(PlanningCycle Cycle, CycleMember Cm1, CycleMember Cm2)> BuildFullCycleAsync(
        WeeklyPlannerDbContext context)
    {
        var member1 = new TeamMember { Id = Guid.NewGuid(), Name = "Alice", IsActive = true, CreatedAt = DateTime.UtcNow };
        var member2 = new TeamMember { Id = Guid.NewGuid(), Name = "Bob", IsActive = true, CreatedAt = DateTime.UtcNow };
        context.TeamMembers.AddRange(member1, member2);

        var cycle = new PlanningCycle { Id = Guid.NewGuid(), WeekStartDate = DateTime.UtcNow, Status = CycleStatus.Frozen, CreatedAt = DateTime.UtcNow };
        context.PlanningCycles.Add(cycle);

        // Alice: 60% Feature, 40% Bug
        var cm1 = new CycleMember { Id = Guid.NewGuid(), CycleId = cycle.Id, TeamMemberId = member1.Id, CapacityHours = 30, FeaturePercent = 60, BugPercent = 40 };
        // Bob: 100% Feature
        var cm2 = new CycleMember { Id = Guid.NewGuid(), CycleId = cycle.Id, TeamMemberId = member2.Id, CapacityHours = 30, FeaturePercent = 100 };
        context.CycleMembers.AddRange(cm1, cm2);

        // Backlog items
        var item1 = new BacklogItem { Id = Guid.NewGuid(), Title = "Feature A", Category = BacklogItemCategory.Feature, Status = BacklogItemStatus.Completed, EstimatedHours = 8, CreatedAt = DateTime.UtcNow };
        var item2 = new BacklogItem { Id = Guid.NewGuid(), Title = "Bug Fix", Category = BacklogItemCategory.Bug, Status = BacklogItemStatus.InProgress, EstimatedHours = 4, CreatedAt = DateTime.UtcNow };
        var item3 = new BacklogItem { Id = Guid.NewGuid(), Title = "Feature B", Category = BacklogItemCategory.Feature, Status = BacklogItemStatus.Blocked, EstimatedHours = 6, CreatedAt = DateTime.UtcNow };
        context.BacklogItems.AddRange(item1, item2, item3);

        // Alice claims Feature A (8h, Completed) and Bug Fix (4h, InProgress)
        var a1 = new TaskAssignment { Id = Guid.NewGuid(), CycleMemberId = cm1.Id, BacklogItemId = item1.Id, PlannedHours = 8, CreatedAt = DateTime.UtcNow };
        var a2 = new TaskAssignment { Id = Guid.NewGuid(), CycleMemberId = cm1.Id, BacklogItemId = item2.Id, PlannedHours = 4, CreatedAt = DateTime.UtcNow };
        // Bob claims Feature B (6h, Blocked)
        var a3 = new TaskAssignment { Id = Guid.NewGuid(), CycleMemberId = cm2.Id, BacklogItemId = item3.Id, PlannedHours = 6, CreatedAt = DateTime.UtcNow };
        context.TaskAssignments.AddRange(a1, a2, a3);

        // Alice's plan is ready
        context.MemberPlans.Add(new MemberPlan { Id = Guid.NewGuid(), CycleMemberId = cm1.Id, IsReady = true });

        await context.SaveChangesAsync();
        return (cycle, cm1, cm2);
    }

    [Fact]
    public async Task GetSummary_ShouldReturnNull_WhenCycleNotFound()
    {
        using var context = CreateInMemoryContext();
        var service = new DashboardService(context);

        var result = await service.GetSummaryAsync(Guid.NewGuid());

        Assert.Null(result);
    }

    [Fact]
    public async Task GetSummary_ShouldReturn_CorrectTotalCapacity()
    {
        using var context = CreateInMemoryContext();
        var (cycle, _, _) = await BuildFullCycleAsync(context);
        var service = new DashboardService(context);

        var result = await service.GetSummaryAsync(cycle.Id);

        Assert.NotNull(result);
        Assert.Equal(60m, result!.TotalCapacity);   // Alice 30 + Bob 30
        Assert.Equal(18m, result.TotalPlannedHours); // 8 + 4 + 6
    }

    [Fact]
    public async Task GetSummary_ShouldReturn_CorrectTaskCounts()
    {
        using var context = CreateInMemoryContext();
        var (cycle, _, _) = await BuildFullCycleAsync(context);
        var service = new DashboardService(context);

        var result = await service.GetSummaryAsync(cycle.Id);

        Assert.NotNull(result);
        Assert.Equal(1, result!.TasksDone);       // Feature A
        Assert.Equal(1, result.TasksInProgress);  // Bug Fix
        Assert.Equal(1, result.TasksBlocked);     // Feature B
        Assert.Equal(0, result.TasksNotStarted);
        Assert.Equal(3, result.TotalTasks);
    }

    [Fact]
    public async Task GetSummary_ShouldReturn_CorrectCompletedHours()
    {
        using var context = CreateInMemoryContext();
        var (cycle, _, _) = await BuildFullCycleAsync(context);
        var service = new DashboardService(context);

        var result = await service.GetSummaryAsync(cycle.Id);

        Assert.NotNull(result);
        Assert.Equal(8m, result!.TotalCompletedHours); // Only Feature A (8h) is Completed
    }

    [Fact]
    public async Task GetSummary_ShouldReturn_CorrectCategoryBreakdown()
    {
        using var context = CreateInMemoryContext();
        var (cycle, _, _) = await BuildFullCycleAsync(context);
        var service = new DashboardService(context);

        var result = await service.GetSummaryAsync(cycle.Id);

        Assert.NotNull(result);
        // Feature: Alice (60%×30=18h) + Bob (100%×30=30h) = 48h budget
        var featureCat = result!.CategoryBreakdown.First(c => c.Category == BacklogItemCategory.Feature);
        Assert.Equal(48m, featureCat.BudgetHours);
        Assert.Equal(14m, featureCat.PlannedHours);     // Feature A (8) + Feature B (6)
        Assert.Equal(8m, featureCat.CompletedHours);    // Only Feature A completed
        Assert.Equal(2, featureCat.TaskCount);

        // Bug: Alice (40%×30=12h) + Bob (0) = 12h budget
        var bugCat = result.CategoryBreakdown.First(c => c.Category == BacklogItemCategory.Bug);
        Assert.Equal(12m, bugCat.BudgetHours);
        Assert.Equal(4m, bugCat.PlannedHours);
        Assert.Equal(0m, bugCat.CompletedHours);
    }

    [Fact]
    public async Task GetSummary_ShouldReturn_CorrectMemberBreakdown()
    {
        using var context = CreateInMemoryContext();
        var (cycle, _, _) = await BuildFullCycleAsync(context);
        var service = new DashboardService(context);

        var result = await service.GetSummaryAsync(cycle.Id);

        Assert.NotNull(result);
        Assert.Equal(2, result!.MemberBreakdown.Count);

        var alice = result.MemberBreakdown.First(m => m.MemberName == "Alice");
        Assert.Equal(12m, alice.PlannedHours);     // 8 + 4
        Assert.Equal(8m, alice.CompletedHours);    // Feature A only
        Assert.Equal(1, alice.TasksDone);
        Assert.Equal(1, alice.TasksInProgress);
        Assert.True(alice.PlanReady);

        var bob = result.MemberBreakdown.First(m => m.MemberName == "Bob");
        Assert.Equal(6m, bob.PlannedHours);
        Assert.Equal(0m, bob.CompletedHours);
        Assert.Equal(1, bob.TasksBlocked);
        Assert.False(bob.PlanReady);
    }
}
