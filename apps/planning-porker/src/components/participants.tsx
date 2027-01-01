import { voteOf } from "@/lib/votes";

type Props = {
  participants: string[];
  votes: Record<string, number>;
  revealed: boolean;
};

export function Participants({ participants, votes, revealed }: Props) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
      {participants.map((p) => {
        const vote = voteOf(votes, p);
        const voted = vote !== undefined;

        return (
          <li key={p} className={`card h-28 ${revealed ? "revealed" : ""}`}>
            <div className="card-inner rounded-xl border shadow">
              {/* 裏面 */}
              <div className="card-face card-back">
                <div className="text-center">
                  <div className="text-sm text-slate-700 sm:text-base md:text-lg">
                    {p}
                  </div>
                  <div className="mt-1 text-3xl font-bold text-slate-700">
                    {voted ? "✓" : "…"}
                  </div>
                </div>
              </div>

              {/* 表面 */}
              <div className="card-face card-front">
                <div className="text-center">
                  <div className="text-sm text-green-700">{p}</div>
                  <div className="text-3xl font-extrabold text-green-700">
                    {vote ?? "?"}
                  </div>
                </div>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
