import { getDb } from "@/db";
import { parseAllowedEmails } from "@/lib/allowlist";
import { readBodyWithLimit } from "@/lib/body";
import { getEnv, readEnvString } from "@/lib/cloudflare";
import { authenticateDevice, ingestSamples } from "@/lib/ingest";
import { MAX_REQUEST_BYTES } from "@/lib/limits";

/**
 * エージェントから計測値を受け取る（POST /api/samples）。認証は端末のトークン（Authorization: Bearer）。
 * Google ログインのガード（src/middleware/auth.ts）の外に置いているので、
 * 認証はここで必ず通す。本文は認証が通ってから、上限つきで読む。
 */
export async function handleSamplesRequest(
  request: Request,
): Promise<Response> {
  const [db, env] = await Promise.all([getDb(), getEnv()]);
  const auth = await authenticateDevice(
    db,
    request.headers.get("authorization"),
    parseAllowedEmails(readEnvString(env, "ALLOWED_EMAILS")),
  );
  if (!auth.ok) {
    return Response.json({ error: auth.error }, { status: auth.status });
  }

  // エージェントは 429 を一時的な失敗として扱い、計測を貯めて次の回に送り直す
  const { success } = await env.INGEST_RATE_LIMITER.limit({
    key: String(auth.device.id),
  });
  if (!success) {
    return Response.json({ error: "送信の回数が多すぎます" }, { status: 429 });
  }

  const text = await readBodyWithLimit(request, MAX_REQUEST_BYTES);
  if (text === null) {
    return Response.json(
      { error: `本文が大きすぎます（上限 ${MAX_REQUEST_BYTES} バイト）` },
      { status: 413 },
    );
  }

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return Response.json(
      { error: "本文が JSON として読めません" },
      { status: 400 },
    );
  }

  const result = await ingestSamples(db, {
    device: auth.device,
    body,
    now: new Date(),
  });
  if (!result.ok) {
    return Response.json({ error: result.error }, { status: result.status });
  }
  return Response.json({ accepted: result.accepted, skipped: result.skipped });
}
