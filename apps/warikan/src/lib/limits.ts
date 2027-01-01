/**
 * ログイン無しで書き込めるので、1 グループが持てる行数と 1 回の本文の大きさに上限を置く。
 * 普通の使い方では届かない値にしてある。
 */
export const MAX_GROUP_MEMBERS = 100;
export const MAX_GROUP_EXPENSES = 1000;
/** アクションの本文の上限（バイト）。全員ぶんの割り勘対象と倍率を送っても収まる */
export const MAX_BODY_BYTES = 64 * 1024;
/** 管理画面の一覧で 1 ページに出すグループの数 */
export const ADMIN_PAGE_SIZE = 50;
