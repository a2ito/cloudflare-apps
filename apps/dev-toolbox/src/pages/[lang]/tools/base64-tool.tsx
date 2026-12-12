import Base64Tool from "@/components/tools/Base64Tool";
import type { Props } from "./base64-tool.server";

export default function Page({ t }: Props) {
  return <Base64Tool t={t} />;
}
