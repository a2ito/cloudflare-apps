import {
  sqliteTable,
  text,
  integer,
  index,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

/**
 * rooms
 */
export const rooms = sqliteTable("rooms", {
  id: text("id").primaryKey(),
  createdAt: text("created_at").notNull(),
  revealed: integer("revealed").notNull().default(0),
  /**
   * 最後に画面が開かれた日時（1 日単位の粗さ）。使われなくなったルームを消すのに使う（src/crons/expire-rooms.ts）。
   * 票や参加の日時からは分からない。再投票で票が消え、同じ人が入り直しても参加の日時は変わらないため。
   */
  lastUsedAt: text("last_used_at"),
});

/**
 * participants
 */
export const participants = sqliteTable(
  "participants",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    roomId: text("room_id").notNull(),
    name: text("name").notNull(),
    joinedAt: text("joined_at").notNull(),
  },
  (table) => ({
    roomNameUnique: uniqueIndex("participants_room_name_unique").on(
      table.roomId,
      table.name,
    ),

    roomIdx: index("participants_room_id_idx").on(table.roomId),
  }),
);

/**
 * votes
 */
export const votes = sqliteTable(
  "votes",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    roomId: text("room_id").notNull(),
    participantName: text("participant_name").notNull(),
    value: integer("value"),
    votedAt: text("voted_at"),
  },
  (table) => ({
    roomParticipantUnique: uniqueIndex("votes_room_participant_unique").on(
      table.roomId,
      table.participantName,
    ),

    roomIdx: index("votes_room_id_idx").on(table.roomId),
  }),
);
