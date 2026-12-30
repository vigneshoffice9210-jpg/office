-- Columns ending in _enc hold AES-256-GCM ciphertext. Columns ending in _bidx hold keyed hashes (HMAC-SHA256)
-- so the server can look rows up without storing the readable value. Timestamps are UTC.
-- Works on MySQL 8 and MariaDB 10.4+.

CREATE TABLE companies (
  id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  company_name VARCHAR(160) NOT NULL,
  website VARCHAR(255) NULL,
  country_code CHAR(2) NULL,
  status ENUM('active','suspended') NOT NULL DEFAULT 'active',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
);

CREATE TABLE company_domains (
  id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  company_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  normalized_domain VARCHAR(253) NOT NULL,
  verification_status ENUM('approved','suspended') NOT NULL DEFAULT 'approved',
  ownership_verified_at DATETIME(3) NULL,
  approved_at DATETIME(3) NOT NULL,
  UNIQUE KEY uq_domain (normalized_domain),
  KEY ix_domain_company (company_id),
  CONSTRAINT fk_domain_company FOREIGN KEY (company_id) REFERENCES companies(id)
);

CREATE TABLE users (
  id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  email_enc TEXT NOT NULL,
  email_bidx CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  company_domain_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  account_status ENUM('active','suspended') NOT NULL DEFAULT 'active',
  is_demo TINYINT(1) NOT NULL DEFAULT 0,
  email_verified_at DATETIME(3) NOT NULL,
  last_active_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uq_user_email (email_bidx),
  KEY ix_user_domain (company_domain_id),
  CONSTRAINT fk_user_domain FOREIGN KEY (company_domain_id) REFERENCES company_domains(id)
);

