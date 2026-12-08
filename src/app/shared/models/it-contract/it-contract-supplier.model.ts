import { ITContractSupplierType, mapITContractSupplierType } from './it-contract-supplier-type';

export interface SupplierContract {
  id: string;
  value: string;
}

export interface SupplierContractsDialogData {
  supplierName: string;
  organizationUuid: string;
  contracts: SupplierContract[];
}

export interface ITContractSupplier {
  id: number;
  OrganizationId: number;
  OrganizationUuid: string;
  OrganizationName: string;
  SupplierId: number;
  SupplierType: ITContractSupplierType | undefined;
  SupplierUuid: string;
  SupplierName: string;
  SupplierCvr: string | null;
  IsSupplierDisabled: boolean;
  HighestCriticalityUuid: string | null;
  HighestCriticalityName: string | null;
  HighestCriticalityRank: number | null;
  ContractsAtHighestCriticalityCsv: string | null;
  ContractsAtHighestCriticality: SupplierContract[];
  ItSystemUsagesCsv: string | null;
  ItSystemUsages: { id: string; value: string }[];
  HighestSystemCriticalityUuid: string | null;
  HighestSystemCriticalityName: string | null;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const adaptITContractSupplier = (value: any): ITContractSupplier | undefined => {
  if (!value.SupplierUuid) return;

  return {
    id: value.Id,
    OrganizationId: value.OrganizationId,
    OrganizationUuid: value.Organization.Uuid,
    OrganizationName: value.Organization.Name,
    SupplierId: value.SupplierId,
    SupplierType: mapITContractSupplierType(value.SupplierType),
    SupplierUuid: value.SupplierUuid,
    SupplierName: value.SupplierName,
    SupplierCvr: value.SupplierCvr || value.SupplierForeignCvr || null,
    IsSupplierDisabled: value.IsSupplierDisabled,
    HighestCriticalityUuid: value.HighestCriticalityUuid,
    HighestCriticalityName: value.HighestCriticalityName,
    HighestCriticalityRank: value.HighestCriticalityRank,
    ContractsAtHighestCriticalityCsv: value.ContractsAtHighestCriticalityCsv,
    ContractsAtHighestCriticality: (value.ContractsAtHighestCriticality || []).map(
      (relation: { ContractUuid: string; ContractName: string }) => ({
        id: relation.ContractUuid,
        value: relation.ContractName,
      }),
    ),
    ItSystemUsagesCsv: value.ItSystemUsagesCsv ?? null,
    ItSystemUsages: (value.ItSystemUsages ?? []).map(
      (usage: { ItSystemUsageUuid: string; ItSystemName: string }) => ({
        id: usage.ItSystemUsageUuid,
        value: usage.ItSystemName,
      }),
    ),
    HighestSystemCriticalityUuid: value.HighestSystemCriticalityUuid ?? null,
    HighestSystemCriticalityName: value.HighestSystemCriticalityName ?? null,
  };
};
