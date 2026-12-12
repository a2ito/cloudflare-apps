import JwtDecoder from "@/components/tools/JwtDecoder";
import type { Props } from "./jwt-decoder.server";

export default function Page({ t }: Props) {
  return <JwtDecoder t={t} />;
}
