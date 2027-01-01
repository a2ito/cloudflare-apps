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
  createDevice,
  ensureNetworks,
  findDeviceByTokenHash,
  getNetwork,
  insertSamples,
  listDevicesWithLatest,
  upsertUser,
} from "@/db/queries";
import { MAX_DEVICES_PER_USER } from "@/lib/limits";
import { hashToken } from "@/lib/token";
import { fakeContext, testUser } from "@/test/context";
import { createTestEnv, type TestEnv } from "@/test/d1";

let t: TestEnv;
vi.mock("@/db", () => ({ getDb: async () => t.db }));
vi.mock("@/lib/cloudflare", async () => ({
  ...(await vi.importActual<typeof import("@/lib/env-string")>(
    "@/lib/env-string",
  )),
  getEnv: async () => ({
    ...t.env,
    BETTER_AUTH_URL: "https://wifi.example.com",
  }),
}));
// ログインの確認（better-auth）は Worker の外では動かない。セッションの Cookie が無い状態として扱う
vi.mock("@/server/auth", () => ({ getSessionUser: async () => null }));

const index = await import("@/pages/index.server");
const devicePage = await import("@/pages/devices/[id].server");
const networkPage = await import("@/pages/networks/[id].server");

/** ハンドラは Void が context を渡して呼ぶ。テストでは使う部分だけの context を渡す */
type Handler = (c: never) => unknown;
const run = async (handler: unknown, c: ReturnType<typeof fakeContext>) =>
  (await (handler as Handler)(c as never)) as Response | undefined;

/** 結果を返すアクション（reload: false）は、その値のまま返る。定義の外から見える形に揃える */
const runForResult = async <T>(
  handler: unknown,
  c: ReturnType<typeof fakeContext>,
) => {
  const wrapped = handler as { handler?: Handler } | Handler;
  const fn = typeof wrapped === "function" ? wrapped : wrapped.handler;
  if (!fn) throw new Error("アクションのハンドラを取り出せませんでした");
  return (await fn(c as never)) as T | Response;
};

/** 成功したアクションは何も返さない（Void が 204 にして loader を読み直す） */
const succeeded = (response: Response | undefined) =>
  response === undefined || response.status === 204;

beforeAll(async () => {
  t = await createTestEnv();
});
afterAll(() => t.dispose());

let otherUserId: number;
beforeEach(async () => {
  await t.truncate();
  // testUser（id 1）と、もう 1 人
  await upsertUser(t.db, {
    email: testUser.email,
    name: testUser.name,
    image: null,
  });
  otherUserId = (
    await upsertUser(t.db, {
      email: "other@example.com",
      name: null,
      image: null,
    })
  ).id;
});

const addSample = (deviceId: number, measuredAt: string, ssid?: string) =>
  t.d1
    .prepare(
      "INSERT INTO samples (device_id, measured_at, ssid, rssi) VALUES (?, ?, ?, -55)",
    )
    .bind(deviceId, measuredAt, ssid ?? null)
    .run();

/** loader の戻り値のどこにも、持ち主の id・トークンのハッシュが無い（入れ子も含む） */
function leakedKeys(value: unknown, path = "$"): string[] {
  if (Array.isArray(value))
    return value.flatMap((v, i) => leakedKeys(v, `${path}[${i}]`));
  if (typeof value !== "object" || value === null) return [];
  return Object.entries(value).flatMap(([key, v]) =>
    /^(user_?id|token_?hash)$/i.test(key)
      ? [`${path}.${key}`]
      : leakedKeys(v, `${path}.${key}`),
  );
}

describe("index の create", () => {
  it("端末を登録し、トークンを 1 回だけ返す（DB にはハッシュだけ残す）", async () => {
    const result = await runForResult<{ name: string; token: string }>(
      index.actions.create,
      fakeContext({ user: testUser, body: { name: "  書斎の Mac  " } }),
    );
    if (result instanceof Response)
      throw new Error(`登録に失敗: ${result.status} ${await result.text()}`);
    expect(result.name).toBe("書斎の Mac");

    const found = await findDeviceByTokenHash(
      t.db,
      await hashToken(result.token),
    );
    expect(found?.device).toMatchObject({ userId: 1, name: "書斎の Mac" });
    expect(found?.device.tokenHash).not.toContain(result.token);
  });

  it.each([
    ["", "端末名を入力してください"],
    ["   ", "端末名を入力してください"],
    ["x".repeat(41), "端末名は 40 文字以内で入力してください"],
  ])(
    "端末名 %j は登録せず、画面に出すメッセージを 422 で返す",
    async (name, message) => {
      const response = await runForResult<unknown>(
        index.actions.create,
        fakeContext({ user: testUser, body: { name } }),
      );
      expect(response).toBeInstanceOf(Response);
      expect((response as Response).status).toBe(422);
      expect(await (response as Response).text()).toBe(message);
      expect(await listDevicesWithLatest(t.db, 1)).toHaveLength(0);
    },
  );

  it(`${MAX_DEVICES_PER_USER} 台を超えては登録できない`, async () => {
    for (let i = 0; i < MAX_DEVICES_PER_USER; i++) {
      await createDevice(t.db, 1, { name: `d${i}`, tokenHash: `h${i}` });
    }
    const response = await runForResult<unknown>(
      index.actions.create,
      fakeContext({ user: testUser, body: { name: "もう 1 台" } }),
    );
    expect((response as Response).status).toBe(422);
  });

  it("未ログインなら 401 で、登録しない", async () => {
    const response = await runForResult<unknown>(
      index.actions.create,
      fakeContext({ user: null, body: { name: "Mac" } }),
    );
    expect((response as Response).status).toBe(401);
    expect(await listDevicesWithLatest(t.db, 1)).toHaveLength(0);
  });

  it("本文が JSON でなければ 415", async () => {
    const response = await runForResult<unknown>(
      index.actions.create,
      fakeContext({
        user: testUser,
        body: "name=Mac",
        contentType: "text/plain",
      }),
    );
    expect((response as Response).status).toBe(415);
  });
});

