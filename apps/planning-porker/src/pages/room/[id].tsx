import { useRouter } from "@void/react";
import { CopyRoomUrlButton } from "@/components/copy-room-url-button";
import { Participants } from "@/components/participants";
import { PollingRefresher } from "@/components/polling-refresher";
import { RoomActionButton } from "@/components/room-action-button";
import { RoomForms } from "@/components/room-forms";
import { refreshUnlessSending } from "@/lib/sending";
import type { Props } from "./[id].server";

export default function RoomPage({ roomId, room }: Props) {
  const router = useRouter();

  if (!room) return <h1>Room not found</h1>;

  const allVoted =
    room.participants.length > 0 &&
    room.participants.every((p) => room.voted.includes(p));

  return (
    <main className="p-6 sm:p-10">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Planning Poker</h1>
        <div className="flex items-center space-x-2">
          <button
            type="button"
            onClick={() => refreshUnlessSending(() => router.refresh())}
            className="rounded-lg bg-blue-500 px-4 py-2 text-white"
          >
            Refresh
          </button>
          <CopyRoomUrlButton />
        </div>
      </header>

      <p className="mt-4">
        <strong>Room ID:</strong> {room.id}
      </p>

      <section className="mt-6">
        <Participants
          participants={room.participants}
          voted={room.voted}
          votes={room.votes}
          revealed={room.revealed}
        />
      </section>

      {!room.revealed && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t bg-white p-3 sm:static sm:border-0">
          <RoomForms
            roomId={roomId}
            revealed={room.revealed}
            voted={room.voted}
          />
        </div>
      )}

      {!room.revealed && allVoted && (
        <div className="mt-4">
          <RoomActionButton
            roomId={roomId}
            name="reveal"
            className="rounded-lg bg-green-600 px-4 py-2 text-white"
          >
            Reveal
          </RoomActionButton>
        </div>
      )}

      {room.revealed && (
        <>
          <p className="mt-4">🎉 Reveal 済み</p>

          <div className="mt-4">
            <RoomActionButton
              roomId={roomId}
              name="reset"
              className="w-full rounded-xl bg-amber-500 py-3 text-lg font-bold text-white"
            >
              再投票を開始
            </RoomActionButton>
          </div>
        </>
      )}

      {/* 準リアルタイム（ポーリング） */}
      <PollingRefresher
        intervalMs={3000}
        participantsCount={room.participants.length}
      />
    </main>
  );
}
