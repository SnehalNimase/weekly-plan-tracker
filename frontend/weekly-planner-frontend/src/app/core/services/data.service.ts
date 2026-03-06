import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class DataService {
  constructor(private http: HttpClient) {}

  /**
   * Fetch the full JSON backup and trigger a browser download.
   * Uses fetch() directly so we can handle the blob correctly even
   * though the apiInterceptor already sets the base URL.
   */
  downloadBackup(): Observable<Blob> {
    return this.http.get('/api/export', { responseType: 'blob' });
  }

  /**
   * Send a backup JSON string to the backend for import.
   * The body is the raw JSON text; Content-Type is set to application/json.
   */
  importBackup(jsonText: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>('/api/import', JSON.parse(jsonText));
  }

  /** Wipe + populate with demo team members and backlog items. */
  seedData(): Observable<{ message: string; teamMembers: number; backlogItems: number }> {
    return this.http.post<{ message: string; teamMembers: number; backlogItems: number }>('/api/seed', {});
  }

  /** Delete all records from all tables. */
  resetApp(): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>('/api/reset');
  }
}
