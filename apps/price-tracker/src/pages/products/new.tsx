import { ProductForm } from "@/components/product-form";
import type { Props } from "./new.server";

export default function NewProductPage({ categories, makers }: Props) {
  return (
    <div className="mx-auto max-w-xl space-y-6">
      <h1 className="text-xl font-bold">商品を登録</h1>
      <ProductForm categories={categories} makers={makers} />
    </div>
  );
}
