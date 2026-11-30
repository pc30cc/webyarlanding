import { describe, expect, it } from "vitest";
import { createSiteTranslator } from "./site-i18n";
import english from "./site-translations.en.json";
import turkish from "./site-translations.tr.json";
import arabic from "./site-translations.ar.json";
import { FEATURE_LABELS_FA, NOT_OFFERED_FEATURE_KEYS, planSortPrice } from "./plans";
import { FALLBACK_COMPARISON, FALLBACK_PLANS } from "./plans-fallback";

describe("fallback plans", () => {
  it("are the four public plans in order with the app slugs and prices", () => {
    expect(
      FALLBACK_PLANS.map((p) => [p.slug, p.name, p.nameEn, p.monthly, p.yearly, p.usdMonthly]),
    ).toEqual([
      ["free", "رایگان", "Free", 0, 0, 0],
      ["pro", "استارتاپ", "Startup", 399_000, 3_990_000, 29],
      ["professional", "حرفه‌ای", "Pro", 1_490_000, 14_900_000, 59],
      ["enterprise", "تجاری", "Business", 5_000_000, 50_000_000, 99],
    ]);
    expect(FALLBACK_PLANS.map((p) => p.usdYearly)).toEqual([0, 290, 590, 990]);
    expect(FALLBACK_PLANS.filter((p) => p.popular).map((p) => p.slug)).toEqual(["professional"]);
    expect(FALLBACK_PLANS.map((p) => p.isFree)).toEqual([true, false, false, false]);
    // ترتیب قیمت برای دکمه‌های «ارتقاء» / «در دسترس نیست»
    const prices = FALLBACK_PLANS.map(planSortPrice);
    expect([...prices].sort((a, b) => a - b)).toEqual(prices);
    expect(FALLBACK_COMPARISON.plans).toEqual(FALLBACK_PLANS.map((p) => p.name));
    for (const row of FALLBACK_COMPARISON.rows) expect(row.values).toHaveLength(4);
  });

  it("only advertise features the app offers", () => {
    const notOffered = [...NOT_OFFERED_FEATURE_KEYS].map((key) => FEATURE_LABELS_FA[key]);
    const offered = new Set(Object.values(FEATURE_LABELS_FA));
    for (const plan of FALLBACK_PLANS) {
      for (const feature of plan.features) {
        expect(notOffered).not.toContain(feature);
        if (feature !== "همه امکانات پلن حرفه‌ای") expect(offered.has(feature), feature).toBe(true);
      }
    }
    for (const row of FALLBACK_COMPARISON.rows) expect(notOffered).not.toContain(row.label);
  });

  it("are translated for every locale", () => {
    const texts = [
      ...FALLBACK_PLANS.flatMap((p) => [
        p.name,
        p.description,
        ...p.features,
        ...p.limits.flatMap((l) => [l.label, l.value]),
      ]),
      ...FALLBACK_COMPARISON.rows.map((r) => r.label),
    ].filter((text) => /[؀-ۿ]/.test(text));
    for (const [locale, messages] of [
      ["en", english],
      ["tr", turkish],
      ["ar", arabic],
    ] as const) {
      const translate = createSiteTranslator(locale, messages);
      for (const text of texts) {
        if (locale === "ar") expect(translate(text), text).not.toBe(text);
        else expect(translate(text), text).not.toMatch(/[؀-ۿ]/);
      }
    }
    const tr = createSiteTranslator("tr", turkish);
    expect(FALLBACK_PLANS.map((p) => tr(p.name))).toEqual([
      "Ücretsiz",
      "Girişim",
      "Profesyonel",
      "İşletme",
    ]);
    const en = createSiteTranslator("en", english);
    expect(FALLBACK_COMPARISON.plans.map((name) => en(name))).toEqual([
      "Free",
      "Startup",
      "Pro",
      "Business",
    ]);
  });
});
