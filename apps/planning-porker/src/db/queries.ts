import { and, eq, inArray, lt, sql } from "drizzle-orm";
import { MAX_ROOM_PARTICIPANTS } from "@/lib/limits";
import { newNameError } from "@/lib/room-input";
import type { RoomData } from "@/types/room";
import type { Db } from "./index";
import { participants, rooms, votes } from "./schema";

/**
 * ルームの URL を知っていることが唯一の権限（ログインは無い）。
 * 参加者・投票を読む・書く・消すクエリは、必ず roomId を条件に入れる。
 * participants と votes は外部キーで繋がらず (room_id, 名前) で紐づくだけなので、
 * 参加者を消すときは同じ条件で votes も消す。
 */

export async function createRoom(db: Db): Promise<string> {
  // ID を知っていることが唯一の権限なので、短く切らない（総当たりで見つけられる）
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  await db
    .insert(rooms)
    .values({ id, createdAt: now, lastUsedAt: now, revealed: 0 });
  return id;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** ルームを消すまでの、使われない日数 */
export const ROOM_EXPIRE_DAYS = 90;

/** 最後に使った日時。列を足す前の版が作ったルームには入っていないので、作った日時で代える */
const lastUsed = sql`coalesce(${rooms.lastUsedAt}, ${rooms.createdAt})`;

/**
 * 使われなくなったルームを、参加者と票ごと消し、消したルームの数を返す。
 * 外部キーで繋がっていないので、ルームを先に消すと残りをたどれなくなる。batch は途中で失敗すると全部戻る。
 */
export async function deleteExpiredRooms(db: Db, now: Date): Promise<number> {
  const cutoff = new Date(
    now.getTime() - ROOM_EXPIRE_DAYS * DAY_MS,
  ).toISOString();
  const expired = db
    .select({ id: rooms.id })
    .from(rooms)
    .where(lt(lastUsed, cutoff));
  const [, , deleted] = await db.batch([
    db.delete(votes).where(inArray(votes.roomId, expired)),
    db.delete(participants).where(inArray(participants.roomId, expired)),
    db.delete(rooms).where(lt(lastUsed, cutoff)).returning({ id: rooms.id }),
  ]);
  return deleted.length;
}

/**
 * 画面が見る形（RoomData）に整形する。value が null の票は未投票として扱う。
 * 票の値は Reveal するまで返さない。画面で隠すだけだと、応答を見れば先に分かってしまう。
 */
export async function getRoomData(
  db: Db,
  roomId: string,
): Promise<RoomData | null> {
  const [room] = await db
    .select()
    .from(rooms)
    .where(eq(rooms.id, roomId))
    .limit(1);
  if (!room) return null;
  await touchRoom(db, room);

  const participantRows = await db
    .select()
    .from(participants)
    .where(eq(participants.roomId, roomId));
  const voteRows = await db
    .select()
    .from(votes)
    .where(eq(votes.roomId, roomId));

  const cast = voteRows.flatMap((v) =>
    v.value === null ? [] : [[v.participantName, v.value] as const],
  );
  const revealed = Boolean(room.revealed);

  return {
    id: room.id,
    createdAt: room.createdAt,
    revealed,
    participants: participantRows.map((p) => p.name),
    voted: cast.map(([name]) => name),
    votes: revealed ? Object.fromEntries(cast) : {},
  };
}

/**
 * 使われたことを記録する。操作の後も画面はここを通って読み直すので、読むときだけ記録すれば足りる。
 * 画面は 3 秒ごとに読み直すので、書き込みは 1 日 1 回に抑える。
 */
async function touchRoom(
  db: Db,
  room: { id: string; lastUsedAt: string | null },
): Promise<void> {
  const now = new Date();
  const yesterday = new Date(now.getTime() - DAY_MS).toISOString();
  if (room.lastUsedAt !== null && room.lastUsedAt > yesterday) return;
  await db
    .update(rooms)
    .set({ lastUsedAt: now.toISOString() })
    .where(eq(rooms.id, room.id));
}

async function roomExists(db: Db, roomId: string): Promise<boolean> {
  const rows = await db
    .select({ id: rooms.id })
    .from(rooms)
    .where(eq(rooms.id, roomId))
    .limit(1);
  return rows.length > 0;
}

async function hasParticipant(
  db: Db,
  roomId: string,
  name: string,
): Promise<boolean> {
  const count = await db.$count(
    participants,
    and(eq(participants.roomId, roomId), eq(participants.name, name)),
  );
  return count > 0;
}

/**
 * 同じ名前で入り直したときは新しい行を作らず、既存の参加者になる。
 * 満員で入れなかったときだけ false を返す
 */
export async function joinRoom(
  db: Db,
  roomId: string,
  name: string,
): Promise<boolean> {
  if (!(await roomExists(db, roomId))) return true;
  if (await hasParticipant(db, roomId, name)) return true;
  const count = await db.$count(participants, eq(participants.roomId, roomId));
  if (count >= MAX_ROOM_PARTICIPANTS) return false;
  // 同時に同じ名前で入っても、一意索引で弾かれて例外にならないよう、衝突は無視する
  await db
    .insert(participants)
    .values({ roomId, name, joinedAt: new Date().toISOString() })
    .onConflictDoNothing({ target: [participants.roomId, participants.name] });
  return true;
}

/**
 * 新しい票を入れられなかったとき（名前が使えない・票が上限）だけ false を返す。
 * すでにある票の変更と、参加者の名前の長さは断らない（制限を入れる前に入った人が投票できるように）
 */
export async function castVote(
  db: Db,
  roomId: string,
  name: string,
  value: number,
): Promise<boolean> {
  if (!(await roomExists(db, roomId))) return true;
  const voted = await db.$count(
    votes,
    and(eq(votes.roomId, roomId), eq(votes.participantName, name)),
  );
  if (voted === 0) {
    if (newNameError(name) && !(await hasParticipant(db, roomId, name)))
      return false;
    const count = await db.$count(votes, eq(votes.roomId, roomId));
    if (count >= MAX_ROOM_PARTICIPANTS) return false;
  }
  const votedAt = new Date().toISOString();
  await db
    .insert(votes)
    .values({ roomId, participantName: name, value, votedAt })
    .onConflictDoUpdate({
      target: [votes.roomId, votes.participantName],
      set: { value, votedAt },
    });
  return true;
}

export async function removeVote(
  db: Db,
  roomId: string,
  name: string,
): Promise<void> {
  if (!(await roomExists(db, roomId))) return;
  await db
    .delete(votes)
    .where(and(eq(votes.roomId, roomId), eq(votes.participantName, name)));
}

export async function revealRoom(db: Db, roomId: string): Promise<void> {
  await db.update(rooms).set({ revealed: 1 }).where(eq(rooms.id, roomId));
}

/** 全員の票を消して、伏せた状態に戻す */
export async function resetRoom(db: Db, roomId: string): Promise<void> {
  await db.delete(votes).where(eq(votes.roomId, roomId));
  await db.update(rooms).set({ revealed: 0 }).where(eq(rooms.id, roomId));
}

/** 参加者と、その人の票を消す。票を残すと、いない人の票が数えられる */
export async function leaveRoom(
  db: Db,
  roomId: string,
  name: string,
): Promise<void> {
  await db
    .delete(participants)
    .where(and(eq(participants.roomId, roomId), eq(participants.name, name)));
  await db
    .delete(votes)
    .where(and(eq(votes.roomId, roomId), eq(votes.participantName, name)));
}
