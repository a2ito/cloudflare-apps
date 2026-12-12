import PasswordGenerator from "@/components/tools/PasswordGenerator";
import type { Props } from "./password-generator.server";

export default function Page({ t }: Props) {
  return <PasswordGenerator t={t} />;
}