describe("devices/[id] の delete", () => {
  it("自分の端末を計測ごと消して、一覧へ戻す", async () => {
    const device = await createDevice(t.db, 1, {
      name: "Mac",
      tokenHash: "h1",
    });
    await addSample(device.id, "2026-11-15T00:00:00.000Z");

    const response = await run(
      devicePage.actions.delete,
      fakeContext({ user: testUser, params: { id: String(device.id) } }),
    );
    expect(response?.headers.get("location")).toBe("/");
    expect(await listDevicesWithLatest(t.db, 1)).toHaveLength(0);
    const left = await t.d1
      .prepare("SELECT count(*) AS n FROM samples")
      .first<{ n: number }>();
    expect(left?.n).toBe(0);
  });

  it("他人の端末の ID を送られても消さない", async () => {
    const other = await createDevice(t.db, otherUserId, {
      name: "他人の",
      tokenHash: "h2",
    });
    const response = await run(
      devicePage.actions.delete,
      fakeContext({ user: testUser, params: { id: String(other.id) } }),
    );
    expect(response?.headers.get("location")).toBe("/");
    expect(await listDevicesWithLatest(t.db, otherUserId)).toHaveLength(1);
  });

  it("未ログインなら 401 で、消さない", async () => {
    const device = await createDevice(t.db, 1, {
      name: "Mac",
      tokenHash: "h1",
    });
    const response = await run(
      devicePage.actions.delete,
      fakeContext({ user: null, params: { id: String(device.id) } }),
    );
    expect(response?.status).toBe(401);
    expect(await listDevicesWithLatest(t.db, 1)).toHaveLength(1);
  });
});

describe("networks/[id] の rename", () => {
  let mine: number;
  let theirs: number;
  beforeEach(async () => {
    mine = (await ensureNetworks(t.db, 1, ["home-5G"])).get("home-5G")!;
    theirs = (await ensureNetworks(t.db, otherUserId, ["home-5G"])).get(
      "home-5G",
    )!;
  });

  it("自分のネットワークの名前を変え、SSID はそのまま残す", async () => {
    const response = await run(
      networkPage.actions.rename,
      fakeContext({
        user: testUser,
        params: { id: String(mine) },
        body: { name: "  自宅  " },
      }),
    );
    expect(succeeded(response)).toBe(true);
    expect(await getNetwork(t.db, 1, mine)).toMatchObject({
      name: "自宅",
      ssid: "home-5G",
    });
  });

  it.each([
    ["   ", "名前を入力してください"],
    ["x".repeat(41), "名前は 40 文字以内で入力してください"],
  ])(
    "名前 %j は受け付けず、画面に出すメッセージを 422 で返す",
    async (name, message) => {
      const response = await run(
        networkPage.actions.rename,
        fakeContext({
          user: testUser,
          params: { id: String(mine) },
          body: { name },
        }),
      );
      expect(response?.status).toBe(422);
      expect(await response?.text()).toBe(message);
    },
  );

  it("他人のネットワークの ID を送られても変えない", async () => {
    const response = await run(
      networkPage.actions.rename,
      fakeContext({
        user: testUser,
        params: { id: String(theirs) },
        body: { name: "乗っ取り" },
      }),
    );
    expect(response?.status).toBe(404);
    expect(await response?.text()).toBe("ネットワークが見つかりません");
    expect(await getNetwork(t.db, otherUserId, theirs)).toMatchObject({
      name: "home-5G",
    });
  });

  it("未ログインなら 401 で、変えない", async () => {
    const response = await run(
      networkPage.actions.rename,
      fakeContext({
        user: null,
        params: { id: String(mine) },
        body: { name: "自宅" },
      }),
    );
    expect(response?.status).toBe(401);
    expect(await getNetwork(t.db, 1, mine)).toMatchObject({ name: "home-5G" });
  });
});

