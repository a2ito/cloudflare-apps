import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import {
  castVote,
  createRoom,
  getRoomData,
  joinRoom,
  leaveRoom,
  removeVote,
  resetRoom,
  revealRoom,
} from "@/db/queries";
import { participants, votes } from "@/db/schema";
import { createTestEnv, type TestEnv } from "@/test/d1";

let t: TestEnv;
beforeAll(async () => {
  t = await createTestEnv();
});
afterAll(() => t.dispose());
beforeEach(() => t.truncate());

/** 保存されている票。getRoomData は Reveal するまで値を返さないので、表を直に読む */
const storedVotes = async (
  roomId: string,
): Promise<Record<string, number | null>> =>
  Object.fromEntries(
    (await t.db.select().from(votes).where(eq(votes.roomId, roomId))).map(
      (v) => [v.participantName, v.value],
    ),
  );

describe("ルームの作成と取得", () => {
  it("推測できない長さの ID で作り、伏せた状態で参加者も票も無い", async () => {
    const id = await createRoom(t.db);
    expect(id).toMatch(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/);
    expect(await getRoomData(t.db, id)).toMatchObject({
      id,
      revealed: false,
      participants: [],
      votes: {},
    });
  });

  it("無いルームは null", async () => {
    expect(await getRoomData(t.db, "nope")).toBeNull();
  });

  it("value が null の行は未投票として返さない", async () => {
    const id = await createRoom(t.db);
    await joinRoom(t.db, id, "alice");
    await t.db.insert(votes).values({ roomId: id, participantName: "alice" });
    await revealRoom(t.db, id);
    expect(await getRoomData(t.db, id)).toMatchObject({ voted: [], votes: {} });
  });
});

describe("参加", () => {
  it("同じ名前で入り直しても行は増えない", async () => {
    const id = await createRoom(t.db);
    await joinRoom(t.db, id, "alice");
    await joinRoom(t.db, id, "alice");
    await joinRoom(t.db, id, "bob");
    expect((await getRoomData(t.db, id))?.participants).toEqual([
      "alice",
      "bob",
    ]);
  });

  it("無いルームには入れない", async () => {
    await joinRoom(t.db, "nope", "alice");
    expect(await t.db.select().from(participants)).toEqual([]);
  });
});

describe("投票", () => {
  it("投票し直すと値が上書きされ、取り消すと消える", async () => {
    const id = await createRoom(t.db);
    await castVote(t.db, id, "alice", 3);
    await castVote(t.db, id, "alice", 8);
    expect(await storedVotes(id)).toEqual({ alice: 8 });
    expect(await t.db.select().from(votes)).toHaveLength(1);

    await removeVote(t.db, id, "alice");
    expect(await storedVotes(id)).toEqual({});
  });

  it("無いルームには投票できない", async () => {
    await castVote(t.db, "nope", "alice", 3);
    expect(await t.db.select().from(votes)).toEqual([]);
  });

  it("別のルームの同じ名前の票には触れない", async () => {
    const a = await createRoom(t.db);
    const b = await createRoom(t.db);
    await castVote(t.db, a, "alice", 3);
    await castVote(t.db, b, "alice", 5);
    await removeVote(t.db, a, "alice");
    expect(await storedVotes(b)).toEqual({ alice: 5 });
  });
});

describe("Reveal と再投票", () => {
  it("Reveal すると revealed になり、再投票で全員の票が消えて伏せ直される", async () => {
    const id = await createRoom(t.db);
    await castVote(t.db, id, "alice", 3);
    await castVote(t.db, id, "bob", 5);

    await revealRoom(t.db, id);
    expect((await getRoomData(t.db, id))?.revealed).toBe(true);

    await resetRoom(t.db, id);
    expect(await getRoomData(t.db, id)).toMatchObject({
      revealed: false,
      votes: {},
    });
  });

  it("再投票は他のルームの票を消さない", async () => {
    const a = await createRoom(t.db);
    const b = await createRoom(t.db);
    await castVote(t.db, a, "alice", 3);
    await castVote(t.db, b, "alice", 5);
    await resetRoom(t.db, a);
    expect(await storedVotes(b)).toEqual({ alice: 5 });
  });
});

describe("退出", () => {
  it("参加者と同じ条件で票も消える（票は外部キーで繋がっていない）", async () => {
    const id = await createRoom(t.db);
    await joinRoom(t.db, id, "alice");
    await joinRoom(t.db, id, "bob");
    await castVote(t.db, id, "alice", 3);
    await castVote(t.db, id, "bob", 5);

    await leaveRoom(t.db, id, "alice");

    expect(await getRoomData(t.db, id)).toMatchObject({
      participants: ["bob"],
      voted: ["bob"],
    });
    expect(
      await t.db.select().from(votes).where(eq(votes.participantName, "alice")),
    ).toEqual([]);
  });
});
