import { describe, expect, it } from "vitest";
import { createSiteTranslator } from "./site-i18n";
import english from "./site-translations.en.json";
import turkish from "./site-translations.tr.json";
import arabic from "./site-translations.ar.json";
import { FEATURE_LABELS_FA, NOT_OFFERED_FEATURE_KEYS, planSortPrice } from "./plans";
import { FALLBACK_COMPARISON, FALLBACK_COMPARISONS, FALLBACK_PLANS } from "./plans-fallback";

describe("fallback plans", () => {
  it("are the three public plans in one list with the app slugs and prices", () => {
    expect(
      FALLBACK_PLANS.map((p) => [
        p.slug,
        p.group,
        p.name,
        p.nameEn,
        p.monthly,
        p.yearly,
        p.usdMonthly,
        p.usdYearly,
      ]),
    ).toEqual([
      ["free", "human", "رایگان", "Free", 0, 0, 0, 0],
      ["startup-ai", "human", "رشد", "Growth", 590_000, 5_900_000, 19, 190],
      ["pro-ai", "human", "حرفه‌ای", "Pro", 1_490_000, 14_900_000, 39, 390],
    ]);
    expect(FALLBACK_PLANS.filter((p) => p.popular).map((p) => p.slug)).toEqual(["pro-ai"]);
    expect(FALLBACK_PLANS.filter((p) => p.isFree).map((p) => p.slug)).toEqual(["free"]);
    expect(FALLBACK_PLANS.map((p) => p.maxOperators)).toEqual([2, 5, 15]);
    const limit = (label: string) =>
      FALLBACK_PLANS.map((p) => p.limits.find((l) => l.label === label)?.value);
    expect(limit("تعداد اپراتور")).toEqual(["۲", "۵", "۱۵"]);
    expect(limit("گفتگوی ماهانه")).toEqual(["۱٬۰۰۰", "۵٬۰۰۰", "نامحدود"]);
    expect(limit("تعداد دامنه")).toEqual(["۱", "۱", "۵"]);
    // ترتیب قیمت برای دکمه‌های «ارتقاء» / «در دسترس نیست»
    const prices = FALLBACK_PLANS.map(planSortPrice);
    expect([...prices].sort((a, b) => a - b)).toEqual(prices);
    for (const table of [FALLBACK_COMPARISON, FALLBACK_COMPARISONS.human]) {
      expect(table.plans).toEqual(FALLBACK_PLANS.map((p) => p.name));
      for (const row of table.rows) expect(row.values).toHaveLength(3);
    }
    expect(FALLBACK_COMPARISONS.human_ai.plans).toEqual([]);
  });

  it("keep AI off Free, and WhatsApp, Instagram, calls and the store in Pro only", () => {
    const row = (key: string) =>
      FALLBACK_COMPARISON.rows.find((r) => r.label === FEATURE_LABELS_FA[key])?.values;
    for (const key of ["ai_assistant", "widget_powered_by_toggle"])
      expect(row(key), key).toEqual([false, true, true]);
    for (const key of ["telegram", "bale"]) expect(row(key), key).toEqual([true, true, true]);
    for (const key of [
      "ai_kb_builder",
      "whatsapp",
      "instagram",
      "voice_video",
      "call_center",
      "commerce",
      "seo",
    ])
      expect(row(key), key).toEqual([false, false, true]);
    expect(FALLBACK_PLANS.map((p) => p.features[0])).toEqual([
      FEATURE_LABELS_FA["chat"],
      "همه امکانات پلن رایگان",
      "همه امکانات پلن رشد",
    ]);
  });

  it("only advertise features the app offers", () => {
    const notOffered = [...NOT_OFFERED_FEATURE_KEYS].map((key) => FEATURE_LABELS_FA[key]);
    const offered = new Set(Object.values(FEATURE_LABELS_FA));
    for (const plan of FALLBACK_PLANS) {
      for (const feature of plan.features) {
        expect(notOffered).not.toContain(feature);
        if (!feature.startsWith("همه امکانات پلن "))
          expect(offered.has(feature), feature).toBe(true);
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
    expect(FALLBACK_PLANS.map((p) => tr(p.name))).toEqual(["Ücretsiz", "Büyüme", "Profesyonel"]);
    const en = createSiteTranslator("en", english);
    expect(FALLBACK_COMPARISON.plans.map((name) => en(name))).toEqual(["Free", "Growth", "Pro"]);
  });
});
