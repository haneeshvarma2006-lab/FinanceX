CREATE TABLE `friend_links` (
	`token_hash` text(64) PRIMARY KEY NOT NULL,
	`user_id` text(36) NOT NULL,
	`person` text(80) NOT NULL,
	`expires_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `friend_links_user_id_idx` ON `friend_links` (`user_id`);--> statement-breakpoint
CREATE TABLE `ious` (
	`id` text(36) PRIMARY KEY NOT NULL,
	`user_id` text(36) NOT NULL,
	`person` text(80) NOT NULL,
	`note` text(120),
	`amount_minor` integer NOT NULL,
	`currency` text(3) NOT NULL,
	`created_on` text(10) NOT NULL,
	`said_paid_on` text(10),
	`settled_on` text(10),
	`settled_by_id` text(36),
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`settled_by_id`) REFERENCES `transactions`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "ious_amount_nonzero" CHECK("ious"."amount_minor" <> 0)
);
--> statement-breakpoint
CREATE INDEX `ious_user_settled_idx` ON `ious` (`user_id`,`settled_on`);--> statement-breakpoint
CREATE INDEX `ious_settled_by_idx` ON `ious` (`settled_by_id`);--> statement-breakpoint
ALTER TABLE `accounts` ADD `balance_on` text(10);--> statement-breakpoint
ALTER TABLE `users` ADD `payday` integer;--> statement-breakpoint
ALTER TABLE `users` ADD `upi_id` text(80);