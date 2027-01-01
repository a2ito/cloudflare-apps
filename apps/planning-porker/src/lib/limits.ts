/**
 * ログイン無しで書き込めるので、名前の長さ・ルームの行数・本文の大きさに上限を置く。
 * 普通の使い方では届かない値にしてある。
 */
export const MAX_NAME_LENGTH = 50;
/** 1 ルームの参加者の上限。票も同じ数までにする（参加していない名前でも投票できるため） */
export const MAX_ROOM_PARTICIPANTS = 100;
/** アクションの本文の上限（バイト） */
export const MAX_BODY_BYTES = 4 * 1024;
