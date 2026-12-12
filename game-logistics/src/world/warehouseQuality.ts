export const WAREHOUSE_QUALITY = {
  low: { renderScale: 2, shadowSize: 0, surfaceNormals: false, environmentSize: 0, detailedRoof: false },
  medium: { renderScale: 1.35, shadowSize: 1024, surfaceNormals: true, environmentSize: 0, detailedRoof: false },
  high: { renderScale: 1, shadowSize: 2048, surfaceNormals: true, environmentSize: 64, detailedRoof: true },
} as const;

export type WarehouseQuality = keyof typeof WAREHOUSE_QUALITY;

export function resolveWarehouseQuality(value: string | null, touch: boolean): WarehouseQuality {
  if (value === 'low' || value === 'medium' || value === 'high') return value;
  if (value === 'standard') return 'medium';
  return touch ? 'low' : 'medium';
}
