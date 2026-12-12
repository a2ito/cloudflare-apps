import { defineHandler } from "void";

// 旧版の app/page.tsx の redirect("/en")（307）と同じ
export const GET = defineHandler((c) => c.redirect("/en", 307));
