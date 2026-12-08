import { AsyncPipe } from '@angular/common';
import { Component, Inject, OnInit } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { BaseComponent } from 'src/app/shared/base/base.component';
import { DetailsPageLinkComponent } from 'src/app/shared/components/details-page-link/details-page-link.component';
import { ScrollbarDialogComponent } from 'src/app/shared/components/dialogs/dialog/scrollbar-dialog/scrollbar-dialog.component';
import { NativeTableComponent } from 'src/app/shared/components/native-table/native-table.component';
import { ParagraphComponent } from 'src/app/shared/components/paragraph/paragraph.component';
import type { SupplierContractsDialogData } from 'src/app/shared/models/it-contract/it-contract-supplier.model';
import { SupplierContractsDialogComponentStore } from './supplier-contracts-dialog.component-store';

@Component({
  selector: 'app-supplier-contracts-dialog',
  providers: [SupplierContractsDialogComponentStore],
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
  public readonly systemUsagesByContract$ = this.componentStore.systemUsagesByContract$;

  constructor(
    @Inject(MAT_DIALOG_DATA) public readonly data: SupplierContractsDialogData,
    private readonly dialogRef: MatDialogRef<SupplierContractsDialogComponent>,
    private readonly router: Router,
    private readonly componentStore: SupplierContractsDialogComponentStore,
  ) {
    super();
  }

  ngOnInit(): void {
    this.subscriptions.add(this.router.events.subscribe(() => this.dialogRef.close()));
    this.componentStore.loadSystemUsages(this.data);
  }
}
