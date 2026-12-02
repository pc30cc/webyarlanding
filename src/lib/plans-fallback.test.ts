import { describe, expect, it } from "vitest";
import { createSiteTranslator } from "./site-i18n";
import english from "./site-translations.en.json";
import turkish from "./site-translations.tr.json";
import arabic from "./site-translations.ar.json";
import { FEATURE_LABELS_FA, NOT_OFFERED_FEATURE_KEYS, planSortPrice } from "./plans";
import { FALLBACK_COMPARISON, FALLBACK_COMPARISONS, FALLBACK_PLANS } from "./plans-fallback";

describe("fallback plans", () => {
  it("are the six public plans in two tabs with the app slugs and prices, and no Free", () => {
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
      ["startup", "human", "استارتاپ", "Startup", 399_000, 3_990_000, 12, 120],
      ["pro", "human", "حرفه‌ای", "Pro", 1_490_000, 14_900_000, 29, 290],
      ["business", "human", "تجاری", "Business", 3_990_000, 39_900_000, 59, 590],
      [
        "startup-ai",
        "human_ai",
        "استارتاپ + هوش مصنوعی",
        "Startup + AI",
        599_000,
        5_990_000,
        19,
        190,
      ],
      ["pro-ai", "human_ai", "حرفه‌ای + هوش مصنوعی", "Pro + AI", 1_990_000, 19_900_000, 39, 390],
      [
        "business-ai",
        "human_ai",
        "تجاری + هوش مصنوعی",
        "Business + AI",
        5_000_000,
        50_000_000,
        79,
        790,
      ],
    ]);
    expect(FALLBACK_PLANS.filter((p) => p.popular).map((p) => p.slug)).toEqual(["pro", "pro-ai"]);
    expect(FALLBACK_PLANS.some((p) => p.isFree)).toBe(false);
    // Operators: 3, 10, unlimited in both tabs; one domain everywhere
    expect(FALLBACK_PLANS.map((p) => p.maxOperators)).toEqual([3, 10, null, 3, 10, null]);
    const limit = (label: string) =>
      FALLBACK_PLANS.map((p) => p.limits.find((l) => l.label === label)?.value);
    expect(limit("تعداد اپراتور")).toEqual(["۳", "۱۰", "نامحدود", "۳", "۱۰", "نامحدود"]);
    expect(limit("تعداد دامنه")).toEqual(Array(6).fill("۱"));
    // ترتیب قیمت در هر تب برای دکمه‌های «ارتقاء» / «در دسترس نیست»
    for (const group of ["human", "human_ai"] as const) {
      const prices = FALLBACK_PLANS.filter((p) => p.group === group).map(planSortPrice);
      expect([...prices].sort((a, b) => a - b)).toEqual(prices);
    }
    expect(FALLBACK_COMPARISON.plans).toEqual(FALLBACK_PLANS.map((p) => p.name));
    for (const row of FALLBACK_COMPARISON.rows) expect(row.values).toHaveLength(6);
    for (const group of ["human", "human_ai"] as const) {
      const names = FALLBACK_PLANS.filter((p) => p.group === group).map((p) => p.name);
      expect(FALLBACK_COMPARISONS[group].plans).toEqual(names);
      for (const row of FALLBACK_COMPARISONS[group].rows) expect(row.values).toHaveLength(3);
    }
  });

  it("add the AI agent and the knowledge-base builder only to the Human + AI plans", () => {
    const ai = [FEATURE_LABELS_FA["ai_assistant"], FEATURE_LABELS_FA["ai_kb_builder"]];
    for (const plan of FALLBACK_PLANS) {
      for (const label of ai) {
        expect(plan.features.includes(label as string), `${plan.slug} ${label}`).toBe(
          plan.group === "human_ai",
        );
      }
    }
    expect(FALLBACK_PLANS.find((p) => p.slug === "business-ai")?.features.slice(0, 3)).toEqual([
      "همه امکانات پلن تجاری",
      ...ai,
    ]);
    // The Human tab's table has no AI rows; the Human + AI tab's has them for every plan
    const row = (group: "human" | "human_ai", label: string | undefined) =>
      FALLBACK_COMPARISONS[group].rows.find((r) => r.label === label)?.values;
    for (const label of ai) {
      expect(row("human", label)).toBeUndefined();
      expect(row("human_ai", label)).toEqual([true, true, true]);
    }
    // Business without AI keeps the call center, SEO and the store connectors
    const business = FALLBACK_PLANS.find((p) => p.slug === "business")?.features ?? [];
    for (const key of ["call_center", "seo", "commerce"])
      expect(business).toContain(FEATURE_LABELS_FA[key]);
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
    expect(FALLBACK_PLANS.map((p) => tr(p.name))).toEqual([
      "Girişim",
      "Profesyonel",
      "İşletme",
      "Girişim + Yapay Zekâ",
      "Profesyonel + Yapay Zekâ",
      "İşletme + Yapay Zekâ",
    ]);
    const en = createSiteTranslator("en", english);
    expect(FALLBACK_COMPARISON.plans.map((name) => en(name))).toEqual([
      "Startup",
      "Pro",
      "Business",
      "Startup + AI",
      "Pro + AI",
      "Business + AI",
    ]);
  });
});
