import { defineHandler } from "void";
import type { InferProps } from "void";
import type { PageParams } from "void/routes";
import { getDb } from "@/db";
import {
  deleteDevice,
  getDevice,
  getLatestSample,
  getNetwork,
} from "@/db/queries";
import { parseId } from "@/lib/inputs";
import { parseRange } from "@/lib/limits";
import { loadSeries } from "@/server/series";
import { requireUser } from "@/server/session";

export type Props = InferProps<typeof loader>;

/**
 * 端末の画面。ブラウザに渡るので、画面に要る列だけを返す（user_id・トークンのハッシュは含めない）。
 * 他人の端末の ID を開かれても、無いものとして扱う（getDevice が持ち主で絞る）。
 */
export const loader = defineHandler(async (c) => {
  const user = await requireUser(c);
  if (!user) return c.redirect("/login");

  const deviceId = parseId((c.req.param() as PageParams<"/devices/[id]">).id);
  if (deviceId === null) return c.notFound();

  const db = await getDb();
  const device = await getDevice(db, user.id, deviceId);
  if (!device) return c.notFound();

  const now = new Date();
  const latest = await getLatestSample(db, device.id);
  const network = latest?.networkId
    ? await getNetwork(db, user.id, latest.networkId)
    : null;

  return {
    now: now.getTime(),
    device: {
      id: device.id,
      name: device.name,
      lastSeenAt: device.lastSeenAt,
    },
    network: network && { id: network.id, name: network.name },
    latestSsid: latest?.ssid ?? null,
    series: await loadSeries(
      db,
      { deviceId: device.id },
      parseRange(c.req.query("range")),
      now,
    ),
  };
});

/**
 * 端末を計測ごと消して一覧へ戻る。持ち主の端末だけが消える（他人の ID でも何も消さずに戻る）。
 * ログインはミドルウェアも見ているが、消す操作なのでここでももう一度確かめる。
 */
export const actions = {
  delete: defineHandler(async (c) => {
    const user = await requireUser(c);
    if (!user) return c.text("Unauthorized", 401);

    const id = parseId((c.req.param() as PageParams<"/devices/[id]">).id);
    if (id === null) return c.text("端末の ID が不正です", 400);

    await deleteDevice(await getDb(), user.id, id);
    return c.redirect("/");
  }),
};
