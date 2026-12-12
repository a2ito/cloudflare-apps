import { Link } from "@void/react";
import { DrinkForm } from "@/components/drink-form";
import type { Props } from "./edit.server";

export default function EditDrinkPage({ drink, todayStr }: Props) {
  return (
    <div className="space-y-6">
      <Link
        href={`/drinks/${drink.id}`}
        className="text-sm text-zinc-500 hover:underline"
      >
        ← {drink.name}
      </Link>
      <h1 className="text-xl font-bold">記録を編集する</h1>
      {/* 写真は入力欄から追加するだけで、削除や並べ替えは詳細画面のビューアから行う */}
      <DrinkForm drink={drink} todayStr={todayStr} />
    </div>
  );
}
