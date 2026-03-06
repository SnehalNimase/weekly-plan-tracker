/**
 * Matches the backend Assignment model.
 * All IDs are Guid strings since the backend uses Guid primary keys.
 */
export interface Assignment {
  id: string;
  cycleMemberId: string;
  backlogItemId: string;
  backlogItemTitle: string;
  category: string;
  plannedHours: number;
  actualHours?: number;
  isCompleted: boolean;
}

export interface CreateAssignmentDto {
  cycleId: string;
  memberId: string;
  backlogItemId: string;
  plannedHours: number;
}

export interface UpdateAssignmentDto {
  plannedHours?: number;
  actualHours?: number;
  isCompleted?: boolean;
}
