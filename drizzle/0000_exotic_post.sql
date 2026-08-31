CREATE TABLE `day_entries` (
	`date` text PRIMARY KEY NOT NULL,
	`note` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `day_entry_moods` (
	`day_entry_date` text NOT NULL,
	`mood_id` text NOT NULL,
	`logged_order` integer NOT NULL,
	PRIMARY KEY(`day_entry_date`, `mood_id`),
	FOREIGN KEY (`day_entry_date`) REFERENCES `day_entries`(`date`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`mood_id`) REFERENCES `mood_definitions`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `mood_definitions` (
	`id` text PRIMARY KEY NOT NULL,
	`label` text NOT NULL,
	`color_hex` text NOT NULL,
	`icon` text NOT NULL,
	`sort_order` integer NOT NULL,
	`is_default` integer NOT NULL,
	`is_archived` integer DEFAULT false NOT NULL
);
