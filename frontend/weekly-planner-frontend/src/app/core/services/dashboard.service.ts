import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface DashboardData {
  cycleId: number;
  totalPlanned: number;
  totalCompleted: number;
  members: MemberSummary[];
  categories: CategorySummary[];
}

export interface MemberSummary {
  memberId: number;
  memberName: string;
  plannedHours: number;
  completedHours: number;
}

export interface CategorySummary {
  categoryName: string;
  percentage: number;
  budgetHours: number;
  spentHours: number;
}

@Injectable({ providedIn: 'root' })
export class DashboardService {
  constructor(private http: HttpClient) {}

  getDashboard(cycleId: string): Observable<DashboardData> {
    return this.http.get<DashboardData>(`/api/cycles/${cycleId}/dashboard`);
  }
}
