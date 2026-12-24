import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatDialog, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Sort } from '@angular/material/sort';
import { PageEvent } from '@angular/material/paginator';
import { ApiService, apiError } from '../../services/api.service';
import { AuthService } from '../../services/auth.service';
import { Forecast, Well } from '../../models';
import { MATERIAL_IMPORTS } from '../../material';
import { sortItems } from '../../utils';

@Component({
  selector: 'app-forecast-dialog',
  imports: [ReactiveFormsModule, ...MATERIAL_IMPORTS],
  template: `
    <h2 mat-dialog-title>{{ data.forecast ? 'Редактирование прогноза' : 'Новый прогноз' }}</h2>
    <mat-dialog-content>
      <form [formGroup]="form" class="dialog-form" (ngSubmit)="save()">
        <div class="form-grid">
          <mat-form-field appearance="outline">
            <mat-label>Скважина</mat-label>
            <mat-select formControlName="wellId">
              @for (w of data.wells; track w.id) {
                <mat-option [value]="w.id">{{ w.name }}</mat-option>
              }
            </mat-select>
            @if (form.controls.wellId.touched && form.controls.wellId.invalid) {
              <mat-error>Выберите скважину</mat-error>
            }
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Глубина, м</mat-label>
            <input matInput type="number" formControlName="depth" />
            @if (form.controls.depth.touched && form.controls.depth.invalid) {
              <mat-error>Положительное число</mat-error>
            }
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Модель</mat-label>
            <input matInput formControlName="modelName" list="models-list" placeholder="Ridge, SVR, CNN…" />
            <datalist id="models-list">
              @for (m of data.models; track m) {
                <option [value]="m"></option>
              }
            </datalist>
            @if (form.controls.modelName.touched && form.controls.modelName.invalid) {
              <mat-error>Укажите модель</mat-error>
            }
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Прогноз момента M, кН·м</mat-label>
            <input matInput type="number" formControlName="predictedTorque" />
            @if (form.controls.predictedTorque.touched && form.controls.predictedTorque.invalid) {
              <mat-error>Не меньше 0</mat-error>
            }
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Прогноз давления P, атм</mat-label>
            <input matInput type="number" formControlName="predictedPressure" />
            @if (form.controls.predictedPressure.touched && form.controls.predictedPressure.invalid) {
              <mat-error>Больше 0</mat-error>
            }
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Источник</mat-label>
            <mat-select formControlName="source">
              <mat-option value="manual">manual</mat-option>
              <mat-option value="import">import</mat-option>
              <mat-option value="builtin">builtin</mat-option>
            </mat-select>
          </mat-form-field>
        </div>
      </form>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button type="button" (click)="ref.close()">Отмена</button>
      <button mat-flat-button color="primary" type="button" (click)="save()">Сохранить</button>
    </mat-dialog-actions>
  `
})
export class ForecastDialogComponent {
  private readonly fb = inject(FormBuilder);
  readonly ref = inject(MatDialogRef<ForecastDialogComponent>);
  readonly data = inject<{ forecast?: Forecast; wells: Well[]; models: string[] }>(MAT_DIALOG_DATA);

  readonly form = this.fb.group({
    wellId: [this.data.forecast?.wellId ?? this.data.wells[0]?.id ?? 1, Validators.required],
    depth: [this.data.forecast?.depth ?? null, [Validators.required, Validators.min(0.1)]],
    modelName: [this.data.forecast?.modelName ?? '', [Validators.required, Validators.maxLength(60)]],
    predictedTorque: [this.data.forecast?.predictedTorque ?? null, [Validators.required, Validators.min(0)]],
    predictedPressure: [this.data.forecast?.predictedPressure ?? null, [Validators.required, Validators.min(0.1)]],
    source: [this.data.forecast?.source ?? 'manual', Validators.required]
  });

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const payload = {
      wellId: Number(v.wellId),
      depth: Number(v.depth),
      modelName: (v.modelName ?? '').trim(),
      predictedTorque: Number(v.predictedTorque),
      predictedPressure: Number(v.predictedPressure),
      source: v.source ?? 'manual'
    } as Omit<Forecast, 'id'>;
    this.ref.close(payload);
  }
}

