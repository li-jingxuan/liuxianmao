CREATE TABLE `audio_jobs` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`job_id` text NOT NULL,
	`sample_rate` integer NOT NULL,
	`valid_frames` integer NOT NULL,
	`start_frame` integer NOT NULL,
	`end_frame` integer NOT NULL,
	`seconds` integer NOT NULL,
	`status` text NOT NULL,
	`stage` text,
	`run_version` integer DEFAULT 0 NOT NULL,
	`error_code` text,
	`created_at` integer NOT NULL,
	`deadline_at` integer NOT NULL,
	`finished_at` integer,
	`expires_at` integer,
	`deleted_at` integer,
	`result_bytes` integer,
	FOREIGN KEY (`user_id`) REFERENCES `auth_users`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "audio_frames" CHECK(sample_rate>0 AND valid_frames BETWEEN 1 AND 600*sample_rate AND start_frame>=0 AND end_frame>start_frame AND end_frame<=valid_frames AND seconds=(end_frame-start_frame+sample_rate-1)/sample_rate),
	CONSTRAINT "audio_state" CHECK(status IN ('queued','running','succeeded','failed','timed_out','cancelled') AND (stage IS NOT NULL)=(status='running') AND (stage IS NULL OR stage IN ('analyzing','recognizing','building','validating')) AND run_version>=0 AND (error_code IS NOT NULL)=(status IN ('failed','timed_out'))),
	CONSTRAINT "audio_lifetime" CHECK(deadline_at=created_at+3600000 AND (finished_at IS NULL)=(status IN ('queued','running')) AND (finished_at IS NULL OR finished_at>=created_at) AND (deleted_at IS NULL OR finished_at IS NOT NULL) AND (expires_at IS NOT NULL)=(status='succeeded') AND (expires_at IS NULL OR expires_at=finished_at+86400000)),
	CONSTRAINT "audio_result" CHECK(result_bytes IS NULL OR (status='succeeded' AND result_bytes BETWEEN 1 AND 16777216))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `audio_owner_job` ON `audio_jobs` (`user_id`,`job_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `audio_owner_active` ON `audio_jobs` (`user_id`) WHERE status IN ('queued','running');--> statement-breakpoint
CREATE INDEX `audio_history` ON `audio_jobs` (`user_id`,`created_at`,`id`);--> statement-breakpoint
CREATE INDEX `audio_queue` ON `audio_jobs` (`status`,`created_at`,`id`);--> statement-breakpoint
CREATE INDEX `audio_expiration` ON `audio_jobs` (`expires_at`);--> statement-breakpoint
CREATE INDEX `audio_retention` ON `audio_jobs` (`finished_at`);