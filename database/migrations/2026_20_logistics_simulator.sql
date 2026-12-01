-- Additive, backward-compatible migration for Logistics Career Simulator 3D
-- Preserves all existing tables and legacy simulation_attempts

CREATE TABLE IF NOT EXISTS logistics_sessions (
    id VARCHAR(36) NOT NULL PRIMARY KEY,
    user_id INT UNSIGNED NOT NULL,
    scenario_version VARCHAR(32) NOT NULL DEFAULT 'logistics-v1.0',
    seed INT UNSIGNED NOT NULL DEFAULT 20261201,
    status ENUM('active', 'completed', 'abandoned') NOT NULL DEFAULT 'active',
    last_seq INT UNSIGNED NOT NULL DEFAULT 0,
    started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    finished_at TIMESTAMP NULL DEFAULT NULL,
    INDEX idx_logistics_user_status (user_id, status),
    CONSTRAINT fk_logistics_session_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS logistics_events (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    session_id VARCHAR(36) NOT NULL,
    seq INT UNSIGNED NOT NULL,
    event_id VARCHAR(120) NOT NULL,
    event_type VARCHAR(64) NOT NULL,
    payload_json JSON NULL,
    received_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_logistics_session_seq (session_id, seq),
    UNIQUE KEY uk_logistics_session_event (session_id, event_id),
    CONSTRAINT fk_logistics_event_session FOREIGN KEY (session_id) REFERENCES logistics_sessions(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS logistics_reports (
    session_id VARCHAR(36) NOT NULL PRIMARY KEY,
    report_version VARCHAR(32) NOT NULL DEFAULT 'logistics-report-v1',
    source_mode VARCHAR(32) NOT NULL DEFAULT 'client-reported',
    summary_json JSON NOT NULL,
    pre_survey_json JSON NULL,
    post_survey_json JSON NULL,
    reflection_json JSON NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_logistics_report_session FOREIGN KEY (session_id) REFERENCES logistics_sessions(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
