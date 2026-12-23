import { describe, expect, it } from "vitest";
import { cardFeatures, cardLimits, comparisonSections } from "./pricing-display";

describe("pricing card display", () => {
  it("lists only what a plan adds when it holds everything the previous plan has", () => {
    const free = { name: "رایگان", features: ["گفتگوی زنده", "تلگرام"] };
    expect(cardFeatures(["گفتگوی زنده", "تلگرام", "دستیار هوش مصنوعی"], free)).toEqual({
      includes: "همه امکانات پلن رایگان",
      features: ["دستیار هوش مصنوعی"],
    });
  });

  it("never claims the previous plan's features when one of them is missing", () => {
    const free = { name: "رایگان", features: ["گفتگوی زنده", "تلگرام"] };
    const card = cardFeatures(["گفتگوی زنده", "دستیار هوش مصنوعی"], free);
    expect(card.includes).toBeNull();
    expect(card.features).toHaveLength(2);
  });

  it("shows storage in gigabytes and keeps other limits as they are", () => {
    expect(
      cardLimits([
        { label: "فضای ذخیره‌سازی (مگابایت)", value: "۲۰٬۴۸۰" },
        { label: "تعداد اپراتور", value: "۱۵" },
      ]),
    ).toEqual([
      { label: "تعداد اپراتور", value: "۱۵" },
      { label: "فضای فایل", value: "۲۰ گیگابایت" },
    ]);
  });

  it("drops rows no plan has and keeps unknown rows", () => {
    const sections = comparisonSections({
      plans: ["a", "b"],
      rows: [
        { label: "تلگرام", values: [false, false] },
        { label: "بله", values: [true, false] },
        { label: "چیز تازه", values: [false, true] },
      ],
    });
    expect(sections.map((s) => [s.title, s.rows.map((r) => r.label)])).toEqual([
      ["گفتگو و کانال‌ها", ["بله"]],
      ["سایر", ["چیز تازه"]],
    ]);
  });
});
