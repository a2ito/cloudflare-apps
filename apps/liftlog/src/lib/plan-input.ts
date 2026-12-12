import { z } from "zod";
import { idSchema, numberField } from "@/lib/form";
import {
  MAX_INCREMENT,
  MAX_REPS,
  MAX_SETS,
  MAX_WEIGHT,
  WEIGHT_STEP,
} from "@/lib/limits";
import { isWeight } from "@/lib/workout-form";

/**
 * 目標（種目・メニュー）の入力の検証。
 * 画面のフォームは欄をすべて文字列で送る。ここで数値にして範囲を確かめ、
 * 失敗したときは先頭のメッセージだけを返す。
 */

export const exerciseSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "種目名を入力してください")
    .max(50, "種目名が長すぎます"),
  targetSets: numberField("セット数", (n) =>
    n
      .int("セット数は整数で入力してください")
      .min(1, "セット数は 1 以上で入力してください")
      .max(MAX_SETS, `セット数は ${MAX_SETS} 以下で入力してください`),
  ),
  targetReps: numberField("回数", (n) =>
    n
      .int("回数は整数で入力してください")
      .min(1, "回数は 1 以上で入力してください")
      .max(MAX_REPS, `回数は ${MAX_REPS} 以下で入力してください`),
  ),
  weight: numberField("重量", (n) =>
    n.refine(
      isWeight,
      `重量は 0〜${MAX_WEIGHT}kg を ${WEIGHT_STEP}kg 刻みで入力してください`,
    ),
  ),
  increment: numberField("上げ幅", (n) =>
    n.refine(
      (v) => isWeight(v) && v <= MAX_INCREMENT,
      `上げ幅は 0〜${MAX_INCREMENT}kg を ${WEIGHT_STEP}kg 刻みで入力してください`,
    ),
  ),
});

export const menuSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "メニュー名を入力してください")
    .max(30, "メニュー名が長すぎます"),
});

export const menuItemSchema = z.object({
  menuId: idSchema,
  exerciseId: idSchema,
});

/*
 * 画面のフォームが送る形（全部文字列）。ページアクションの型付けにだけ使い、
 * 値の検証は上のスキーマが行う（先頭のメッセージだけを画面に出すため）。
 */
export const exerciseFormShape = z.object({
  name: z.string(),
  weight: z.string(),
  targetReps: z.string(),
  targetSets: z.string(),
  increment: z.string(),
});
export const updateExerciseFormShape = exerciseFormShape.extend({
  id: z.string(),
});
export const menuFormShape = z.object({ name: z.string() });
export const menuItemFormShape = z.object({
  menuId: z.string(),
  exerciseId: z.string(),
});
/** 実績の本文。欄名（weight:<種目 ID>:<セット番号> など）をキーにした平らな文字列 */
export const workoutFormShape = z.record(z.string(), z.string());