describe("loader", () => {
  it("index: 自分の端末とネットワークだけを返し、持ち主の id・トークンのハッシュを含めない", async () => {
    const mine = await createDevice(t.db, 1, { name: "Mac", tokenHash: "h1" });
    await createDevice(t.db, otherUserId, { name: "他人の", tokenHash: "h2" });
    await ensureNetworks(t.db, 1, ["home-5G"]);
    await ensureNetworks(t.db, otherUserId, ["other-wifi"]);
    await addSample(mine.id, "2026-11-15T02:00:00.000Z", "home-5G");

    const result = (await run(
      index.loader,
      fakeContext({ user: testUser }),
    )) as unknown as {
      apiOrigin: string;
      devices: { name: string; latest: { ssid: string } | null }[];
      networks: { ssid: string }[];
    };
    expect(result.apiOrigin).toBe("https://wifi.example.com");
    expect(result.devices.map((d) => d.name)).toEqual(["Mac"]);
    expect(result.devices[0]?.latest?.ssid).toBe("home-5G");
    expect(result.networks.map((n) => n.ssid)).toEqual(["home-5G"]);
    expect(leakedKeys(result)).toEqual([]);
  });

  it("devices/[id]: 計測のグラフ用の値を返し、持ち主の id・トークンのハッシュを含めない", async () => {
    const device = await createDevice(t.db, 1, {
      name: "Mac",
      tokenHash: "h1",
    });
    const networkId = (await ensureNetworks(t.db, 1, ["home-5G"])).get(
      "home-5G",
    )!;
    await insertSamples(t.db, device.id, [
      {
        measuredAt: new Date().toISOString(),
        ssid: "home-5G",
        networkId,
        rssi: -50,
      },
    ]);

    const result = (await run(
      devicePage.loader,
      fakeContext({
        user: testUser,
        params: { id: String(device.id) },
        query: { range: "7d" },
      }),
    )) as unknown as {
      device: { name: string };
      network: { name: string } | null;
      series: { rangeKey: string; points: unknown[] };
    };
    expect(result.device.name).toBe("Mac");
    expect(result.network).toEqual({ id: networkId, name: "home-5G" });
    expect(result.series.rangeKey).toBe("7d");
    expect(result.series.points).toHaveLength(1);
    expect(leakedKeys(result)).toEqual([]);
  });

  it("devices/[id]: 他人の端末・不正な ID は 404", async () => {
    const other = await createDevice(t.db, otherUserId, {
      name: "他人の",
      tokenHash: "h2",
    });
    for (const id of [String(other.id), "abc", "0"]) {
      const response = await run(
        devicePage.loader,
        fakeContext({ user: testUser, params: { id } }),
      );
      expect(response?.status).toBe(404);
    }
  });

  it("networks/[id]: ネットワークの名前と SSID だけを返し、持ち主の id を含めない", async () => {
    const id = (await ensureNetworks(t.db, 1, ["home-5G"])).get("home-5G")!;
    const result = (await run(
      networkPage.loader,
      fakeContext({ user: testUser, params: { id: String(id) } }),
    )) as unknown as {
      network: { name: string; ssid: string };
      series: { rangeKey: string };
    };
    expect(result.network).toEqual({ id, name: "home-5G", ssid: "home-5G" });
    expect(result.series.rangeKey).toBe("24h");
    expect(leakedKeys(result)).toEqual([]);
  });

  it("networks/[id]: 他人のネットワークは 404", async () => {
    const theirs = (await ensureNetworks(t.db, otherUserId, ["x"])).get("x")!;
    const response = await run(
      networkPage.loader,
      fakeContext({ user: testUser, params: { id: String(theirs) } }),
    );
    expect(response?.status).toBe(404);
  });

  it("未ログインなら /login へ送り、データは渡さない", async () => {
    for (const loader of [
      index.loader,
      devicePage.loader,
      networkPage.loader,
    ]) {
      const response = await run(loader, fakeContext({ user: null }));
      expect(response?.headers.get("location")).toBe("/login");
    }
  });
});

describe("listDevicesWithLatest", () => {
  it("自分の端末だけを、計測時刻が最新の計測つきで返す", async () => {
    const mine = await createDevice(t.db, 1, { name: "Mac", tokenHash: "h1" });
    await createDevice(t.db, otherUserId, { name: "他人の", tokenHash: "h2" });
    // 後から届いた古い計測（id は大きいが計測時刻は古い）を最新と取り違えない
    for (const at of ["2026-11-15T02:00:00.000Z", "2026-11-15T01:00:00.000Z"]) {
      await addSample(mine.id, at);
    }

    const devices = await listDevicesWithLatest(t.db, 1);
    expect(devices).toHaveLength(1);
    expect(devices[0]).toMatchObject({
      name: "Mac",
      latest: { measuredAt: "2026-11-15T02:00:00.000Z" },
    });
  });
});
