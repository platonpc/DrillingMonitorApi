import { Component, computed, inject, signal } from '@angular/core';
import { forkJoin } from 'rxjs';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ApiService, apiError } from '../../services/api.service';
import { Well } from '../../models';
import { MATERIAL_IMPORTS } from '../../material';

interface ChartData {
  factPoints: string;
  forecastPoints: string;
  yTicks: { y: number; label: string }[];
  xTicks: { x: number; label: string }[];
}

function buildChart(depths: number[], fact: number[], forecast: number[], decimals: number): ChartData | null {
  const n = depths.length;
  if (n < 2) return null;

  const W = 960, H = 340, L = 64, R = 16, T = 16, B = 36;
  const pw = W - L - R, ph = H - T - B;

  const values = [...fact, ...forecast];
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (max === min) { max += 1; min -= 1; }
  const pad = (max - min) * 0.05;
  min -= pad;
  max += pad;

  const x = (i: number) => L + pw * i / (n - 1);
  const y = (v: number) => T + ph * (max - v) / (max - min);
  const points = (arr: number[]) => arr.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');

  const yTicks = Array.from({ length: 5 }, (_, k) => {
    const v = min + (max - min) * k / 4;
    return { y: Math.round(y(v)), label: v.toFixed(decimals) };
  });

  const tickCount = Math.min(6, n);
  const xTicks = Array.from({ length: tickCount }, (_, k) => {
    const i = Math.round(k * (n - 1) / (tickCount - 1));
    return { x: Math.round(x(i)), label: depths[i].toFixed(0) };
  });

  return { factPoints: points(fact), forecastPoints: points(forecast), yTicks, xTicks };
}

@Component({
  selector: 'app-charts',
  imports: [...MATERIAL_IMPORTS],
  template: `
    <div class="page-head">
      <h2>Графики: факт и прогноз</h2>
      <span class="muted">Построены по данным ГТИ и прогнозам выбранной модели</span>
    </div>

    <div class="toolbar-row">
      <mat-form-field appearance="outline">
        <mat-label>Скважина</mat-label>
        <mat-select [value]="wellId()" (selectionChange)="wellId.set($event.value); load()">
          @for (w of wells(); track w.id) {
            <mat-option [value]="w.id">{{ w.name }}</mat-option>
          }
        </mat-select>
      </mat-form-field>

      <mat-form-field appearance="outline">
        <mat-label>Модель</mat-label>
        <mat-select [value]="model()" (selectionChange)="model.set($event.value); load()">
          @for (m of models(); track m) {
            <mat-option [value]="m">{{ m }}</mat-option>
          }
        </mat-select>
      </mat-form-field>

      <mat-form-field appearance="outline" class="depth-field">
        <mat-label>Глубина от, м</mat-label>
        <input matInput type="number" [value]="from()" (change)="from.set(+$any($event.target).value); load()" />
      </mat-form-field>

      <mat-form-field appearance="outline" class="depth-field">
        <mat-label>до, м</mat-label>
        <input matInput type="number" [value]="to()" (change)="to.set(+$any($event.target).value); load()" />
      </mat-form-field>

      <button mat-stroked-button (click)="load()"><mat-icon>refresh</mat-icon> Обновить</button>
    </div>

    @if (loading()) { <mat-progress-bar mode="indeterminate" /> }
    @if (pointCount() > 0) {
      <div class="muted" style="margin-bottom: 12px">
        Точек: {{ pointCount() }} · {{ model() }} · интервал {{ from() }}–{{ to() }} м
      </div>
    }

    <div class="charts-grid">
      @for (c of charts(); track c.title) {
        <mat-card class="chart-card">
          <mat-card-header>
            <mat-card-title>{{ c.title }}</mat-card-title>
            <mat-card-subtitle>{{ c.subtitle }}</mat-card-subtitle>
          </mat-card-header>
          <mat-card-content>
            @if (c.data; as d) {
              <svg viewBox="0 0 960 340" class="chart" role="img" [attr.aria-label]="c.title">
                <line x1="64" y1="16" x2="64" y2="304" stroke="#cbd5e1" />
                <line x1="64" y1="304" x2="944" y2="304" stroke="#cbd5e1" />
                @for (t of d.yTicks; track t.y) {
                  <line x1="64" [attr.y1]="t.y" x2="944" [attr.y2]="t.y" stroke="#eef2f7" />
                  <text x="56" [attr.y]="t.y + 4" text-anchor="end" class="tick">{{ t.label }}</text>
                }
                @for (t of d.xTicks; track t.x) {
                  <line [attr.x1]="t.x" y1="16" [attr.x2]="t.x" y2="304" stroke="#f4f6fa" />
                  <text [attr.x]="t.x" y="326" text-anchor="middle" class="tick">{{ t.label }}</text>
                }
                <polyline [attr.points]="d.forecastPoints" fill="none" stroke="#ef6c00" stroke-width="2" stroke-dasharray="6 4" />
                <polyline [attr.points]="d.factPoints" fill="none" stroke="#0d47a1" stroke-width="2" />
              </svg>
              <div class="legend">
                <span class="fact">— факт</span>
                <span class="forecast">- - прогноз ({{ model() }})</span>
              </div>
            } @else {
              <div class="empty">Нет данных для выбранной модели и интервала</div>
            }
          </mat-card-content>
        </mat-card>
      }
    </div>
  `,
  styles: [`
    .depth-field { width: 130px; }
    .charts-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(420px, 1fr)); gap: 16px; }
    .chart { width: 100%; height: auto; display: block; }
    .tick { font-size: 12px; fill: #5b6575; }
    .legend { display: flex; gap: 16px; font-size: 13px; margin-top: 6px; }
    .fact { color: #0d47a1; font-weight: 600; }
    .forecast { color: #ef6c00; font-weight: 600; }
    @media (max-width: 600px) { .charts-grid { grid-template-columns: 1fr; } }
  `]
})
export class ChartsComponent {
  private readonly api = inject(ApiService);
  private readonly snack = inject(MatSnackBar);

