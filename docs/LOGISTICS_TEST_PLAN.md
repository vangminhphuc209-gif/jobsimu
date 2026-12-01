# LOGISTICS TEST PLAN

1. **Unit Tests (Vitest — `game-logistics/tests/unit/`):**
   - Inventory math: `available = onHandGood - reserved`, chặn số âm, chặn double-deduct, tách `hold` khỏi `available`.
   - Scenario T0–T7: Receive đúng/sai, Putaway đúng/sai kệ, Picking nhầm SKU, Packing đủ/thiếu, Exception SO-103, Dispatch, Replay deterministic.
   - LocalSaveStore: lưu, đọc, xử lý JSON lỗi, kiểm tra version mismatch.
2. **Asset Validation (`scripts/validate-assets.mjs`):**
   - Kiểm tra `asset-manifest.json` có đủ license, SHA-256, `runtimePath` tồn tại thực tế, kích thước tổng < 15 MB.
3. **E2E & Visual Tests (Playwright + Headless Chrome):**
   - Render Asset Gallery + chụp screenshot thực tế.
   - Chơi từ T0 đến T7, kiểm tra WMS sync, kiểm tra reload/resume, kiểm tra desktop `1440px` & mobile `360px` không lỗi console và không tràn ngang.
4. **Backend & Regression Tests (PHP):**
   - `api/logistics/*`: kiểm tra 401 khi chưa login, 403 khi sai CSRF, IDOR cross-user, trùng `event_id`/sai `seq`, payload lớn.
   - Chạy lại bộ test PHP hiện có (`simulation-audit-regression-test.php`, `security-performance-test.php`, `preservation-regression-test.php`, v.v.).
