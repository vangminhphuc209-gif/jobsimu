-- Additive and repeatable. Rollback application code without dropping progress.
CREATE TABLE IF NOT EXISTS journey_tour_progress (
 user_id INT UNSIGNED NOT NULL,
 version VARCHAR(32) NOT NULL,
 status VARCHAR(16) NOT NULL DEFAULT 'new',
 seen_json JSON NOT NULL,
 revision INT UNSIGNED NOT NULL DEFAULT 0,
 updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 PRIMARY KEY (user_id, version),
 FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