CREATE TABLE user_sessions (
  id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  user_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  token_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  device_enc TEXT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  last_seen_at DATETIME(3) NOT NULL,
  expires_at DATETIME(3) NOT NULL,
  UNIQUE KEY uq_session_token (token_hash),
  KEY ix_session_user (user_id),
  KEY ix_session_expiry (expires_at),
  CONSTRAINT fk_session_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE email_verifications (
  id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  purpose ENUM('signup','reset','email_change') NOT NULL,
  email_enc TEXT NOT NULL,
  email_bidx CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  name_enc TEXT NULL,
  user_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
  code_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
  ticket_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NULL,
  verified_at DATETIME(3) NULL,
  consumed_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  expires_at DATETIME(3) NOT NULL,
  KEY ix_ev_lookup (email_bidx, purpose, created_at),
  UNIQUE KEY uq_ev_ticket (ticket_hash),
  KEY ix_ev_expiry (expires_at),
  CONSTRAINT fk_ev_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE admin_users (
  id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  email_enc TEXT NOT NULL,
  email_bidx CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('moderator','admin','super_admin') NOT NULL,
  totp_secret_enc TEXT NULL,
  totp_enabled TINYINT(1) NOT NULL DEFAULT 0,
  totp_last_step BIGINT NOT NULL DEFAULT 0,
  status ENUM('active','disabled') NOT NULL DEFAULT 'active',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uq_admin_email (email_bidx)
);

CREATE TABLE admin_sessions (
  id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  admin_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  token_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  mfa_passed TINYINT(1) NOT NULL DEFAULT 0,
  expires_at DATETIME(3) NOT NULL,
  UNIQUE KEY uq_admin_token (token_hash),
  KEY ix_admin_session (admin_id),
  CONSTRAINT fk_admin_session FOREIGN KEY (admin_id) REFERENCES admin_users(id) ON DELETE CASCADE
);

CREATE TABLE domain_requests (
  id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  company_name VARCHAR(160) NOT NULL,
  normalized_domain VARCHAR(253) NOT NULL,
  website VARCHAR(255) NULL,
  country_code CHAR(2) NULL,
  requester_name_enc TEXT NOT NULL,
  requester_email_enc TEXT NOT NULL,
  requester_email_bidx CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  status_token_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  dns_token VARCHAR(80) NOT NULL,
  status ENUM('pending','proof_verified','approved','rejected') NOT NULL DEFAULT 'pending',
  proof_verified_at DATETIME(3) NULL,
  reviewed_by CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
  reviewed_at DATETIME(3) NULL,
  admin_notes VARCHAR(1000) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uq_request_status_token (status_token_hash),
  KEY ix_request_status (status, created_at),
  KEY ix_request_domain (normalized_domain),
  CONSTRAINT fk_request_reviewer FOREIGN KEY (reviewed_by) REFERENCES admin_users(id) ON DELETE SET NULL
);

CREATE TABLE profiles (
  user_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  display_name_enc TEXT NOT NULL,
  date_of_birth_enc TEXT NOT NULL,
  birth_year_bidx CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  gender_enc TEXT NULL,
  gender_bidx CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NULL,
  bio_enc TEXT NULL,
  profession_enc TEXT NULL,
  designation_enc TEXT NULL,
  city_enc TEXT NULL,
  city_bidx CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NULL,
  country_enc TEXT NULL,
  country_bidx CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NULL,
  languages_enc TEXT NULL,
  interests_enc TEXT NULL,
  intention_enc TEXT NULL,
  company_visible TINYINT(1) NOT NULL DEFAULT 0,
  visibility_status ENUM('visible','hidden') NOT NULL DEFAULT 'visible',
  moderation_status ENUM('incomplete','pending','approved','rejected') NOT NULL DEFAULT 'incomplete',
  needs_review TINYINT(1) NOT NULL DEFAULT 0,
  moderation_note VARCHAR(500) NULL,
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  KEY ix_profile_discovery (moderation_status, visibility_status, gender_bidx, user_id),
  KEY ix_profile_review (needs_review),
  CONSTRAINT fk_profile_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE profile_photos (
  id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  user_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  storage_key VARCHAR(120) NOT NULL,
  sort_order TINYINT UNSIGNED NOT NULL DEFAULT 0,
  moderation_status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY ix_photo_user (user_id, sort_order),
  KEY ix_photo_review (moderation_status, created_at),
  CONSTRAINT fk_photo_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE preferences (
  user_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  preferences_enc TEXT NOT NULL,
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  CONSTRAINT fk_pref_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE swipes (
  id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  sender_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  receiver_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  action ENUM('like','pass') NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE KEY uq_swipe (sender_id, receiver_id),
  KEY ix_swipe_received (receiver_id, action, created_at),
  CONSTRAINT fk_swipe_sender FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_swipe_receiver FOREIGN KEY (receiver_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE matches (
  id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  user_one_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  user_two_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  status ENUM('active','unmatched','blocked') NOT NULL DEFAULT 'active',
  matched_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  closed_at DATETIME(3) NULL,
  UNIQUE KEY uq_match_pair (user_one_id, user_two_id),
  KEY ix_match_two (user_two_id),
  KEY ix_match_closed (status, closed_at),
  CONSTRAINT fk_match_one FOREIGN KEY (user_one_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_match_two FOREIGN KEY (user_two_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE conversations (
  id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  match_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  last_message_at DATETIME(3) NULL,
  UNIQUE KEY uq_conversation_match (match_id),
  CONSTRAINT fk_conversation_match FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE
);

CREATE TABLE messages (
  id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  conversation_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  sender_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  client_key CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  message_type ENUM('text','call') NOT NULL DEFAULT 'text',
  content_enc TEXT NOT NULL,
  sent_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  read_at DATETIME(3) NULL,
  UNIQUE KEY uq_message_retry (sender_id, client_key),
  KEY ix_message_history (conversation_id, id),
  KEY ix_message_unread (conversation_id, read_at),
  CONSTRAINT fk_message_conversation FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
  CONSTRAINT fk_message_sender FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE calls (
  id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  conversation_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  caller_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  kind ENUM('audio','video') NOT NULL,
  status ENUM('ringing','active','completed','missed','declined','cancelled') NOT NULL DEFAULT 'ringing',
  started_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  answered_at DATETIME(3) NULL,
  ended_at DATETIME(3) NULL,
  KEY ix_call_conversation (conversation_id, started_at),
  KEY ix_call_caller (caller_id),
  CONSTRAINT fk_call_conversation FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE,
  CONSTRAINT fk_call_caller FOREIGN KEY (caller_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE blocks (
  blocker_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  blocked_user_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (blocker_id, blocked_user_id),
  KEY ix_blocked (blocked_user_id),
  CONSTRAINT fk_blocker FOREIGN KEY (blocker_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_blocked FOREIGN KEY (blocked_user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE reports (
  id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  reporter_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
  reported_user_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
  reason ENUM('harassment','fake_profile','scam','inappropriate_content','underage','other') NOT NULL,
  description_enc TEXT NULL,
  evidence_enc MEDIUMTEXT NULL,
  status ENUM('open','resolved','dismissed') NOT NULL DEFAULT 'open',
  reviewed_by CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
  resolution VARCHAR(1000) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  resolved_at DATETIME(3) NULL,
  KEY ix_report_status (status, created_at),
  KEY ix_report_reporter (reporter_id),
  KEY ix_report_reported (reported_user_id),
  CONSTRAINT fk_report_reporter FOREIGN KEY (reporter_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_report_reported FOREIGN KEY (reported_user_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_report_reviewer FOREIGN KEY (reviewed_by) REFERENCES admin_users(id) ON DELETE SET NULL
);

CREATE TABLE user_consents (
  id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  user_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  consent_type ENUM('terms','privacy','age_18') NOT NULL,
  policy_version VARCHAR(20) NOT NULL,
  accepted_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY ix_consent_user (user_id),
  CONSTRAINT fk_consent_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE notifications (
  id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  user_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  type ENUM('match','profile_approved','profile_rejected','photo_rejected','missed_call') NOT NULL,
  data_enc TEXT NOT NULL,
  read_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY ix_notification_user (user_id, id),
  CONSTRAINT fk_notification_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE audit_logs (
  id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  admin_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
  action VARCHAR(80) NOT NULL,
  entity_type VARCHAR(40) NOT NULL,
  entity_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
  details VARCHAR(1000) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  KEY ix_audit_time (created_at),
  KEY ix_audit_admin (admin_id),
  CONSTRAINT fk_audit_admin FOREIGN KEY (admin_id) REFERENCES admin_users(id) ON DELETE SET NULL
);

CREATE TABLE settings (
  setting_key VARCHAR(60) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
  setting_value VARCHAR(255) NOT NULL
);

INSERT INTO settings (setting_key, setting_value) VALUES ('require_profile_review', 'true');
