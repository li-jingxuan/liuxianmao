CREATE TABLE `img_to_lxm_artifacts` (
	`id` text PRIMARY KEY NOT NULL,
	`file_name` text NOT NULL,
	`size_bytes` integer NOT NULL,
	`created_at` integer NOT NULL,
	`expires_at` integer NOT NULL,
	CONSTRAINT "img_to_lxm_artifacts_size_positive" CHECK("img_to_lxm_artifacts"."size_bytes" > 0),
	CONSTRAINT "img_to_lxm_artifacts_expires_after_creation" CHECK("img_to_lxm_artifacts"."expires_at" > "img_to_lxm_artifacts"."created_at")
);
--> statement-breakpoint
CREATE INDEX `img_to_lxm_artifacts_expires_at_idx` ON `img_to_lxm_artifacts` (`expires_at`);