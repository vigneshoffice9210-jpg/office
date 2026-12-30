ALTER TABLE users
  ADD COLUMN plan ENUM('free','unlimited') NOT NULL DEFAULT 'free' AFTER account_status,
  ADD COLUMN swipe_count SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  ADD COLUMN swipe_batch_at DATETIME(3) NULL;
INSERT IGNORE INTO settings (setting_key, setting_value) VALUES ('free_swipe_limit', '20'), ('free_swipe_hours', '12');
