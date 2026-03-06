import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

/** Progress of the whole cycle (used by FreezeReview) */
export interface CycleProgress {
  cycleId: number;
  totalPlanned: number;
  totalCompleted: number;
  members: MemberProgress[];
}

/** Per-member summary for FreezeReview */
export interface MemberProgress {
  cycleMemberId: number;
  memberName: string;
  plannedHours: number;
  completedHours: number;
  percentComplete: number;
}

/** Per-task progress entry for a member (used by ProgressComponent) */
export interface MemberAssignmentProgress {
  assignmentId: string;
  backlogItemId: string;
  title: string;
  category: string;
  plannedHours: number;
  completionPercent: number;  // 0–100
}

export interface CategoryProgress {
  category: string;
  budgetHours: number;
  plannedHours: number;
  completedHours: number;
}

@Injectable({ providedIn: 'root' })
export class ProgressService {
  constructor(private http: HttpClient) {}

  /** Whole-cycle progress: all members' planned vs committed hours */
  getCycleProgress(cycleId: string): Observable<CycleProgress> {
    return this.http.get<CycleProgress>(`/api/cycles/${cycleId}/progress`);
  }

  /** Per-task progress for a specific member */
  getMemberProgress(
    cycleId: string,
    memberId: string
  ): Observable<MemberAssignmentProgress[]> {
    return this.http.get<MemberAssignmentProgress[]>(
      `/api/cycles/${cycleId}/members/${memberId}/assignments/progress`
    );
  }

  getCategoryProgress(cycleId: string): Observable<CategoryProgress[]> {
    return this.http.get<CategoryProgress[]>(
      `/api/cycles/${cycleId}/category-progress`
    );
  }
}