  readonly wells = signal<Well[]>([]);
  readonly models = signal<string[]>([]);
  readonly wellId = signal<number | null>(null);
  readonly model = signal('Ridge');
  readonly from = signal(5190);
  readonly to = signal(5411);
  readonly loading = signal(false);
  readonly pointCount = signal(0);

  readonly torqueChart = signal<ChartData | null>(null);
  readonly pressureChart = signal<ChartData | null>(null);

  readonly charts = computed(() => [
    {
      title: 'Крутящий момент на роторе, кН·м',
      subtitle: 'Факт ГТИ и прогноз модели по глубине',
      data: this.torqueChart()
    },
    {
      title: 'Давление нагнетания, атм',
      subtitle: 'Факт ГТИ и прогноз модели по глубине',
      data: this.pressureChart()
    }
  ]);

  constructor() {
    this.api.getWells().subscribe({
      next: data => {
        this.wells.set(data);
        if (data.length) this.wellId.set(data[0].id);
        this.load();
      },
      error: err => this.toast(apiError(err))
    });
    this.api.getModels().subscribe(data => this.models.set(data));
  }

  private loadSeq = 0;

  load(): void {
    const wellId = this.wellId();
    const model = this.model();
    const from = this.from();
    const to = this.to();
    if (!wellId || !model || to <= from) return;

    const seq = ++this.loadSeq;
    this.loading.set(true);
    forkJoin([
      this.api.getMeasurements({ wellId }),
      this.api.getForecasts({ wellId, model, from, to })
    ]).subscribe({
      next: ([measurements, forecasts]) => {
        if (seq !== this.loadSeq) return;
        const forecastByDepth = new Map(forecasts.map(f => [f.depth, f]));
        const rows = measurements
          .filter(m => m.depth >= from && m.depth <= to && forecastByDepth.has(m.depth))
          .sort((a, b) => a.depth - b.depth);

        const depths = rows.map(r => r.depth);
        this.torqueChart.set(buildChart(
          depths,
          rows.map(r => r.torqueKNm),
          rows.map(r => forecastByDepth.get(r.depth)!.predictedTorque),
          1
        ));
        this.pressureChart.set(buildChart(
          depths,
          rows.map(r => r.pressureAtm),
          rows.map(r => forecastByDepth.get(r.depth)!.predictedPressure),
          0
        ));
        this.pointCount.set(rows.length);
        this.loading.set(false);
      },
      error: err => {
        if (seq !== this.loadSeq) return;
        this.loading.set(false);
        this.toast(apiError(err));
      }
    });
  }

  private toast(message: string): void {
    this.snack.open(message, 'OK', { duration: 4000 });
  }
}
