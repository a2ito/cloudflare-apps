import Header from "@/components/Header";
import Board from "@/components/Board";

type Props = {
  title: string;
  description: string;
};

/** /ja と /en の本体。言語ごとの違いは見出しと説明だけ */
export default function WordlePage({ title, description }: Props) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6">
      <Header />
      <section>
        <h1 className="text-3xl font-bold">{title}</h1>

        <p className="mt-4">{description}</p>
      </section>

      <Board />
      <p className="text-sm text-gray-600 dark:text-gray-400">
        Wordle Clone with Dark Mode
      </p>
    </main>
  );
}
