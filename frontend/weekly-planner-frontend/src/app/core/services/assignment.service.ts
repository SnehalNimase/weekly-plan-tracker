import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  Assignment,
  CreateAssignmentDto,
  UpdateAssignmentDto,
} from '../../shared/models/assignment.model';

export interface MemberPlanStatus {
  id: string;
  cycleMemberId: string;
  isReady: boolean;
  markedReadyAt: string | null;
}

@Injectable({ providedIn: 'root' })
export class AssignmentService {
  private readonly base = '/api/assignments';

  constructor(private http: HttpClient) {}

  createAssignment(dto: CreateAssignmentDto): Observable<Assignment> {
    return this.http.post<Assignment>(this.base, dto);
  }

  updateAssignment(id: string, dto: UpdateAssignmentDto): Observable<Assignment> {
    return this.http.put<Assignment>(`${this.base}/${id}`, dto);
  }

  deleteAssignment(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }

  /** Get all assignments for a specific member in a cycle */
  getMemberAssignments(cycleId: string, memberId: string): Observable<Assignment[]> {
    return this.http.get<Assignment[]>(
      `/api/cycles/${cycleId}/members/${memberId}/assignments`
    );
  }

  /** Get ALL assignments across all members in a cycle (for category claimed totals) */
  getAllCycleAssignments(cycleId: string): Observable<Assignment[]> {
    return this.http.get<Assignment[]>(`/api/cycles/${cycleId}/assignments`);
  }

  /** Get this member's plan status (isReady flag) */
  getMemberPlanStatus(cycleId: string, memberId: string): Observable<MemberPlanStatus> {
    return this.http.get<MemberPlanStatus>(
      `/api/cycles/${cycleId}/members/${memberId}/plan`
    );
  }

  /** Mark this member's plan as ready — sends cycleId+memberId, backend resolves CycleMember */
  markMemberPlanReady(cycleId: string, memberId: string): Observable<MemberPlanStatus> {
    return this.http.put<MemberPlanStatus>(`/api/member-plans/ready`, { cycleId, memberId });
  }

  /** Update completion percentage for an assignment */
  updateProgress(assignmentId: string, completionPercent: number): Observable<void> {
    return this.http.patch<void>(`${this.base}/${assignmentId}/progress`, {
      completionPercent,
    });
  }
}
