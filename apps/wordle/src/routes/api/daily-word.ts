import { defineHandler } from "void";
import { dailyWord } from "@/server/daily-word";

export const GET = defineHandler(() => ({ word: dailyWord(new Date()) }));