@Component({
  selector: 'app-forecasts',
  imports: [CommonModule, ReactiveFormsModule, ...MATERIAL_IMPORTS],
  template: `
    <div class="page-head">
      <h2>Прогнозы моделей</h2>
      @if (auth.isAdmin()) {
        <div class="actions">
          <button mat-stroked-button (click)="buildNaive()" title="Наивный прогноз на D+1 = факт на D">
            <mat-icon>bolt</mat-icon> Пересчитать Naive
          </button>
          <button mat-flat-button color="primary" (click)="openForm()">
            <mat-icon>add</mat-icon> Добавить прогноз
          </button>
        </div>
      }
    </div>

    <div class="toolbar-row">
      <mat-form-field appearance="outline" class="grow">
        <mat-label>Поиск</mat-label>
        <mat-icon matPrefix>search</mat-icon>
        <input matInput [value]="search()" (input)="onSearch($event)" placeholder="Модель, источник, глубина…" />
      </mat-form-field>

      <mat-form-field appearance="outline">
        <mat-label>Скважина</mat-label>
        <mat-select [value]="wellId()" (selectionChange)="wellId.set($event.value); load()">
          <mat-option [value]="null">Все скважины</mat-option>
          @for (w of wells(); track w.id) {
            <mat-option [value]="w.id">{{ w.name }}</mat-option>
          }
        </mat-select>
      </mat-form-field>

      <mat-form-field appearance="outline">
        <mat-label>Модель</mat-label>
        <mat-select [value]="model()" (selectionChange)="model.set($event.value); load()">
          <mat-option value="">Все модели</mat-option>
          @for (m of models(); track m) {
            <mat-option [value]="m">{{ m }}</mat-option>
          }
        </mat-select>
      </mat-form-field>

      <mat-form-field appearance="outline" class="depth-field">
        <mat-label>Глубина от, м</mat-label>
        <input matInput type="number" [value]="from() ?? ''" (change)="onFrom($event)" />
      </mat-form-field>

      <mat-form-field appearance="outline" class="depth-field">
        <mat-label>до, м</mat-label>
        <input matInput type="number" [value]="to() ?? ''" (change)="onTo($event)" />
      </mat-form-field>

      <mat-button-toggle-group [value]="view()" (change)="view.set($event.value)" aria-label="Вид">
        <mat-button-toggle value="table"><mat-icon>table_rows</mat-icon> Таблица</mat-button-toggle>
        <mat-button-toggle value="cards"><mat-icon>grid_view</mat-icon> Карточки</mat-button-toggle>
      </mat-button-toggle-group>
    </div>

    <div class="muted" style="margin-bottom: 8px">Найдено: {{ filtered().length }}</div>
    @if (loading()) { <mat-progress-bar mode="indeterminate" /> }

    @if (view() === 'table') {
      <div class="table-wrap">
        <table mat-table [dataSource]="paged()" matSort [matSortActive]="sortActive()" [matSortDirection]="sortDir()" (matSortChange)="onSort($event)">
          <ng-container matColumnDef="depth">
            <th mat-header-cell *matHeaderCellDef mat-sort-header>Глубина, м</th>
            <td mat-cell *matCellDef="let f">{{ f.depth }}</td>
          </ng-container>
          <ng-container matColumnDef="wellId">
            <th mat-header-cell *matHeaderCellDef mat-sort-header>Скважина</th>
            <td mat-cell *matCellDef="let f">{{ f.wellId }}</td>
          </ng-container>
          <ng-container matColumnDef="modelName">
            <th mat-header-cell *matHeaderCellDef mat-sort-header>Модель</th>
            <td mat-cell *matCellDef="let f">{{ f.modelName }}</td>
          </ng-container>
          <ng-container matColumnDef="predictedTorque">
            <th mat-header-cell *matHeaderCellDef mat-sort-header>M прогноз, кН·м</th>
            <td mat-cell *matCellDef="let f">{{ f.predictedTorque | number:'1.0-3' }}</td>
          </ng-container>
          <ng-container matColumnDef="predictedPressure">
            <th mat-header-cell *matHeaderCellDef mat-sort-header>P прогноз, атм</th>
            <td mat-cell *matCellDef="let f">{{ f.predictedPressure | number:'1.0-3' }}</td>
          </ng-container>
          <ng-container matColumnDef="source">
            <th mat-header-cell *matHeaderCellDef mat-sort-header>Источник</th>
            <td mat-cell *matCellDef="let f">{{ f.source }}</td>
          </ng-container>
          <ng-container matColumnDef="actions">
            <th mat-header-cell *matHeaderCellDef></th>
            <td mat-cell *matCellDef="let f" class="cell-actions">
              @if (auth.isAdmin()) {
                <button mat-icon-button (click)="openForm(f)" title="Редактировать"><mat-icon>edit</mat-icon></button>
                <button mat-icon-button (click)="remove(f)" title="Удалить"><mat-icon>delete</mat-icon></button>
              }
            </td>
          </ng-container>
          <tr mat-header-row *matHeaderRowDef="columns"></tr>
          <tr mat-row *matRowDef="let row; columns: columns"></tr>
        </table>
        @if (!filtered().length) { <div class="empty">Прогнозов не найдено</div> }
      </div>
    } @else {
      <div class="cards-grid">
        @for (f of paged(); track f.id) {
          <mat-card>
            <mat-card-header>
              <mat-card-title>{{ f.modelName }} · {{ f.depth }} м</mat-card-title>
              <mat-card-subtitle>Скважина {{ f.wellId }} · источник: {{ f.source }}</mat-card-subtitle>
            </mat-card-header>
            <mat-card-content>
              <p><b>Момент M:</b> {{ f.predictedTorque | number:'1.0-3' }} кН·м</p>
              <p><b>Давление P:</b> {{ f.predictedPressure | number:'1.0-3' }} атм</p>
            </mat-card-content>
            @if (auth.isAdmin()) {
              <mat-card-actions align="end">
                <button mat-button (click)="openForm(f)"><mat-icon>edit</mat-icon> Изменить</button>
                <button mat-button class="delete-btn" (click)="remove(f)"><mat-icon>delete</mat-icon> Удалить</button>
              </mat-card-actions>
            }
          </mat-card>
        } @empty {
          <div class="empty">Прогнозов не найдено</div>
        }
      </div>
    }

    <mat-paginator
      [length]="filtered().length"
      [pageIndex]="pageIndex()"
      [pageSize]="pageSize()"
      [pageSizeOptions]="[10, 25, 50, 100]"
      (page)="onPage($event)"
      showFirstLastButtons />
  `,
  styles: [`.depth-field { width: 120px; } .actions { display: flex; gap: 8px; flex-wrap: wrap; }`]
})
export class ForecastsComponent {
  private readonly api = inject(ApiService);
  private readonly dialog = inject(MatDialog);
  private readonly snack = inject(MatSnackBar);
  readonly auth = inject(AuthService);

