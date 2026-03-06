using WeeklyPlanner.Core.Models;

namespace WeeklyPlanner.Core.Interfaces;

public interface IBacklogRepository
{
    Task<BacklogItem> AddAsync(BacklogItem item);
    Task<IEnumerable<BacklogItem>> GetFilteredAsync(
        BacklogItemCategory? category,
        BacklogItemStatus? status,
        string? search,
        bool includeArchived = false);
    Task<BacklogItem?> GetByIdAsync(Guid id);
    Task<BacklogItem?> UpdateAsync(Guid id, string title, string? description,
        BacklogItemCategory category, BacklogItemStatus status, decimal estimatedHours);
    Task<BacklogItem?> ArchiveAsync(Guid id);
    Task<bool> DeleteAsync(Guid id);
}
