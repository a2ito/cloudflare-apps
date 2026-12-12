import UnixTimeConverter from "@/components/tools/UnixTimeConverter";
import type { Props } from "./unix-time.server";

export default function Page({ t }: Props) {
  return <UnixTimeConverter t={t} />;
}
