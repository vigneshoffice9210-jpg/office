CREATE TABLE plans (
  id VARCHAR(10) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  name VARCHAR(30) NOT NULL,
  price_paise INT UNSIGNED NOT NULL,
  days SMALLINT UNSIGNED NOT NULL,
  swipe_limit SMALLINT UNSIGNED NOT NULL COMMENT '0 = no limit',
  swipe_hours SMALLINT UNSIGNED NOT NULL,
  on_sale TINYINT(1) NOT NULL DEFAULT 1,
  sort_order TINYINT UNSIGNED NOT NULL
);
INSERT INTO plans VALUES ('free','Free',0,0,20,12,1,0), ('basic','Basic',19900,30,50,12,1,1), ('medium','Medium',39900,30,100,12,1,2), ('pro','Pro',79900,30,0,12,1,3);
UPDATE plans p JOIN settings s ON s.setting_key = 'free_swipe_limit' SET p.swipe_limit = CAST(s.setting_value AS UNSIGNED) WHERE p.id = 'free';
UPDATE plans p JOIN settings s ON s.setting_key = 'free_swipe_hours' SET p.swipe_hours = CAST(s.setting_value AS UNSIGNED) WHERE p.id = 'free';
DELETE FROM settings WHERE setting_key IN ('free_swipe_limit', 'free_swipe_hours');

ALTER TABLE users MODIFY COLUMN plan ENUM('free','unlimited','basic','medium','pro') NOT NULL DEFAULT 'free';
UPDATE users SET plan = 'pro' WHERE plan = 'unlimited';
ALTER TABLE users MODIFY COLUMN plan ENUM('free','basic','medium','pro') NOT NULL DEFAULT 'free', ADD COLUMN plan_until DATETIME(3) NULL COMMENT 'NULL = no end date' AFTER plan;

CREATE TABLE payments (
  id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  user_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
  plan VARCHAR(10) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  amount_paise INT UNSIGNED NOT NULL,
  days SMALLINT UNSIGNED NOT NULL,
  provider ENUM('razorpay','test') NOT NULL,
  provider_ref VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NULL,
  provider_payment_id VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NULL,
  status ENUM('created','paid','expired','failed') NOT NULL DEFAULT 'created',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  paid_at DATETIME(3) NULL,
  UNIQUE KEY uq_payment_ref (provider_ref),
  KEY ix_payment_user (user_id, status),
  CONSTRAINT fk_payment_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_payment_plan FOREIGN KEY (plan) REFERENCES plans(id)
);