  readonly wells = signal<Well[]>([]);
  readonly models = signal<string[]>([]);
  readonly items = signal<Forecast[]>([]);
  readonly view = signal<'table' | 'cards'>('table');
  readonly loading = signal(false);

  readonly search = signal('');
  readonly wellId = signal<number | null>(null);
  readonly model = signal('');
  readonly from = signal<number | null>(null);
  readonly to = signal<number | null>(null);
  readonly sortActive = signal('');
  readonly sortDir = signal<'asc' | 'desc' | ''>('');
  readonly pageIndex = signal(0);
  readonly pageSize = signal(25);

  readonly filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    return this.items().filter(f =>
      !q || `${f.modelName} ${f.source} ${f.depth} ${f.wellId} ${f.predictedTorque} ${f.predictedPressure}`.toLowerCase().includes(q)
    );
  });

  readonly sorted = computed(() => sortItems(this.filtered(), this.sortActive(), this.sortDir()));

  readonly paged = computed(() => {
    const start = this.pageIndex() * this.pageSize();
    return this.sorted().slice(start, start + this.pageSize());
  });

  readonly columns = ['depth', 'wellId', 'modelName', 'predictedTorque', 'predictedPressure', 'source', 'actions'];

  constructor() {
    this.api.getWells().subscribe(data => this.wells.set(data));
    this.api.getModels().subscribe(data => this.models.set(data));
    this.load();
  }

  onSearch(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
    this.pageIndex.set(0);
  }

  onFrom(event: Event): void {
    this.from.set(this.numOrNull((event.target as HTMLInputElement).value));
    this.load();
  }

  onTo(event: Event): void {
    this.to.set(this.numOrNull((event.target as HTMLInputElement).value));
    this.load();
  }

  onSort(event: Sort): void {
    this.sortActive.set(event.active);
    this.sortDir.set(event.direction);
    this.pageIndex.set(0);
  }

  onPage(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
  }

  private loadSeq = 0;

  load(): void {
    const seq = ++this.loadSeq;
    this.loading.set(true);
    this.api.getForecasts({
      wellId: this.wellId(),
      model: this.model() || null,
      from: this.from(),
      to: this.to()
    }).subscribe({
      next: data => {
        if (seq !== this.loadSeq) return;
        this.items.set(data);
        this.pageIndex.set(0);
        this.loading.set(false);
      },
      error: err => {
        if (seq !== this.loadSeq) return;
        this.loading.set(false);
        this.toast(apiError(err));
      }
    });
  }

  numOrNull(value: string): number | null {
    return value === '' ? null : Number(value);
  }

  openForm(forecast?: Forecast): void {
    const ref = this.dialog.open(ForecastDialogComponent, {
      data: { forecast, wells: this.wells(), models: this.models() },
      width: '620px'
    });
    ref.afterClosed().subscribe((value: Omit<Forecast, 'id'> | undefined) => {
      if (!value) return;
      const onDone = () => {
        this.toast(forecast ? 'Прогноз обновлён' : 'Прогноз создан');
        this.load();
      };
      const onError = (err: any) => this.toast(apiError(err));
      if (forecast) {
        this.api.updateForecast(forecast.id, value).subscribe({ next: onDone, error: onError });
      } else {
        this.api.createForecast(value).subscribe({ next: onDone, error: onError });
      }
    });
  }

  remove(f: Forecast): void {
    if (!confirm(`Удалить прогноз «${f.modelName}» на глубине ${f.depth} м?`)) return;
    this.api.deleteForecast(f.id).subscribe({
      next: () => {
        this.toast('Прогноз удалён');
        this.load();
      },
      error: err => this.toast(apiError(err))
    });
  }

  buildNaive(): void {
    const wellId = this.wellId() ?? this.wells()[0]?.id;
    if (!wellId) {
      this.toast('Сначала добавьте скважину');
      return;
    }
    if (!confirm('Пересчитать наивные (Naive) прогнозы для скважины? Существующие Naive-прогнозы скважины будут заменены.')) return;
    this.api.buildNaive(wellId).subscribe({
      next: res => {
        this.toast(`Naive: создано ${res.created}, пропущено ${res.skipped}`);
        this.load();
      },
      error: err => this.toast(apiError(err))
    });
  }

  private toast(message: string): void {
    this.snack.open(message, 'OK', { duration: 4000 });
  }
}
