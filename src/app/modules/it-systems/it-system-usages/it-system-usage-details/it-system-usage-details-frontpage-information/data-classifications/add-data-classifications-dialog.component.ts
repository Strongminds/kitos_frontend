import { AsyncPipe } from '@angular/common';
import { Component, inject, OnInit } from '@angular/core';
import { MatDialogRef } from '@angular/material/dialog';
import { createSelector, Store } from '@ngrx/store';
import { APIRegularOptionResponseDTO } from 'src/app/api/v2';
import { ButtonComponent } from 'src/app/shared/components/buttons/button/button.component';
import { DialogActionsComponent } from 'src/app/shared/components/dialogs/dialog-actions/dialog-actions.component';
import { DialogComponent } from 'src/app/shared/components/dialogs/dialog/dialog.component';
import { MultiSelectDropdownComponent } from 'src/app/shared/components/dropdowns/multi-select-dropdown/multi-select-dropdown.component';
import { StandardVerticalContentGridComponent } from 'src/app/shared/components/standard-vertical-content-grid/standard-vertical-content-grid.component';
import { mapRegularOptionToMultiSelectItem } from 'src/app/shared/models/dropdown-option.model';
import {
  selectItSystemUsageDataClassifications,
  selectItSystemUsageIsPatching,
} from 'src/app/store/it-system-usage/selectors';
import { RegularOptionTypeActions } from 'src/app/store/regular-option-type-store/actions';
import { selectRegularOptionTypes } from 'src/app/store/regular-option-type-store/selectors';

const dataClassificationOptionType = 'it-system_usage-data-classification-type';
const selectAvailableDataClassificationOptions = createSelector(
  selectRegularOptionTypes(dataClassificationOptionType),
  selectItSystemUsageDataClassifications,
  (options, classifications) => {
    const assignedUuids = new Set(classifications.map(({ uuid }) => uuid));
    return (options ?? []).filter(({ uuid }) => !assignedUuids.has(uuid)).map(mapRegularOptionToMultiSelectItem);
  },
);

@Component({
  selector: 'app-add-data-classifications-dialog',
  templateUrl: './add-data-classifications-dialog.component.html',
  imports: [
    AsyncPipe,
    ButtonComponent,
    DialogActionsComponent,
    DialogComponent,
    MultiSelectDropdownComponent,
    StandardVerticalContentGridComponent,
  ],
})
export class AddDataClassificationsDialogComponent implements OnInit {
  private readonly store = inject(Store);
  private readonly dialogRef = inject<MatDialogRef<AddDataClassificationsDialogComponent, string[]>>(MatDialogRef);

  public readonly options$ = this.store.select(selectAvailableDataClassificationOptions);
  public readonly isPatching$ = this.store.select(selectItSystemUsageIsPatching);

  public selected: APIRegularOptionResponseDTO[] = [];

  public ngOnInit() {
    this.store.dispatch(RegularOptionTypeActions.getOptions(dataClassificationOptionType));
  }

  public save() {
    this.dialogRef.close(this.selected.map(({ uuid }) => uuid));
  }

  public cancel() {
    this.dialogRef.close();
  }
}
