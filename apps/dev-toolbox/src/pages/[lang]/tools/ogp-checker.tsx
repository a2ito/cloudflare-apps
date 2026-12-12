import OgpChecker from "@/components/tools/OgpChecker";
import type { Props } from "./ogp-checker.server";

export default function Page({ t }: Props) {
  return <OgpChecker t={t} />;
}
