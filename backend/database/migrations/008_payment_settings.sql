ALTER TABLE settings MODIFY COLUMN setting_value VARCHAR(1000) NOT NULL;
ALTER TABLE payments ADD COLUMN is_test TINYINT(1) NOT NULL DEFAULT 0 AFTER provider;
UPDATE payments SET is_test = 1 WHERE provider = 'test';
