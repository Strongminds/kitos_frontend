import { APICustomizedUINodeResponseDTO, APIUIModuleCustomizationResponseDTO } from 'src/app/api/v2';
import { UIModuleConfigKey } from '../../enums/ui-module-config-key';
import { dataProcessingRemarkFields } from './blueprints/data-processing-blueprint';
import {
  contractAgreementDeadlineFields,
  contractTerminationFields,
  contractValidityDateFields,
} from './blueprints/it-contracts-blueprint';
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
      return splitContractFieldCustomizations(nodes);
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

function splitContractFieldCustomizations(nodes: APICustomizedUINodeResponseDTO[]) {
  const module = UIModuleConfigKey.ItContract;
  const validityNodes = replaceContractGroup(nodes, `${module}.frontPage`, 'agreementPeriod', contractValidityDateFields);
  const deadlineNodes = replaceContractGroup(
    validityNodes,
    `${module}.deadlines`,
    'agreementDeadlines',
    contractAgreementDeadlineFields,
  );
  return replaceContractGroup(deadlineNodes, `${module}.deadlines`, 'termination', contractTerminationFields);
}

function replaceContractGroup(
  nodes: APICustomizedUINodeResponseDTO[],
  tabKey: string,
  groupKey: string,
  fields: Record<string, unknown>,
) {
  const legacyKey = `${tabKey}.${groupKey}`;
  const legacyNode = nodes.find((node) => node.key === legacyKey);
  if (!legacyNode) return nodes;

  const fieldNodes = Object.keys(fields)
    .map((field) => `${tabKey}.${field}`)
    .filter((key) => !nodes.some((node) => node.key === key))
    .map((key) => ({ ...legacyNode, key }));

  return [...nodes.filter((node) => node.key !== legacyKey), ...fieldNodes];
}

function adaptCustomizedUINodes(sourceNodes: APICustomizedUINodeResponseDTO[]) {
  return sourceNodes.map((node) => {
    return { fullKey: node.key, enabled: node.enabled, recommended: node.recommended };
  });
}
