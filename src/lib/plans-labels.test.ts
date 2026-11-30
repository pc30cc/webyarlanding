import { describe, expect, it } from "vitest";
import { createSiteTranslator } from "./site-i18n";
import messages from "./site-translations.en.json";
import turkish from "./site-translations.tr.json";
import arabic from "./site-translations.ar.json";
import {
  FEATURE_LABELS_FA,
  LIMIT_LABELS_FA,
  PRICING_GROUP_LABELS_FA,
  parseDefaultTab,
  parsePricingGroup,
  planCtaState,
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
  const enterprise = { slug: "enterprise", sortPrice: Infinity };

  it("shows the default button to guests", () => {
    expect(planCtaState(ai, undefined)).toBe("default");
  });

  it("marks the current plan, blocks free or cheaper plans and upgrades to pricier ones across tabs", () => {
    expect(planCtaState(human, human)).toBe("current");
    expect(planCtaState(free, human)).toBe("blocked");
    expect(planCtaState(cheapAi, human)).toBe("blocked");
    expect(planCtaState(ai, human)).toBe("upgrade");
    expect(planCtaState(enterprise, human)).toBe("upgrade");
    expect(planCtaState(human, free)).toBe("upgrade");
    expect(planCtaState(human, ai)).toBe("blocked");
  });
});
