import { z } from "zod";
import { isDate } from "@/lib/date";
import { type GithubRef, parseGithubRef } from "@/lib/github";
import {
  MAX_BODY_LENGTH,
  MAX_COMMENT_LENGTH,
  MAX_TITLE_LENGTH,
  PRIORITIES,
  type Priority,
  STATUSES,
  type Status,
} from "@/lib/todo-fields";

/**
 * 画面のフォームが送る形（添付以外は全部文字列）。ページアクションの型付けにだけ使い、
 * 値の検証は parseTodoInput が行う（先頭のメッセージだけを画面に出すため）。
 * 添付（files）は multipart で届く File の配列。添付が無いときは JSON になり、キー自体が無い。
 */
export const todoFormShape = z.object({
  title: z.string(),
  body: z.string(),
  priority: z.string(),
  dueOn: z.string(),
  github: z.string(),
  files: z.unknown().optional(),
});

const todoSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "タイトルを入力してください")
    .max(MAX_TITLE_LENGTH, `タイトルは ${MAX_TITLE_LENGTH} 文字までです`),
  // 前後の空行は落とすが、行頭の字下げは残す（箇条書きやコードを貼るため）
  body: z
    .string()
    .transform((s) => s.replace(/^\s*\n/, "").trimEnd())
    .pipe(
      z.string().max(MAX_BODY_LENGTH, `内容は ${MAX_BODY_LENGTH} 文字までです`),
    ),
  priority: z.enum(PRIORITIES, { error: "優先度が正しくありません" }),
  dueOn: z
    .string()
    .trim()
    .refine((s) => s === "" || isDate(s), "締切の日付が正しくありません")
    .transform((s) => (s === "" ? null : s)),
  github: z.string(),
});

export type TodoInput = {
  title: string;
  body: string;
  priority: Priority;
  dueOn: string | null;
  github: GithubRef | null;
};

export type ParseResult<T> =
  { ok: true; data: T } | { ok: false; error: string };

const firstError = (error: z.ZodError): string =>
  error.issues[0]?.message ?? "入力内容が正しくありません";

/** todo の入力を検証し、失敗時は先頭のメッセージを返す */
export function parseTodoInput(raw: unknown): ParseResult<TodoInput> {
  const result = todoSchema.safeParse(raw);
  if (!result.success) return { ok: false, error: firstError(result.error) };
  const github = parseGithubRef(result.data.github);
  if (!github.ok) return github;
  const { title, body, priority, dueOn } = result.data;
  return {
    ok: true,
    data: { title, body, priority, dueOn, github: github.value },
  };
}

const commentSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, "コメントを入力してください")
    .max(MAX_COMMENT_LENGTH, `コメントは ${MAX_COMMENT_LENGTH} 文字までです`),
});

export const commentFormShape = z.object({ body: z.string() });

export function parseCommentInput(raw: unknown): ParseResult<string> {
  const result = commentSchema.safeParse(raw);
  return result.success
    ? { ok: true, data: result.data.body }
    : { ok: false, error: firstError(result.error) };
}

const statusSchema = z.object({ status: z.enum(STATUSES) });

/** 状態の切り替え。不正なら null */
export function parseStatus(raw: unknown): Status | null {
  const result = statusSchema.safeParse(raw);
  return result.success ? result.data.status : null;
}

const idSchema = z.object({ id: z.coerce.number().int().positive() });

/** 消すコメント・添付の ID。不正なら null */
export function parseId(raw: unknown): number | null {
  const result = idSchema.safeParse(raw);
  return result.success ? result.data.id : null;
}

/** URL の [id]。数字だけを受ける（"1abc" を 1 として読まない） */
export function parseRouteId(raw: string | undefined): number | null {
  if (raw === undefined || !/^[1-9]\d{0,15}$/.test(raw)) return null;
  const id = Number(raw);
  return Number.isSafeInteger(id) ? id : null;
}

/** multipart で届いた files から File だけを拾う（何も選ばずに送った空のファイルも除く） */
export function readFiles(raw: unknown): File[] {
  const values = Array.isArray(raw) ? raw : [raw];
  return values.filter((v): v is File => v instanceof File && v.size > 0);
}
