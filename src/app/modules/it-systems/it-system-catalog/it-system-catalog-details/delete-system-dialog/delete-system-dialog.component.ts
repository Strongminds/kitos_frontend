import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { ButtonComponent } from 'src/app/shared/components/buttons/button/button.component';
import { CheckboxComponent } from 'src/app/shared/components/checkbox/checkbox.component';
import { DialogActionsComponent } from 'src/app/shared/components/dialogs/dialog-actions/dialog-actions.component';
import { ScrollbarDialogComponent } from 'src/app/shared/components/dialogs/dialog/scrollbar-dialog/scrollbar-dialog.component';
import { GridUsagesDropdownDialogComponent } from 'src/app/shared/components/grid/it-system-usage-column/grid-usages-dropdown-dialog/grid-usages-dropdown-dialog.component';
import { LoadingComponent } from 'src/app/shared/components/loading/loading.component';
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
  templateUrl: './delete-system-dialog.component.html',
  imports: [
    ButtonComponent,
    CheckboxComponent,
    DialogActionsComponent,
    LoadingComponent,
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
  public readonly error = signal<string | undefined>(undefined);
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
    this.acceptedConsequences = false;
    this.conflicts.set(undefined);
    this.error.set(undefined);
    this.loading.set(true);
    this.http
      .get<SystemRemovalConflicts>(this.systemUrl + '/conflicts')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (conflicts) => {
          this.conflicts.set(conflicts);
          this.loading.set(false);
        },
        error: () => {
          this.loading.set(false);
          this.error.set($localize`Konsekvenserne kunne ikke hentes. Prøv igen.`);
        },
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

    this.error.set(undefined);
    this.deleting.set(true);
    this.dialogRef.disableClose = true;
    this.http
      .delete<void>(this.systemUrl, { params: { enforceDeletion: hasConflicts } })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => this.dialogRef.close(true),
        error: (error: HttpErrorResponse) => {
          this.deleting.set(false);
          this.dialogRef.disableClose = false;
          if (error.status === 409) {
            this.loadConflicts();
          } else {
            this.error.set($localize`IT systemet kunne ikke slettes. Prøv igen.`);
          }
        },
      });
  }

  public cancel(): void {
    this.dialogRef.close();
  }
}
