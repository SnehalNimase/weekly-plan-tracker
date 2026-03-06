import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, tap } from 'rxjs';
import {
  Cycle,
  StartCycleDto,
  CycleSetupDto,
} from '../../shared/models/cycle.model';

@Injectable({ providedIn: 'root' })
export class CycleService {
  private readonly base = '/api/cycles';

  private readonly _activeCycle = new BehaviorSubject<Cycle | null>(null);
  readonly activeCycle$ = this._activeCycle.asObservable();

  constructor(private http: HttpClient) {}

  loadActiveCycle(): Observable<Cycle> {
    return this.http.get<Cycle>(`${this.base}/active`).pipe(
      tap((cycle) => this._activeCycle.next(cycle))
    );
  }

  getActiveCycleSnapshot(): Cycle | null {
    return this._activeCycle.getValue();
  }

  startCycle(dto: StartCycleDto): Observable<Cycle> {
    return this.http.post<Cycle>(`${this.base}/start`, dto).pipe(
      tap((cycle) => this._activeCycle.next(cycle))
    );
  }

  setupCycle(id: string, dto: CycleSetupDto): Observable<Cycle> {
    return this.http.put<Cycle>(`${this.base}/${id}/setup`, dto).pipe(
      tap((cycle) => this._activeCycle.next(cycle))
    );
  }

  openCycle(id: string): Observable<Cycle> {
    return this.http.put<Cycle>(`${this.base}/${id}/open`, {}).pipe(
      tap((cycle) => this._activeCycle.next(cycle))
    );
  }

  freezeCycle(id: string): Observable<Cycle> {
    return this.http.put<Cycle>(`${this.base}/${id}/freeze`, {}).pipe(
      tap((cycle) => this._activeCycle.next(cycle))
    );
  }

  completeCycle(id: string): Observable<Cycle> {
    return this.http.put<Cycle>(`${this.base}/${id}/complete`, {}).pipe(
      tap((cycle) => this._activeCycle.next(cycle))
    );
  }

  deleteCycle(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`).pipe(
      tap(() => this._activeCycle.next(null))
    );
  }

  getCycleHistory(): Observable<Cycle[]> {
    return this.http.get<Cycle[]>(`${this.base}/history`);
  }
}
