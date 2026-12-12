import AdminLayout from "@/components/admin/AdminLayout";
import UrlEncoderDecoder from "@/components/tools/UrlEncoderDecoder";
import type { Props } from "./url-encoder-decoder.server";

export default function Page({ shell, t }: Props) {
  return (
    <AdminLayout shell={shell}>
      <UrlEncoderDecoder t={t} />
    </AdminLayout>
  );
}
