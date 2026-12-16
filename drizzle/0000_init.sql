CREATE TABLE `fetch_runs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`chain` text NOT NULL,
	`store_id` integer NOT NULL,
	`week` text NOT NULL,
	`started_at` text NOT NULL,
	`finished_at` text,
	`offer_count` integer,
	`skipped_count` integer,
	`status` text NOT NULL,
	`error` text,
	FOREIGN KEY (`store_id`) REFERENCES `stores`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `offers` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`chain` text NOT NULL,
	`store_id` integer NOT NULL,
	`chain_product_id` text NOT NULL,
	`title` text NOT NULL,
	`brand` text,
	`image_url` text,
	`category` text,
	`price` integer NOT NULL,
	`regular_price` integer,
	`member_only` integer NOT NULL,
	`multi_buy_text` text,
	`multi_buy_quantity` integer,
	`packaging` text,
	`unit` text NOT NULL,
	`unit_price` integer NOT NULL,
	`valid_from` text NOT NULL,
	`valid_until` text NOT NULL,
	`fetched_at` text NOT NULL,
	FOREIGN KEY (`store_id`) REFERENCES `stores`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `offers_chain_product_period_uq` ON `offers` (`chain`,`chain_product_id`,`valid_from`,`valid_until`);--> statement-breakpoint
CREATE TABLE `stores` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`chain` text NOT NULL,
	`chain_store_id` text NOT NULL,
	`name` text NOT NULL,
	`address` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `stores_chain_store_uq` ON `stores` (`chain`,`chain_store_id`);