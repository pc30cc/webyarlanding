import { describe, expect, it } from "vitest";
import { createSiteTranslator } from "./site-i18n";
import messages from "./site-translations.en.json";
import turkish from "./site-translations.tr.json";
import arabic from "./site-translations.ar.json";
import {
  biggerPlanInOtherTab,
  FEATURE_LABELS_FA,
  LIMIT_LABELS_FA,
  PRICING_GROUP_LABELS_FA,
  parseDefaultTab,
  parsePricingGroup,
  planCtaState,
  planSortPrice,
  tabFromParam,
  tabToParam,
} from "./plans";

// The pricing table on the English site shows these labels through the translator; a label
// renamed in plans.ts without a matching entry in site-translations.en.json shows in Persian.
describe("pricing labels", () => {
  const translate = createSiteTranslator("en", messages);
  const labels = { ...FEATURE_LABELS_FA, ...LIMIT_LABELS_FA };

  for (const [key, label] of Object.entries(labels)) {
    it(`${key} has an English translation`, () => {
      expect(translate(label)).not.toMatch(/[؀-ۿ]/);
    });
  }
});

describe("pricing tab labels", () => {
  it("are translated for every locale", () => {
    const en = createSiteTranslator("en", messages);
    const tr = createSiteTranslator("tr", turkish);
    const ar = createSiteTranslator("ar", arabic);
    expect(en(PRICING_GROUP_LABELS_FA.human)).toBe("Human support");
    expect(en(PRICING_GROUP_LABELS_FA.human_ai)).toBe("Human + AI");
    expect(tr(PRICING_GROUP_LABELS_FA.human)).toBe("İnsan desteği");
    expect(tr(PRICING_GROUP_LABELS_FA.human_ai)).toBe("İnsan + Yapay Zekâ");
    for (const label of Object.values(PRICING_GROUP_LABELS_FA)) expect(ar(label)).not.toBe(label);
    expect(en("نوع پلن‌ها")).not.toMatch(/[؀-ۿ]/);
    expect(tr("نوع پلن‌ها")).not.toMatch(/[؀-ۿ]/);
  });
});

describe("pricing tab values", () => {
  it("parses groups, the default tab and the ?plans= parameter", () => {
    expect(parsePricingGroup("human_ai")).toBe("human_ai");
    expect(parsePricingGroup(undefined)).toBe("human");
    expect(parsePricingGroup("other")).toBe("human");
    expect(parseDefaultTab("human")).toBe("human");
    expect(parseDefaultTab(undefined)).toBe("human_ai");
    expect(parseDefaultTab("nonsense")).toBe("human_ai");
    expect(tabFromParam("human")).toBe("human");
    expect(tabFromParam("ai")).toBe("human_ai");
    expect(tabFromParam("human_ai")).toBeUndefined();
    expect(tabToParam("human_ai")).toBe("ai");
    expect(tabToParam("human")).toBe("human");
  });
});

describe("logged-in visitor buttons compare plan prices", () => {
  const free = { slug: "free", sortPrice: 0 };
  const human = { slug: "human-pro", sortPrice: 500_000 };
  const cheapAi = { slug: "ai-lite", sortPrice: 300_000 };
  const ai = { slug: "ai-pro", sortPrice: 900_000 };
  const unpriced = { slug: "custom", sortPrice: Infinity };

  it("shows the default button to guests", () => {
    expect(planCtaState(ai, undefined)).toBe("default");
  });

  it("marks the current plan, blocks free or cheaper plans and upgrades to pricier ones across tabs", () => {
    expect(planCtaState(human, human)).toBe("current");
    expect(planCtaState(free, human)).toBe("blocked");
    expect(planCtaState(cheapAi, human)).toBe("blocked");
    expect(planCtaState(ai, human)).toBe("upgrade");
    expect(planCtaState(unpriced, human)).toBe("upgrade");
    expect(planCtaState(human, free)).toBe("upgrade");
    expect(planCtaState(human, ai)).toBe("blocked");
  });
});

describe("plan comparison price does not depend on the page currency", () => {
  const plan = (p: {
    slug: string;
    monthly: number | null;
    yearly?: number | null;
    usdMonthly?: number | null;
    usdYearly?: number | null;
    isFree?: boolean;
  }) => ({
    slug: p.slug,
    sortPrice: planSortPrice({
      isFree: p.isFree ?? false,
      monthly: p.monthly,
      yearly: p.yearly ?? null,
      usdMonthly: p.usdMonthly,
      usdYearly: p.usdYearly,
    }),
  });

  it("uses the toman price first, then yearly / 12, then USD, and Infinity only with no price", () => {
    expect(planSortPrice({ isFree: true, monthly: 100, yearly: null })).toBe(0);
    expect(planSortPrice({ isFree: false, monthly: 990_000, yearly: null, usdMonthly: 20 })).toBe(
      990_000,
    );
    expect(planSortPrice({ isFree: false, monthly: null, yearly: 1_200_000 })).toBe(100_000);
    expect(planSortPrice({ isFree: false, monthly: null, yearly: null, usdMonthly: 49 })).toBe(49);
    expect(planSortPrice({ isFree: false, monthly: null, yearly: null, usdYearly: 120 })).toBe(10);
    expect(planSortPrice({ isFree: false, monthly: null, yearly: null, usdMonthly: null })).toBe(
      Infinity,
    );
  });

  it("on a USD page, a current plan without a USD price still sees pricier plans as upgrades", () => {
    const current = plan({ slug: "b", monthly: 990_000, usdMonthly: null });
    const pricier = plan({ slug: "c", monthly: 1_990_000, usdMonthly: 49 });
    const cheaper = plan({ slug: "a", monthly: 490_000, usdMonthly: 9 });
    expect(planCtaState(pricier, current)).toBe("upgrade");
    expect(planCtaState(cheaper, current)).toBe("blocked");
    expect(planCtaState(current, pricier)).toBe("blocked");
  });
});

describe("biggerPlanInOtherTab", () => {
  const p = (name: string, group: "human" | "human_ai", comparePrice: number) => ({
    name,
    group,
    comparePrice,
  });

  it("names the priciest plan of the other tab only when it beats every human plan", () => {
    const plans = [p("free", "human", 0), p("basic", "human", 10), p("ai", "human_ai", 20)];
    expect(biggerPlanInOtherTab(plans)?.name).toBe("ai");
    expect(biggerPlanInOtherTab([...plans, p("big", "human", 30)])).toBeUndefined();
  });

  it("ignores plans without a price in the shown currency on both sides", () => {
    // A human plan with no price here (contact sales) does not hide the pointer
    expect(
      biggerPlanInOtherTab([
        p("basic", "human", 10),
        p("contact", "human", Infinity),
        p("ai", "human_ai", 20),
      ])?.name,
    ).toBe("ai");
    // A price-less plan of the other tab is never the one named
    expect(
      biggerPlanInOtherTab([
        p("basic", "human", 10),
        p("ai", "human_ai", 20),
        p("contact", "human_ai", Infinity),
      ])?.name,
    ).toBe("ai");
    expect(
      biggerPlanInOtherTab([p("basic", "human", 10), p("contact", "human_ai", Infinity)]),
    ).toBeUndefined();
    // No priced human plan to compare with: no pointer
    expect(
      biggerPlanInOtherTab([p("contact", "human", Infinity), p("ai", "human_ai", 20)]),
    ).toBeUndefined();
  });
});
