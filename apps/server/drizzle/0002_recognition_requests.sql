CREATE TABLE `recognition_requests` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`fingerprint_hash` text NOT NULL,
	`page_count` integer NOT NULL,
	`status` text NOT NULL,
	`created_at` integer NOT NULL,
	`deadline_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `auth_users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "rr_hash_length" CHECK(length("recognition_requests"."fingerprint_hash") = 64),
	CONSTRAINT "rr_page_count" CHECK("recognition_requests"."page_count" BETWEEN 1 AND 5),
	CONSTRAINT "rr_status" CHECK("recognition_requests"."status" IN ('pending', 'succeeded')),
	CONSTRAINT "rr_deadline" CHECK("recognition_requests"."deadline_at" > "recognition_requests"."created_at")
);
--> statement-breakpoint
CREATE INDEX `rr_user_time` ON `recognition_requests` (`user_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `rr_fingerprint_time` ON `recognition_requests` (`fingerprint_hash`,`created_at`);