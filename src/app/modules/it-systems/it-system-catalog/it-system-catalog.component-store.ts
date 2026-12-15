import { Inject, Injectable } from '@angular/core';
import { ComponentStore } from '@ngrx/component-store';
import { concatLatestFrom, tapResponse } from '@ngrx/operators';

import { Store } from '@ngrx/store';
import { first, map, mergeMap, Observable, of, switchMap } from 'rxjs';
import { ItSystemUsageV2Service } from 'src/app/api/v2';
import { filterNullish } from 'src/app/shared/pipes/filter-nullish';
import { selectItSystemUuid } from 'src/app/store/it-system/selectors';
import { selectOrganizationUuid } from 'src/app/store/user-store/selectors';

interface State {
  systemUsageUuid: string | undefined;
}

@Injectable()
export class ITSystemCatalogComponentStore extends ComponentStore<State> {
  public readonly systemUsageUuid$ = this.select((state) => state.systemUsageUuid);

  constructor(
    @Inject(ItSystemUsageV2Service) protected apiItSystemUsageService: ItSystemUsageV2Service,
    protected store: Store,
  ) {
    super({ systemUsageUuid: undefined });
  }

  private setSystemUsageUuid = this.updater(
    (state, systemUsageUuid: string | undefined): State => ({
      ...state,
      systemUsageUuid,
    }),
  );

  public getSystemUsageUuidByItSystemAndOrganization = this.effect((systemUuid$: Observable<string | undefined>) =>
    systemUuid$.pipe(
      mergeMap((systemUuid) =>
        (systemUuid ? of(systemUuid) : this.store.select(selectItSystemUuid).pipe(filterNullish())).pipe(
          first(),
          mergeMap((itSystemUuid) =>
            this.findUsageUuid(itSystemUuid).pipe(
              tapResponse({
                next: (usageUuid) => this.setSystemUsageUuid(usageUuid),
                error: (e) => console.error(e),
              }),
            ),
          ),
        ),
      ),
    ),
  );

  public getDeletableUsageUuid(systemUuid: string): Observable<string | undefined> {
    return this.findUsageUuid(systemUuid).pipe(
      switchMap((systemUsageUuid) => {
        if (!systemUsageUuid) return of(undefined);
        return this.apiItSystemUsageService
          .getSingleItSystemUsageV2GetItSystemUsagePermissions({ systemUsageUuid })
          .pipe(map((permissions) => (permissions.delete === true ? systemUsageUuid : undefined)));
      }),
    );
  }

  private findUsageUuid(systemUuid: string): Observable<string | undefined> {
    return of(systemUuid).pipe(
      concatLatestFrom(() => this.store.select(selectOrganizationUuid).pipe(filterNullish())),
      switchMap(([itSystemUuid, organizationUuid]) =>
        this.apiItSystemUsageService.getManyItSystemUsageV2GetItSystemUsages({ systemUuid: itSystemUuid, organizationUuid }),
      ),
      map((usages) => usages.length === 1 ? usages[0].uuid : undefined),
    );
  }
}
