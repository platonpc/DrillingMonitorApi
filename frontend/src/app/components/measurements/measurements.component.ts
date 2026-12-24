import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { MatDialog, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Sort } from '@angular/material/sort';
import { PageEvent } from '@angular/material/paginator';
import { ApiService, apiError } from '../../services/api.service';
import { AuthService } from '../../services/auth.service';
import { Measurement, Well } from '../../models';
import { MATERIAL_IMPORTS } from '../../material';
import { sortItems } from '../../utils';

function rockSumValidator(group: AbstractControl): ValidationErrors | null {
  const sum = ['argillitePct', 'siltstonePct', 'sandstonePct']
    .map(name => Number(group.get(name)?.value ?? 0))
    .reduce((a, b) => a + b, 0);
  return sum > 100.01 ? { rockSum: true } : null;
}

@Component({
  selector: 'app-measurement-dialog',
  imports: [ReactiveFormsModule, ...MATERIAL_IMPORTS],
  template: `
    <h2 mat-dialog-title>{{ data.measurement ? 'Редактирование измерения' : 'Новое измерение ГТИ' }}</h2>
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
            <mat-label>Порода</mat-label>
            <mat-select formControlName="dominantRock">
              @for (r of rocks; track r) {
                <mat-option [value]="r">{{ r }}</mat-option>
              }
            </mat-select>
            @if (form.controls.dominantRock.touched && form.controls.dominantRock.invalid) {
              <mat-error>Выберите породу</mat-error>
            }
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Давление P, атм</mat-label>
            <input matInput type="number" formControlName="pressureAtm" />
            @if (form.controls.pressureAtm.touched && form.controls.pressureAtm.invalid) {
              <mat-error>Больше 0</mat-error>
            }
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Момент M, кН·м</mat-label>
            <input matInput type="number" formControlName="torqueKNm" />
            @if (form.controls.torqueKNm.touched && form.controls.torqueKNm.invalid) {
              <mat-error>Не меньше 0</mat-error>
            }
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Мех. скорость, м/ч</mat-label>
            <input matInput type="number" formControlName="ropMh" />
            @if (form.controls.ropMh.touched && form.controls.ropMh.invalid) {
              <mat-error>Больше 0</mat-error>
            }
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>ДМК, мин/м</mat-label>
            <input matInput type="number" formControlName="dmk" />
            @if (form.controls.dmk.touched && form.controls.dmk.invalid) {
              <mat-error>Больше 0</mat-error>
            }
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Плотность раствора, г/см³</mat-label>
            <input matInput type="number" formControlName="mudDensityIn" />
            @if (form.controls.mudDensityIn.touched && form.controls.mudDensityIn.invalid) {
              <mat-error>Больше 0</mat-error>
            }
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Температура на выходе, °C</mat-label>
            <input matInput type="number" formControlName="tempOut" />
            @if (form.controls.tempOut.touched && form.controls.tempOut.invalid) {
              <mat-error>Больше 0</mat-error>
            }
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Метан C1, %</mat-label>
            <input matInput type="number" formControlName="methane" />
            @if (form.controls.methane.touched && form.controls.methane.invalid) {
              <mat-error>Не меньше 0</mat-error>
            }
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Этан C2, %</mat-label>
            <input matInput type="number" formControlName="ethane" />
            @if (form.controls.ethane.touched && form.controls.ethane.invalid) {
              <mat-error>Не меньше 0</mat-error>
            }
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Аргиллит, %</mat-label>
            <input matInput type="number" formControlName="argillitePct" />
            @if (form.controls.argillitePct.touched && form.controls.argillitePct.invalid) {
              <mat-error>0–100</mat-error>
            }
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Алевролит, %</mat-label>
            <input matInput type="number" formControlName="siltstonePct" />
            @if (form.controls.siltstonePct.touched && form.controls.siltstonePct.invalid) {
              <mat-error>0–100</mat-error>
            }
          </mat-form-field>

          <mat-form-field appearance="outline">
            <mat-label>Песчаник, %</mat-label>
            <input matInput type="number" formControlName="sandstonePct" />
            @if (form.controls.sandstonePct.touched && form.hasError('rockSum')) {
              <mat-error>Сумма долей не более 100 %</mat-error>
            } @else if (form.controls.sandstonePct.touched && form.controls.sandstonePct.invalid) {
              <mat-error>0–100</mat-error>
            }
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
export class MeasurementDialogComponent {
  private readonly fb = inject(FormBuilder);
  readonly ref = inject(MatDialogRef<MeasurementDialogComponent>);
  readonly data = inject<{ measurement?: Measurement; wells: Well[] }>(MAT_DIALOG_DATA);
  readonly rocks = ['Песчаник', 'Алевролит', 'Аргиллит'];

  readonly form = this.fb.group(
    {
      wellId: [this.data.measurement?.wellId ?? this.data.wells[0]?.id ?? 1, Validators.required],
      depth: [this.data.measurement?.depth ?? null, [Validators.required, Validators.min(0.1)]],
      pressureAtm: [this.data.measurement?.pressureAtm ?? null, [Validators.required, Validators.min(0.1)]],
      torqueKNm: [this.data.measurement?.torqueKNm ?? null, [Validators.required, Validators.min(0)]],
      ropMh: [this.data.measurement?.ropMh ?? null, [Validators.required, Validators.min(0.1)]],
      dmk: [this.data.measurement?.dmk ?? null, [Validators.required, Validators.min(0.01)]],
      mudDensityIn: [this.data.measurement?.mudDensityIn ?? null, [Validators.required, Validators.min(0.1)]],
      tempOut: [this.data.measurement?.tempOut ?? null, [Validators.required, Validators.min(0.1)]],
      methane: [this.data.measurement?.methane ?? null, [Validators.required, Validators.min(0)]],
      ethane: [this.data.measurement?.ethane ?? null, [Validators.required, Validators.min(0)]],
      argillitePct: [this.data.measurement?.argillitePct ?? null, [Validators.min(0), Validators.max(100)]],
      siltstonePct: [this.data.measurement?.siltstonePct ?? null, [Validators.min(0), Validators.max(100)]],
      sandstonePct: [this.data.measurement?.sandstonePct ?? null, [Validators.min(0), Validators.max(100)]],
      dominantRock: [this.data.measurement?.dominantRock ?? 'Песчаник', Validators.required]
    },
    { validators: rockSumValidator }
  );

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const payload = {
      wellId: Number(v.wellId),
      depth: Number(v.depth),
      pressureAtm: Number(v.pressureAtm),
      torqueKNm: Number(v.torqueKNm),
      ropMh: Number(v.ropMh),
      dmk: Number(v.dmk),
      mudDensityIn: Number(v.mudDensityIn),
      tempOut: Number(v.tempOut),
      methane: Number(v.methane),
      ethane: Number(v.ethane),
      argillitePct: v.argillitePct === null || v.argillitePct === undefined ? null : Number(v.argillitePct),
      siltstonePct: v.siltstonePct === null || v.siltstonePct === undefined ? null : Number(v.siltstonePct),
      sandstonePct: v.sandstonePct === null || v.sandstonePct === undefined ? null : Number(v.sandstonePct),
      dominantRock: v.dominantRock
    } as Omit<Measurement, 'id'>;
    this.ref.close(payload);
  }
}

@Component({
  selector: 'app-measurements',
  imports: [CommonModule, ReactiveFormsModule, ...MATERIAL_IMPORTS],
  template: `
    <div class="page-head">
      <h2>Измерения ГТИ</h2>
      @if (auth.isAdmin()) {
        <button mat-flat-button color="primary" (click)="openForm()">
          <mat-icon>add</mat-icon> Добавить измерение
        </button>
      }
    </div>

    <div class="toolbar-row">
      <mat-form-field appearance="outline" class="grow">
        <mat-label>Поиск</mat-label>
        <mat-icon matPrefix>search</mat-icon>
        <input matInput [value]="search()" (input)="onSearch($event)" placeholder="Глубина, порода, давление, момент…" />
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
        <mat-label>Порода</mat-label>
        <mat-select [value]="rock()" (selectionChange)="rock.set($event.value); load()">
          <mat-option value="">Все породы</mat-option>
          @for (r of rocks; track r) {
            <mat-option [value]="r">{{ r }}</mat-option>
          }
        </mat-select>
      </mat-form-field>

      <mat-form-field appearance="outline" class="depth-field">
        <mat-label>Глубина от, м</mat-label>
        <input matInput type="number" [value]="depthFrom() ?? ''" (input)="onDepthFrom($event)" />
      </mat-form-field>

      <mat-form-field appearance="outline" class="depth-field">
        <mat-label>до, м</mat-label>
        <input matInput type="number" [value]="depthTo() ?? ''" (input)="onDepthTo($event)" />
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
            <td mat-cell *matCellDef="let m">{{ m.depth }}</td>
          </ng-container>
          <ng-container matColumnDef="dominantRock">
            <th mat-header-cell *matHeaderCellDef mat-sort-header>Порода</th>
            <td mat-cell *matCellDef="let m">{{ m.dominantRock }}</td>
          </ng-container>
          <ng-container matColumnDef="pressureAtm">
            <th mat-header-cell *matHeaderCellDef mat-sort-header>P, атм</th>
            <td mat-cell *matCellDef="let m">{{ m.pressureAtm | number:'1.0-3' }}</td>
          </ng-container>
          <ng-container matColumnDef="torqueKNm">
            <th mat-header-cell *matHeaderCellDef mat-sort-header>M, кН·м</th>
            <td mat-cell *matCellDef="let m">{{ m.torqueKNm | number:'1.0-3' }}</td>
          </ng-container>
          <ng-container matColumnDef="ropMh">
            <th mat-header-cell *matHeaderCellDef mat-sort-header>ROP, м/ч</th>
            <td mat-cell *matCellDef="let m">{{ m.ropMh | number:'1.0-2' }}</td>
          </ng-container>
          <ng-container matColumnDef="dmk">
            <th mat-header-cell *matHeaderCellDef mat-sort-header>ДМК</th>
            <td mat-cell *matCellDef="let m">{{ m.dmk | number:'1.0-3' }}</td>
          </ng-container>
          <ng-container matColumnDef="mudDensityIn">
            <th mat-header-cell *matHeaderCellDef mat-sort-header>Плотность</th>
            <td mat-cell *matCellDef="let m">{{ m.mudDensityIn }}</td>
          </ng-container>
          <ng-container matColumnDef="tempOut">
            <th mat-header-cell *matHeaderCellDef mat-sort-header>T вых., °C</th>
            <td mat-cell *matCellDef="let m">{{ m.tempOut }}</td>
          </ng-container>
          <ng-container matColumnDef="methane">
            <th mat-header-cell *matHeaderCellDef mat-sort-header>Метан</th>
            <td mat-cell *matCellDef="let m">{{ m.methane }}</td>
          </ng-container>
          <ng-container matColumnDef="ethane">
            <th mat-header-cell *matHeaderCellDef mat-sort-header>Этан</th>
            <td mat-cell *matCellDef="let m">{{ m.ethane }}</td>
          </ng-container>
          <ng-container matColumnDef="actions">
            <th mat-header-cell *matHeaderCellDef></th>
            <td mat-cell *matCellDef="let m" class="cell-actions">
              @if (auth.isAdmin()) {
                <button mat-icon-button (click)="openForm(m)" title="Редактировать"><mat-icon>edit</mat-icon></button>
                <button mat-icon-button (click)="remove(m)" title="Удалить"><mat-icon>delete</mat-icon></button>
              }
            </td>
          </ng-container>
          <tr mat-header-row *matHeaderRowDef="columns"></tr>
          <tr mat-row *matRowDef="let row; columns: columns"></tr>
        </table>
        @if (!filtered().length) { <div class="empty">Измерений не найдено</div> }
      </div>
    } @else {
      <div class="cards-grid">
        @for (m of paged(); track m.id) {
          <mat-card>
            <mat-card-header>
              <mat-card-title>{{ m.depth }} м</mat-card-title>
              <mat-card-subtitle>{{ m.dominantRock }} · скважина {{ m.wellId }}</mat-card-subtitle>
            </mat-card-header>
            <mat-card-content>
              <p><b>P:</b> {{ m.pressureAtm | number:'1.0-2' }} атм &nbsp; <b>M:</b> {{ m.torqueKNm | number:'1.0-2' }} кН·м</p>
              <p><b>ROP:</b> {{ m.ropMh | number:'1.0-2' }} м/ч &nbsp; <b>ДМК:</b> {{ m.dmk | number:'1.0-2' }} мин/м</p>
              <p><b>Раствор:</b> {{ m.mudDensityIn | number:'1.2-2' }} г/см³, {{ m.tempOut | number:'1.0-2' }} °C</p>
              <p><b>Газ:</b> метан {{ m.methane | number:'1.0-3' }} %, этан {{ m.ethane | number:'1.0-3' }} %</p>
            </mat-card-content>
            @if (auth.isAdmin()) {
              <mat-card-actions align="end">
                <button mat-button (click)="openForm(m)"><mat-icon>edit</mat-icon> Изменить</button>
                <button mat-button class="delete-btn" (click)="remove(m)"><mat-icon>delete</mat-icon> Удалить</button>
              </mat-card-actions>
            }
          </mat-card>
        } @empty {
          <div class="empty">Измерений не найдено</div>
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
  styles: [`.depth-field { width: 120px; }`]
})
export class MeasurementsComponent {
  private readonly api = inject(ApiService);
  private readonly dialog = inject(MatDialog);
  private readonly snack = inject(MatSnackBar);
  readonly auth = inject(AuthService);

  readonly rocks = ['Песчаник', 'Алевролит', 'Аргиллит'];
  readonly wells = signal<Well[]>([]);
  readonly items = signal<Measurement[]>([]);
  readonly view = signal<'table' | 'cards'>('table');
  readonly loading = signal(false);

  readonly search = signal('');
  readonly wellId = signal<number | null>(null);
  readonly rock = signal('');
  readonly depthFrom = signal<number | null>(null);
  readonly depthTo = signal<number | null>(null);
  readonly sortActive = signal('');
  readonly sortDir = signal<'asc' | 'desc' | ''>('');
  readonly pageIndex = signal(0);
  readonly pageSize = signal(25);

  readonly filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    const from = this.depthFrom();
    const to = this.depthTo();
    return this.items().filter(m =>
      (!q || `${m.depth} ${m.dominantRock} ${m.pressureAtm} ${m.torqueKNm} ${m.ropMh} ${m.dmk} ${m.mudDensityIn} ${m.tempOut} ${m.methane} ${m.ethane}`.toLowerCase().includes(q)) &&
      (from === null || m.depth >= from) &&
      (to === null || m.depth <= to)
    );
  });

  readonly sorted = computed(() => sortItems(this.filtered(), this.sortActive(), this.sortDir()));

  readonly paged = computed(() => {
    const start = this.pageIndex() * this.pageSize();
    return this.sorted().slice(start, start + this.pageSize());
  });

  readonly columns = ['depth', 'dominantRock', 'pressureAtm', 'torqueKNm', 'ropMh', 'dmk', 'mudDensityIn', 'tempOut', 'methane', 'ethane', 'actions'];

  constructor() {
    this.api.getWells().subscribe(data => this.wells.set(data));
    this.load();
  }

  onSearch(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
    this.pageIndex.set(0);
  }

  onDepthFrom(event: Event): void {
    this.depthFrom.set(this.numOrNull((event.target as HTMLInputElement).value));
    this.pageIndex.set(0);
  }

  onDepthTo(event: Event): void {
    this.depthTo.set(this.numOrNull((event.target as HTMLInputElement).value));
    this.pageIndex.set(0);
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
    this.api.getMeasurements({ wellId: this.wellId(), rock: this.rock() || null }).subscribe({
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

  openForm(measurement?: Measurement): void {
    const ref = this.dialog.open(MeasurementDialogComponent, {
      data: { measurement, wells: this.wells() },
      width: '720px'
    });
    ref.afterClosed().subscribe((value: Omit<Measurement, 'id'> | undefined) => {
      if (!value) return;
      const onDone = () => {
        this.toast(measurement ? 'Измерение обновлено' : 'Измерение создано');
        this.load();
      };
      const onError = (err: any) => this.toast(apiError(err));
      if (measurement) {
        this.api.updateMeasurement(measurement.id, value).subscribe({ next: onDone, error: onError });
      } else {
        this.api.createMeasurement(value).subscribe({ next: onDone, error: onError });
      }
    });
  }

  remove(m: Measurement): void {
    if (!confirm(`Удалить измерение на глубине ${m.depth} м? Прогнозы на этой глубине также удалятся.`)) return;
    this.api.deleteMeasurement(m.id).subscribe({
      next: () => {
        this.toast('Измерение удалено');
        this.load();
      },
      error: err => this.toast(apiError(err))
    });
  }

  private toast(message: string): void {
    this.snack.open(message, 'OK', { duration: 4000 });
  }
}
