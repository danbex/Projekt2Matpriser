CREATE TABLE `watchlist_items` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`search_words` text NOT NULL,
	`exclude_words` text NOT NULL,
	`brand` text,
	`unit` text NOT NULL,
	`target_price` integer NOT NULL,
	`created_at` text NOT NULL
);
