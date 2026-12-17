import { describe, expect, it } from "vitest";
import { maskEmail } from "@/shared/lib/mask-email";

describe("maskEmail", () => {
  it("оставляет первую букву и домен", () => {
    expect(maskEmail("anna@mail.ru")).toBe("a***@mail.ru");
    expect(maskEmail("a@mail.ru")).toBe("a***@mail.ru");
  });

  it("не ломается на строке без @", () => {
    expect(maskEmail("anna")).toBe("anna");
  });
});
