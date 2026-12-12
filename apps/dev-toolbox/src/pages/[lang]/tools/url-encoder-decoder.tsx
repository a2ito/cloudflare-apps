import UrlEncoderDecoder from "@/components/tools/UrlEncoderDecoder";
import type { Props } from "./url-encoder-decoder.server";

export default function Page({ t }: Props) {
  return <UrlEncoderDecoder t={t} />;
}
