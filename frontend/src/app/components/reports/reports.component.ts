import { Component, inject, signal } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ApiService, apiError } from '../../services/api.service';
import { Anomaly, ModelQuality, Well, WellSummary } from '../../models';
import { MATERIAL_IMPORTS } from '../../material';

@Component({
  selector: 'app-reports',
  imports: [...MATERIAL_IMPORTS],
  template: `
    <div class="page-head">
      <h2>Сводные отчёты</h2>
      <span class="muted">Доступны только авторизованным пользователям</span>
    </div>

    <mat-tab-group animationDuration="0ms">
      <mat-tab label="Сводка по скважине">
        <div class="tab-body">
          <div class="toolbar-row">
            <mat-form-field appearance="outline">
              <mat-label>Скважина</mat-label>
              <mat-select [value]="summaryWellId()" (selectionChange)="summaryWellId.set($event.value); loadSummary()">
                @for (w of wells(); track w.id) {
                  <mat-option [value]="w.id">{{ w.name }}</mat-option>
                }
              </mat-select>
            </mat-form-field>
            <mat-form-field appearance="outline">
              <mat-label>Модель прогноза</mat-label>
              <mat-select [value]="summaryModel()" (selectionChange)="summaryModel.set($event.value); loadSummary()">
                @for (m of models(); track m) {
                  <mat-option [value]="m">{{ m }}</mat-option>
                }
              </mat-select>
            </mat-form-field>
          </div>

          @if (summaryLoading()) { <mat-progress-bar mode="indeterminate" /> }

          @if (summary(); as s) {
            <div class="stat-grid">
              <div class="stat-card"><div class="muted">Измерений</div><div class="value">{{ s.measurementCount }}</div></div>
              <div class="stat-card"><div class="muted">Среднее P, атм</div><div class="value">{{ s.avgPressureAtm }}</div></div>
              <div class="stat-card"><div class="muted">Средний M, кН·м</div><div class="value">{{ s.avgTorqueKNm }}</div></div>
              <div class="stat-card"><div class="muted">Средняя ROP, м/ч</div><div class="value">{{ s.avgRopMh }}</div></div>
              <div class="stat-card"><div class="muted">Метров с признаками режима</div><div class="value">{{ s.regimeFlagRatePercent }} %</div></div>
              <div class="stat-card"><div class="muted">Точек прогноза ({{ s.forecastModel }})</div><div class="value">{{ s.forecastPoints }}</div></div>
              <div class="stat-card"><div class="muted">Аномалий датчика</div><div class="value">{{ s.anomalies }} ({{ s.anomalyRatePercent }} %)</div></div>
            </div>

            <p>
              <b>Признаки режима:</b>
              провалы ROP — {{ s.regimeFlags.ropDrops }},
              провалы момента — {{ s.regimeFlags.torqueDrops }},
              скачки давления — {{ s.regimeFlags.pressureJumps }}.
            </p>
            <p class="muted">{{ s.field }} · куст {{ s.cluster }} · {{ s.depthFrom }}–{{ s.depthTo }} м</p>

            <h3>По породам</h3>
            <div class="table-wrap">
              <table mat-table [dataSource]="s.byRock">
                <ng-container matColumnDef="rock">
                  <th mat-header-cell *matHeaderCellDef>Порода</th>
                  <td mat-cell *matCellDef="let r">{{ r.rock }}</td>
                </ng-container>
                <ng-container matColumnDef="count">
                  <th mat-header-cell *matHeaderCellDef>Метров</th>
                  <td mat-cell *matCellDef="let r">{{ r.count }}</td>
                </ng-container>
                <ng-container matColumnDef="avgRopMh">
                  <th mat-header-cell *matHeaderCellDef>Ср. ROP, м/ч</th>
                  <td mat-cell *matCellDef="let r">{{ r.avgRopMh }}</td>
                </ng-container>
                <ng-container matColumnDef="avgTorqueKNm">
                  <th mat-header-cell *matHeaderCellDef>Ср. M, кН·м</th>
                  <td mat-cell *matCellDef="let r">{{ r.avgTorqueKNm }}</td>
                </ng-container>
                <ng-container matColumnDef="avgPressureAtm">
                  <th mat-header-cell *matHeaderCellDef>Ср. P, атм</th>
                  <td mat-cell *matCellDef="let r">{{ r.avgPressureAtm }}</td>
                </ng-container>
                <tr mat-header-row *matHeaderRowDef="rockColumns"></tr>
                <tr mat-row *matRowDef="let row; columns: rockColumns"></tr>
              </table>
            </div>
          }
        </div>
      </mat-tab>

      <mat-tab label="Аномалии датчика">
        <div class="tab-body">
          <div class="toolbar-row">
            <mat-form-field appearance="outline">
              <mat-label>Модель прогноза</mat-label>
              <mat-select [value]="anomalyModel()" (selectionChange)="anomalyModel.set($event.value); loadAnomalies()">
                @for (m of models(); track m) {
                  <mat-option [value]="m">{{ m }}</mat-option>
                }
              </mat-select>
            </mat-form-field>
            <span class="muted">Пороги: |ΔM| &gt; 0.5 кН·м или |ΔP| &gt; 3 атм</span>
          </div>

          @if (anomaliesLoading()) { <mat-progress-bar mode="indeterminate" /> }
          <div class="muted" style="margin-bottom: 8px">Найдено аномалий: {{ anomalies().length }}</div>

          <div class="table-wrap">
            <table mat-table [dataSource]="anomalies()">
              <ng-container matColumnDef="well">
                <th mat-header-cell *matHeaderCellDef>Скважина</th>
                <td mat-cell *matCellDef="let a">{{ a.well }}</td>
              </ng-container>
              <ng-container matColumnDef="depth">
                <th mat-header-cell *matHeaderCellDef>Глубина, м</th>
                <td mat-cell *matCellDef="let a">{{ a.depth }}</td>
              </ng-container>
              <ng-container matColumnDef="rock">
                <th mat-header-cell *matHeaderCellDef>Порода</th>
                <td mat-cell *matCellDef="let a">{{ a.rock }}</td>
              </ng-container>
              <ng-container matColumnDef="model">
                <th mat-header-cell *matHeaderCellDef>Модель</th>
                <td mat-cell *matCellDef="let a">{{ a.model }}</td>
              </ng-container>
              <ng-container matColumnDef="torqueFact">
                <th mat-header-cell *matHeaderCellDef>M факт</th>
                <td mat-cell *matCellDef="let a">{{ a.torqueFact }}</td>
              </ng-container>
              <ng-container matColumnDef="torqueForecast">
                <th mat-header-cell *matHeaderCellDef>M прогноз</th>
                <td mat-cell *matCellDef="let a">{{ a.torqueForecast }}</td>
              </ng-container>
              <ng-container matColumnDef="torqueError">
                <th mat-header-cell *matHeaderCellDef>ΔM</th>
                <td mat-cell *matCellDef="let a">{{ a.torqueError }}</td>
              </ng-container>
              <ng-container matColumnDef="pressureFact">
                <th mat-header-cell *matHeaderCellDef>P факт</th>
                <td mat-cell *matCellDef="let a">{{ a.pressureFact }}</td>
              </ng-container>
              <ng-container matColumnDef="pressureForecast">
                <th mat-header-cell *matHeaderCellDef>P прогноз</th>
                <td mat-cell *matCellDef="let a">{{ a.pressureForecast }}</td>
              </ng-container>
              <ng-container matColumnDef="pressureError">
                <th mat-header-cell *matHeaderCellDef>ΔP</th>
                <td mat-cell *matCellDef="let a">{{ a.pressureError }}</td>
              </ng-container>
              <ng-container matColumnDef="status">
                <th mat-header-cell *matHeaderCellDef>Статус</th>
                <td mat-cell *matCellDef="let a">{{ a.status }}</td>
              </ng-container>
              <tr mat-header-row *matHeaderRowDef="anomalyColumns"></tr>
              <tr mat-row *matRowDef="let row; columns: anomalyColumns"></tr>
            </table>
            @if (!anomalies().length) { <div class="empty">Аномалий нет</div> }
          </div>
        </div>
      </mat-tab>

      <mat-tab label="Качество моделей">
        <div class="tab-body">
          <div class="toolbar-row">
            <mat-form-field appearance="outline" class="depth-field">
              <mat-label>Глубина от, м</mat-label>
              <input matInput type="number" [value]="qualityFrom()" (input)="qualityFrom.set(+$any($event.target).value)" />
            </mat-form-field>
            <mat-form-field appearance="outline" class="depth-field">
              <mat-label>до, м</mat-label>
              <input matInput type="number" [value]="qualityTo()" (input)="qualityTo.set(+$any($event.target).value)" />
            </mat-form-field>
            <button mat-flat-button color="primary" (click)="loadQuality()">Показать</button>
            <span class="muted">По умолчанию контрольный интервал 5190–5411 м</span>
          </div>

          @if (qualityLoading()) { <mat-progress-bar mode="indeterminate" /> }

          <div class="table-wrap">
            <table mat-table [dataSource]="quality()">
              <ng-container matColumnDef="model">
                <th mat-header-cell *matHeaderCellDef>Модель</th>
                <td mat-cell *matCellDef="let q"><b>{{ q.model }}</b></td>
              </ng-container>
              <ng-container matColumnDef="points">
                <th mat-header-cell *matHeaderCellDef>Точек</th>
                <td mat-cell *matCellDef="let q">{{ q.points }}</td>
              </ng-container>
              <ng-container matColumnDef="tMae">
                <th mat-header-cell *matHeaderCellDef>M MAE</th>
                <td mat-cell *matCellDef="let q">{{ q.torque.mae }}</td>
              </ng-container>
              <ng-container matColumnDef="tRmse">
                <th mat-header-cell *matHeaderCellDef>M RMSE</th>
                <td mat-cell *matCellDef="let q">{{ q.torque.rmse }}</td>
              </ng-container>
              <ng-container matColumnDef="tR2">
                <th mat-header-cell *matHeaderCellDef>M R²</th>
                <td mat-cell *matCellDef="let q">{{ q.torque.r2 }}</td>
              </ng-container>
              <ng-container matColumnDef="tDeltaR2">
                <th mat-header-cell *matHeaderCellDef>M ΔR²</th>
                <td mat-cell *matCellDef="let q">{{ q.torque.deltaR2 }}</td>
              </ng-container>
              <ng-container matColumnDef="pMae">
                <th mat-header-cell *matHeaderCellDef>P MAE</th>
                <td mat-cell *matCellDef="let q">{{ q.pressure.mae }}</td>
              </ng-container>
              <ng-container matColumnDef="pRmse">
                <th mat-header-cell *matHeaderCellDef>P RMSE</th>
                <td mat-cell *matCellDef="let q">{{ q.pressure.rmse }}</td>
              </ng-container>
              <ng-container matColumnDef="pR2">
                <th mat-header-cell *matHeaderCellDef>P R²</th>
                <td mat-cell *matCellDef="let q">{{ q.pressure.r2 }}</td>
              </ng-container>
              <ng-container matColumnDef="pDeltaR2">
                <th mat-header-cell *matHeaderCellDef>P ΔR²</th>
                <td mat-cell *matCellDef="let q">{{ q.pressure.deltaR2 }}</td>
              </ng-container>
              <tr mat-header-row *matHeaderRowDef="qualityColumns"></tr>
              <tr mat-row *matRowDef="let row; columns: qualityColumns"></tr>
            </table>
            @if (!quality().length) { <div class="empty">Нет данных за выбранный интервал</div> }
          </div>
        </div>
      </mat-tab>
    </mat-tab-group>
  `,
  styles: [`.tab-body { padding: 16px 0; } .depth-field { width: 130px; }`]
})
export class ReportsComponent {
  private readonly api = inject(ApiService);
  private readonly snack = inject(MatSnackBar);

