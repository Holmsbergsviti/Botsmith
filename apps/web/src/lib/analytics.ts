import type { AppBlock } from '@hob/flow';

/**
 * What a sale in Analytics is called. Flow payments are stored under the payment block's id and Mini App ones as
 * "app:<product id>"; `flowName` names a flow block, and the Mini App's blocks name the products.
 */
export function saleName(nodeId: string, flowName: (id: string) => string | undefined, appBlocks: AppBlock[]): string | undefined {
  if (!nodeId.startsWith('app:')) return flowName(nodeId);
  const block = appBlocks.find((b) => b.id === nodeId.slice(4));
  return block?.type === 'product' ? block.title : undefined;
}

/** The share of the longest bar, as a CSS width; the smallest non-zero value stays visible */
export const barWidth = (value: number, max: number): string => `${value > 0 ? Math.max(3, (value / Math.max(1, max)) * 100) : 0}%`;
