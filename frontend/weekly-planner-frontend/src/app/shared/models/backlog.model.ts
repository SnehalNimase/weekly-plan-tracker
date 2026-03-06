export interface BacklogItem {
  id: string;
  title: string;
  description?: string;
  category: string;
  estimatedHours: number;
  isArchived: boolean;
  createdAt: string;
}

export interface CreateBacklogItemDto {
  title: string;
  description?: string;
  category: string;
  estimatedHours: number;
}

export interface UpdateBacklogItemDto {
  title?: string;
  description?: string;
  category?: string;
  estimatedHours?: number;
}
