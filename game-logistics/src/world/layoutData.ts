export interface ZoneSpec {
  id: string;
  label: string;
  x: number;
  z: number;
  w: number;
  d: number;
  floorColor: [number, number, number];
}

export const WAREHOUSE_WIDTH = 30;
export const WAREHOUSE_DEPTH = 22;
export const WAREHOUSE_HEIGHT = 5;

export const SPAWN_POINT = { x: 3.2, y: 1.65, z: 3.2 };

export const ZONES: ZoneSpec[] = [
  { id: 'A', label: 'A. VĂN PHÒNG ĐIỀU PHỐI (WMS)', x: 0, z: 0, w: 9, d: 6, floorColor: [0.22, 0.29, 0.38] },
  { id: 'B', label: 'B. NHẬP HÀNG & KIỂM ĐẾM (IN-01)', x: 9, z: 0, w: 21, d: 6, floorColor: [0.24, 0.27, 0.31] },
  { id: 'C', label: 'C. KHO LƯU TRỮ (A01 · B01 · C01)', x: 0, z: 6, w: 22, d: 10, floorColor: [0.2, 0.23, 0.27] },
  { id: 'D', label: 'D. KHU CÁCH LY QC (HOLD-01)', x: 22, z: 6, w: 8, d: 10, floorColor: [0.33, 0.24, 0.22] },
  { id: 'E', label: 'E. ĐÓNG GÓI & IN NHÃN (PACK-01)', x: 0, z: 16, w: 18, d: 6, floorColor: [0.21, 0.28, 0.32] },
  { id: 'F', label: 'F. XUẤT HÀNG & GIAO NHẬN (OUT-01)', x: 18, z: 16, w: 12, d: 6, floorColor: [0.22, 0.26, 0.3] },
];

export interface InteractableMetadata {
  interactId: string;
  interactLabel: string;
  interactKind: 'npc' | 'wms' | 'station' | 'shelf' | 'scan-sample' | 'equipment' | 'pallet';
  locationId?: string;
  sku?: string;
}
