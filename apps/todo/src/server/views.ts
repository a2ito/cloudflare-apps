import type { TodoWithCounts } from "@/db/queries";
import type { Attachment, Comment, Todo } from "@/db/schema";
import { isImageType } from "@/lib/attachment-limits";
import { formatDateTime } from "@/lib/date";
import { formatGithubRef, type GithubRef, githubUrl } from "@/lib/github";
import {
  isPriority,
  isStatus,
  type Priority,
  type Status,
} from "@/lib/todo-fields";

/*
 * loader が返す形。行をそのまま返すと user_id や R2 のキーが SSR の埋め込み JSON と
 * JSON 取得でブラウザに渡るので、画面に要るものだけを詰め替える。
 */

export type GithubView = { label: string; url: string };

const githubView = (todo: Todo): GithubView | null => {
  if (!todo.githubOwner) return null;
  const ref: GithubRef = { owner: todo.githubOwner, repo: todo.githubRepo };
  return { label: formatGithubRef(ref), url: githubUrl(ref) };
};

// DB の値は検証してから書いているが、型を狭めるために読み直す
const priorityOf = (value: string): Priority =>
  isPriority(value) ? value : "medium";
const statusOf = (value: string): Status => (isStatus(value) ? value : "todo");

export function toListItem(todo: TodoWithCounts) {
  return {
    id: todo.id,
    title: todo.title,
    priority: priorityOf(todo.priority),
    status: statusOf(todo.status),
    dueOn: todo.dueOn,
    github: githubView(todo),
    commentCount: todo.commentCount,
    attachmentCount: todo.attachmentCount,
  };
}

export type TodoListItem = ReturnType<typeof toListItem>;

export function toDetail(todo: Todo) {
  return {
    id: todo.id,
    title: todo.title,
    body: todo.body,
    priority: priorityOf(todo.priority),
    status: statusOf(todo.status),
    dueOn: todo.dueOn,
    github: githubView(todo),
    createdAt: formatDateTime(todo.createdAt),
    updatedAt: formatDateTime(todo.updatedAt),
    completedAt: todo.completedAt ? formatDateTime(todo.completedAt) : null,
  };
}

/** 編集フォームの初期値（フォームは全部文字列で持つ） */
export function toFormValues(todo: Todo) {
  return {
    title: todo.title,
    body: todo.body,
    priority: priorityOf(todo.priority),
    dueOn: todo.dueOn ?? "",
    github: todo.githubOwner
      ? formatGithubRef({ owner: todo.githubOwner, repo: todo.githubRepo })
      : "",
  };
}

export type TodoFormValues = ReturnType<typeof toFormValues>;

export function toCommentView(comment: Comment) {
  return {
    id: comment.id,
    body: comment.body,
    createdAt: formatDateTime(comment.createdAt),
  };
}

export function toAttachmentView(attachment: Attachment) {
  return {
    id: attachment.id,
    fileName: attachment.fileName,
    size: attachment.size,
    isImage: isImageType(attachment.contentType),
    url: `/api/attachments/${attachment.id}`,
  };
}

export type AttachmentView = ReturnType<typeof toAttachmentView>;

/**
 * 一覧の絞り込みと入力欄（datalist）の候補。組織だけのものと、組織/リポジトリの両方を出す
 * （組織で絞るとその組織のリポジトリの todo も含まれる）。
 */
export function githubFilters(refs: readonly GithubRef[]): string[] {
  const labels = new Set<string>();
  for (const ref of refs) {
    labels.add(ref.owner);
    if (ref.repo) labels.add(formatGithubRef(ref));
  }
  return [...labels];
}
