import AdminLayout from "@/components/admin/AdminLayout";
import Scratchpad from "@/components/tools/Scratchpad";
import type { Props } from "./scratchpad.server";

export default function Page({ shell, t }: Props) {
  return (
    <AdminLayout shell={shell}>
      <Scratchpad t={t} />
    </AdminLayout>
  );
}
