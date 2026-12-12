import AdminLayout from "@/components/admin/AdminLayout";
import Base64Tool from "@/components/tools/Base64Tool";
import type { Props } from "./base64-tool.server";

export default function Page({ shell, t }: Props) {
  return (
    <AdminLayout shell={shell}>
      <Base64Tool t={t} />
    </AdminLayout>
  );
}
