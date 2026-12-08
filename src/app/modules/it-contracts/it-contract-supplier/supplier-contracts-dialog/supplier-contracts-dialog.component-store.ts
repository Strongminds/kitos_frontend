import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { ComponentStore } from '@ngrx/component-store';
import { chunk } from 'lodash';
import { catchError, forkJoin, map, Observable, of, switchMap, tap } from 'rxjs';
import type { IdentityNamePair } from 'src/app/shared/models/identity-name-pair.model';
import type { SupplierContractsDialogData } from 'src/app/shared/models/it-contract/it-contract-supplier.model';

type ContractSystemUsagesRow = {
  SourceEntityUuid: string;
  ItSystemUsages: { ItSystemUsageUuid: string; ItSystemUsageName: string }[];
};

type SystemUsagesByContract = Map<string, IdentityNamePair[]>;
type SystemUsageLookup = Pick<SupplierContractsDialogData, 'contracts' | 'organizationUuid'>;

interface State {
  systemUsagesByContract?: SystemUsagesByContract;
}

// Keep each OData filter within the server's query complexity and URL length limits.
const CONTRACTS_PER_SYSTEM_USAGE_QUERY = 20;

@Injectable()
export class SupplierContractsDialogComponentStore extends ComponentStore<State> {
  public readonly systemUsagesByContract$ = this.select((state) => state.systemUsagesByContract);

  constructor(private readonly http: HttpClient) {
    super({});
  }

  public readonly loadSystemUsages = this.effect<SystemUsageLookup>((lookup$) =>
    lookup$.pipe(
      switchMap((lookup) => this.fetchSystemUsages(lookup)),
      tap((systemUsagesByContract) => this.patchState({ systemUsagesByContract })),
    ),
  );

  private fetchSystemUsages({ contracts, organizationUuid }: SystemUsageLookup): Observable<SystemUsagesByContract> {
    const contractIds = contracts.map((contract) => contract.id);
    if (contractIds.length === 0) return of(new Map());

    const requests = chunk(contractIds, CONTRACTS_PER_SYSTEM_USAGE_QUERY).map((ids) =>
      this.getSystemUsagesForContracts(organizationUuid, ids),
    );
    return forkJoin(requests).pipe(map((batches) => this.mapSystemUsagesByContract(batches.flat())));
  }

  private mapSystemUsagesByContract(rows: ContractSystemUsagesRow[]): SystemUsagesByContract {
    return new Map(
      rows.map((row) => [
        row.SourceEntityUuid,
        row.ItSystemUsages.map((usage) => ({ uuid: usage.ItSystemUsageUuid, name: usage.ItSystemUsageName })),
      ]),
    );
  }

  private getSystemUsagesForContracts(
    organizationUuid: string,
    contractIds: string[],
  ): Observable<ContractSystemUsagesRow[]> {
    const filter = contractIds.map((id) => `SourceEntityUuid eq ${id}`).join(' or ');
    return this.http
      .get<{ value: ContractSystemUsagesRow[] }>('/odata/ItContractOverviewReadModels', {
        params: {
          organizationUuid,
          $filter: filter,
          $select: 'SourceEntityUuid',
          $expand: 'ItSystemUsages($select=ItSystemUsageUuid,ItSystemUsageName)',
        },
      })
      .pipe(
        map((response) => response.value),
        catchError(() => of([])),
      );
  }
}
