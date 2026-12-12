CREATE TABLE `auth_verification_requests` (
	`id` text PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`target` text NOT NULL,
	`code_hash` text,
	`status` text NOT NULL,
	`attempt_count` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	`expires_at` integer NOT NULL,
	CONSTRAINT "auth_code_source" CHECK(("auth_verification_requests"."kind"='phone' AND "auth_verification_requests"."code_hash" IS NULL) OR ("auth_verification_requests"."kind"='email' AND "auth_verification_requests"."code_hash" IS NOT NULL))
);
--> statement-breakpoint
CREATE INDEX `auth_target_time` ON `auth_verification_requests` (`target`,`created_at`);--> statement-breakpoint
CREATE INDEX `auth_kind_time` ON `auth_verification_requests` (`kind`,`created_at`);--> statement-breakpoint
CREATE INDEX `auth_expiration` ON `auth_verification_requests` (`expires_at`);--> statement-breakpoint
CREATE TABLE `auth_sessions` (
	`token_hash` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`expires_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `auth_users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `auth_session_expiration` ON `auth_sessions` (`expires_at`);--> statement-breakpoint
CREATE TABLE `auth_users` (
	`id` text PRIMARY KEY NOT NULL,
	`username` text,
	`avatar_url` text,
	`phone` text,
	`email` text,
	`password_hash` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`last_login_at` integer NOT NULL,
	CONSTRAINT "auth_contact" CHECK("auth_users"."phone" IS NOT NULL OR "auth_users"."email" IS NOT NULL)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `auth_users_phone_unique` ON `auth_users` (`phone`);--> statement-breakpoint
CREATE UNIQUE INDEX `auth_users_email_unique` ON `auth_users` (`email`);