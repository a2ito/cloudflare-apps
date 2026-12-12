import { defineHandler } from "void";
import type { InferProps } from "void";
import type { PageParams } from "void/routes";
import { getDb } from "@/db";
import { getNetwork, renameNetwork } from "@/db/queries";
import { networkFormShape, parseId, parseNetworkName } from "@/lib/inputs";
import { parseRange } from "@/lib/limits";
import { loadSeries } from "@/server/series";
import { requireUser } from "@/server/session";

export type Props = InferProps<typeof loader>;

/**
 * ネットワークの画面。ブラウザに渡るので、画面に要る列だけを返す（user_id は含めない）。
 * 他人のネットワークの ID を開かれても、無いものとして扱う（getNetwork が持ち主で絞る）。
 */
export const loader = defineHandler(async (c) => {
  const user = await requireUser(c);
  if (!user) return c.redirect("/login");

  const networkId = parseId((c.req.param() as PageParams<"/networks/[id]">).id);
  if (networkId === null) return c.notFound();

  const db = await getDb();
  const network = await getNetwork(db, user.id, networkId);
  if (!network) return c.notFound();

  return {
    network: { id: network.id, name: network.name, ssid: network.ssid },
    series: await loadSeries(
      db,
      { networkId: network.id },
      parseRange(c.req.query("range")),
      new Date(),
    ),
  };
});

/**
 * ネットワークの表示名を変える（SSID はそのまま）。成功したら何も返さず、Void が loader を読み直す。
 * 持ち主のネットワークだけ変わる。入力の誤りは 422 + 文言のテキストで返し、画面がそのまま出す。
 */
export const actions = {
  rename: defineHandler.withValidator({ body: networkFormShape })(
    async (c, { body }) => {
      const user = await requireUser(c);
      if (!user) return c.text("Unauthorized", 401);

      const id = parseId((c.req.param() as PageParams<"/networks/[id]">).id);
      if (id === null) return c.text("ネットワークが見つかりません", 404);

      const name = parseNetworkName(body);
      if (!name.ok) return c.text(name.error, 422);

      // 他人のネットワークの ID を送られても変えない
      if (!(await renameNetwork(await getDb(), user.id, id, name.data)))
        return c.text("ネットワークが見つかりません", 404);
    },
  ),
};
