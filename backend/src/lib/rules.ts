import { z } from "zod";
const COMMON = ["password", "12345678", "qwerty", "officecrush", "letmein", "iloveyou", "welcome", "admin123"];
export const passwordSchema = z.string().min(10, "Use at least 10 characters.").max(128, "Use up to 128 characters.")
  .refine((p) => !COMMON.some((c) => p.toLowerCase().startsWith(c) && p.length < c.length + 5), "That password is easy to guess. Try a few unrelated words.")
  .refine((p) => new Set(p).size >= 5, "Use a wider mix of characters.");
