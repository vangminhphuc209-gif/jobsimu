-- Additive migration for website guided tour progress (Layer 2: UI onboarding state)
-- Preserves all existing users, assessments, psychometrics, simulations, and roadmap tables.

CREATE TABLE IF NOT EXISTS user_tour_progress (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  tour_version VARCHAR(32) NOT NULL DEFAULT 'v1',
  status VARCHAR(24) NOT NULL DEFAULT 'not_started',
  current_step_id VARCHAR(64) NULL,
  seen_steps_json TEXT NULL,
  skipped_steps_json TEXT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_user_tour (user_id, tour_version),
  KEY idx_user_tour_status (user_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
