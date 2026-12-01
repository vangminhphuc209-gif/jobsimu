# JOBSIMU — LOGISTICS CAREER SIMULATOR

**Đặc tả thiết kế trò chơi (GDD), kiến trúc kỹ thuật (TDD), danh mục tài nguyên và kế hoạch triển khai**  
Phiên bản: 1.0 — 01/12/2026 | Trạng thái: đề xuất triển khai, chưa phải sản phẩm đã kiểm thử  
Repository: https://github.com/vangminhphuc209-gif/jobsimu  
Production: https://huongnghiepptnt.4devvn.com/

> Tài liệu giao việc cho Agent. Mục tiêu là hoàn thành một trải nghiệm nghề có thể chơi thật trên web, không yêu cầu chủ dự án tự dựng model, mua assets, review PR hoặc upload ZIP thủ công. Không tuyên bố đã tải, nhập hoặc kiểm thử tài nguyên nếu chưa có bằng chứng.

## 1. Quyết định sản phẩm

- Dừng mở rộng Teacher Simulator; lưu nguyên lịch sử, tài liệu và mã Unity. Không xóa game cũ, dữ liệu học sinh, bài test hay kết quả đã có. Trải nghiệm giáo viên chuyển sang hoạt động ngoại tuyến.
- Nghề mới: nhân viên vận hành kho và hỗ trợ điều phối đơn hàng (warehouse operations/fulfillment coordinator). Đây là một vai trò cụ thể trong Logistics và Quản lý chuỗi cung ứng, không đại diện cho toàn bộ ngành.
- Tên hiển thị: **Hành trình của một đơn hàng**. Đối tượng: học sinh THPT lớp 10–12, giao diện tiếng Việt, không cần biết nghiệp vụ trước.
- Góc nhìn thứ nhất (FPP), môi trường 3D low-poly, kết hợp giao diện nghiệp vụ 2D. Một kho phân phối nhỏ, một ca mô phỏng, 15–20 phút chơi mục tiêu. Không làm thành phố mở, lái xe nâng, multiplayer, VR bắt buộc, hội thoại AI tự do hay mô phỏng vật lý công nghiệp phức tạp.
- Giá trị nghiên cứu: giúp học sinh phân biệt hiểu biết về nghề, hứng thú tự báo cáo và hành vi quan sát được. Không tự khẳng định đây là ngành thiếu thông tin nhất nếu chưa khảo sát học sinh địa phương.
- Giả thuyết: trải nghiệm tương tác giúp cải thiện hiểu biết về nhiệm vụ, môi trường, áp lực và yêu cầu nghề. Đo trước/sau, báo cáo cả giới hạn nghiên cứu.

## 2. Công nghệ chốt cho MVP

| Lớp | Công nghệ | Vai trò |
|---|---|---|
| Game engine | Babylon.js (`@babylonjs/core`, `@babylonjs/loaders`) | Render 3D, camera, va chạm, ray picking, animation |
| Game code | TypeScript strict | Logic nghiệp vụ và trạng thái xác định |
| Build | Vite + Node.js LTS + npm | Build tĩnh, lockfile, không cần Node trên cPanel |
| HUD/WMS | HTML5, CSS, TypeScript DOM | UI tiếng Việt, bàn phím, cảm ứng |
| Model | GLB/glTF 2.0 | Tài nguyên 3D, ưu tiên file tự chứa |
| Data | JSON có schema + Zod hoặc validator tương đương | Scenario, layout, manifest |
| Backend | PHP/PDO hiện hành | Xác thực, API phiên chơi, lưu kết quả |
| Database | Hệ quản trị hiện hữu, xác minh trước khi migration | Bảng riêng, migration tương thích ngược |
| Test | Vitest, Playwright, PHP lint + bộ test PHP hiện có | Unit, integration, E2E |
| Asset tools | Node scripts, glTF Transform CLI, Khronos validator | Tải, chuẩn hóa, tối ưu, kiểm định |
| Deploy | GitHub + cPanel hiện tại | CI, backup, merge, deploy, rollback |

Không chuyển sang Unity WebGL hoặc xây lại website bằng framework mới. Kiểm kê `game/`, `JobSimu3D/`, PHP routes, session và build scripts trước khi chọn đường dẫn thật. Nếu tái sử dụng code Babylon cũ, phải test và cô lập module. Pin version tương thích bằng lockfile sau khi kiểm tra môi trường; không dùng version `latest` trong CI. WebGL2 là mục tiêu chính; WebGPU không bắt buộc. Thiết bị không hỗ trợ có màn hình giải thích và lựa chọn trải nghiệm 2D tương đương, ghi rõ chế độ.

