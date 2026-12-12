import { Link } from "@void/react";
import { useSyncExternalStore } from "react";
import { readLastRoomId, subscribeStoredNames } from "@/lib/stored-name";

/** 前回参加していたルームへ戻るリンク。localStorage はブラウザでしか読めないので、ハイドレーション後に出る */
export function LastRoomLink() {
  const roomId = useSyncExternalStore(
    subscribeStoredNames,
    readLastRoomId,
    () => null,
  );

  if (!roomId) return null;

  return (
    <div style={{ marginTop: 16 }}>
      <p>前回参加していたルームがあります</p>
      <Link href={`/room/${roomId}`}>
        <button>ルームに戻る</button>
      </Link>
    </div>
  );
}
