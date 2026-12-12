import type { ReactNode } from "react";
import "./globals.css";
import { GameFrame } from "@/components/GameFrame";

export default function Layout({ children }: { children: ReactNode }) {
  return <GameFrame>{children}</GameFrame>;
}
