PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_work_entry` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`contract_id` text NOT NULL,
	`date` text NOT NULL,
	`basis` text NOT NULL,
	`hours` real,
	`days_worked` integer,
	`rehearsal` integer NOT NULL,
	`gross_cents` integer,
	`paid_on` text,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`contract_id`) REFERENCES `contract`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_work_entry`("id", "user_id", "contract_id", "date", "basis", "hours", "days_worked", "rehearsal", "gross_cents", "paid_on") SELECT "id", "user_id", "contract_id", "date", "basis", "hours", "days_worked", "rehearsal", "gross_cents", "paid_on" FROM `work_entry`;--> statement-breakpoint
DROP TABLE `work_entry`;--> statement-breakpoint
ALTER TABLE `__new_work_entry` RENAME TO `work_entry`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `work_entry_user_id_index` ON `work_entry` (`user_id`);--> statement-breakpoint
CREATE INDEX `work_entry_contract_id_index` ON `work_entry` (`contract_id`);