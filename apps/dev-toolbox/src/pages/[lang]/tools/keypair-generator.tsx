import KeypairGenerator from "@/components/tools/KeypairGenerator";
import type { Props } from "./keypair-generator.server";

export default function Page({ t }: Props) {
  return <KeypairGenerator t={t} />;
}
