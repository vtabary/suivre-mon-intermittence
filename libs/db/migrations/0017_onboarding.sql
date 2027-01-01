CREATE TABLE `onboarding` (
	`user_id` text PRIMARY KEY NOT NULL,
	`step` text NOT NULL,
	`situation` text,
	`trade` text,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
