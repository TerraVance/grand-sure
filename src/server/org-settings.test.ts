import { describe, expect, it } from "vitest";
import { parseTermsText } from "@/server/org-settings";

describe("parseTermsText", () => {
  it("splits lines and drops blanks", () => {
    expect(parseTermsText("One\n\nTwo\r\n  Three  \n")).toEqual(["One", "Two", "Three"]);
  });
});
