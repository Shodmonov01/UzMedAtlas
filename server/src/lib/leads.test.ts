import { describe, expect, it } from "vitest";
import { normalizePhone, normalizeTelegramUsername, splitTelegramLine, withTelegramLine } from "./leads";

describe("Patient Telegram contact", () => {
  it("accepts the usual ways people type a username", () => {
    expect(normalizeTelegramUsername("@aziz_karimov")).toBe("aziz_karimov");
    expect(normalizeTelegramUsername(" aziz_karimov ")).toBe("aziz_karimov");
    expect(normalizeTelegramUsername("https://t.me/aziz_karimov")).toBe("aziz_karimov");
    expect(normalizeTelegramUsername("t.me/aziz_karimov")).toBe("aziz_karimov");
    expect(normalizeTelegramUsername("")).toBe("");
    expect(normalizeTelegramUsername(null)).toBe("");
  });

  it("rejects what cannot be a username or a number", () => {
    expect(normalizeTelegramUsername("+998901234567")).toBeNull();
    expect(normalizeTelegramUsername("@ab")).toBeNull();
    expect(normalizeTelegramUsername("aziz karimov")).toBeNull();
    expect(normalizeTelegramUsername("@1aziz")).toBeNull();
    expect(normalizePhone("+998 90 123-45-67")).toBe("+998901234567");
    expect(normalizePhone("90 123 45 67")).toBeNull();
  });

  it("keeps the username and the Telegram number as the last line of the request and reads them back", () => {
    const both = withTelegramLine("MRT kerak", { username: "aziz_karimov", phone: "+998935551122" });
    expect(both).toBe("MRT kerak\n\nTelegram: @aziz_karimov, +998935551122");
    expect(splitTelegramLine(both)).toEqual({ text: "MRT kerak", username: "aziz_karimov", phone: "+998935551122" });

    const numberOnly = withTelegramLine("MRT kerak", { username: null, phone: "+998935551122" });
    expect(splitTelegramLine(numberOnly)).toEqual({ text: "MRT kerak", username: null, phone: "+998935551122" });
    expect(splitTelegramLine(withTelegramLine(null, { username: "aziz_karimov", phone: null }))).toEqual({ text: null, username: "aziz_karimov", phone: null });

    expect(withTelegramLine("MRT kerak", { username: null, phone: null })).toBe("MRT kerak");
    const prose = "Telegram: @someone was mentioned here";
    expect(splitTelegramLine(prose)).toEqual({ text: prose, username: null, phone: null });
  });
});
