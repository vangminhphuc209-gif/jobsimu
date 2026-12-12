import type { OrderRecord, SkuId } from './types';

type PackageType = NonNullable<OrderRecord['packageType']>;

// Fictional single-item measurements specific to the Bình An exercise.
const SAMPLE_ITEMS: Record<SkuId, { kg: number; litres: number }> = {
  'NB-01': { kg: .28, litres: .42 },
  'BT-02': { kg: .47, litres: 1.15 },
  'PN-03': { kg: .16, litres: .23 },
};

const BOXES: Record<PackageType, { tareKg: number; litres: number }> = {
  'small-box': { tareKg: .18, litres: 6 },
  'medium-box': { tareKg: .30, litres: 12 },
  'large-box': { tareKg: .46, litres: 20 },
};

export function packingEstimate(order: OrderRecord, packageType: PackageType) {
  const goodsKg = order.items.reduce((total, item) => total + SAMPLE_ITEMS[item.sku].kg * item.picked, 0);
  const goodsLitres = order.items.reduce((total, item) => total + SAMPLE_ITEMS[item.sku].litres * item.picked, 0);
  const box = BOXES[packageType];
  const estimatedFill = goodsLitres * 1.2;
  return {
    grossKg: goodsKg + box.tareKg,
    estimatedFill,
    boxLitres: box.litres,
    volumeFlag: estimatedFill > box.litres ? 'short' : estimatedFill < box.litres * .5 ? 'spare' : 'check-fit',
  } as const;
}
