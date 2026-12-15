import { Component, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { tapResponse } from '@ngrx/operators';
import { Store } from '@ngrx/store';
import { EMPTY, exhaustMap, filter, map, Subject, switchMap, tap } from 'rxjs';
import { OrganizationsInternalV2Service } from 'src/app/api/v2';
import { CheckboxButtonComponent } from 'src/app/shared/components/buttons/checkbox-button/checkbox-button.component';
import { ParagraphComponent } from 'src/app/shared/components/paragraph/paragraph.component';
import { NotificationService } from 'src/app/shared/services/notification.service';
import { selectOrganizationUuid } from 'src/app/store/user-store/selectors';

@Component({
  selector: 'app-system-usage-deletion-restriction',
  imports: [CheckboxButtonComponent, ParagraphComponent],
  template: `
    <app-checkbox-button
      data-cy="restrict-system-usage-deletion"
      [value]="checked()"
      [disabled]="disabled()"
      [backgroundWhite]="true"
      (valueChange)="changeRestriction($event)"
    >
      <app-paragraph [bold]="true" paragraphSize="medium" i18n>
        Kun lokale administratorer må slette systemanvendelser
      </app-paragraph>
    </app-checkbox-button>
  `,
})
export class SystemUsageDeletionRestrictionComponent {
  private readonly changes$ = new Subject<boolean>();
  protected readonly checked = signal(false);
  protected readonly disabled = signal(true);

  constructor(
    store: Store,
    private readonly organizationsApi: OrganizationsInternalV2Service,
    private readonly notifications: NotificationService,
  ) {
    store
      .select(selectOrganizationUuid)
      .pipe(
        switchMap((organizationUuid) => this.watchRestriction(organizationUuid)),
        takeUntilDestroyed(),
      )
      .subscribe();
  }

  protected changeRestriction(value: boolean): void {
    this.changes$.next(value);
  }

  private watchRestriction(organizationUuid: string | undefined) {
    this.checked.set(false);
    this.disabled.set(true);
    if (!organizationUuid) return EMPTY;

    return this.organizationsApi
      .getSingleOrganizationsInternalV2GetSystemUsageDeletionRestriction({ organizationUuid })
      .pipe(
        map(({ restrictSystemUsageDeletion }) => restrictSystemUsageDeletion ?? false),
        tapResponse({
          next: (value) => this.showSavedRestriction(value),
          error: () =>
            this.notifications.showError($localize`Kunne ikke hente indstillingen for sletning af systemanvendelser`),
        }),
        switchMap((value) => this.watchRestrictionChanges(organizationUuid, value)),
      );
  }

  private watchRestrictionChanges(organizationUuid: string, initialValue: boolean) {
    let savedValue = initialValue;
    return this.changes$.pipe(
      filter((value) => value !== savedValue),
      exhaustMap((value) =>
        this.saveRestriction(organizationUuid, value, savedValue).pipe(
          tap((responseValue) => {
            savedValue = responseValue;
          }),
        ),
      ),
    );
  }

  private saveRestriction(organizationUuid: string, value: boolean, savedValue: boolean) {
    this.checked.set(value);
    this.disabled.set(true);
    return this.organizationsApi
      .patchSingleOrganizationsInternalV2PatchSystemUsageDeletionRestriction({
        organizationUuid,
        aPISystemUsageDeletionRestrictionRequestDTO: { restrictSystemUsageDeletion: value },
      })
      .pipe(
        map(({ restrictSystemUsageDeletion }) => restrictSystemUsageDeletion ?? value),
        tapResponse({
          next: (responseValue) => this.showSavedRestriction(responseValue),
          error: () => {
            this.showSavedRestriction(savedValue);
            this.notifications.showError($localize`Kunne ikke gemme indstillingen for sletning af systemanvendelser`);
          },
        }),
      );
  }

  private showSavedRestriction(value: boolean): void {
    this.checked.set(value);
    this.disabled.set(false);
  }
}
