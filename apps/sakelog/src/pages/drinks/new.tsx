import { Link } from "@void/react";
import { DrinkForm } from "@/components/drink-form";
import type { Props } from "./new.server";

export default function NewDrinkPage({ todayStr }: Props) {
  return (
    <div className="space-y-6">
      <Link href="/" className="text-sm text-zinc-500 hover:underline">
        ← 一覧
      </Link>
      <h1 className="text-xl font-bold">お酒を記録する</h1>
      <DrinkForm todayStr={todayStr} />
    </div>
  );
}
