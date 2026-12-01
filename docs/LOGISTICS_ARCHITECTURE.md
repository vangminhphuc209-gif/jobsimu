# LOGISTICS ARCHITECTURE

## 1. Kiến trúc tổng thể
- **Frontend 3D (`game-logistics/`):** Babylon.js 7.x + TypeScript strict + Vite 6.x. Build tĩnh ra `game-logistics/dist/`.
- **Backend PHP (`api/logistics/` + `app/simulation-3d.php`):** PHP 7.4+/8.x + PDO MySQL/MariaDB, tận dụng session và CSRF hiện hành (`app/bootstrap.php`, `app/functions.php`).
- **Tách biệt Domain & Rendering:**
  - `src/domain/` (thuần TypeScript, không import `@babylonjs/core`): `types.ts`, `inventory.ts`, `orders.ts`, `sessionReducer.ts`, `assessment.ts`.
  - `src/engine/` & `src/world/`: render 3D, FPP controller, raycast tương tác (tối đa 2.5m, không xuyên tường), asset loader.
  - `src/ui/`: HUD, WMS 2D (HTML/CSS), hội thoại NPC, pause/settings, pre/post survey, báo cáo phản tư.
  - `src/persistence/`: LocalSaveStore (localStorage có version + schema check + recovery) & ApiClient (`/api/logistics/*`).

## 2. State Machine & Inventory Model
- **Phases:** `briefing` → `receiving` → `putaway` → `picking` → `packing` → `exception` → `dispatch` → `reflection` → `completed`.
- **Inventory buckets per SKU:** `inReceiving`, `onHandGood`, `reserved`, `hold`. `available = onHandGood - reserved`.
- Mọi thao tác nghiệp vụ đi qua `dispatch(action)` trong `sessionReducer` thuần túy, tạo `DomainEvent[]` và `EvidenceRecord[]`. Không cho phép tồn kho âm hoặc double-deduct.
