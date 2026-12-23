CREATE TABLE `capture_keys` (
	`account_id` text(36) PRIMARY KEY NOT NULL,
	`user_id` text(36) NOT NULL,
	`key_hash` text(64) NOT NULL,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	`last_used_at` integer,
	FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `capture_keys_hash_key` ON `capture_keys` (`key_hash`);--> statement-breakpoint
CREATE INDEX `capture_keys_user_id_idx` ON `capture_keys` (`user_id`);