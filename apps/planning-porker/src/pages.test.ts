import { eq } from "drizzle-orm";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import {
  castVote,
  createRoom,
  getRoomData,
  joinRoom,
  revealRoom,
} from "@/db/queries";
import { participants, rooms, votes } from "@/db/schema";
import {
  MAX_BODY_BYTES,
  MAX_NAME_LENGTH,
  MAX_ROOM_PARTICIPANTS,
} from "@/lib/limits";
import { fakeContext } from "@/test/context";
import { createTestEnv, type TestEnv } from "@/test/d1";

let t: TestEnv;
vi.mock("@/db", () => ({ getDb: async () => t.db }));

const rateLimit = vi.hoisted(() => ({ success: true, keys: [] as string[] }));
vi.mock("@/lib/cloudflare", () => ({
  getEnv: async () => ({
    CREATE_RATE_LIMITER: {
      limit: async ({ key }: { key: string }) => {
        rateLimit.keys.push(key);
        return { success: rateLimit.success };
      },
    },
  }),
}));
const index = await import("@/pages/index.server");
const room = await import("@/pages/room/[id].server");

/** ハンドラは Void が context を渡して呼ぶ。テストでは使う部分だけの context を渡す */
type Handler = (c: never) => unknown;
const run = async (handler: unknown, c: ReturnType<typeof fakeContext>) =>
  (await (handler as Handler)(c as never)) as Response | undefined;

/** 成功したアクションは何も返さない（Void が 204 にして loader を読み直す） */
const succeeded = (response: Response | undefined) =>
  response === undefined || response.status === 204;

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

describe("トップ", () => {
  it("create は新しいルームを作ってその画面へ送る", async () => {
    const response = await run(index.actions.create, fakeContext({}));
    const location = response?.headers.get("location") ?? "";
    expect(response?.status).toBe(302);
    expect(location).toMatch(
      /^\/room\/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/,
    );
    expect(await getRoomData(t.db, location.slice("/room/".length))).not.toBe(
      null,
    );
  });
});

describe("ルームの loader", () => {
  it("ルームの状態を返す", async () => {
    const id = await createRoom(t.db);
    await joinRoom(t.db, id, "alice");
    await castVote(t.db, id, "alice", 5);

    const props = (await run(room.loader, fakeContext({ params: { id } }))) as
      { roomId: string; room: { participants: string[] } } | undefined;
    expect(props).toMatchObject({
      roomId: id,
      room: { participants: ["alice"], voted: ["alice"], revealed: false },
    });
  });

  it("無いルームは room: null（画面が Room not found を出す）", async () => {
    expect(
      await run(room.loader, fakeContext({ params: { id: "nope" } })),
    ).toEqual({ roomId: "nope", room: null });
  });
});

describe("ルームのアクション", () => {
  const ctx = (id: string, body?: unknown) =>
    fakeContext({ params: { id }, body });

  it("join → vote → reveal → reset → leave の流れ", async () => {
    const id = await createRoom(t.db);

    expect(
      succeeded(await run(room.actions.join, ctx(id, { name: " alice " }))),
    ).toBe(true);
    expect(
      succeeded(
        await run(room.actions.vote, ctx(id, { name: "alice", value: 8 })),
      ),
    ).toBe(true);
    expect(await getRoomData(t.db, id)).toMatchObject({
      participants: ["alice"],
      voted: ["alice"],
    });

    expect(succeeded(await run(room.actions.reveal, ctx(id)))).toBe(true);
    expect(await getRoomData(t.db, id)).toMatchObject({
      revealed: true,
      votes: { alice: 8 },
    });

    expect(succeeded(await run(room.actions.reset, ctx(id)))).toBe(true);
    expect(await getRoomData(t.db, id)).toMatchObject({
      revealed: false,
      voted: [],
      votes: {},
    });

    const left = await run(room.actions.leave, ctx(id, { name: "alice" }));
    expect(left?.headers.get("location")).toBe("/");
    expect((await getRoomData(t.db, id))?.participants).toEqual([]);
  });

  it("unvote は自分の票だけを消す", async () => {
    const id = await createRoom(t.db);
    await castVote(t.db, id, "alice", 3);
    await castVote(t.db, id, "bob", 5);
    await run(room.actions.unvote, ctx(id, { name: "alice" }));
    expect(await storedVotes(id)).toEqual({ bob: 5 });
  });

  it("入力の誤りは 422 で返し、何も書き込まない", async () => {
    const id = await createRoom(t.db);
    const join = await run(room.actions.join, ctx(id, { name: "  " }));
    const vote = await run(
      room.actions.vote,
      ctx(id, { name: "alice", value: "x" }),
    );
    expect([join?.status, vote?.status]).toEqual([422, 422]);
    expect(await getRoomData(t.db, id)).toMatchObject({
      participants: [],
      votes: {},
    });
  });

  it("本文が JSON でないときも 422", async () => {
    const id = await createRoom(t.db);
    const response = await run(
      room.actions.join,
      fakeContext({
        params: { id },
        body: "name=alice",
        contentType: "text/plain",
      }),
    );
    expect(response?.status).toBe(422);
  });
});