## 3. Nguồn tải assets — danh mục giao việc

Các URL là trang tải chính thức hoặc trang danh mục, không phải URL ZIP đoán trước. Hai pack Kenney và hai pack Quaternius được đối chiếu thông tin giấy phép tại trang nguồn; các nguồn bổ sung phải kiểm tra từng mục. Không có file nào đã được tải/import trong quá trình lập tài liệu này.

| ID | Nguồn tải | Dùng cho | Giấy phép / trạng thái |
|---|---|---|---|
| A01 | [Kenney Factory Kit](https://kenney.nl/assets/factory-kit) | Băng chuyền, chi tiết công nghiệp; kiểm kê mesh thực tế | CC0, đã đối chiếu trang nguồn |
| A02 | [Kenney City Kit Industrial](https://kenney.nl/assets/city-kit-industrial) | Ngoại thất kho, nhà công nghiệp | CC0, đã đối chiếu trang nguồn |
| A03 | [Quaternius Universal Base Characters](https://quaternius.com/packs/universalbasecharacters.html) | Nhân vật quản lý kho, nhân viên | CC0, đã đối chiếu; cần trang phục phù hợp |
| A04 | [Quaternius Universal Animation Library](https://quaternius.com/packs/universalanimationlibrary.html) | Idle/walk, clip tương tác nếu tương thích rig | CC0, đã đối chiếu; cần thử retarget |
| A05 | [Poly Pizza](https://poly.pizza/) — tìm `forklift`, `pallet`, `cardboard box`, `shelf`, `truck`, `computer`, `desk`, `barcode scanner` | Vật thể bổ sung | Kiểm tra license từng model; chỉ chọn CC0 hoặc CC BY có ghi công |
| A06 | [Kenney Assets](https://kenney.nl/assets) — tìm furniture, UI, interface sounds, road, vehicle | Nội thất, icon, âm thanh giao diện, cảnh ngoài | Kiểm tra trang từng pack trước khi nhập |
| A07 | [OpenGameArt Factory Kit](https://opengameart.org/content/factory-kit), [Industrial](https://opengameart.org/content/city-kit-industrial) | Mirror dự phòng khi nguồn chính lỗi | Trang ghi CC0; so sánh phiên bản/hash |
| A08 | [OpenGameArt](https://opengameart.org/) | Âm thanh, props bổ sung | Chỉ lấy tài nguyên có quyền phân phối rõ |
| A09 | [Google Fonts — Be Vietnam Pro](https://fonts.google.com/specimen/Be+Vietnam+Pro) | Font tiếng Việt, nếu website chưa có font phù hợp | Kiểm tra OFL và kèm license, self-host |
| A10 | [Lucide](https://lucide.dev/) | Icon HUD/WMS | Kiểm tra LICENSE của phiên bản dùng |
| A11 | [ambientCG](https://ambientcg.com/) | Texture bổ sung nếu thật sự cần | Kiểm tra license tại nguồn; ưu tiên vật liệu phẳng tự tạo |

### 3.1 Danh sách vật thể phải có (không phụ thuộc tên file của pack)

| Vật thể | Số loại / số instance mục tiêu | Nguồn ưu tiên | Phương án không cần Blender |
|---|---:|---|---|
| Sàn, tường, trần, cột, cửa | 6 / 30 | Code | Box meshes, vật liệu dùng chung, cửa trượt đơn giản |
| Kệ kho | 1–2 / 12 | A01/A05 nếu phù hợp | Ghép thanh đứng, thanh ngang và mặt kệ bằng box; merge mesh tĩnh |
| Thùng hàng 3 kích cỡ | 3 / 60 | Code | Box, dải băng keo, nhãn CanvasTexture |
| Pallet | 1 / 12 | A05 | Ghép thanh gỗ hình hộp |
| Băng chuyền | 1 / 1 | A01 | Ghép khung + trục; animation tuyến tính |
| Bàn kiểm hàng, bàn đóng gói | 2 / 3 | A06/A05 | Box, chân bàn, mặt bàn |
| Máy tính và màn hình | 1 / 2 | A05/A06 | Hình hộp có màn hình phát sáng; mở UI DOM |
| Máy quét mã | 1 / 1 | A05 | Prop đơn giản hoặc biểu tượng dụng cụ trên HUD |
| Xe nâng | 1 / 1 | A05 | Chỉ trang trí, không lái; bỏ nếu thiếu model tốt |
| Xe tải | 1 / 1 | A05/A06 | Ngoại thất tùy chọn; không bắt buộc |
| Cọc an toàn, vạch sàn, biển chỉ dẫn | 5 / 20 | Code | Mesh primitive + texture chữ tiếng Việt |
| NPC quản lý và nhân viên | 1–2 / 2 | A03/A04 | Một NPC idle hoặc liên lạc qua bộ đàm; không dùng avatar hình khối thô ở production |
| Âm thanh quét, click, thông báo | 3–5 | A06/A08 | Web Audio tạo beep ngắn; có mute |

Không dùng model không rõ bản quyền, ripped assets từ game thương mại, logo doanh nghiệp thật hoặc kho dữ liệu cá nhân. Nếu thiếu props không thiết yếu, giảm phạm vi thay vì mua asset. CC BY phải ghi tác giả, URL, license và thay đổi. Giữ license gốc kể cả CC0 để truy xuất nguồn. Không đưa tài nguyên không được phép tái phân phối lên repo public.

### 3.2 Pipeline tự động

1. Agent truy cập trang nguồn, lấy đường tải thực, version và license; ghi lại ngày kiểm tra. Không scrape qua đăng nhập hoặc bypass điều khoản.
2. Tải archive vào cache local ngoài webroot, ghi SHA-256; kiểm tra dung lượng, path traversal, symlink và file bất thường trước extract.
3. Kiểm kê mesh/texture/animation; import thử vào scene lab. Nếu chỉ có FBX/OBJ và thật sự cần, chuyển đổi bằng Blender CLI hoặc công cụ tương thích chạy tự động; không yêu cầu chủ dự án thao tác. Kiểm tra vật liệu và rig sau chuyển đổi.
4. Chuẩn hóa hệ tọa độ, đơn vị mét, pivot, tỷ lệ, orientation. Dùng bounding box kiểm tra; không áp scale ngẫu nhiên. Camera tầm mắt khoảng 1,65 m, cửa cao 2,2–2,5 m.
5. glTF validator, loại mesh thừa, texture 512–1024px nếu phù hợp, dùng mesh instancing cho thùng/kệ. Nén chỉ khi có decoder self-host và benchmark có lợi. Không làm hỏng nhãn hàng.
6. Tạo manifest, asset license registry, ảnh contact sheet kiểm tra trực quan. Chỉ copy file runtime đã chọn vào build; không nhét toàn bộ ZIP vào production.
7. Chạy scene thử trên WebGL2; kiểm tra 404, CORS, MIME, texture, kích thước, FPS. Không mở rộng map nếu pack không phù hợp.

Manifest ví dụ (giá trị null là chưa thu thập, không được deploy khi record bắt buộc còn thiếu):

```json
{
  "id": "conveyor.basic",
  "sourcePage": "https://kenney.nl/assets/factory-kit",
  "downloadUrl": null,
  "author": "Kenney",
  "license": "CC0-1.0",
  "version": null,
  "sourceSha256": null,
  "runtimePath": null,
  "runtimeSha256": null,
  "scaleMeters": 1,
  "status": "pending-download"
}
```

## 4. Thiết kế bản đồ và mỹ thuật

Kho hư cấu tại Việt Nam, kích thước đề xuất 30 x 22 m, trần 5 m; một tầng, đường đi thông suốt. Tông xanh navy/xanh ngọc, vạch vàng an toàn, carton nâu, kim loại xám. Ánh sáng sáng sủa, low-poly có chủ đích, không làm giao diện giống demo khối hộp trống.

```text
BẮC
┌───────────────┬───────────────────────────────┐
│ A. Văn phòng  │ B. Nhập hàng / bàn kiểm       │
│ spawn + WMS   │ IN-01, IN-02                 │
├───────────────┴───────────┬───────────────────┤
│ C. Kho: A01–A04, B01–B04  │ D. Khu cách ly QC  │
│ kệ + lối đi + biển mã     │ HOLD-01            │
├───────────────────────────┼───────────────────┤
│ E. Đóng gói / cân / nhãn  │ F. Xuất hàng       │
│ PACK-01                   │ OUT-01, OUT-02     │
└───────────────────────────┴───────────────────┘
NAM
```

Layout lưu JSON, tọa độ x/z theo mét, y là độ cao, dùng một convention chung. Vùng A x=0–9,z=0–6; B x=9–30,z=0–6; C x=0–22,z=6–16; D x=22–30,z=6–16; E x=0–18,z=16–22; F x=18–30,z=16–22. Các vách nội bộ phải có lối đi; aisle mục tiêu >=2 m, kiểm thử capsule collision. Không mô phỏng vận hành xe nâng thật hoặc tiêu chuẩn an toàn công nghiệp chính thức.

Tách mesh hiển thị và collider; không tạo collider cho từng nhãn; raycast chỉ tới đối tượng tương tác trong 2,5 m và không xuyên tường. Biển tiếng Việt, mã kệ dễ đọc, màu không phải tín hiệu duy nhất. Không có vật thể nổi, xuyên sàn, ánh sáng quá tối hoặc camera xuyên tường.

## 5. Gameplay — một ca vận hành kho

Luồng: giới thiệu nghề → khảo sát trước → hướng dẫn điều khiển → nhận hàng → lưu kho → lấy hàng → đóng gói/xử lý ngoại lệ → bàn giao → phản tư → báo cáo. Tất cả nhiệm vụ có mục tiêu, dữ liệu, thao tác, điều kiện hoàn thành, phản hồi và phục hồi khi sai. Không chỉ hỏi trắc nghiệm trong môi trường 3D.

### 5.1 Scenario chuẩn (dữ liệu hư cấu)

| SKU | Tên | Tồn đầu kỳ khả dụng | Hàng dự kiến nhập | Hàng kiểm thực tế | Không đạt |
|---|---|---:|---:|---:|---:|
| NB-01 | Sổ tay | 12 | 10 | 9 | 1 |
| BT-02 | Bình nước | 8 | 6 | 6 | 0 |
| PN-03 | Bộ bút | 20 | 0 | 0 | 0 |

Đơn SO-101: 6 NB-01 + 4 BT-02. Đơn SO-102: 5 PN-03. Đơn SO-103: 15 NB-01, chỉ phân bổ sau SO-101. Sau nhập: NB-01 khả dụng 20, cách ly 1, thiếu so với chứng từ 1; BT-02 khả dụng 14. Sau SO-101, NB-01 còn 14; SO-103 thiếu 1. Sau SO-102, PN-03 còn 15. Tồn khả dụng không bao gồm hàng cách ly và không trừ hai lần khi reserve rồi ship.

### 5.2 Nhiệm vụ chi tiết

| Giai đoạn | Người chơi làm | Điều kiện hoàn thành / phản hồi |
|---|---|---|
| T0 — Nhận ca (2 phút) | Đọc phiếu bàn giao, mở WMS, tập di chuyển, quét mã thử | Đã thực hiện thao tác mẫu; có nút hỗ trợ |
| T1 — Nhập hàng (3 phút) | Đối chiếu phiếu, quét SKU, đếm hàng, kiểm tra thùng lỗi | Ghi nhận đúng chênh lệch, cách ly 1 NB-01; không cho nhập số sai âm thầm |
| T2 — Putaway (2 phút) | Tìm kệ chỉ định, chuyển lô đủ điều kiện tới vị trí | Scan đúng SKU/vị trí; không đưa hàng HOLD vào tồn khả dụng |
| T3 — Picking (3 phút) | Xem đơn SO-101, đi tới kệ, lấy đúng SKU/số lượng, xác nhận | Chỉ reserve lượng đủ, báo lỗi khi nhầm mã, có thể sửa |
| T4 — Packing (2 phút) | Kiểm tra nội dung, chọn thùng phù hợp, in nhãn ảo | Đối chiếu số lượng, chọn phương án hợp lý, không xuất đơn thiếu |
| T5 — Ngoại lệ (3 phút) | SO-103 thiếu 1 NB-01; xem tồn, đơn ưu tiên, liên hệ quản lý | Ghi nhận thiếu; đề xuất giữ đơn hoặc giao một phần nếu được chấp thuận; không tự sửa số tồn |
| T6 — Bàn giao (2 phút) | Xử lý SO-102 theo hướng dẫn rút gọn, xác nhận SO-101 và SO-102 tại OUT-01 | Đúng đơn, nhãn và manifest; SO-103 ở trạng thái exception |
| T7 — Phản tư (2 phút) | Tự nhận xét điều thú vị, khó khăn, lý do quyết định | Báo cáo tách sự kiện thực và tự báo cáo |

Mốc phút là mục tiêu playtest, không phải thời gian đã đo. Không phạt học sinh vì đọc chậm; timer chỉ hiển thị hoặc mô phỏng deadline nghiệp vụ. Có pause, thoát và resume. Hint theo 3 mức: nhắc mục tiêu → chỉ vùng → hướng dẫn thao tác. Không bắt buộc mọi người chơi thực hiện đúng ngay lần đầu.

### 5.3 Điều khiển và UX

Desktop: WASD/phím mũi tên, chuột nhìn, E tương tác, Esc mở pause, Tab mở danh sách nhiệm vụ/WMS khi phù hợp, có nút bật/tắt pointer lock. Mobile: joystick trái + vùng vuốt phải + nút Tương tác và WMS; thử trên thiết bị thật. Khi mở WMS thì thoát pointer lock, giữ focus trong dialog, Escape đóng, không di chuyển nhân vật. Có sensitivity, giảm chuyển động, mute, phụ đề, chữ đủ lớn, chế độ không rung camera. Không tự bật audio trước thao tác người dùng.

HUD chỉ gồm nhiệm vụ hiện tại, dấu tương tác, nút trợ giúp, tiến độ và nút pause; WMS là UI HTML thật gồm tab Nhập hàng, Tồn kho, Đơn hàng, Ngoại lệ, Bàn giao. Bảng có filter, số lượng, trạng thái, lý do lỗi; trên mobile chuyển card hoặc bảng cuộn có nhãn. Không dùng quá nhiều popup.

## 6. Kiến trúc source và state machine

Đường dẫn dưới đây là đề xuất mới, cần đối chiếu repo trước khi tạo; không ghi đè `game/` hoặc route hiện hữu một cách mù quáng.

```text
game-logistics/
  package.json / package-lock.json / tsconfig.json / vite.config.ts
  src/
    main.ts
    engine/{createEngine,createScene,playerController,interaction,assetLoader}.ts
    world/{warehouseBuilder,layoutSchema,materials,spawnEntities}.ts
    domain/{types,inventory,orders,scenario,sessionReducer,scoring}.ts
    ui/{hud,wms,tutorial,pause,report,accessibility}.ts
    persistence/{localSave,apiClient,saveSchema}.ts
    data/{scenario-v1,layout-v1,asset-manifest}.json
    styles/
  public/assets/{models,textures,audio,licenses}/
  tests/{unit,integration,e2e}/
  scripts/{fetch-assets,validate-assets,optimize-assets}.mjs
  dist/                         # output build, không chỉnh tay
api/logistics/                  # route đề xuất, xác minh quy ước PHP
  start.php / events.php / finish.php / session.php
app/                            # page host PHP tương thích router hiện tại
database/migrations/            # migration cộng thêm, theo convention hiện hữu
docs/LOGISTICS_SIMULATOR_MASTER_SPEC.md
docs/ASSET_AUDIT.md
```

Render layer chỉ phát action, không trực tiếp sửa inventory. Domain reducer thuần nhận state + action, trả state mới + event; scene/UI subscribe. Dữ liệu seeded, không dùng LLM chấm điểm hoặc thay đổi tồn kho. Mọi giá trị số lượng là số nguyên không âm. Không cho client cung cấp kết quả tổng rồi server tin ngay.

```ts
type Phase = 'briefing' | 'receiving' | 'putaway' | 'picking' |
  'packing' | 'exception' | 'dispatch' | 'reflection' | 'completed';
type Action =
  | { type: 'SCAN'; sku: string; locationId: string }
  | { type: 'RECEIVE'; sku: string; good: number; damaged: number }
  | { type: 'PUTAWAY'; sku: string; qty: number; locationId: string }
  | { type: 'RESERVE'; orderId: string; sku: string; qty: number }
  | { type: 'PACK'; orderId: string; packageId: string }
  | { type: 'REPORT_EXCEPTION'; orderId: string; reason: string }
  | { type: 'DISPATCH'; orderId: string }
  | { type: 'HINT'; taskId: string; level: number }
  | { type: 'ADVANCE' };
```

Mô hình tồn: onHandGood, reserved, hold, inReceiving; available = onHandGood − reserved. Receive tạo stock ở staging; putaway chuyển vị trí (không tạo stock lần hai); reserve tăng reserved; dispatch giảm onHandGood và reserved cùng lượng. Các lệnh sai trả lỗi nghiệp vụ, không làm thay đổi state. Tách rejected attempts khỏi mutation. Không cho phase chuyển chỉ vì bấm Next khi chưa đạt điều kiện; hỗ trợ skip có nhãn assisted và không tính là tự hoàn thành.

## 7. Backend, lưu phiên và tích hợp website

Ưu tiên MVP local save có nhãn rõ “lưu trên thiết bị, chưa đồng bộ”. Sau khi kiểm tra cơ chế xác thực, mới triển khai đồng bộ. Không mở lại API game cũ đang khóa; API logistics riêng, fail-closed. Không xóa/đổi nghĩa bảng kết quả test hiện hữu. Tích hợp card mới trên simulation hub theo router thật, chỉ đổi entry logistics sau khi build đạt; teacher cũ giữ archive và không tự trỏ sang Unity.

| Endpoint đề xuất | Method | Hành vi |
|---|---|---|
| /api/logistics/start.php | POST | Tạo session với user từ PHP session, scenario version, seed |
| /api/logistics/events.php | POST | Nhận batch event, validate, kiểm seq và idempotency |
| /api/logistics/session.php | GET | Đọc phiên thuộc tài khoản hiện tại |
| /api/logistics/finish.php | POST | Replay/kiểm trạng thái, tạo report giới hạn bằng chứng |

Schema đề xuất: `logistics_sessions(id,user_id,scenario_version,seed,status,started_at,updated_at,finished_at,last_seq)`; `logistics_events(session_id,seq,event_id,event_type,payload_json,received_at)` với UNIQUE(session_id,seq), UNIQUE(session_id,event_id); `logistics_reports(session_id,report_version,summary_json,created_at)`; `logistics_reflections(session_id,answers_json,created_at)`. ID opaque, FK theo kiểu bảng user hiện hành. Không dùng tên thật trong telemetry; chỉ lấy user_id từ session server. CSRF token, prepared statements, ownership, rate limit, giới hạn payload, kiểm schema, transaction, escaping HTML, no-store cho response nhạy cảm. Không lưu API key ở frontend. Nếu server chưa thể replay đầy đủ, gắn nhãn client-reported, không xem là bằng chứng xác thực. Server có thể kiểm tính nhất quán nghiệp vụ nhưng không chứng minh người dùng thực hiện mọi hành động 3D thật.

Local save: version + scenario hash + state + event log; ghi có kiểm lỗi; giữ bản lỗi để phục hồi, không ghi đè bằng state rỗng. Resume kiểm compatibility; khi migration save chưa hỗ trợ thì cho xuất/giữ bản cũ. Không đưa dữ liệu học sinh vào log kỹ thuật hoặc backup công khai.

## 8. Hồ sơ trải nghiệm và nghiên cứu

Không có điểm “phù hợp nghề X%”, không dùng tốc độ làm việc làm thước đo năng lực duy nhất. Báo cáo gồm: nhiệm vụ đã hoàn thành, sự kiện cụ thể, mức trợ giúp, cách sửa sai, tự nhận xét, câu hỏi tìm hiểu tiếp. Ví dụ: “Bạn đã phát hiện 1 kiện thiếu và cách ly 1 kiện lỗi; ở nhiệm vụ lấy hàng bạn cần gợi ý vị trí kệ.” Không kết luận “bạn thiếu cẩn thận” từ một lần quét nhầm.

Rubric: đối chiếu thông tin, tuân thủ quy trình, xử lý sai lệch, cân nhắc ưu tiên, phản tư. Mỗi chỉ báo có evidence IDs, mức `observed`, `assisted`, `not_observed` và lời giải thích. Không cộng thành điểm năng lực nghề nghiệp chung. Ghi phiên bản rubric. Trợ lý AI chỉ giải thích dữ liệu đã có, không bịa kết quả, không tự sửa inventory; nếu AI lỗi vẫn xem được báo cáo deterministic.

Khảo sát trước/sau 5 câu cùng cấu trúc: hiểu quy trình nhập–xuất, phân biệt tồn khả dụng/hàng cách ly, xử lý thiếu hàng, hiểu môi trường làm việc, biết kỹ năng cần tìm hiểu. Thêm hứng thú tự báo cáo thang 1–5 riêng. Không trộn hứng thú với kiến thức. Dùng mã nghiên cứu ẩn danh khi xuất thống kê; xin phép phù hợp với quy trình nghiên cứu trường, bảo vệ học sinh chưa thành niên. Không bắt buộc cung cấp thông tin cá nhân ngoài mục đích cần thiết.

## 9. Hiệu suất, bảo mật và kiểm thử

Mục tiêu ban đầu (phải đo, không phải kết quả): tải ban đầu <=15 MB dữ liệu nén truyền qua mạng; p95 frame time <=33,3 ms trên máy thử mục tiêu sau load; dùng ít material, instance thùng hàng; giới hạn DPR trên mobile; giảm shadow/AA khi cần. Đo cold load, warm load, memory, draw calls, FPS, thiết bị/browser và mạng thực tế. Chỉ đặt budget mesh sau khi đo prototype. Dispose scene/engine/listeners khi thoát. Không phụ thuộc CDN assets khi chạy production; decoder cũng self-host nếu cần.

| Nhóm | Ca kiểm thử bắt buộc |
|---|---|
| Unit | Receive đúng/sai, hold, putaway, reserve, thiếu tồn, dispatch hai lần, qty âm, replay cùng seed |
| State | Không advance sai, hint/skip, pause/resume, save corrupt, scenario version mismatch |
| Asset | Manifest đủ license/hash, GLB hợp lệ, không missing textures, không 404 |
| E2E | Hoàn thành từ đầu đến báo cáo; quét nhầm và sửa; SO-103 thiếu; reload giữa ca |
| UI | Desktop/mobile, keyboard, touch, không kẹt pointer lock, dialog focus, tiếng Việt |
| Backend | 401/403, CSRF, IDOR, event trùng, seq sai, payload lớn, SQL injection, XSS |
| Regression | Trang chủ, đăng nhập, 5 bộ test, tra cứu, so sánh, AI, lộ trình, simulation hub |
| Deploy | Backup checksum, restore drill trên staging, đúng commit, HTTPS, asset MIME/cache, health check |

Kiểm tra lint/typecheck/test/build: `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run test:e2e` (Agent phải tạo script thật trước khi chạy). PHP lint theo danh sách file thay đổi và bộ test hiện có. Chạy server local theo cấu hình repo; không giả kết quả browser nếu chỉ chạy HTTP. Test với tài khoản giả, không sửa/xóa dữ liệu học sinh thật.

## 10. Lộ trình triển khai theo cổng nghiệm thu

| Phase | Việc phải làm | Definition of Done |
|---|---|---|
| P0 | Audit repo, cập nhật định hướng AGENTS.md, lưu teacher, xác minh nghiệp vụ | Không phá app cũ; scope và route rõ; nguồn nghiệp vụ được ghi |
| P1 | Tải assets, manifest, license, scene lab | Tài nguyên thực sự render được; đủ props bắt buộc; có checksum |
| P2 | Kho mẫu FPP, collision, HUD, responsive | Đi được từ A đến B, scan 1 kiện, không xuyên vật thể; đo hiệu suất |
| P3 | Domain reducer + T1–T4 | Test nghiệp vụ xanh; hoàn thành nhập đến đóng gói |
| P4 | T5–T7, ngoại lệ, báo cáo, local save | Chơi trọn ca, resume, phản tư và report có evidence |
| P5 | Tích hợp PHP, sync nếu đủ điều kiện | Phân quyền và regression đạt; local-only nếu sync chưa an toàn |
| P6 | Playtest, sửa lỗi, tối ưu, release | Ghi nhận thiết bị, lỗi, khảo sát; build, backup, deploy, verify |

Nếu chỉ có hai tuần, phân bổ mục tiêu: ngày 1–2 P0/P1; 3–4 P2; 5–7 P3; 8–9 P4; 10–11 P5; 12–14 P6. Nếu P1/P2 không đạt, thu hẹp map/NPC, không đánh đổi tính ổn định và nghiệp vụ. Không cam kết thời lượng nếu chưa biết repo và tài nguyên thực tế.

## 11. GitHub, cPanel, backup và rollback

Tuân thủ AGENTS.md đã cập nhật về quyền tự chủ. Do đổi mục tiêu nghề, cập nhật phần bất biến cũ đang ưu tiên Teacher/Unity cho đúng phạm vi mới được chủ dự án lựa chọn; không xóa quy tắc bảo mật. Tạo nhánh nhiệm vụ, tự test, commit/push và merge khi đạt CI và branch protection. Không yêu cầu review thông thường. Với mỗi merge lưu ref SHA trước/sau lên GitHub, manifest và kiểm chứng ref. Nếu có merge bên ngoài Agent, CI cần bắt sự kiện push nhánh mặc định để lưu phiên bản tương ứng; không tuyên bố backup đã có nếu workflow chưa chạy.

Trước deploy, snapshot source production + database nhất quán + runtime config/uploads, ngoài public_html, mã hóa/quyền tối thiểu, checksum và bản offsite riêng đã cấp quyền. Giữ tối thiểu 90 ngày và 10 release theo quy tắc hiện hành. Không lưu dump hoặc secret vào repo công khai. Cấu hình credential qua SSH/GitHub Secrets, không hardcode. Build tĩnh Vite với base path phù hợp subdirectory đã xác minh; deploy `dist/` và PHP thay đổi, giữ runtime files. Ưu tiên staging/atomic switch; concurrency lock; health/smoke test sau deploy; rollback code khi fail, không restore DB mù quáng làm mất phát sinh mới. Nếu thiếu kênh cPanel/backup, hoàn thành script và dry-run, báo chính xác blocker; không giả đã deploy.

## 12. Nguồn tham khảo kỹ thuật và nghiệp vụ

- GS1 US, Fulfillment: https://www.supplychain.gs1us.org/what-is-fulfillment — tham khảo chuỗi nhận hàng, lưu trữ, picking, packing, shipping, barcode và kiểm kê. Scenario số lượng trong tài liệu là hư cấu.
- Babylon.js docs: https://doc.babylonjs.com/ — engine API, camera, collisions, performance.
- Babylon.js glTF loader: https://doc.babylonjs.com/features/featuresDeepDive/importers/glTF/ — kiểm tra API đúng phiên bản pin.
- Babylon.js export pipeline: https://doc.babylonjs.com/preparingArtForBabylon/dccToGltf
- glTF specification: https://www.khronos.org/gltf/
- glTF validator: https://github.com/KhronosGroup/glTF-Validator
- glTF Transform: https://gltf-transform.dev/
- Vite: https://vite.dev/guide/
- TypeScript: https://www.typescriptlang.org/docs/
- Vitest: https://vitest.dev/guide/
- Playwright: https://playwright.dev/docs/intro
- OWASP: https://cheatsheetseries.owasp.org/
- Creative Commons CC0: https://creativecommons.org/publicdomain/zero/1.0/
- Nguồn assets: toàn bộ bảng tại mục 3; ghi nguồn chính xác từng file khi tải.

## 13. Lệnh giao việc cho Agent

Đọc toàn bộ tài liệu này và AGENTS.md. Thực hiện P0 rồi P1 trước; kiểm kê repository và tải tài nguyên có giấy phép thực tế. Tạo ASSET_AUDIT.md, manifest và scene lab; chạy kiểm thử, ghi ảnh/bằng chứng và số đo. Chỉ tiếp tục các phase khi đạt cổng nghiệm thu, tự khắc phục lỗi, ưu tiên gameplay hơn số lượng assets. Bảo toàn teacher và toàn bộ dữ liệu website cũ. Tự commit, push, merge, backup và deploy theo AGENTS.md khi quyền/công cụ và điều kiện kỹ thuật đầy đủ. Không yêu cầu chủ dự án tự thiết kế model. Không báo hoàn thành nếu chưa chạy được. Báo cáo cuối gồm SHA, phase đạt/chưa đạt, nguồn asset và license, test thực tế, backup ID, deploy URL, health check, giới hạn và blocker.

**Tiêu chí cuối cùng:** học sinh có thể mở website, vào một môi trường kho hàng 3D rõ ràng, hoàn thành một chuỗi công việc có logic tồn kho nhất quán, xử lý một ngoại lệ có hệ quả, nhận phản hồi có bằng chứng và hiểu thêm về nghề. Đồ họa đẹp là phương tiện, không thay thế giá trị trải nghiệm.
