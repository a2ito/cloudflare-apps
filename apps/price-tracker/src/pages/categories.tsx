import { CategoryManager } from "@/components/category-manager";
import type { Props } from "./categories.server";

export default function CategoriesPage({ categories }: Props) {
  return (
    <div className="mx-auto max-w-xl space-y-6">
      <h1 className="text-xl font-bold">カテゴリ管理</h1>
      <CategoryManager categories={categories} />
    </div>
  );
}
