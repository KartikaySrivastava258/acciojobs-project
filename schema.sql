CREATE TABLE `desk` (
	`id` text PRIMARY KEY NOT NULL,
	`scope` text NOT NULL,
	`body` text NOT NULL,
	`lease` integer DEFAULT 0,
	`due` integer
);
--> statement-breakpoint
CREATE TABLE `pace` (
	`id` text PRIMARY KEY NOT NULL,
	`at` integer NOT NULL
);
CREATE TABLE `registry` (
	`id` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
