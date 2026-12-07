import { AsyncPipe } from '@angular/common';
import { Component, Input, OnInit } from '@angular/core';
import { Actions } from '@ngrx/effects';
import { Store } from '@ngrx/store';
import { ColumnComponent, FilterService } from '@progress/kendo-angular-grid';
import { CompositeFilterDescriptor } from '@progress/kendo-data-query';
import {
  BehaviorSubject,
  catchError,
  combineLatest,
  exhaustMap,
  map,
  Observable,
  of,
  startWith,
  Subject,
  switchMap,
} from 'rxjs';
import type { APIRegularOptionResponseDTO } from 'src/app/api/v2';
import { initializeApplyFilterSubscription } from 'src/app/shared/helpers/grid-filter.helpers';
import type { RegularOptionType } from 'src/app/shared/models/options/regular-option-types.model';
import type { RegistrationEntityTypes } from 'src/app/shared/models/registrations/registration-entity-categories.model';
import { filterNullish } from 'src/app/shared/pipes/filter-nullish';
import { RegularOptionTypeService } from 'src/app/shared/services/regular-option-type.service';
import { selectOrganizationUuid } from 'src/app/store/user-store/selectors';
import { DropdownComponent } from '../../dropdowns/dropdown/dropdown.component';
import { AppBaseFilterCellComponent } from '../app-base-filter-cell.component';

interface ChoiceTypeOptionsState {
  options: APIRegularOptionResponseDTO[];
  loading: boolean;
  failed: boolean;
}

@Component({
  selector: 'app-choice-type-text-filter',
  templateUrl: './choice-type-text-filter.component.html',
  imports: [AsyncPipe, DropdownComponent],
})
export class ChoiceTypeTextFilterComponent extends AppBaseFilterCellComponent implements OnInit {
  @Input() override filter!: CompositeFilterDescriptor;
  @Input() override column!: ColumnComponent;
  @Input({ required: true }) choiceTypeName!: RegularOptionType;
  @Input() entityType!: RegistrationEntityTypes;

  private readonly selectedName$ = new BehaviorSubject<string | undefined>(undefined);
  private readonly retryOptions$ = new Subject<void>();
  public selection$!: Observable<ChoiceTypeOptionsState & {
    selectedOption: APIRegularOptionResponseDTO | undefined;
  }>;

  constructor(
    filterService: FilterService,
    private readonly store: Store,
    private readonly actions$: Actions,
    private readonly optionTypeService: RegularOptionTypeService,
  ) {
    super(filterService);
  }

  public ngOnInit(): void {
    this.selection$ = this.observeSelection();
    this.selectedName$.next(this.getColumnFilter()?.value);
    this.subscriptions.add(
      initializeApplyFilterSubscription(this.actions$, this.entityType, this.column.field, (filter) =>
        this.selectedName$.next(filter?.value),
      ),
    );
  }

  public didChange(option?: APIRegularOptionResponseDTO | null): void {
    this.selectedName$.next(option?.name);
    this.applyFilter(
      option
        ? this.updateFilter({ field: this.column.field, operator: 'contains', value: option.name })
        : this.removeFilter(this.column.field),
    );
  }

  public retryFailedLoad(loadFailed: boolean): void {
    if (loadFailed) {
      this.retryOptions$.next();
    }
  }

  private observeSelection() {
    const options$ = this.store.select(selectOrganizationUuid).pipe(
      filterNullish(),
      switchMap((organizationUuid) => this.loadOptions(organizationUuid)),
    );
    return combineLatest([options$, this.selectedName$]).pipe(
      map(([state, name]) => ({
        ...state,
        selectedOption: state.options.find((option) => option.name === name),
      })),
    );
  }

  private loadOptions(organizationUuid: string): Observable<ChoiceTypeOptionsState> {
    return this.retryOptions$.pipe(
      startWith(undefined),
      exhaustMap(() =>
        this.optionTypeService.getAvailableOptions(organizationUuid, this.choiceTypeName).pipe(
          map((options) => ({ options, loading: false, failed: false })),
          startWith({ options: [], loading: true, failed: false }),
          catchError(() => of({ options: [], loading: false, failed: true })),
        ),
      ),
    );
  }
}
