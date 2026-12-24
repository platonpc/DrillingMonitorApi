import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Anomaly, BuildResult, Forecast, Measurement, ModelQuality, Well, WellSummary } from '../models';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);

  // Скважины
  getWells(): Observable<Well[]> {
    return this.http.get<Well[]>('/api/wells');
  }

  getWell(id: number): Observable<Well> {
    return this.http.get<Well>(`/api/wells/${id}`);
  }

  createWell(well: Omit<Well, 'id'>): Observable<Well> {
    return this.http.post<Well>('/api/wells', well);
  }

  updateWell(id: number, well: Omit<Well, 'id'>): Observable<void> {
    return this.http.put<void>(`/api/wells/${id}`, well);
  }

  deleteWell(id: number): Observable<void> {
    return this.http.delete<void>(`/api/wells/${id}`);
  }

  // Измерения
  getMeasurements(filters: { wellId?: number | null; rock?: string | null } = {}): Observable<Measurement[]> {
    let params = new HttpParams();
    if (filters.wellId != null) params = params.set('wellId', filters.wellId);
    if (filters.rock) params = params.set('rock', filters.rock);
    return this.http.get<Measurement[]>('/api/measurements', { params });
  }

  getMeasurement(id: number): Observable<Measurement> {
    return this.http.get<Measurement>(`/api/measurements/${id}`);
  }

  createMeasurement(m: Omit<Measurement, 'id'>): Observable<Measurement> {
    return this.http.post<Measurement>('/api/measurements', m);
  }

  updateMeasurement(id: number, m: Omit<Measurement, 'id'>): Observable<void> {
    return this.http.put<void>(`/api/measurements/${id}`, m);
  }

  deleteMeasurement(id: number): Observable<void> {
    return this.http.delete<void>(`/api/measurements/${id}`);
  }

  // Прогнозы
  getForecasts(filters: { wellId?: number | null; model?: string | null; from?: number | null; to?: number | null } = {}): Observable<Forecast[]> {
    let params = new HttpParams();
    if (filters.wellId != null) params = params.set('wellId', filters.wellId);
    if (filters.model) params = params.set('model', filters.model);
    if (filters.from != null) params = params.set('from', filters.from);
    if (filters.to != null) params = params.set('to', filters.to);
    return this.http.get<Forecast[]>('/api/forecasts', { params });
  }

  getModels(): Observable<string[]> {
    return this.http.get<string[]>('/api/forecasts/models');
  }

  getForecast(id: number): Observable<Forecast> {
    return this.http.get<Forecast>(`/api/forecasts/${id}`);
  }

  createForecast(f: Omit<Forecast, 'id'>): Observable<Forecast> {
    return this.http.post<Forecast>('/api/forecasts', f);
  }

  updateForecast(id: number, f: Omit<Forecast, 'id'>): Observable<void> {
    return this.http.put<void>(`/api/forecasts/${id}`, f);
  }

  deleteForecast(id: number): Observable<void> {
    return this.http.delete<void>(`/api/forecasts/${id}`);
  }

  buildNaive(wellId: number, model = 'Naive', replace = true): Observable<BuildResult> {
    const params = new HttpParams().set('wellId', wellId).set('model', model).set('replace', replace);
    return this.http.post<BuildResult>('/api/forecasts/build', null, { params });
  }

  // Отчёты
  getAnomalies(model: string, torqueThreshold = 0.5, pressureThreshold = 3): Observable<Anomaly[]> {
    const params = new HttpParams().set('model', model).set('torqueThreshold', torqueThreshold).set('pressureThreshold', pressureThreshold);
    return this.http.get<Anomaly[]>('/api/reports/anomalies', { params });
  }

  getWellSummary(id: number, model: string): Observable<WellSummary> {
    const params = new HttpParams().set('model', model);
    return this.http.get<WellSummary>(`/api/reports/wells/${id}/summary`, { params });
  }

  getModelsQuality(from: number, to: number): Observable<ModelQuality[]> {
    const params = new HttpParams().set('from', from).set('to', to);
    return this.http.get<ModelQuality[]>('/api/reports/models/quality', { params });
  }
}

export function apiError(err: any): string {
  const body = err?.error;
  if (Array.isArray(body)) return body.join('; ');
  if (typeof body === 'string' && body) return body.replace(/^"|"$/g, '');
  if (body?.message) return body.message;
  if (err?.status === 401) return 'Неверный логин или пароль';
  if (err?.status === 403) return 'Недостаточно прав (нужна роль admin)';
  if (err?.status === 0) return 'Сервер недоступен (http://localhost:5000)';
  return `Ошибка ${err?.status ?? ''}`.trim();
}
