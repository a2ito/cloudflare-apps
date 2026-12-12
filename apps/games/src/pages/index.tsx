import "./portal.css";
import { GAMES } from "@/lib/games";

export default function PortalPage() {
  return (
    <main>
      <header>
        <h1>a2ito games</h1>
        <p>ブラウザですぐ遊べる小さなゲーム集。ログインは要りません。</p>
      </header>

      <ul className="apps">
        {GAMES.map((game) => (
          <li key={game.path}>
            {/* ゲームごとに root layout が違い、どのみちフルリロードになるため <a> で遷移する */}
            <a href={game.path}>
              <span className="name">{game.name}</span>
              <span className="desc">{game.description}</span>
            </a>
          </li>
        ))}
      </ul>
    </main>
  );
}
