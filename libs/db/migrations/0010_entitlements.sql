CREATE TABLE `entitlement` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`annexe` text NOT NULL,
	`contract_end_date` text NOT NULL,
	`anniversary_date` text NOT NULL,
	`daily_allowance_cents` integer,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `entitlement_user_contract_end_unique` ON `entitlement` (`user_id`,`contract_end_date`);