import { describe, expect, it } from "vitest";
import { quoteWhatsAppText, whatsAppHref } from "@/lib/contact";

describe("whatsAppHref", () => {
  it("builds a wa.me link with draft text from a phone number", () => {
    const href = whatsAppHref("+91 83082 71171", "Hello Grand Sure");
    expect(href).toBe(`https://wa.me/918308271171?text=${encodeURIComponent("Hello Grand Sure")}`);
  });

  it("falls back to phone when the WhatsApp value is a short message link", () => {
    const href = whatsAppHref(
      "https://wa.me/message/W3K5YTFTYEVUL1",
      "Name: Asha\nPlease survey our terrace.",
      "+91 83082 71171",
    );
    expect(href).toContain("https://wa.me/918308271171?");
    expect(href).toContain(encodeURIComponent("Name: Asha\nPlease survey our terrace."));
  });

  it("keeps the short link when there is no draft text", () => {
    expect(whatsAppHref("https://wa.me/message/W3K5YTFTYEVUL1", "")).toBe(
      "https://wa.me/message/W3K5YTFTYEVUL1",
    );
  });
});

describe("quoteWhatsAppText", () => {
  it("includes the form fields in the draft", () => {
    const text = quoteWhatsAppText({
      name: "Asha Patil",
      phone: "9876543210",
      email: "asha@example.com",
      city: "Chikhali",
      message: "Please survey our terrace this week.",
    });
    expect(text).toContain("Asha Patil");
    expect(text).toContain("Please survey our terrace this week.");
  });
});
