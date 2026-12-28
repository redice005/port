import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { createHash, timingSafeEqual } from "node:crypto";

// Trim stray whitespace and ignore case, so mobile keyboards
// (auto-capitalise, trailing space from autocomplete) don't break the code.
function normalize(value: string) {
  return value.trim().toUpperCase();
}

function matches(input: string, expected: string) {
  const a = createHash("sha256").update(normalize(input), "utf8").digest();
  const b = createHash("sha256").update(normalize(expected), "utf8").digest();
  return timingSafeEqual(a, b);
}

export const verifyAdminPassword = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ password: z.string() }).parse(data))
  .handler(async ({ data }) => {
    const expected = process.env["ADMIN_PASSWORD"] ?? "";
    if (!normalize(expected)) return { ok: false as const };
    return { ok: matches(data.password, expected) };
  });
