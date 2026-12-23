CREATE TABLE `decisions` (
	`id` text(36) PRIMARY KEY NOT NULL,
	`user_id` text(36) NOT NULL,
	`title` text(200) NOT NULL,
	`area` text(16) DEFAULT 'life' NOT NULL,
	`reasoning` text,
	`expected` text,
	`confidence` integer,
	`review_on` text(10),
	`outcome` text,
	`verdict` text(16),
	`reviewed_at` integer,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "decisions_area_check" CHECK("decisions"."area" in ('work','money','trading','life')),
	CONSTRAINT "decisions_verdict_check" CHECK("decisions"."verdict" is null or "decisions"."verdict" in ('right','mixed','wrong')),
	CONSTRAINT "decisions_confidence_range" CHECK("decisions"."confidence" is null or "decisions"."confidence" between 1 and 5),
	CONSTRAINT "decisions_reasoning_length" CHECK(length("decisions"."reasoning") <= 4000),
	CONSTRAINT "decisions_expected_length" CHECK(length("decisions"."expected") <= 2000),
	CONSTRAINT "decisions_outcome_length" CHECK(length("decisions"."outcome") <= 4000)
);
--> statement-breakpoint
CREATE INDEX `decisions_user_created_idx` ON `decisions` (`user_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `decisions_user_review_idx` ON `decisions` (`user_id`,`review_on`);--> statement-breakpoint
CREATE TABLE `email_log` (
	`id` text(36) PRIMARY KEY NOT NULL,
	`user_id` text(36),
	`category` text(32) NOT NULL,
	`subject` text(256) NOT NULL,
	`status` text(24) NOT NULL,
	`skip_reason` text(32),
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `email_log_user_id_created_at_idx` ON `email_log` (`user_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `email_preferences` (
	`id` text(36) PRIMARY KEY NOT NULL,
	`user_id` text(36) NOT NULL,
	`category` text(32) NOT NULL,
	`subscribed` integer DEFAULT true NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `email_preferences_user_category_key` ON `email_preferences` (`user_id`,`category`);--> statement-breakpoint
CREATE TABLE `email_suppressions` (
	`email` text(320) PRIMARY KEY NOT NULL,
	`reason` text(32) NOT NULL,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `email_suppressions_created_at_idx` ON `email_suppressions` (`created_at`);--> statement-breakpoint
CREATE TABLE `email_tokens` (
	`id` text(36) PRIMARY KEY NOT NULL,
	`user_id` text(36) NOT NULL,
	`kind` text(32) NOT NULL,
	`token_hash` text(64) NOT NULL,
	`category` text(32),
	`expires_at` integer NOT NULL,
	`used_at` integer,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `email_tokens_token_hash_key` ON `email_tokens` (`token_hash`);--> statement-breakpoint
CREATE INDEX `email_tokens_user_id_kind_idx` ON `email_tokens` (`user_id`,`kind`);--> statement-breakpoint
CREATE TABLE `accounts` (
	`id` text(36) PRIMARY KEY NOT NULL,
	`user_id` text(36) NOT NULL,
	`name` text(120) NOT NULL,
	`kind` text(24) NOT NULL,
	`currency` text(3) NOT NULL,
	`opening_balance_minor` integer DEFAULT 0 NOT NULL,
	`archived_at` integer,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "accounts_kind_check" CHECK("accounts"."kind" in ('cash','bank','card','investment','broker','loan'))
);
--> statement-breakpoint
CREATE INDEX `accounts_user_id_idx` ON `accounts` (`user_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `accounts_user_name_key` ON `accounts` (`user_id`,`name`);--> statement-breakpoint
CREATE TABLE `bills` (
	`id` text(36) PRIMARY KEY NOT NULL,
	`user_id` text(36) NOT NULL,
	`transaction_id` text(36),
	`storage_key` text(300) NOT NULL,
	`content_type` text(40) NOT NULL,
	`size_bytes` integer NOT NULL,
	`merchant` text(120),
	`amount_minor` integer,
	`currency` text(3),
	`bill_date` text(10),
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`transaction_id`) REFERENCES `transactions`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "bills_size_positive" CHECK("bills"."size_bytes" > 0)
);
--> statement-breakpoint
CREATE INDEX `bills_user_created_idx` ON `bills` (`user_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `bills_transaction_idx` ON `bills` (`transaction_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `bills_storage_key` ON `bills` (`storage_key`);--> statement-breakpoint
CREATE TABLE `budgets` (
	`id` text(36) PRIMARY KEY NOT NULL,
	`user_id` text(36) NOT NULL,
	`category_id` text(36) NOT NULL,
	`period` text(16) NOT NULL,
	`amount_minor` integer NOT NULL,
	`currency` text(3) NOT NULL,
	`starts_on` text(10) NOT NULL,
	`ends_on` text(10),
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "budgets_period_check" CHECK("budgets"."period" in ('monthly','weekly')),
	CONSTRAINT "budgets_amount_positive" CHECK("budgets"."amount_minor" > 0)
);
--> statement-breakpoint
CREATE INDEX `budgets_user_id_idx` ON `budgets` (`user_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `budgets_user_category_period_key` ON `budgets` (`user_id`,`category_id`,`starts_on`);--> statement-breakpoint
CREATE TABLE `categories` (
	`id` text(36) PRIMARY KEY NOT NULL,
	`user_id` text(36) NOT NULL,
	`name` text(80) NOT NULL,
	`kind` text(16) NOT NULL,
	`color` text(16),
	`icon` text(32),
	`archived_at` integer,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "categories_kind_check" CHECK("categories"."kind" in ('income','expense'))
);
--> statement-breakpoint
CREATE INDEX `categories_user_id_idx` ON `categories` (`user_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `categories_user_name_kind_key` ON `categories` (`user_id`,`name`,`kind`);--> statement-breakpoint
CREATE TABLE `net_worth_snapshots` (
	`id` text(36) PRIMARY KEY NOT NULL,
	`user_id` text(36) NOT NULL,
	`on_date` text(10) NOT NULL,
	`assets_minor` integer NOT NULL,
	`liabilities_minor` integer NOT NULL,
	`currency` text(3) NOT NULL,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `net_worth_user_date_key` ON `net_worth_snapshots` (`user_id`,`on_date`);--> statement-breakpoint
CREATE TABLE `record_revisions` (
	`id` text(36) PRIMARY KEY NOT NULL,
	`user_id` text(36) NOT NULL,
	`entity_type` text(40) NOT NULL,
	`entity_id` text(36) NOT NULL,
	`action` text(16) NOT NULL,
	`before` text,
	`after` text,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `record_revisions_entity_idx` ON `record_revisions` (`entity_type`,`entity_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `record_revisions_user_idx` ON `record_revisions` (`user_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `subscriptions` (
	`id` text(36) PRIMARY KEY NOT NULL,
	`user_id` text(36) NOT NULL,
	`account_id` text(36),
	`category_id` text(36),
	`name` text(120) NOT NULL,
	`amount_minor` integer NOT NULL,
	`currency` text(3) NOT NULL,
	`cadence` text(16) NOT NULL,
	`next_due_on` text(10) NOT NULL,
	`last_charged_on` text(10),
	`status` text(16) DEFAULT 'active' NOT NULL,
	`cancel_by` text(10),
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "subscriptions_cadence_check" CHECK("subscriptions"."cadence" in ('weekly','monthly','quarterly','yearly')),
	CONSTRAINT "subscriptions_status_check" CHECK("subscriptions"."status" in ('active','paused','cancelled'))
);
--> statement-breakpoint
CREATE INDEX `subscriptions_user_next_due_idx` ON `subscriptions` (`user_id`,`next_due_on`);--> statement-breakpoint
CREATE TABLE `transactions` (
	`id` text(36) PRIMARY KEY NOT NULL,
	`user_id` text(36) NOT NULL,
	`account_id` text(36) NOT NULL,
	`category_id` text(36),
	`occurred_on` text(10) NOT NULL,
	`amount_minor` integer NOT NULL,
	`currency` text(3) NOT NULL,
	`kind` text(16) NOT NULL,
	`description` text(240) NOT NULL,
	`merchant` text(120),
	`notes` text,
	`transfer_group_id` text(36),
	`external_id` text(200),
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "transactions_kind_check" CHECK("transactions"."kind" in ('income','expense','transfer')),
	CONSTRAINT "transactions_amount_nonzero" CHECK("transactions"."amount_minor" <> 0)
);
--> statement-breakpoint
CREATE INDEX `transactions_user_occurred_idx` ON `transactions` (`user_id`,`occurred_on`);--> statement-breakpoint
CREATE INDEX `transactions_account_occurred_idx` ON `transactions` (`account_id`,`occurred_on`);--> statement-breakpoint
CREATE INDEX `transactions_user_category_idx` ON `transactions` (`user_id`,`category_id`);--> statement-breakpoint
CREATE INDEX `transactions_transfer_group_idx` ON `transactions` (`transfer_group_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `transactions_account_external_key` ON `transactions` (`account_id`,`external_id`) WHERE "transactions"."external_id" is not null;--> statement-breakpoint
CREATE TABLE `audit_log` (
	`id` text(36) PRIMARY KEY NOT NULL,
	`user_id` text(36),
	`action` text(64) NOT NULL,
	`entity_type` text(64),
	`entity_id` text(36),
	`metadata` text,
	`ip` text(45),
	`user_agent` text(512),
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `audit_log_user_id_created_at_idx` ON `audit_log` (`user_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `audit_log_action_created_at_idx` ON `audit_log` (`action`,`created_at`);--> statement-breakpoint
CREATE TABLE `consents` (
	`id` text(36) PRIMARY KEY NOT NULL,
	`user_id` text(36) NOT NULL,
	`kind` text(48) NOT NULL,
	`document_version` text(32) NOT NULL,
	`granted_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	`revoked_at` integer,
	`ip` text(45),
	`user_agent` text(512),
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `consents_user_id_kind_idx` ON `consents` (`user_id`,`kind`);--> statement-breakpoint
CREATE TABLE `oauth_accounts` (
	`id` text(36) PRIMARY KEY NOT NULL,
	`user_id` text(36) NOT NULL,
	`provider` text(32) NOT NULL,
	`subject` text(255) NOT NULL,
	`provider_email` text(320),
	`linked_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	`last_used_at` integer,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `oauth_accounts_provider_subject_key` ON `oauth_accounts` (`provider`,`subject`);--> statement-breakpoint
CREATE INDEX `oauth_accounts_user_id_idx` ON `oauth_accounts` (`user_id`);--> statement-breakpoint
CREATE TABLE `oauth_states` (
	`state_hash` text(64) PRIMARY KEY NOT NULL,
	`code_verifier` text(128) NOT NULL,
	`nonce` text(64) NOT NULL,
	`redirect_to` text(512),
	`link_to_user_id` text(36),
	`expires_at` integer NOT NULL,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`link_to_user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `oauth_states_expires_at_idx` ON `oauth_states` (`expires_at`);--> statement-breakpoint
CREATE TABLE `pending_registrations` (
	`token_hash` text(64) PRIMARY KEY NOT NULL,
	`provider` text(32) NOT NULL,
	`subject` text(255) NOT NULL,
	`email` text(320) NOT NULL,
	`display_name` text(120),
	`avatar_url` text,
	`redirect_to` text(512),
	`expires_at` integer NOT NULL,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `pending_registrations_expires_at_idx` ON `pending_registrations` (`expires_at`);--> statement-breakpoint
CREATE TABLE `rate_limits` (
	`key` text(200) PRIMARY KEY NOT NULL,
	`count` integer DEFAULT 0 NOT NULL,
	`window_started_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `rate_limits_window_started_at_idx` ON `rate_limits` (`window_started_at`);--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` text(36) PRIMARY KEY NOT NULL,
	`user_id` text(36) NOT NULL,
	`token_hash` text(64) NOT NULL,
	`expires_at` integer NOT NULL,
	`idle_expires_at` integer NOT NULL,
	`ip` text(45),
	`user_agent` text(512),
	`client` text(16) DEFAULT 'web' NOT NULL,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `sessions_token_hash_key` ON `sessions` (`token_hash`);--> statement-breakpoint
CREATE INDEX `sessions_user_id_idx` ON `sessions` (`user_id`);--> statement-breakpoint
CREATE INDEX `sessions_expires_at_idx` ON `sessions` (`expires_at`);--> statement-breakpoint
CREATE TABLE `users` (
	`id` text(36) PRIMARY KEY NOT NULL,
	`email` text(320) NOT NULL,
	`password_hash` text NOT NULL,
	`display_name` text(120) NOT NULL,
	`avatar_url` text,
	`email_verified_at` integer,
	`date_of_birth` text(10),
	`age_verified_at` integer,
	`onboarding_completed_at` integer,
	`deletion_requested_at` integer,
	`timezone` text(64) DEFAULT 'Asia/Kolkata' NOT NULL,
	`locale` text(16) DEFAULT 'en-IN' NOT NULL,
	`base_currency` text(3) DEFAULT 'INR' NOT NULL,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	`deleted_at` integer
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_lower_key` ON `users` (lower("email"));--> statement-breakpoint
CREATE TABLE `holdings` (
	`id` text(36) PRIMARY KEY NOT NULL,
	`user_id` text(36) NOT NULL,
	`instrument_id` text(40) NOT NULL,
	`quantity` text NOT NULL,
	`unit` text(8) DEFAULT 'unit' NOT NULL,
	`average_price` text,
	`note` text(120),
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "holdings_quantity_positive" CHECK(cast("holdings"."quantity" as real) > 0),
	CONSTRAINT "holdings_unit_check" CHECK("holdings"."unit" in ('unit','gram','ounce'))
);
--> statement-breakpoint
CREATE INDEX `holdings_user_idx` ON `holdings` (`user_id`);--> statement-breakpoint
CREATE TABLE `market_quotes` (
	`id` text(40) PRIMARY KEY NOT NULL,
	`provider` text(20) NOT NULL,
	`quote` text,
	`error` text(80),
	`attempted_at` integer NOT NULL,
	`updated_at` integer
);
--> statement-breakpoint
CREATE TABLE `price_alerts` (
	`id` text(36) PRIMARY KEY NOT NULL,
	`user_id` text(36) NOT NULL,
	`instrument_id` text(40) NOT NULL,
	`direction` text(8) NOT NULL,
	`target` text NOT NULL,
	`active` integer DEFAULT true NOT NULL,
	`fired_at` integer,
	`fired_price` text,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "price_alerts_direction_check" CHECK("price_alerts"."direction" in ('above','below')),
	CONSTRAINT "price_alerts_target_positive" CHECK(cast("price_alerts"."target" as real) > 0)
);
--> statement-breakpoint
CREATE INDEX `price_alerts_user_active_idx` ON `price_alerts` (`user_id`,`active`);--> statement-breakpoint
CREATE TABLE `notes` (
	`id` text(36) PRIMARY KEY NOT NULL,
	`user_id` text(36) NOT NULL,
	`title` text(160),
	`body` text NOT NULL,
	`ink` text,
	`mood` text(16),
	`pinned` integer DEFAULT false NOT NULL,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "notes_body_length" CHECK(length("notes"."body") <= 20000 and (length("notes"."body") >= 1 or "notes"."ink" is not null)),
	CONSTRAINT "notes_ink_size" CHECK("notes"."ink" is null or length(cast("notes"."ink" as blob)) <= 1500000),
	CONSTRAINT "notes_mood_check" CHECK("notes"."mood" is null or "notes"."mood" in ('great','good','okay','low','rough'))
);
--> statement-breakpoint
CREATE INDEX `notes_user_created_idx` ON `notes` (`user_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `focus_sessions` (
	`id` text(36) PRIMARY KEY NOT NULL,
	`user_id` text(36) NOT NULL,
	`task_id` text(36),
	`started_at` integer NOT NULL,
	`ended_at` integer,
	`planned_minutes` integer DEFAULT 25 NOT NULL,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`task_id`) REFERENCES `tasks`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `focus_sessions_user_started_idx` ON `focus_sessions` (`user_id`,`started_at`);--> statement-breakpoint
CREATE TABLE `goal_checkpoints` (
	`id` text(36) PRIMARY KEY NOT NULL,
	`user_id` text(36) NOT NULL,
	`goal_id` text(36) NOT NULL,
	`value` text(32) NOT NULL,
	`note` text(500),
	`recorded_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`goal_id`) REFERENCES `goals`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `goal_checkpoints_goal_recorded_idx` ON `goal_checkpoints` (`goal_id`,`recorded_at`);--> statement-breakpoint
CREATE TABLE `goals` (
	`id` text(36) PRIMARY KEY NOT NULL,
	`user_id` text(36) NOT NULL,
	`title` text(200) NOT NULL,
	`description` text,
	`kind` text(16) DEFAULT 'numeric' NOT NULL,
	`target_value` text(32) NOT NULL,
	`current_value` text(32) DEFAULT '0' NOT NULL,
	`unit` text(24),
	`currency` text(3),
	`habit_id` text(36),
	`account_id` text(36),
	`trading_account_id` text(36),
	`starts_on` text(10),
	`target_date` text(10),
	`status` text(16) DEFAULT 'active' NOT NULL,
	`achieved_at` integer,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`habit_id`) REFERENCES `habits`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`trading_account_id`) REFERENCES `trading_accounts`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "goals_kind_check" CHECK("goals"."kind" in ('numeric','financial','habit','milestone')),
	CONSTRAINT "goals_status_check" CHECK("goals"."status" in ('active','achieved','abandoned')),
	CONSTRAINT "goals_financial_has_currency" CHECK("goals"."kind" <> 'financial' or "goals"."currency" is not null)
);
--> statement-breakpoint
CREATE INDEX `goals_user_status_idx` ON `goals` (`user_id`,`status`);--> statement-breakpoint
CREATE INDEX `goals_user_target_date_idx` ON `goals` (`user_id`,`target_date`);--> statement-breakpoint
CREATE TABLE `habit_entries` (
	`id` text(36) PRIMARY KEY NOT NULL,
	`user_id` text(36) NOT NULL,
	`habit_id` text(36) NOT NULL,
	`on_date` text(10) NOT NULL,
	`count` integer DEFAULT 1 NOT NULL,
	`note` text(500),
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`habit_id`) REFERENCES `habits`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "habit_entries_count_positive" CHECK("habit_entries"."count" > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `habit_entries_habit_date_key` ON `habit_entries` (`habit_id`,`on_date`);--> statement-breakpoint
CREATE INDEX `habit_entries_user_date_idx` ON `habit_entries` (`user_id`,`on_date`);--> statement-breakpoint
CREATE TABLE `habits` (
	`id` text(36) PRIMARY KEY NOT NULL,
	`user_id` text(36) NOT NULL,
	`name` text(120) NOT NULL,
	`description` text(500),
	`color` text(16),
	`cadence` text(16) DEFAULT 'daily' NOT NULL,
	`target_per_period` integer DEFAULT 1 NOT NULL,
	`archived_at` integer,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "habits_cadence_check" CHECK("habits"."cadence" in ('daily','weekly')),
	CONSTRAINT "habits_target_positive" CHECK("habits"."target_per_period" > 0)
);
--> statement-breakpoint
CREATE INDEX `habits_user_id_idx` ON `habits` (`user_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `habits_user_name_key` ON `habits` (`user_id`,`name`);--> statement-breakpoint
CREATE TABLE `notification_preferences` (
	`id` text(36) PRIMARY KEY NOT NULL,
	`user_id` text(36) NOT NULL,
	`kind` text(40) NOT NULL,
	`enabled` integer DEFAULT true NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `notification_preferences_user_kind_key` ON `notification_preferences` (`user_id`,`kind`);--> statement-breakpoint
CREATE TABLE `notifications` (
	`id` text(36) PRIMARY KEY NOT NULL,
	`user_id` text(36) NOT NULL,
	`kind` text(40) NOT NULL,
	`title` text(200) NOT NULL,
	`body` text(1000),
	`href` text(300),
	`entity_type` text(40),
	`entity_id` text(36),
	`dedupe_key` text(200),
	`read_at` integer,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `notifications_user_created_idx` ON `notifications` (`user_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `notifications_user_unread_idx` ON `notifications` (`user_id`,`created_at`) WHERE "notifications"."read_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX `notifications_user_dedupe_key` ON `notifications` (`user_id`,`dedupe_key`) WHERE "notifications"."dedupe_key" is not null;--> statement-breakpoint
CREATE TABLE `projects` (
	`id` text(36) PRIMARY KEY NOT NULL,
	`user_id` text(36) NOT NULL,
	`name` text(120) NOT NULL,
	`description` text(500),
	`color` text(16),
	`archived_at` integer,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `projects_user_id_idx` ON `projects` (`user_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `projects_user_name_key` ON `projects` (`user_id`,`name`);--> statement-breakpoint
CREATE TABLE `tasks` (
	`id` text(36) PRIMARY KEY NOT NULL,
	`user_id` text(36) NOT NULL,
	`project_id` text(36),
	`goal_id` text(36),
	`title` text(240) NOT NULL,
	`notes` text,
	`category` text(16),
	`status` text(16) DEFAULT 'todo' NOT NULL,
	`priority` integer DEFAULT 3 NOT NULL,
	`due_at` integer,
	`scheduled_for` text(10),
	`estimate_minutes` integer,
	`completed_at` integer,
	`rrule` text(500),
	`recurrence_parent_id` text(36),
	`sort_key` integer DEFAULT 0 NOT NULL,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`project_id`) REFERENCES `projects`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`goal_id`) REFERENCES `goals`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "tasks_category_check" CHECK("tasks"."category" is null or "tasks"."category" in ('work','trading','gym','eating','sleeping')),
	CONSTRAINT "tasks_status_check" CHECK("tasks"."status" in ('todo','doing','done','cancelled')),
	CONSTRAINT "tasks_priority_check" CHECK("tasks"."priority" between 1 and 4),
	CONSTRAINT "tasks_completed_consistency" CHECK(("tasks"."status" = 'done') = ("tasks"."completed_at" is not null))
);
--> statement-breakpoint
CREATE INDEX `tasks_user_status_scheduled_idx` ON `tasks` (`user_id`,`status`,`scheduled_for`);--> statement-breakpoint
CREATE INDEX `tasks_user_due_idx` ON `tasks` (`user_id`,`due_at`);--> statement-breakpoint
CREATE INDEX `tasks_project_idx` ON `tasks` (`project_id`);--> statement-breakpoint
CREATE INDEX `tasks_recurrence_parent_idx` ON `tasks` (`recurrence_parent_id`);--> statement-breakpoint
CREATE INDEX `tasks_goal_idx` ON `tasks` (`goal_id`);--> statement-breakpoint
CREATE TABLE `push_subscriptions` (
	`id` text(36) PRIMARY KEY NOT NULL,
	`user_id` text(36) NOT NULL,
	`endpoint` text NOT NULL,
	`p256dh` text(200) NOT NULL,
	`auth` text(100) NOT NULL,
	`label` text(80),
	`failures` integer DEFAULT 0 NOT NULL,
	`last_sent_at` integer,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `push_subscriptions_endpoint_key` ON `push_subscriptions` (`endpoint`);--> statement-breakpoint
CREATE INDEX `push_subscriptions_user_idx` ON `push_subscriptions` (`user_id`);--> statement-breakpoint
CREATE TABLE `automation_rules` (
	`id` text(36) PRIMARY KEY NOT NULL,
	`user_id` text(36) NOT NULL,
	`name` text(120) NOT NULL,
	`enabled` integer DEFAULT true NOT NULL,
	`trigger_type` text(48) NOT NULL,
	`trigger_config` text DEFAULT '{}' NOT NULL,
	`action_type` text(48) NOT NULL,
	`action_config` text DEFAULT '{}' NOT NULL,
	`last_fired_at` integer,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `automation_rules_user_enabled_idx` ON `automation_rules` (`user_id`,`enabled`);--> statement-breakpoint
CREATE UNIQUE INDEX `automation_rules_user_name_key` ON `automation_rules` (`user_id`,`name`);--> statement-breakpoint
CREATE TABLE `automation_runs` (
	`id` text(36) PRIMARY KEY NOT NULL,
	`user_id` text(36) NOT NULL,
	`rule_id` text(36) NOT NULL,
	`status` text(16) NOT NULL,
	`reason` text NOT NULL,
	`observed` text,
	`fired_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`rule_id`) REFERENCES `automation_rules`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "automation_runs_status_check" CHECK("automation_runs"."status" in ('fired','not_matched','suppressed','error'))
);
--> statement-breakpoint
CREATE INDEX `automation_runs_rule_fired_idx` ON `automation_runs` (`rule_id`,`fired_at`);--> statement-breakpoint
CREATE INDEX `automation_runs_user_fired_idx` ON `automation_runs` (`user_id`,`fired_at`);--> statement-breakpoint
CREATE TABLE `change_log` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_id` text(36) NOT NULL,
	`entity_type` text(40) NOT NULL,
	`entity_id` text(36) NOT NULL,
	`op` text(8) NOT NULL,
	`at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `change_log_user_id_idx` ON `change_log` (`user_id`,`id`);--> statement-breakpoint
CREATE TABLE `strategies` (
	`id` text(36) PRIMARY KEY NOT NULL,
	`user_id` text(36) NOT NULL,
	`name` text(120) NOT NULL,
	`description` text,
	`rules` text,
	`archived_at` integer,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `strategies_user_id_idx` ON `strategies` (`user_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `strategies_user_name_key` ON `strategies` (`user_id`,`name`);--> statement-breakpoint
CREATE TABLE `trade_executions` (
	`id` text(36) PRIMARY KEY NOT NULL,
	`user_id` text(36) NOT NULL,
	`trade_id` text(36) NOT NULL,
	`side` text(8) NOT NULL,
	`quantity` text NOT NULL,
	`price` text NOT NULL,
	`fee_minor` integer DEFAULT 0 NOT NULL,
	`executed_at` integer NOT NULL,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`trade_id`) REFERENCES `trades`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "trade_executions_side_check" CHECK("trade_executions"."side" in ('buy','sell')),
	CONSTRAINT "trade_executions_quantity_positive" CHECK(cast("trade_executions"."quantity" as real) > 0),
	CONSTRAINT "trade_executions_price_nonneg" CHECK(cast("trade_executions"."price" as real) >= 0)
);
--> statement-breakpoint
CREATE INDEX `trade_executions_trade_idx` ON `trade_executions` (`trade_id`,`executed_at`);--> statement-breakpoint
CREATE INDEX `trade_executions_user_idx` ON `trade_executions` (`user_id`);--> statement-breakpoint
CREATE TABLE `trade_notes` (
	`id` text(36) PRIMARY KEY NOT NULL,
	`user_id` text(36) NOT NULL,
	`trade_id` text(36) NOT NULL,
	`kind` text(16) NOT NULL,
	`body` text NOT NULL,
	`emotion_tag` text(32),
	`confidence` integer,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`trade_id`) REFERENCES `trades`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "trade_notes_kind_check" CHECK("trade_notes"."kind" in ('thesis','review','psychology')),
	CONSTRAINT "trade_notes_confidence_range" CHECK("trade_notes"."confidence" is null or ("trade_notes"."confidence" between 1 and 5))
);
--> statement-breakpoint
CREATE INDEX `trade_notes_trade_idx` ON `trade_notes` (`trade_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `trades` (
	`id` text(36) PRIMARY KEY NOT NULL,
	`user_id` text(36) NOT NULL,
	`trading_account_id` text(36) NOT NULL,
	`strategy_id` text(36),
	`symbol` text(32) NOT NULL,
	`asset_class` text(16) DEFAULT 'equity' NOT NULL,
	`direction` text(8) NOT NULL,
	`status` text(16) DEFAULT 'planned' NOT NULL,
	`opened_at` integer,
	`closed_at` integer,
	`quantity` text DEFAULT '0' NOT NULL,
	`average_entry_price` text,
	`average_exit_price` text,
	`stop_price` text,
	`target_price` text,
	`fees_minor` integer DEFAULT 0 NOT NULL,
	`realized_pnl_minor` integer DEFAULT 0 NOT NULL,
	`planned_risk_minor` integer,
	`r_multiple` text,
	`currency` text(3) NOT NULL,
	`chart_url` text(500),
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`trading_account_id`) REFERENCES `trading_accounts`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`strategy_id`) REFERENCES `strategies`(`id`) ON UPDATE no action ON DELETE set null,
	CONSTRAINT "trades_direction_check" CHECK("trades"."direction" in ('long','short')),
	CONSTRAINT "trades_status_check" CHECK("trades"."status" in ('planned','open','closed','cancelled'))
);
--> statement-breakpoint
CREATE INDEX `trades_user_opened_idx` ON `trades` (`user_id`,`opened_at`);--> statement-breakpoint
CREATE INDEX `trades_account_status_idx` ON `trades` (`trading_account_id`,`status`);--> statement-breakpoint
CREATE INDEX `trades_user_symbol_idx` ON `trades` (`user_id`,`symbol`);--> statement-breakpoint
CREATE INDEX `trades_strategy_idx` ON `trades` (`strategy_id`);--> statement-breakpoint
CREATE TABLE `trading_accounts` (
	`id` text(36) PRIMARY KEY NOT NULL,
	`user_id` text(36) NOT NULL,
	`name` text(120) NOT NULL,
	`broker` text(120),
	`currency` text(3) NOT NULL,
	`starting_balance_minor` integer DEFAULT 0 NOT NULL,
	`risk_per_trade_bps` integer DEFAULT 100 NOT NULL,
	`environment` text(16) DEFAULT 'live' NOT NULL,
	`archived_at` integer,
	`created_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast((julianday('now') - 2440587.5)*86400000 as integer)) NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "trading_accounts_environment_check" CHECK("trading_accounts"."environment" in ('live','paper','backtest'))
);
--> statement-breakpoint
CREATE INDEX `trading_accounts_user_id_idx` ON `trading_accounts` (`user_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `trading_accounts_user_name_key` ON `trading_accounts` (`user_id`,`name`);