CREATE TABLE `contract` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`employer_id` text NOT NULL,
	`annexe` text NOT NULL,
	`status` text NOT NULL,
	`start_date` text NOT NULL,
	`end_date` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`employer_id`) REFERENCES `employer`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `contract_user_id_index` ON `contract` (`user_id`);--> statement-breakpoint
CREATE INDEX `contract_employer_id_index` ON `contract` (`employer_id`);--> statement-breakpoint
CREATE TABLE `work_entry` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`contract_id` text NOT NULL,
	`date` text NOT NULL,
	`basis` text NOT NULL,
	`hours` real,
	`days_worked` integer NOT NULL,
	`rehearsal` integer NOT NULL,
	`gross_cents` integer,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`contract_id`) REFERENCES `contract`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `work_entry_user_id_index` ON `work_entry` (`user_id`);--> statement-breakpoint
CREATE INDEX `work_entry_contract_id_index` ON `work_entry` (`contract_id`);