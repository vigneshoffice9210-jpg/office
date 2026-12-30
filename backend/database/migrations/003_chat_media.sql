-- Photos and GIFs in chat (encrypted files, like profile photos), replies and emoji reactions.
ALTER TABLE messages
  MODIFY COLUMN message_type ENUM('text','call','photo','gif') NOT NULL DEFAULT 'text',
  ADD COLUMN media_key CHAR(40) CHARACTER SET ascii COLLATE ascii_bin NULL,
  ADD COLUMN reply_to_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL;
CREATE TABLE message_reactions (
  message_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  user_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  emoji_enc VARCHAR(255) NOT NULL,
  PRIMARY KEY (message_id, user_id),
  KEY ix_reaction_user (user_id),
  CONSTRAINT fk_reaction_message FOREIGN KEY (message_id) REFERENCES messages(id) ON DELETE CASCADE,
  CONSTRAINT fk_reaction_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
