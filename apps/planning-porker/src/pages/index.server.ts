import { defineHandler } from "void";
import { getDb } from "@/db";
import { createRoom } from "@/db/queries";
import { getEnv } from "@/lib/cloudflare";
import { isWithinRateLimit } from "@/server/rate-limit";

/** 新しいルームを作って、その画面へ移る。短い時間に作りすぎたら 429 */
export const actions = {
  create: defineHandler(async (c) => {
    const { CREATE_RATE_LIMITER } = await getEnv();
    const ip = c.req.header("cf-connecting-ip");
    if (!(await isWithinRateLimit(CREATE_RATE_LIMITER, ip)))
      return c.text(
        "短い時間に作りすぎています。1 分ほど待ってからお試しください",
        429,
      );
    const id = await createRoom(await getDb());
    return c.redirect(`/room/${id}`);
  }),
};
