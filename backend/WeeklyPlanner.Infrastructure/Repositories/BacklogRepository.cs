using Microsoft.EntityFrameworkCore;
using WeeklyPlanner.Core.Interfaces;
using WeeklyPlanner.Core.Models;
using WeeklyPlanner.Infrastructure.Data;

namespace WeeklyPlanner.Infrastructure.Repositories;

public class BacklogRepository : IBacklogRepository
{
    private readonly WeeklyPlannerDbContext _context;

    public BacklogRepository(WeeklyPlannerDbContext context)
    {
        _context = context;
    }

    // 8. Create Backlog Item
    public async Task<BacklogItem> AddAsync(BacklogItem item)
    {
        item.Id = Guid.NewGuid();
        item.CreatedAt = DateTime.UtcNow;
        item.IsArchived = false;
        item.Status = BacklogItemStatus.NotStarted;
        _context.BacklogItems.Add(item);
        await _context.SaveChangesAsync();
        return item;
    }

    // 9. Get Backlog (Filters) — pass includeArchived=true to include archived items
    public async Task<IEnumerable<BacklogItem>> GetFilteredAsync(
        BacklogItemCategory? category,
        BacklogItemStatus? status,
        string? search,
        bool includeArchived = false)
    {
        var query = _context.BacklogItems.AsQueryable();

        if (!includeArchived)
            query = query.Where(b => !b.IsArchived);

        if (category.HasValue)
            query = query.Where(b => b.Category == category.Value);

        if (status.HasValue)
            query = query.Where(b => b.Status == status.Value);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var lower = search.ToLower();
            query = query.Where(b =>
                b.Title.ToLower().Contains(lower) ||
                (b.Description != null && b.Description.ToLower().Contains(lower)));
        }

        return await query
            .OrderByDescending(b => b.CreatedAt)
            .ToListAsync();
    }

    // 10. Get By Id
    public async Task<BacklogItem?> GetByIdAsync(Guid id)
    {
        return await _context.BacklogItems.FindAsync(id);
    }

    // 11. Update Backlog Item
    public async Task<BacklogItem?> UpdateAsync(
        Guid id,
        string title,
        string? description,
        BacklogItemCategory category,
        BacklogItemStatus status,
        decimal estimatedHours)
    {
        var item = await _context.BacklogItems.FindAsync(id);
        if (item == null || item.IsArchived) return null;

        item.Title = title;
        item.Description = description;
        item.Category = category;
        item.Status = status;
        item.EstimatedHours = estimatedHours;

        await _context.SaveChangesAsync();
        return item;
    }

    // 12. Archive Backlog Item (soft delete)
    public async Task<BacklogItem?> ArchiveAsync(Guid id)
    {
        var item = await _context.BacklogItems.FindAsync(id);
        if (item == null || item.IsArchived) return null;

        item.IsArchived = true;
        await _context.SaveChangesAsync();
        return item;
    }

    // 13. Delete Backlog Item (hard delete)
    public async Task<bool> DeleteAsync(Guid id)
    {
        var item = await _context.BacklogItems.FindAsync(id);
        if (item == null) return false;

        _context.BacklogItems.Remove(item);
        await _context.SaveChangesAsync();
        return true;
    }
}