  readonly wells = signal<Well[]>([]);
  readonly models = signal<string[]>([]);

  readonly summaryWellId = signal<number>(1);
  readonly summaryModel = signal('Ridge');
  readonly summary = signal<WellSummary | null>(null);
  readonly summaryLoading = signal(false);

  readonly anomalyModel = signal('Ridge');
  readonly anomalies = signal<Anomaly[]>([]);
  readonly anomaliesLoading = signal(false);

  readonly qualityFrom = signal(5190);
  readonly qualityTo = signal(5411);
  readonly quality = signal<ModelQuality[]>([]);
  readonly qualityLoading = signal(false);

  readonly rockColumns = ['rock', 'count', 'avgRopMh', 'avgTorqueKNm', 'avgPressureAtm'];
  readonly anomalyColumns = ['well', 'depth', 'rock', 'model', 'torqueFact', 'torqueForecast', 'torqueError', 'pressureFact', 'pressureForecast', 'pressureError', 'status'];
  readonly qualityColumns = ['model', 'points', 'tMae', 'tRmse', 'tR2', 'tDeltaR2', 'pMae', 'pRmse', 'pR2', 'pDeltaR2'];

  constructor() {
    this.api.getWells().subscribe({
      next: data => {
        this.wells.set(data);
        if (data.length) {
          this.summaryWellId.set(data[0].id);
        }
        this.loadSummary();
      },
      error: err => this.toast(apiError(err))
    });
    this.api.getModels().subscribe({
      next: data => {
        this.models.set(data);
        if (data.length && !data.includes(this.summaryModel())) {
          this.summaryModel.set(data[0]);
        }
        this.loadSummary();
        this.loadAnomalies();
      },
      error: err => this.toast(apiError(err))
    });
    this.loadQuality();
  }

  loadSummary(): void {
    const id = this.summaryWellId();
    const model = this.summaryModel();
    if (!id || !model) return;
    this.summaryLoading.set(true);
    this.api.getWellSummary(id, model).subscribe({
      next: data => {
        this.summary.set(data);
        this.summaryLoading.set(false);
      },
      error: err => {
        this.summaryLoading.set(false);
        this.toast(apiError(err));
      }
    });
  }

  loadAnomalies(): void {
    this.anomaliesLoading.set(true);
    this.api.getAnomalies(this.anomalyModel()).subscribe({
      next: data => {
        this.anomalies.set(data);
        this.anomaliesLoading.set(false);
      },
      error: err => {
        this.anomaliesLoading.set(false);
        this.toast(apiError(err));
      }
    });
  }

  loadQuality(): void {
    this.qualityLoading.set(true);
    this.api.getModelsQuality(this.qualityFrom(), this.qualityTo()).subscribe({
      next: data => {
        this.quality.set(data);
        this.qualityLoading.set(false);
      },
      error: err => {
        this.qualityLoading.set(false);
        this.toast(apiError(err));
      }
    });
  }

  private toast(message: string): void {
    this.snack.open(message, 'OK', { duration: 4000 });
  }
}
