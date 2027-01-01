import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import cron, { cron as schedule } from "@/crons/expire-rooms";
import { castVote, createRoom, getRoomData, joinRoom } from "@/db/queries";
import { participants, rooms, votes } from "@/db/schema";
import { createTestEnv, type TestEnv } from "@/test/d1";

type Scheduled = (
  controller: { scheduledTime: number },
  env: Env,
) => Promise<void>;

let t: TestEnv;
beforeAll(async () => {
  t = await createTestEnv();
});
afterAll(() => t.dispose());
beforeEach(() => t.truncate());

const daysAgo = (days: number) =>
  new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

/** 参加者と票のあるルームを作り、最後に使った日時を変える */
async function roomUsedAt(
  lastUsedAt: string | null,
  createdAt = daysAgo(400),
): Promise<string> {
  const id = await createRoom(t.db);
  await joinRoom(t.db, id, "alice");
  await castVote(t.db, id, "alice", 5);
  await t.db
    .update(rooms)
    .set({ lastUsedAt, createdAt })
    .where(eq(rooms.id, id));
  return id;
}

const run = () =>
  (cron as unknown as Scheduled)({ scheduledTime: Date.now() }, t.env);

const roomIds = async () =>
  (await t.db.select({ id: rooms.id }).from(rooms)).map((r) => r.id);

describe("使われていないルームを消す Cron", () => {
  it("毎日 4:20（JST）に動く（UTC では 19:20）", () => {
    expect(schedule).toBe("20 19 * * *");
  });

  it("90 日使われていないルームだけを、参加者と票ごと消す", async () => {
    await roomUsedAt(daysAgo(91));
    const kept = await roomUsedAt(daysAgo(89));
    await run();
    expect(await roomIds()).toEqual([kept]);
    for (const table of [participants, votes]) {
      const rows = await t.db.select({ roomId: table.roomId }).from(table);
      expect(rows).toEqual([{ roomId: kept }]);
    }
  });

  it("使った日時が無いルームは、作った日時で判定する", async () => {
    await roomUsedAt(null, daysAgo(91));
    const kept = await roomUsedAt(null, daysAgo(1));
    await run();
    expect(await roomIds()).toEqual([kept]);
  });

  it("画面を開くと使ったことになり、消えない", async () => {
    const id = await roomUsedAt(daysAgo(91));
    await getRoomData(t.db, id);
    await run();
    expect(await roomIds()).toEqual([id]);
  });

  it("読み直すたびには書き込まない（3 秒ごとに読み直すため）", async () => {
    const recent = daysAgo(0.5);
    const id = await roomUsedAt(recent);
    await getRoomData(t.db, id);
    const [room] = await t.db.select().from(rooms);
    expect(room.lastUsedAt).toBe(recent);
  });
});
