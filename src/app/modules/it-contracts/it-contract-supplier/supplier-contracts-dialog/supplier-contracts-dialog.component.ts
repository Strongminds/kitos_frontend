import { AsyncPipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, Inject, OnInit } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { chunk } from 'lodash';
import { catchError, forkJoin, map, Observable, of } from 'rxjs';
import { BaseComponent } from 'src/app/shared/base/base.component';
import { DetailsPageLinkComponent } from 'src/app/shared/components/details-page-link/details-page-link.component';
import { ScrollbarDialogComponent } from 'src/app/shared/components/dialogs/dialog/scrollbar-dialog/scrollbar-dialog.component';
import { NativeTableComponent } from 'src/app/shared/components/native-table/native-table.component';
import { ParagraphComponent } from 'src/app/shared/components/paragraph/paragraph.component';
import type { SupplierContractsDialogData } from 'src/app/shared/models/it-contract/it-contract-supplier.model';

type ContractSystemUsage = {
  ItSystemUsageUuid: string;
  ItSystemUsageName: string;
};

type ContractSystemUsagesRow = {
  SourceEntityUuid: string;
  ItSystemUsages: ContractSystemUsage[];
};

// Keep each OData filter within the server's query complexity and URL length limits.
const CONTRACTS_PER_SYSTEM_USAGE_QUERY = 20;

@Component({
  selector: 'app-supplier-contracts-dialog',
  imports: [
    AsyncPipe,
    ScrollbarDialogComponent,
    ParagraphComponent,
    NativeTableComponent,
    DetailsPageLinkComponent,
  ],
  templateUrl: './supplier-contracts-dialog.component.html',
  styleUrl: './supplier-contracts-dialog.component.scss',
})
export class SupplierContractsDialogComponent extends BaseComponent implements OnInit {
  public readonly systemUsagesByContract$: Observable<Map<string, ContractSystemUsage[]>>;

  constructor(
    @Inject(MAT_DIALOG_DATA) public readonly data: SupplierContractsDialogData,
    private readonly dialogRef: MatDialogRef<SupplierContractsDialogComponent>,
    private readonly router: Router,
    private readonly http: HttpClient,
  ) {
    super();
    this.systemUsagesByContract$ = this.loadSystemUsages();
  }

  ngOnInit(): void {
    this.subscriptions.add(this.router.events.subscribe(() => this.dialogRef.close()));
  }

  private loadSystemUsages(): Observable<Map<string, ContractSystemUsage[]>> {
    const contractIds = this.data.contracts.map((contract) => contract.id);
    if (contractIds.length === 0) return of(new Map());

    const requests = chunk(contractIds, CONTRACTS_PER_SYSTEM_USAGE_QUERY).map((ids) =>
      this.getSystemUsagesForContracts(ids),
    );
    return forkJoin(requests).pipe(
      map((batches) => new Map(batches.flat().map((row) => [row.SourceEntityUuid, row.ItSystemUsages]))),
    );
  }

  private getSystemUsagesForContracts(contractIds: string[]): Observable<ContractSystemUsagesRow[]> {
    const filter = contractIds.map((id) => `SourceEntityUuid eq ${id}`).join(' or ');
    return this.http
      .get<{ value: ContractSystemUsagesRow[] }>('/odata/ItContractOverviewReadModels', {
        params: {
          organizationUuid: this.data.organizationUuid,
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
