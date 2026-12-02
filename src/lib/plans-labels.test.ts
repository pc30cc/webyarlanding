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
  const p = (
    name: string,
    group: "human" | "human_ai",
    comparePrice: number,
    maxOperators?: number | null,
  ) => ({ name, group, comparePrice, maxOperators });

  // The lineup of 2026-12-02: the Human tab's own Business has unlimited operators
  const lineup = [
    p("startup", "human", 399_000, 3),
    p("pro", "human", 1_490_000, 10),
    p("business", "human", 3_990_000, null),
    p("startup-ai", "human_ai", 599_000, 3),
    p("pro-ai", "human_ai", 1_990_000, 10),
    p("business-ai", "human_ai", 5_000_000, null),
  ];

  it("is hidden for today's lineup, although the other tab's Business is the priciest", () => {
    expect(biggerPlanInOtherTab(lineup)).toBeUndefined();
    // The same with -1 as unlimited, and in the shown dollar prices
    expect(
      biggerPlanInOtherTab(
        lineup.map((plan) => ({
          ...plan,
          maxOperators: plan.maxOperators === null ? -1 : plan.maxOperators,
        })),
      ),
    ).toBeUndefined();
  });

  it("names the other tab's priciest plan with more operators than every human plan", () => {
    // The Human tab tops out at 10: both unlimited and 20 beat it, the priciest of them is named
    const humanTopsAt10 = [
      p("startup", "human", 10, 3),
      p("pro", "human", 30, 10),
      p("small-ai", "human_ai", 15, 3),
      p("team-ai", "human_ai", 40, 20),
      p("big-ai", "human_ai", 60, null),
    ];
    expect(biggerPlanInOtherTab(humanTopsAt10)?.name).toBe("big-ai");
    // A finite number above the Human tab's top is enough
    expect(
      biggerPlanInOtherTab([p("pro", "human", 30, 10), p("team-ai", "human_ai", 20, 11)])?.name,
    ).toBe("team-ai");
    // Unlimited beats any number, even when cheaper than every human plan
    expect(
      biggerPlanInOtherTab([p("pro", "human", 30, 1000), p("ai", "human_ai", 5, -1)])?.name,
    ).toBe("ai");
    // Among several, the priciest; on a tie the later one in the list
    expect(
      biggerPlanInOtherTab([
        p("pro", "human", 30, 10),
        p("a", "human_ai", 50, 20),
        p("b", "human_ai", 50, null),
        p("c", "human_ai", 45, null),
      ])?.name,
    ).toBe("b");
  });

  it("needs more operators, never just a higher price", () => {
    // Equal is not more
    expect(
      biggerPlanInOtherTab([p("pro", "human", 30, 10), p("pro-ai", "human_ai", 90, 10)]),
    ).toBeUndefined();
    expect(
      biggerPlanInOtherTab([p("biz", "human", 30, null), p("biz-ai", "human_ai", 90, -1)]),
    ).toBeUndefined();
    // Fewer operators but pricier: no pointer
    expect(
      biggerPlanInOtherTab([p("biz", "human", 30, null), p("ai", "human_ai", 90, 50)]),
    ).toBeUndefined();
  });

  it("never decides by slug or name", () => {
    // Named like today's lineup, but the operators say the Human tab tops out at 5
    const renamed = [
      p("business", "human", 3_990_000, 5),
      p("startup-ai", "human_ai", 599_000, 6),
      p("business-ai", "human_ai", 5_000_000, 5),
    ];
    expect(biggerPlanInOtherTab(renamed)?.name).toBe("startup-ai");
  });

  it("stays hidden when an operator limit it needs is unknown", () => {
    // A human plan without a known limit: the other tab cannot be said to have more
    expect(
      biggerPlanInOtherTab([
        p("basic", "human", 10, 3),
        p("x", "human", 20),
        p("ai", "human_ai", 9, null),
      ]),
    ).toBeUndefined();
    // A plan of the other tab without a known limit is never named
    expect(
      biggerPlanInOtherTab([p("basic", "human", 10, 3), p("ai", "human_ai", 90)]),
    ).toBeUndefined();
    expect(
      biggerPlanInOtherTab([
        p("basic", "human", 10, 3),
        p("ai", "human_ai", 20, 5),
        p("unknown", "human_ai", 90),
      ])?.name,
    ).toBe("ai");
    // No human plan at all: nothing to compare with
    expect(biggerPlanInOtherTab([p("ai", "human_ai", 20, null)])).toBeUndefined();
  });

  it("counts every human plan, priced or not, and names only a priced plan of the other tab", () => {
    // A contact-sales human plan with unlimited operators hides the pointer
    expect(
      biggerPlanInOtherTab([
        p("basic", "human", 10, 3),
        p("contact", "human", Infinity, null),
        p("ai", "human_ai", 20, null),
      ]),
    ).toBeUndefined();
    // A price-less plan of the other tab is never the one named
    expect(
      biggerPlanInOtherTab([
        p("basic", "human", 10, 3),
        p("ai", "human_ai", 20, 10),
        p("contact", "human_ai", Infinity, null),
      ])?.name,
    ).toBe("ai");
    expect(
      biggerPlanInOtherTab([p("basic", "human", 10, 3), p("contact", "human_ai", Infinity, null)]),
    ).toBeUndefined();
  });
});
