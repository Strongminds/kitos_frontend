import { APICustomizedUINodeResponseDTO, APIUIModuleCustomizationResponseDTO } from 'src/app/api/v2';
import { UIModuleConfigKey } from '../../enums/ui-module-config-key';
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
    nodes: adaptCustomizedUINodes(splitContractValidityDateCustomization(source.nodes ?? [])),
  };
}

export function splitContractValidityDateCustomization(nodes: APICustomizedUINodeResponseDTO[]) {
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
