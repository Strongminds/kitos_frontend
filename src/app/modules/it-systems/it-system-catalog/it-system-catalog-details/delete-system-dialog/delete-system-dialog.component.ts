import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { finalize } from 'rxjs';
import { ButtonComponent } from 'src/app/shared/components/buttons/button/button.component';
import { IconButtonComponent } from 'src/app/shared/components/buttons/icon-button/icon-button.component';
import { CardComponent } from 'src/app/shared/components/card/card.component';
import { CheckboxComponent } from 'src/app/shared/components/checkbox/checkbox.component';
import { ContentSpaceBetweenComponent } from 'src/app/shared/components/content-space-between/content-space-between.component';
import { DialogActionsComponent } from 'src/app/shared/components/dialogs/dialog-actions/dialog-actions.component';
import { ScrollbarDialogComponent } from 'src/app/shared/components/dialogs/dialog/scrollbar-dialog/scrollbar-dialog.component';
import { GridUsagesDropdownDialogComponent } from 'src/app/shared/components/grid/it-system-usage-column/grid-usages-dropdown-dialog/grid-usages-dropdown-dialog.component';
import { ArrowRightIconComponent } from 'src/app/shared/components/icons/arrow-right-icon.component';
import { LoadingComponent } from 'src/app/shared/components/loading/loading.component';
import { NativeTableComponent } from 'src/app/shared/components/native-table/native-table.component';
import { ParagraphComponent } from 'src/app/shared/components/paragraph/paragraph.component';
import { StandardVerticalContentGridComponent } from 'src/app/shared/components/standard-vertical-content-grid/standard-vertical-content-grid.component';
import { IdentityNamePair } from 'src/app/shared/models/identity-name-pair.model';

interface SystemRemovalConflicts {
  usingOrganizations: IdentityNamePair[];
  childSystems: IdentityNamePair[];
  exhibitedInterfaces: IdentityNamePair[];
}

export interface DeleteSystemDialogData {
  systemUuid: string;
  systemName: string;
}

@Component({
  selector: 'app-delete-system-dialog',
  templateUrl: './delete-system-dialog.component.html',
  imports: [
    ArrowRightIconComponent,
    ButtonComponent,
    CardComponent,
    CheckboxComponent,
    ContentSpaceBetweenComponent,
    DialogActionsComponent,
    IconButtonComponent,
    LoadingComponent,
    NativeTableComponent,
    ParagraphComponent,
    ScrollbarDialogComponent,
    StandardVerticalContentGridComponent,
  ],
})
export class DeleteSystemDialogComponent implements OnInit {
  private readonly data = inject<DeleteSystemDialogData>(MAT_DIALOG_DATA);
  private readonly http = inject(HttpClient);
  private readonly dialog = inject(MatDialog);
  private readonly dialogRef = inject(MatDialogRef<DeleteSystemDialogComponent, boolean>);
  private readonly destroyRef = inject(DestroyRef);
  private readonly systemUrl = '/api/v2/internal/it-systems/' + encodeURIComponent(this.data.systemUuid);

  public readonly systemName = this.data.systemName;
  public readonly conflicts = signal<SystemRemovalConflicts | undefined>(undefined);
  public readonly loading = signal(false);
  public readonly deleting = signal(false);
  public readonly previewFailed = signal(false);
  public readonly deleteFailed = signal(false);
  public acceptedConsequences = false;

  public readonly hasConflicts = computed(() => {
    const conflicts = this.conflicts();
    return !!conflicts && [conflicts.usingOrganizations, conflicts.childSystems, conflicts.exhibitedInterfaces].some(
      (dependencies) => dependencies.length > 0,
    );
  });

  ngOnInit(): void {
    this.loadConflicts();
  }

  public loadConflicts(): void {
    this.previewFailed.set(false);
    this.deleteFailed.set(false);
    this.acceptedConsequences = false;
    this.conflicts.set(undefined);
    this.loading.set(true);
    this.http
      .get<SystemRemovalConflicts>(this.systemUrl + '/conflicts')
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (conflicts) => this.conflicts.set(conflicts),
        error: () => this.previewFailed.set(true),
      });
  }

  public moveUsage(organization: IdentityNamePair): void {
    const dialogRef = this.dialog.open(GridUsagesDropdownDialogComponent, { width: '700px' });
    dialogRef.componentInstance.rowEntityIdentifier = this.data.systemUuid;
    dialogRef.componentInstance.usingOrganization = organization;
    dialogRef.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((migrated) => {
      if (migrated) this.loadConflicts();
    });
  }

  public deleteSystem(): void {
    const hasConflicts = this.hasConflicts();
    if (!this.conflicts() || this.deleting() || (hasConflicts && !this.acceptedConsequences)) return;

    this.deleteFailed.set(false);
    this.deleting.set(true);
    this.dialogRef.disableClose = true;
    this.http
      .delete<void>(this.systemUrl, { params: { enforceDeletion: hasConflicts } })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this.deleting.set(false);
          this.dialogRef.disableClose = false;
        }),
      )
      .subscribe({
        next: () => this.dialogRef.close(true),
        error: (error: HttpErrorResponse) => {
          if (error.status === 409) this.loadConflicts();
          else this.deleteFailed.set(true);
        },
      });
  }

  public cancel(): void {
    this.dialogRef.close();
  }
}
