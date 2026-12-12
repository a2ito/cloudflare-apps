import { Link } from "@void/react";
import { ProductForm } from "@/components/product-form";
import type { Props } from "./new.server";

export default function NewProductPage({
  category,
  fields,
  makers,
  stores,
}: Props) {
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div>
        <Link
          href={`/categories/${category.id}`}
          className="text-sm text-zinc-500 hover:underline"
        >
          ← {category.name}
        </Link>
        <h1 className="text-xl font-bold">商品を追加</h1>
      </div>
      <ProductForm
        target={{ url: "/products/new?createProduct" }}
        categoryId={category.id}
        fields={fields}
        makers={makers}
        stores={stores}
      />
    </div>
  );
}
