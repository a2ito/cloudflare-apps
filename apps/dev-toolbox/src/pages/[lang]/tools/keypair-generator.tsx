import AdminLayout from "@/components/admin/AdminLayout";
import KeypairGenerator from "@/components/tools/KeypairGenerator";
import type { Props } from "./keypair-generator.server";

export default function Page({ shell, t }: Props) {
  return (
    <AdminLayout shell={shell}>
      <KeypairGenerator t={t} />
    </AdminLayout>
  );
}
