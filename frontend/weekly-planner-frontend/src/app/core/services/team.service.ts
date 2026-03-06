import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  TeamMember,
  CreateTeamMemberDto,
  UpdateTeamMemberDto,
} from '../../shared/models/team-member.model';

@Injectable({ providedIn: 'root' })
export class TeamService {
  private readonly base = '/api/team-members';

  constructor(private http: HttpClient) {}

  getMembers(): Observable<TeamMember[]> {
    return this.http.get<TeamMember[]>(this.base);
  }

  getMember(id: string): Observable<TeamMember> {
    return this.http.get<TeamMember>(`${this.base}/${id}`);
  }

  createMember(dto: CreateTeamMemberDto): Observable<TeamMember> {
    return this.http.post<TeamMember>(this.base, dto);
  }

  updateMember(id: string, dto: UpdateTeamMemberDto): Observable<TeamMember> {
    return this.http.put<TeamMember>(`${this.base}/${id}`, dto);
  }

  makeLead(id: string): Observable<TeamMember> {
    return this.http.put<TeamMember>(`${this.base}/${id}/make-lead`, {});
  }

  deactivateMember(id: string): Observable<TeamMember> {
    return this.http.put<TeamMember>(`${this.base}/${id}/deactivate`, {});
  }

  reactivateMember(id: string): Observable<TeamMember> {
    return this.http.put<TeamMember>(`${this.base}/${id}/reactivate`, {});
  }

  deleteMember(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }
}
