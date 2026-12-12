import { defineHandler, definePageAction } from "void";
import type { Href } from "void/routes";
import type { ActionBody, ActionDone, ActionState } from "@/lib/form";
import type { AppUser } from "./auth";
import { type HandlerContext, requireUser } from "./session";

type Run<R> = (user: AppUser, body: ActionBody) => Promise<R>;

/** 本文は JSON（画面が送る形）。それ以外の形式は受け付けない */
async function readBody(c: HandlerContext): Promise<ActionBody | Response> {
  if (!c.req.header("content-type")?.startsWith("application/json"))
    return c.text("本文は JSON で送ってください", 415);
  const body: unknown = await c.req.json().catch(() => undefined);
  if (typeof body !== "object" || body === null || Array.isArray(body))
    return c.text("本文が不正です", 400);
  const record = body as ActionBody;
  // /trees/[id] 配下のアクションは、本文の treeId ではなく URL の id を家系図として扱う
  const treeId = c.req.param("id");
  return treeId === undefined ? record : { ...record, treeId };
}

/**
 * ログインと本文を確かめて run を呼ぶ。
 * ログインはミドルウェアも見ているが、家系図を書き換える操作なので、ここでももう一度確かめる。
 * 入力の誤りや権限が無いときの error は 422 のテキストで返し、画面がそのまま出す。
 */
async function execute<R extends ActionState>(
  c: HandlerContext,
  run: Run<R>,
): Promise<{ result: R } | { response: Response }> {
  const user = await requireUser(c);
  if (!user) return { response: c.text("Unauthorized", 401) };
  const body = await readBody(c);
  if (body instanceof Response) return { response: body };
  const result = await run(user, body);
  if (result.error) return { response: c.text(result.error, 422) };
  return { result };
}

/**
 * 結果（成功のメッセージ、保存した人物の id）を画面に返すアクション。
 * Void は loader を読み直さないので、画面が router.refresh() で読み直す（src/lib/use-mutation.ts）。
 * 保存した人物の id を画面に渡して、その人を選んだままにするため、既定の「読み直す」では足りない。
 */
export const resultAction = (run: Run<ActionState & { personId?: number }>) =>
  definePageAction(
    defineHandler(async (c) => {
      const outcome = await execute(c, run);
      if ("response" in outcome) return outcome.response;
      const done: ActionDone = {
        message: outcome.result.success ?? "",
        personId: outcome.result.personId,
      };
      return done;
    }),
    { reload: false },
  );

/** 成功したら別の画面へ移すアクション（家系図の作成・削除） */
export const redirectAction = <R extends ActionState>(
  run: Run<R>,
  to: (result: R) => Href,
) =>
  defineHandler(async (c) => {
    const outcome = await execute(c, run);
    if ("response" in outcome) return outcome.response;
    return c.redirect(to(outcome.result));
  });
