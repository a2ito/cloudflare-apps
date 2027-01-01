import { defineHandler } from "void";
import type { InferProps } from "void";
import type { PageParams } from "void/routes";
import { getDb } from "@/db";
import {
  castVote,
  getRoomData,
  joinRoom,
  leaveRoom,
  removeVote,
  resetRoom,
  revealRoom,
} from "@/db/queries";
import { MAX_BODY_BYTES } from "@/lib/limits";
import { parseJoin, parseName, parseVote } from "@/lib/room-input";
import { parseJson, readTextWithin } from "@/server/body";
import type { HandlerContext } from "@/server/context";

export type Props = InferProps<typeof loader>;

const roomIdOf = (c: HandlerContext): string =>
  (c.req.param() as PageParams<"/room/[id]">).id;

/** 本文は JSON（@void/react の useForm / action() が送る形）。それ以外の形式は受け付けない */
async function readJsonBody(c: HandlerContext): Promise<unknown> {
  if (!c.req.header("content-type")?.startsWith("application/json"))
    return undefined;
  // ログイン無しで送れるので、大きすぎる本文は解析する前に断る（入力の誤りとして 422 になる）
  const text = await readTextWithin(c.req.raw, MAX_BODY_BYTES);
  return text === null ? undefined : parseJson(text);
}

/**
 * ルームの状態。無いルームも 200 のまま room: null で返し、画面が「Room not found」を出す（旧版と同じ）。
 * ポーリングは画面が router.refresh() でこの loader を読み直す。
 */
export const loader = defineHandler(async (c) => {
  const roomId = roomIdOf(c);
  return { roomId, room: await getRoomData(await getDb(), roomId) };
});

/**
 * ルームの操作。ログインは無く、ルームの URL を知っていることが権限なので、
 * どの操作も roomId を条件にする（queries.ts）。成功したら何も返さず、Void が loader を読み直す。
 * 入力の誤りは 422 で返す。
 */
export const actions = {
  join: defineHandler(async (c) => {
    const parsed = parseJoin(await readJsonBody(c));
    if (!parsed.ok) return c.text(parsed.error, 422);
    const joined = await joinRoom(await getDb(), roomIdOf(c), parsed.data.name);
    if (!joined) return c.text("このルームは満員です", 422);
  }),

  vote: defineHandler(async (c) => {
    const parsed = parseVote(await readJsonBody(c));
    if (!parsed.ok) return c.text(parsed.error, 422);
    const voted = await castVote(
      await getDb(),
      roomIdOf(c),
      parsed.data.name,
      parsed.data.value,
    );
    if (!voted)
      return c.text("この名前では投票できないか、票が上限に達しています", 422);
  }),

  unvote: defineHandler(async (c) => {
    const parsed = parseName(await readJsonBody(c));
    if (!parsed.ok) return c.text(parsed.error, 422);
    await removeVote(await getDb(), roomIdOf(c), parsed.data.name);
  }),

  reveal: defineHandler(async (c) => {
    await revealRoom(await getDb(), roomIdOf(c));
  }),

  reset: defineHandler(async (c) => {
    await resetRoom(await getDb(), roomIdOf(c));
  }),

  leave: defineHandler(async (c) => {
    const parsed = parseName(await readJsonBody(c));
    if (!parsed.ok) return c.text(parsed.error, 422);
    await leaveRoom(await getDb(), roomIdOf(c), parsed.data.name);
    return c.redirect("/");
  }),
};
