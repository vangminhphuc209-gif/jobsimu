# LOGISTICS DEPLOYMENT GUIDE

- **Production URL:** `https://huongnghiepptnt.4devvn.com/`
- **Build Artifacts cần deploy:**
  - `game-logistics/dist/` (HTML/JS/CSS/assets tĩnh đã tối ưu, không kèm `node_modules/`, `src/`, `tests/`, `scripts/`).
  - Các file PHP mới/cập nhật: `app/simulation-3d.php`, `app/simulation-hub.php`, `app/functions.php`, `api/logistics/*.php`, `database/migrations/2026_20_logistics_simulator.sql`, `.htaccess`.
- **Checklist trước deploy:**
  1. `npm run typecheck && npm test && npm run build` PASS.
  2. PHP lint (`php -l`) và bộ test PHP PASS.
  3. Snapshot backup source + database + runtime config lưu ngoài `public_html`.
  4. Không ghi đè `config.php` hoặc `.env` trên server production.
  5. Kiểm tra HTTPS, `health.php`, tải `game-logistics/dist/index.html`, và smoke test API `/api/logistics/session.php`.
