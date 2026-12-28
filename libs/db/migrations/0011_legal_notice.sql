CREATE TABLE `legal_notice` (
	`id` integer PRIMARY KEY NOT NULL,
	`publisher_name` text DEFAULT '' NOT NULL,
	`publisher_address` text DEFAULT '' NOT NULL,
	`publisher_email` text DEFAULT '' NOT NULL,
	`publisher_phone` text DEFAULT '' NOT NULL,
	`publication_director` text DEFAULT '' NOT NULL,
	`host_name` text DEFAULT '' NOT NULL,
	`host_address` text DEFAULT '' NOT NULL,
	`host_phone` text DEFAULT '' NOT NULL,
	`privacy_contact` text DEFAULT '' NOT NULL,
	`additional_text` text DEFAULT '' NOT NULL
);
