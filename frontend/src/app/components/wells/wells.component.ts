import { Component, computed, inject, signal } from '@angular/core';
import { AbstractControl, NonNullableFormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { MatDialog, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Sort } from '@angular/material/sort';
import { PageEvent } from '@angular/material/paginator';
import { ApiService, apiError } from '../../services/api.service';
import { AuthService } from '../../services/auth.service';
import { Well } from '../../models';
import { MATERIAL_IMPORTS } from '../../material';
import { sortItems } from '../../utils';

function depthRangeValidator(group: AbstractControl): ValidationErrors | null {
  const from = group.get('depthFrom')?.value;
  const to = group.get('depthTo')?.value;
  return from != null && to != null && to <= from ? { range: true } : null;
}

@Component({
  selector: 'app-well-dialog',
  imports: [ReactiveFormsModule, ...MATERIAL_IMPORTS],
  template: `
    <h2 mat-dialog-title>{{ data.well ? 'Редактирование скважины' : 'Новая скважина' }}</h2>
    <mat-dialog-content>
      <form [formGroup]="form" class="dialog-form" (ngSubmit)="save()">
        <mat-form-field appearance="outline">
          <mat-label>Название</mat-label>
          <input matInput formControlName="name" />
          @if (form.controls.name.touched && form.controls.name.invalid) {
            <mat-error>Введите название (минимум 2 символа)</mat-error>
          }
        </mat-form-field>
        <div class="form-grid">
          <mat-form-field appearance="outline">
            <mat-label>Месторождение</mat-label>
            <input matInput formControlName="field" />
            @if (form.controls.field.touched && form.controls.field.invalid) {
              <mat-error>Обязательное поле</mat-error>
            }
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Куст</mat-label>
            <input matInput formControlName="cluster" />
            @if (form.controls.cluster.touched && form.controls.cluster.invalid) {
              <mat-error>Обязательное поле</mat-error>
            }
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Глубина от, м</mat-label>
            <input matInput type="number" formControlName="depthFrom" />
            @if (form.controls.depthFrom.touched && form.controls.depthFrom.invalid) {
              <mat-error>Положительное число</mat-error>
            }
          </mat-form-field>
          <mat-form-field appearance="outline">
            <mat-label>Глубина до, м</mat-label>
            <input matInput type="number" formControlName="depthTo" />
            @if (form.controls.depthTo.touched && form.hasError('range')) {
              <mat-error>Должна быть больше «от»</mat-error>
            } @else if (form.controls.depthTo.touched && form.controls.depthTo.invalid) {
              <mat-error>Положительное число</mat-error>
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
export class WellDialogComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  readonly ref = inject(MatDialogRef<WellDialogComponent>);
  readonly data = inject<{ well?: Well }>(MAT_DIALOG_DATA);

  readonly form = this.fb.group(
    {
      name: [this.data.well?.name ?? '', [Validators.required, Validators.minLength(2)]],
      field: [this.data.well?.field ?? 'Приобское', Validators.required],
      cluster: [this.data.well?.cluster ?? '', Validators.required],
      depthFrom: [this.data.well?.depthFrom ?? 0, [Validators.required, Validators.min(1)]],
      depthTo: [this.data.well?.depthTo ?? 0, [Validators.required, Validators.min(1)]]
    },
    { validators: depthRangeValidator }
  );

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.ref.close(this.form.getRawValue());
  }
}

@Component({
  selector: 'app-wells',
  imports: [ReactiveFormsModule, ...MATERIAL_IMPORTS],
  template: `
    <div class="page-head">
      <h2>Скважины</h2>
      @if (auth.isAdmin()) {
        <button mat-flat-button color="primary" (click)="openForm()">
          <mat-icon>add</mat-icon> Добавить скважину
        </button>
      }
    </div>

    <div class="toolbar-row">
      <mat-form-field appearance="outline" class="grow">
        <mat-label>Поиск</mat-label>
        <mat-icon matPrefix>search</mat-icon>
        <input matInput [value]="search()" (input)="onSearch($event)" placeholder="Название, месторождение, куст" />
      </mat-form-field>
      <mat-button-toggle-group [value]="view()" (change)="view.set($event.value)" aria-label="Вид">
        <mat-button-toggle value="table"><mat-icon>table_rows</mat-icon> Таблица</mat-button-toggle>
        <mat-button-toggle value="cards"><mat-icon>grid_view</mat-icon> Карточки</mat-button-toggle>
      </mat-button-toggle-group>
    </div>

    @if (loading()) { <mat-progress-bar mode="indeterminate" /> }

    @if (view() === 'table') {
      <div class="table-wrap">
        <table mat-table [dataSource]="paged()" matSort [matSortActive]="sortActive()" [matSortDirection]="sortDir()" (matSortChange)="onSort($event)">
          <ng-container matColumnDef="name">
            <th mat-header-cell *matHeaderCellDef mat-sort-header>Название</th>
            <td mat-cell *matCellDef="let w">{{ w.name }}</td>
          </ng-container>
          <ng-container matColumnDef="field">
            <th mat-header-cell *matHeaderCellDef mat-sort-header>Месторождение</th>
            <td mat-cell *matCellDef="let w">{{ w.field }}</td>
          </ng-container>
          <ng-container matColumnDef="cluster">
            <th mat-header-cell *matHeaderCellDef mat-sort-header>Куст</th>
            <td mat-cell *matCellDef="let w">{{ w.cluster }}</td>
          </ng-container>
          <ng-container matColumnDef="depthFrom">
            <th mat-header-cell *matHeaderCellDef mat-sort-header>От, м</th>
            <td mat-cell *matCellDef="let w">{{ w.depthFrom }}</td>
          </ng-container>
          <ng-container matColumnDef="depthTo">
            <th mat-header-cell *matHeaderCellDef mat-sort-header>До, м</th>
            <td mat-cell *matCellDef="let w">{{ w.depthTo }}</td>
          </ng-container>
          <ng-container matColumnDef="actions">
            <th mat-header-cell *matHeaderCellDef></th>
            <td mat-cell *matCellDef="let w" class="cell-actions">
              @if (auth.isAdmin()) {
                <button mat-icon-button (click)="openForm(w)" title="Редактировать"><mat-icon>edit</mat-icon></button>
                <button mat-icon-button (click)="remove(w)" title="Удалить"><mat-icon>delete</mat-icon></button>
              }
            </td>
          </ng-container>
          <tr mat-header-row *matHeaderRowDef="columns"></tr>
          <tr mat-row *matRowDef="let row; columns: columns"></tr>
        </table>
        @if (!filtered().length) { <div class="empty">Скважин не найдено</div> }
      </div>
    } @else {
      <div class="cards-grid">
        @for (w of paged(); track w.id) {
          <mat-card>
            <mat-card-header>
              <mat-card-title>{{ w.name }}</mat-card-title>
              <mat-card-subtitle>{{ w.field }} · куст {{ w.cluster }}</mat-card-subtitle>
            </mat-card-header>
            <mat-card-content>
              <p>Интервал бурения: <b>{{ w.depthFrom }}–{{ w.depthTo }} м</b></p>
              <p class="muted">Id: {{ w.id }}</p>
            </mat-card-content>
            @if (auth.isAdmin()) {
              <mat-card-actions align="end">
                <button mat-button (click)="openForm(w)"><mat-icon>edit</mat-icon> Изменить</button>
                <button mat-button class="delete-btn" (click)="remove(w)"><mat-icon>delete</mat-icon> Удалить</button>
              </mat-card-actions>
            }
          </mat-card>
        } @empty {
          <div class="empty">Скважин не найдено</div>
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
  `
})
export class WellsComponent {
  private readonly api = inject(ApiService);
  private readonly dialog = inject(MatDialog);
  private readonly snack = inject(MatSnackBar);
  readonly auth = inject(AuthService);

  readonly wells = signal<Well[]>([]);
  readonly search = signal('');
  readonly view = signal<'table' | 'cards'>('table');
  readonly loading = signal(false);
  readonly sortActive = signal('');
  readonly sortDir = signal<'asc' | 'desc' | ''>('');
  readonly pageIndex = signal(0);
  readonly pageSize = signal(25);

  readonly filtered = computed(() => {
    const q = this.search().trim().toLowerCase();
    return this.wells().filter(w => !q || `${w.name} ${w.field} ${w.cluster}`.toLowerCase().includes(q));
  });

  readonly sorted = computed(() => sortItems(this.filtered(), this.sortActive(), this.sortDir()));

  readonly paged = computed(() => {
    const start = this.pageIndex() * this.pageSize();
    return this.sorted().slice(start, start + this.pageSize());
  });

  readonly columns = ['name', 'field', 'cluster', 'depthFrom', 'depthTo', 'actions'];

  constructor() {
    this.load();
  }

  onSearch(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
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
    this.api.getWells().subscribe({
      next: data => {
        if (seq !== this.loadSeq) return;
        this.wells.set(data);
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

  openForm(well?: Well): void {
    const ref = this.dialog.open(WellDialogComponent, { data: { well }, width: '540px' });
    ref.afterClosed().subscribe((value: Omit<Well, 'id'> | undefined) => {
      if (!value) return;
      const onDone = () => {
        this.toast(well ? 'Скважина обновлена' : 'Скважина создана');
        this.load();
      };
      const onError = (err: any) => this.toast(apiError(err));
      if (well) {
        this.api.updateWell(well.id, value).subscribe({ next: onDone, error: onError });
      } else {
        this.api.createWell(value).subscribe({ next: onDone, error: onError });
      }
    });
  }

  remove(well: Well): void {
    if (!confirm(`Удалить скважину «${well.name}»?`)) return;
    this.api.deleteWell(well.id).subscribe({
      next: () => {
        this.toast('Скважина удалена');
        this.load();
      },
      error: err => this.toast(apiError(err))
    });
  }

  private toast(message: string): void {
    this.snack.open(message, 'OK', { duration: 4000 });
  }
}
