import { ProductForm } from "@/components/product-form";
import type { Props } from "./edit.server";

export default function EditProductPage({
  product,
  categories,
  makers,
}: Props) {
  return (
    <div className="mx-auto max-w-xl space-y-6">
      <h1 className="text-xl font-bold">商品を編集</h1>
      <ProductForm categories={categories} makers={makers} product={product} />
    </div>
  );
}
