import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, mergeSettings, type SiteSettings } from "./settings";

const withPlans = (plans: Record<string, unknown>) =>
  mergeSettings({ plans } as unknown as Partial<SiteSettings>);

describe("plans.defaultTab setting", () => {
  it("defaults to human + AI", () => {
    expect(DEFAULT_SETTINGS.plans.defaultTab).toBe("human_ai");
    expect(mergeSettings(null).plans.defaultTab).toBe("human_ai");
    // Settings saved before the option existed keep their other plan fields
    const old = withPlans({ enabled: false, apiUrl: "https://x.test/api/plans" });
    expect(old.plans.defaultTab).toBe("human_ai");
    expect(old.plans.enabled).toBe(false);
  });

  it("keeps a valid choice and replaces anything else with human_ai", () => {
    expect(withPlans({ defaultTab: "human" }).plans.defaultTab).toBe("human");
    expect(withPlans({ defaultTab: "human_ai" }).plans.defaultTab).toBe("human_ai");
    expect(withPlans({ defaultTab: "ai" }).plans.defaultTab).toBe("human_ai");
    expect(withPlans({ defaultTab: 3 }).plans.defaultTab).toBe("human_ai");
  });
});
