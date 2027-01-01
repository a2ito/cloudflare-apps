ALTER TABLE `rooms` ADD `last_used_at` text;--> statement-breakpoint
-- 今あるルームは、いつ使われたか分からない。この時点で使ったことにして、ここから 90 日を数える
UPDATE `rooms` SET `last_used_at` = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE `last_used_at` IS NULL;
