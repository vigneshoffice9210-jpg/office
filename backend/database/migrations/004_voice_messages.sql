ALTER TABLE messages MODIFY COLUMN message_type ENUM('text','call','photo','gif','voice') NOT NULL DEFAULT 'text';
