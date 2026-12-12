import { ProductForm } from "@/components/product-form";
import type { Props } from "./edit.server";

export default function EditProductPage({
  product,
  fields,
  specs,
  makers,
}: Props) {
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-xl font-bold">商品を編集</h1>
      <ProductForm
        target={{
          url: "/products/[id]/edit?updateProduct",
          params: { id: String(product.id) },
        }}
        categoryId={product.categoryId}
        fields={fields}
        makers={makers}
        stores={[]}
        product={product}
        specs={specs}
      />
    </div>
  );
}
