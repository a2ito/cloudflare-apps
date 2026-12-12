import type { ReactNode } from "react";
import "./globals.css";
import { ThemeProvider } from "@/games/klondike/components/ThemeProvider";
import { ThemeToggle } from "@/games/klondike/components/ThemeToggle";

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <>
      <header className="border-b border-gray-700 p-4">
        <h1 className="text-xl font-bold">Klondike Solitaire</h1>
        <ThemeToggle />
      </header>

      <ThemeProvider>
        <main className="p-4">{children}</main>
      </ThemeProvider>

      <footer className="border-t border-gray-700 p-2 text-center text-sm text-gray-400"></footer>
    </>
  );
}
