import { defineHandler, definePageAction } from "void";
import type { InferProps } from "void";
import {
  countDevices,
  createDevice,
  listDevicesWithLatest,
  listNetworksWithStats,
} from "@/db/queries";
import { getDb } from "@/db";
import { getEnv, requireEnvString } from "@/lib/cloudflare";
import { parseDeviceName } from "@/lib/inputs";
import { MAX_DEVICES_PER_USER } from "@/lib/limits";
import { generateToken, hashToken } from "@/lib/token";
import { readJsonBody, requireUser } from "@/server/session";

export type Props = InferProps<typeof loader>;

/**
 * 端末とネットワークの一覧。
 * ブラウザに渡る（SSR の埋め込み JSON にも載る）ので、画面に要る列だけを返す。
 * drizzle の行をそのまま返さない（user_id やトークンのハッシュが混ざる）。
 */
export const loader = defineHandler(async (c) => {
  const user = await requireUser(c);
  // ミドルウェアが先に /login へ送るので、ここに来ない。来たときも一覧は渡さない
  if (!user) return c.redirect("/login");

  const db = await getDb();
  const [devices, networks, env] = await Promise.all([
    listDevicesWithLatest(db, user.id),
    listNetworksWithStats(db, user.id),
    getEnv(),
  ]);

  return {
    // 「いま」は loader で決めて渡す（SSR とハイドレーションでオンライン表示や「3 分前」がずれないように）
    now: Date.now(),
    apiOrigin: requireEnvString(env, "BETTER_AUTH_URL"),
    devices: devices.map((d) => ({
      id: d.id,
      name: d.name,
      lastSeenAt: d.lastSeenAt,
      latest: d.latest && {
        ssid: d.latest.ssid,
        rssi: d.latest.rssi,
        latencyMs: d.latest.latencyMs,
        packetLossPct: d.latest.packetLossPct,
        txRateMbps: d.latest.txRateMbps,
      },
    })),
    networks: networks.map((n) => ({
      id: n.id,
      name: n.name,
      ssid: n.ssid,
      lastMeasuredAt: n.lastMeasuredAt,
    })),
  };
});

/**
 * 端末の登録。トークンは発行した応答で 1 回だけ返す（DB にはハッシュしか残さない）。
 * 結果を返すので reload: false にし、一覧の読み直しは画面が router.refresh() で行う。
 * 入力の誤りは 422 + 文言のテキストで返し、画面がそのまま出す。
 */
export const actions = {
  create: definePageAction(
    defineHandler(async (c) => {
      const user = await requireUser(c);
      if (!user) return c.text("Unauthorized", 401);
      const body = await readJsonBody(c);
      if (body === undefined)
        return c.text("本文は JSON で送ってください", 415);

      const name = parseDeviceName(body);
      if (!name.ok) return c.text(name.error, 422);

      const db = await getDb();
      if ((await countDevices(db, user.id)) >= MAX_DEVICES_PER_USER) {
        return c.text(
          `端末は ${MAX_DEVICES_PER_USER} 台までです。使っていない端末を消してください`,
          422,
        );
      }

      const token = generateToken();
      await createDevice(db, user.id, {
        name: name.data,
        tokenHash: await hashToken(token),
      });
      return { name: name.data, token };
    }),
    { reload: false },
  ),
};
