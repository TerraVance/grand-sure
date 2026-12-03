import { describe, expect, it } from "vitest";
import { fail, ok } from "@/server/action-result";
import { ValidationError } from "@/server/errors";

describe("action-result", () => {
  it("builds success payloads", () => {
    expect(ok()).toEqual({ ok: true });
    expect(ok("Saved")).toEqual({ ok: true, message: "Saved" });
  });

  it("maps AppError messages", () => {
    expect(fail(new ValidationError("Bad input"))).toEqual({
      ok: false,
      error: "Bad input",
    });
  });
});
