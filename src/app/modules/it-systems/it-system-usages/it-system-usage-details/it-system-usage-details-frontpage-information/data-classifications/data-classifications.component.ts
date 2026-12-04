import { AsyncPipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { Store } from '@ngrx/store';
import { filter, Observable, switchMap, take, withLatestFrom } from 'rxjs';
import { BaseComponent } from 'src/app/shared/base/base.component';
import { IconButtonComponent } from 'src/app/shared/components/buttons/icon-button/icon-button.component';
import { CardHeaderComponent } from 'src/app/shared/components/card-header/card-header.component';
import { CardComponent } from 'src/app/shared/components/card/card.component';
import { CollectionExtensionButtonComponent } from 'src/app/shared/components/collection-extension-button/collection-extension-button.component';
import { ContentSpaceBetweenComponent } from 'src/app/shared/components/content-space-between/content-space-between.component';
import { ConfirmationDialogComponent } from 'src/app/shared/components/dialogs/confirmation-dialog/confirmation-dialog.component';
import { EmptyStateComponent } from 'src/app/shared/components/empty-states/empty-state.component';
import { TrashcanIconComponent } from 'src/app/shared/components/icons/trashcan-icon.component';
import { NativeTableComponent } from 'src/app/shared/components/native-table/native-table.component';
import { ParagraphComponent } from 'src/app/shared/components/paragraph/paragraph.component';
import { StandardVerticalContentGridComponent } from 'src/app/shared/components/standard-vertical-content-grid/standard-vertical-content-grid.component';
import {
  mapUIConfigStatusToEnabled,
  mapUIConfigStatusToRecommended,
} from 'src/app/shared/helpers/observable-helpers';
import { ITSystemUsageActions } from 'src/app/store/it-system-usage/actions';
import {
  selectITSystemUsageHasModifyPermission,
  selectItSystemUsageDataClassifications,
  selectItSystemUsageIsPatching,
  selectItSystemUsageUuid,
} from 'src/app/store/it-system-usage/selectors';
import { selectITSystemUsageEnableAndRecommendedDataClassification } from 'src/app/store/organization/ui-module-customization/selectors';
import { AddDataClassificationsDialogComponent } from './add-data-classifications-dialog.component';

@Component({
  selector: 'app-data-classifications',
  templateUrl: './data-classifications.component.html',
  styleUrl: './data-classifications.component.scss',
  imports: [
    AsyncPipe,
    CardComponent,
    CardHeaderComponent,
    CollectionExtensionButtonComponent,
    ContentSpaceBetweenComponent,
    EmptyStateComponent,
    IconButtonComponent,
    NativeTableComponent,
    ParagraphComponent,
    StandardVerticalContentGridComponent,
    TrashcanIconComponent,
  ],
})
export class DataClassificationsComponent extends BaseComponent {
  private readonly store = inject(Store);
  private readonly dialog = inject(MatDialog);
  private readonly fieldStatus$ = this.store.select(selectITSystemUsageEnableAndRecommendedDataClassification);
  private readonly usageUuid$ = this.store.select(selectItSystemUsageUuid);

  public readonly enabled$ = this.fieldStatus$.pipe(mapUIConfigStatusToEnabled());
  public readonly recommended$ = this.fieldStatus$.pipe(mapUIConfigStatusToRecommended());
  public readonly classifications$ = this.store.select(selectItSystemUsageDataClassifications);
  public readonly hasModifyPermission$ = this.store.select(selectITSystemUsageHasModifyPermission);
  public readonly isPatching$ = this.store.select(selectItSystemUsageIsPatching);

  public addClassifications() {
    const dialogRef = this.dialog.open<AddDataClassificationsDialogComponent, undefined, string[]>(
      AddDataClassificationsDialogComponent,
    );
    this.updateAfterDialog(dialogRef.afterClosed(), (selected, current) =>
      selected?.length ? [...new Set([...current, ...selected])] : undefined,
    );
  }

  public deleteClassification(uuid: string) {
    const dialogRef = this.dialog.open<ConfirmationDialogComponent, undefined, boolean>(ConfirmationDialogComponent);
    dialogRef.componentInstance.confirmColor = 'warn';
    this.updateAfterDialog(dialogRef.afterClosed(), (confirmed, current) =>
      confirmed ? current.filter((classificationUuid) => classificationUuid !== uuid) : undefined,
    );
  }

  private updateAfterDialog<T>(
    result$: Observable<T | undefined>,
    update: (result: T | undefined, current: string[]) => string[] | undefined,
  ) {
    this.subscriptions.add(
      this.usageUuid$.pipe(
        // Capture the usage when the dialog opens and discard its result if the usage changes.
        take(1),
        switchMap((openedForUuid) =>
          result$.pipe(
            withLatestFrom(this.usageUuid$, this.classifications$, this.hasModifyPermission$, this.isPatching$),
            filter(
              ([, currentUuid, , canModify, isPatching]) =>
                !!openedForUuid && openedForUuid === currentUuid && canModify === true && !isPatching,
            ),
          ),
        ),
      ).subscribe(([result, , classifications]) =>
        this.patchClassifications(update(result, classifications.map(({ uuid }) => uuid))),
      ),
    );
  }

  private patchClassifications(dataClassificationUuids: string[] | undefined) {
    if (dataClassificationUuids) {
      this.store.dispatch(ITSystemUsageActions.patchITSystemUsage({ general: { dataClassificationUuids } }));
    }
  }
}
