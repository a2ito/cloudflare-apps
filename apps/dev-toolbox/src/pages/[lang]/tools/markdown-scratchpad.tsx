import AdminLayout from "@/components/admin/AdminLayout";
import MarkdownScratchpad from "@/components/tools/MarkdownScratchpad";
import type { Props } from "./markdown-scratchpad.server";

export default function Page({ shell, t }: Props) {
  return (
    <AdminLayout shell={shell}>
      <MarkdownScratchpad t={t} />
    </AdminLayout>
  );
}
