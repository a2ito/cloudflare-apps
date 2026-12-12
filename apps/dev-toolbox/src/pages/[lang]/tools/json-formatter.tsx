import AdminLayout from "@/components/admin/AdminLayout";
import JsonFormatter from "@/components/tools/JsonFormatter";
import type { Props } from "./json-formatter.server";

export default function Page({ shell, t }: Props) {
  return (
    <AdminLayout shell={shell}>
      <JsonFormatter t={t} />
    </AdminLayout>
  );
}
