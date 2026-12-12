import { Link } from "@void/react";
import AdminLayout from "@/components/admin/AdminLayout";
import type { Props } from "./index.server";

export default function HomePage({ shell }: Props) {
  const { lang, tools, utilitiesLabel } = shell;

  return (
    <AdminLayout shell={shell}>
      <h1 className="text-xl sm:text-2xl font-bold mb-4 sm:mb-6">
        {utilitiesLabel}
      </h1>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {tools.map((tool) => (
          <Link
            key={tool.slug}
            href={`/${lang}/tools/${tool.slug}`}
            className="rounded border p-4 sm:p-6
              bg-white dark:bg-gray-900
              border-gray-200 dark:border-gray-700
              hover:bg-gray-50 dark:hover:bg-gray-800
              hover:border-blue-300 dark:hover:border-blue-600
              transition-all duration-200
              hover:shadow-md
              cursor-pointer"
          >
            <h2 className="font-semibold text-base sm:text-lg">{tool.name}</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">
              {tool.description}
            </p>
          </Link>
        ))}
      </div>
    </AdminLayout>
  );
}
