import AdminLayout from "@/components/admin/AdminLayout";
import UnixTimeConverter from "@/components/tools/UnixTimeConverter";
import type { Props } from "./unix-time.server";

export default function Page({ shell, t }: Props) {
  return (
    <AdminLayout shell={shell}>
      <UnixTimeConverter t={t} />
    </AdminLayout>
  );
}
