import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  BacklogItem,
  CreateBacklogItemDto,
  UpdateBacklogItemDto,
} from '../../shared/models/backlog.model';

@Injectable({ providedIn: 'root' })
export class BacklogService {
  private readonly base = '/api/backlog';

  constructor(private http: HttpClient) {}

  getItems(): Observable<BacklogItem[]> {
    return this.http.get<BacklogItem[]>(this.base);
  }

  getItem(id: string): Observable<BacklogItem> {
    return this.http.get<BacklogItem>(`${this.base}/${id}`);
  }

  createItem(dto: CreateBacklogItemDto): Observable<BacklogItem> {
    return this.http.post<BacklogItem>(this.base, dto);
  }

  updateItem(id: string, dto: UpdateBacklogItemDto): Observable<BacklogItem> {
    return this.http.put<BacklogItem>(`${this.base}/${id}`, dto);
  }

  deleteItem(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }

  archiveItem(id: string): Observable<BacklogItem> {
    return this.http.put<BacklogItem>(`${this.base}/${id}/archive`, {});
  }
}
