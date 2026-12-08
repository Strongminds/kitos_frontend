import { APICustomizedUINodeResponseDTO, APIUIModuleCustomizationResponseDTO } from 'src/app/api/v2';
import { UIModuleConfigKey } from '../../enums/ui-module-config-key';
import { dataProcessingRemarkFields } from './blueprints/data-processing-blueprint';
import { contractValidityDateFields } from './blueprints/it-contracts-blueprint';
import { UINodeCustomization } from './ui-node-customization';

export interface UIModuleCustomization {
  module: string;
  nodes: UINodeCustomization[];
}

export function adaptUIModuleCustomization(
  source: APIUIModuleCustomizationResponseDTO,
): UIModuleCustomization | undefined {
  if (!source.module) return;

  return {
    module: source.module,
    nodes: adaptCustomizedUINodes(applySplitFieldCustomizations(source.nodes ?? [], source.module)),
  };
}

export function applySplitFieldCustomizations(nodes: APICustomizedUINodeResponseDTO[], module: string) {
  switch (module) {
    case UIModuleConfigKey.ItContract:
      return splitContractValidityDateCustomization(nodes);
    case UIModuleConfigKey.DataProcessingRegistrations:
      return splitDataProcessingRemarkCustomizations(nodes);
    default:
      return nodes;
  }
}

function splitDataProcessingRemarkCustomizations(nodes: APICustomizedUINodeResponseDTO[]) {
  const module = UIModuleConfigKey.DataProcessingRegistrations;
  const { dataResponsibleRemark, agreementConcludedRemark, oversightOptionsRemark } = dataProcessingRemarkFields;
  const splitFields = [
    { sourceKey: `${module}.frontPage.dataResponsible`, remarkKey: `${module}.frontPage.${dataResponsibleRemark}` },
    { sourceKey: `${module}.frontPage.agreementConcluded`, remarkKey: `${module}.frontPage.${agreementConcludedRemark}` },
    { sourceKey: `${module}.oversight.oversightOptions`, remarkKey: `${module}.oversight.${oversightOptionsRemark}` },
  ];
  const remarkNodes = splitFields.flatMap(({ sourceKey, remarkKey }) => {
    const source = nodes.find((node) => node.key === sourceKey);
    return source && !nodes.some((node) => node.key === remarkKey) ? [{ ...source, key: remarkKey }] : [];
  });
  return [...nodes, ...remarkNodes];
}

function splitContractValidityDateCustomization(nodes: APICustomizedUINodeResponseDTO[]) {
  const frontPageKey = `${UIModuleConfigKey.ItContract}.frontPage`;
  const legacyKey = `${frontPageKey}.agreementPeriod`;
  const legacyNode = nodes.find((node) => node.key === legacyKey);
  if (!legacyNode) return nodes;

  const dateNodes = Object.values(contractValidityDateFields)
    .map((field) => `${frontPageKey}.${field}`)
    .filter((key) => !nodes.some((node) => node.key === key))
    .map((key) => ({ ...legacyNode, key }));

  return [...nodes.filter((node) => node.key !== legacyKey), ...dateNodes];
}

function adaptCustomizedUINodes(sourceNodes: APICustomizedUINodeResponseDTO[]) {
  return sourceNodes.map((node) => {
    return { fullKey: node.key, enabled: node.enabled, recommended: node.recommended };
  });
}