describe("ルームの行数の上限", () => {
  const ctx = (id: string, body: unknown) =>
    fakeContext({ params: { id }, body });
  const names = Array.from(
    { length: MAX_ROOM_PARTICIPANTS },
    (_, i) => `p${i}`,
  );

  it("満員なら新しい人は 422、すでに居る人は入り直せる", async () => {
    const id = await createRoom(t.db);
    for (const name of names)
      await t.db
        .insert(participants)
        .values({ roomId: id, name, joinedAt: "" });

    const rejected = await run(room.actions.join, ctx(id, { name: "new" }));
    expect(rejected?.status).toBe(422);
    expect(
      succeeded(await run(room.actions.join, ctx(id, { name: "p0" }))),
    ).toBe(true);
    expect((await getRoomData(t.db, id))?.participants).toHaveLength(
      MAX_ROOM_PARTICIPANTS,
    );
  });

  it("票が上限なら新しい名前の票は 422、すでにある票は変えられる", async () => {
    const id = await createRoom(t.db);
    for (const participantName of names)
      await t.db
        .insert(votes)
        .values({ roomId: id, participantName, value: 1 });

    const rejected = await run(
      room.actions.vote,
      ctx(id, { name: "new", value: 3 }),
    );
    expect(rejected?.status).toBe(422);
    expect(
      succeeded(
        await run(room.actions.vote, ctx(id, { name: "p0", value: 8 })),
      ),
    ).toBe(true);
    expect((await storedVotes(id)).p0).toBe(8);
  });

  it("長い名前の新しい票は 422、制限より前から居る人は投票できる", async () => {
    const id = await createRoom(t.db);
    const name = "a".repeat(MAX_NAME_LENGTH + 1);
    const vote = () => run(room.actions.vote, ctx(id, { name, value: 3 }));
    expect((await vote())?.status).toBe(422);

    await t.db.insert(participants).values({ roomId: id, name, joinedAt: "" });
    expect(succeeded(await vote())).toBe(true);
    expect((await storedVotes(id))[name]).toBe(3);
  });

  it("大きすぎる本文は 422", async () => {
    const id = await createRoom(t.db);
    const body = { name: "a", padding: "a".repeat(MAX_BODY_BYTES) };
    expect((await run(room.actions.join, ctx(id, body)))?.status).toBe(422);
  });
});

describe("票の秘密とルームの作成", () => {
  it("Reveal するまで、票の値は返さず、誰が投票したかだけを返す", async () => {
    const id = await createRoom(t.db);
    await castVote(t.db, id, "alice", 8);
    expect(await getRoomData(t.db, id)).toMatchObject({
      voted: ["alice"],
      votes: {},
    });
    await revealRoom(t.db, id);
    expect(await getRoomData(t.db, id)).toMatchObject({
      voted: ["alice"],
      votes: { alice: 8 },
    });
  });

  it("作成の回数が上限に達していたら 429 で、ルームは作らない", async () => {
    rateLimit.success = false;
    try {
      const c = fakeContext({});
      c.req.raw.headers.set("cf-connecting-ip", "192.0.2.1");
      const response = await run(index.actions.create, c);
      expect(response?.status).toBe(429);
      expect(rateLimit.keys.at(-1)).toBe("192.0.2.1");
      expect(await t.db.select().from(rooms)).toHaveLength(0);
    } finally {
      rateLimit.success = true;
    }
  });
});
