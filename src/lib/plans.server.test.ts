import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS } from "./settings";

vi.mock("./settings.server", () => ({
  loadSettings: async () => DEFAULT_SETTINGS,
}));

import { loadRemotePlans } from "./plans.server";

afterEach(() => vi.unstubAllGlobals());

describe("plans synced from the app", () => {
  it("shows call limits only for a plan that has calls", async () => {
    const limits = { max_agents: 10, max_call_minutes_per_month: 0, max_concurrent_calls: 0 };
    const plan = (slug: string, entitlements: Record<string, unknown>, own = limits) => ({
      slug,
      name: slug,
      sort_order: 1,
      prices: { IRR: { monthly: 10_000_000, yearly: 100_000_000 } },
      entitlements,
      limits: own,
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({
          plans: [
            plan("pro", { voice_video: false, voice: false, video: false }),
            plan(
              "business",
              { voice_video: true, voice: true, video: true },
              { max_agents: -1, max_call_minutes_per_month: -1, max_concurrent_calls: -1 },
            ),
          ],
        }),
      })),
    );
    const result = await loadRemotePlans();
    const labels = (slug: string) =>
      result?.plans.find((p) => p.slug === slug)?.limits.map((l) => l.label) ?? [];
    expect(labels("pro")).toEqual(["تعداد اپراتور"]);
    expect(labels("business")).toEqual(["تعداد اپراتور", "دقیقه تماس ماهانه", "تماس هم‌زمان"]);
    const row = (label: string) => result?.comparison.rows.find((r) => r.label === label);
    expect(row("دقیقه تماس ماهانه")?.values).toEqual(["—", "نامحدود"]);
    expect(row("تماس هم‌زمان")?.values).toEqual(["—", "نامحدود"]);
  });

  it("drops the call limit rows from the comparison when no plan has calls", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({
          plans: [
            {
              slug: "startup",
              name: "Startup",
              sort_order: 1,
              prices: { IRR: { monthly: 4_000_000, yearly: 40_000_000 } },
              entitlements: { voice_video: false },
              limits: { max_agents: 3, max_call_minutes_per_month: 0, max_concurrent_calls: 0 },
            },
          ],
        }),
      })),
    );
    const result = await loadRemotePlans();
    const labels = result?.comparison.rows.map((r) => r.label) ?? [];
    expect(labels).not.toContain("دقیقه تماس ماهانه");
    expect(labels).not.toContain("تماس هم‌زمان");
  });

  it("shows calls as one item on the card and one row in the comparison, never three", async () => {
    const plan = (slug: string, entitlements: Record<string, unknown>) => ({
      slug,
      name: slug,
      sort_order: 1,
      prices: { IRR: { monthly: 10_000_000, yearly: 100_000_000 } },
      entitlements,
      limits: {},
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({
          plans: [
            plan("both", { voice_video: true, voice: true, video: true }),
            plan("voice-only", { voice_video: true, voice: true, video: false }),
            plan("video-only", { voice_video: true, voice: false, video: true }),
            plan("channels-off", { voice_video: true, voice: false, video: false }),
            plan("no-module", { voice_video: false, voice: true, video: true }),
          ],
        }),
      })),
    );
    const result = await loadRemotePlans();
    const calls = (slug: string) =>
      result?.plans.find((p) => p.slug === slug)?.features.filter((f) => f.includes("تماس")) ?? [];
    expect(calls("both")).toEqual(["تماس صوتی و تصویری"]);
    expect(calls("voice-only")).toEqual(["تماس صوتی"]);
    expect(calls("video-only")).toEqual(["تماس تصویری"]);
    expect(calls("channels-off")).toEqual([]);
    expect(calls("no-module")).toEqual([]);
    const labels = result?.comparison.rows.map((row) => row.label) ?? [];
    expect(labels).not.toContain("تماس صوتی");
    expect(labels).not.toContain("تماس تصویری");
    const callRow = result?.comparison.rows.find((row) => row.label === "تماس صوتی و تصویری");
    expect(callRow?.values).toEqual([true, true, true, false, false]);
  });

  it("lists only real features, converts USD cents and keeps the billing currency", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({
          plans: [
            {
              slug: "pro",
              name: "Pro",
              sort_order: 1,
              default_currency: "irr",
              prices: {
                IRR: { monthly: 15_000_000, yearly: 150_000_000 },
                USD: { monthly: 2900, yearly: 29000 },
              },
              // Keys the app registry treats as no-ops must never be advertised.
              entitlements: {
                sso: true,
                api_access: true,
                email_campaigns: true,
                ai_assistant: true,
                voice_video: true,
                knowledge_base: false,
              },
              limits: { max_agents: 10, data_retention_days: 90, ai_credits_per_month: 5000 },
            },
          ],
        }),
      })),
    );
    const result = await loadRemotePlans();
    const plan = result?.plans[0];
    expect(plan?.monthly).toBe(1_500_000);
    expect(plan?.usdMonthly).toBe(29);
    expect(plan?.usdYearly).toBe(290);
    expect(plan?.defaultCurrency).toBe("IRR");
    expect(plan?.features).toContain("دستیار هوش مصنوعی");
    expect(plan?.features).toContain("تماس صوتی و تصویری");
    // Absent keys use the app's defaults: the chat widget and contacts are on.
    expect(plan?.features).toContain("ابزارک چت سایت");
    expect(plan?.features).toContain("مدیریت مخاطبین");
    // Explicitly off stays off.
    expect(plan?.features).not.toContain("پایگاه دانش");
    for (const label of ["ورود یکپارچه (SSO)", "دسترسی API", "کمپین ایمیلی"])
      expect(plan?.features).not.toContain(label);
    expect(plan?.limits.map((l) => l.label)).toEqual(["تعداد اپراتور"]);
    expect(result?.comparison.rows.some((row) => row.label === "دسترسی API")).toBe(false);
  });

  it("shows storage in megabytes from storage_mb and ignores the old storage_gb", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({
          plans: [
            {
              slug: "free",
              name: "Free",
              sort_order: 0,
              is_free: true,
              limits: { storage_mb: 0, storage_gb: 0 },
            },
            {
              slug: "trial",
              name: "Trial",
              sort_order: 1,
              limits: { storage_mb: 1024, storage_gb: 1 },
            },
            { slug: "max", name: "Max", sort_order: 2, limits: { storage_mb: -1, storage_gb: -1 } },
          ],
        }),
      })),
    );
    const result = await loadRemotePlans();
    const labels = (result?.plans ?? []).flatMap((p) => p.limits.map((l) => l.label));
    expect(labels.every((label) => !label.includes("گیگابایت"))).toBe(true);
    expect(result?.plans[1]?.limits).toEqual([
      { label: "فضای ذخیره‌سازی (مگابایت)", value: "۱٬۰۲۴" },
    ]);
    const row = result?.comparison.rows.find((r) => r.label === "فضای ذخیره‌سازی (مگابایت)");
    expect(row?.values).toEqual(["۰", "۱٬۰۲۴", "نامحدود"]);
  });
});

describe("pricing tabs and the popular badge", () => {
  const respond = (plans: unknown[]) =>
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: true, json: async () => ({ plans }) })),
    );

  it("reads pricing_group and treats a missing or unknown value as human", async () => {
    respond([
      { slug: "a", name: "A", sort_order: 0, pricing_group: "human_ai" },
      { slug: "b", name: "B", sort_order: 1 },
      { slug: "c", name: "C", sort_order: 2, pricing_group: "robots" },
      { slug: "d", name: "D", sort_order: 3, pricing_group: "human" },
    ]);
    const result = await loadRemotePlans();
    expect(result?.plans.map((p) => [p.slug, p.group])).toEqual([
      ["a", "human_ai"],
      ["b", "human"],
      ["c", "human"],
      ["d", "human"],
    ]);
  });

  it("uses is_popular exactly when the API sends it, even on several plans", async () => {
    respond([
      { slug: "h1", name: "H1", sort_order: 0, is_popular: true },
      { slug: "h2", name: "H2", sort_order: 1, is_popular: false },
      { slug: "h3", name: "H3", sort_order: 2 },
      { slug: "a1", name: "A1", sort_order: 3, pricing_group: "human_ai", is_popular: true },
    ]);
    const result = await loadRemotePlans();
    expect(result?.plans.filter((p) => p.popular).map((p) => p.slug)).toEqual(["h1", "a1"]);
  });

  it("marks no plan popular when every is_popular is false", async () => {
    respond(
      [0, 1, 2].map((i) => ({ slug: `p${i}`, name: `P${i}`, sort_order: i, is_popular: false })),
    );
    const result = await loadRemotePlans();
    expect(result?.plans.some((p) => p.popular)).toBe(false);
  });

  it("falls back to the middle plan of each group with three or more plans on older APIs", async () => {
    respond([
      { slug: "h1", name: "H1", sort_order: 0 },
      { slug: "a1", name: "A1", sort_order: 1, pricing_group: "human_ai" },
      { slug: "h2", name: "H2", sort_order: 2 },
      { slug: "a2", name: "A2", sort_order: 3, pricing_group: "human_ai" },
      { slug: "h3", name: "H3", sort_order: 4 },
    ]);
    const result = await loadRemotePlans();
    // human has 3 plans → its second one; human_ai has only 2 → none
    expect(result?.plans.filter((p) => p.popular).map((p) => p.slug)).toEqual(["h2"]);
  });

  it("builds a comparison table for each tab", async () => {
    respond([
      { slug: "h1", name: "H1", sort_order: 0, limits: { max_agents: 1 } },
      {
        slug: "a1",
        name: "A1",
        sort_order: 1,
        pricing_group: "human_ai",
        limits: { max_agents: 5 },
      },
      { slug: "h2", name: "H2", sort_order: 2, limits: { max_agents: 3 } },
    ]);
    const result = await loadRemotePlans();
    expect(result?.comparison.plans).toEqual(["H1", "A1", "H2"]);
    expect(result?.comparisons?.human.plans).toEqual(["H1", "H2"]);
    expect(result?.comparisons?.human.rows[0]?.values).toEqual(["۱", "۳"]);
    expect(result?.comparisons?.human_ai.plans).toEqual(["A1"]);
    expect(result?.comparisons?.human_ai.rows[0]?.values).toEqual(["۵"]);
  });

  it("still returns null when the API fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: false, json: async () => ({}) })),
    );
    expect(await loadRemotePlans()).toBeNull();
  });
});

describe("signup trial days and unlimited operators", () => {
  const respond = (body: Record<string, unknown>) =>
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: true, json: async () => body })),
    );
  const plans = [
    { slug: "s", name: "S", sort_order: 0, limits: { max_agents: 3 } },
    { slug: "b", name: "B", sort_order: 1, pricing_group: "human_ai", limits: { max_agents: -1 } },
    { slug: "n", name: "N", sort_order: 2 },
  ];

  it("passes signup_trial_days through to the page", async () => {
    respond({ plans, signup_trial_days: 21 });
    expect((await loadRemotePlans())?.signupTrialDays).toBe(21);
  });

  it("reads a missing, null, zero, negative or non-number value as no trial", async () => {
    for (const value of [undefined, null, 0, -3, "14", Number.NaN, 0.5]) {
      respond({ plans, signup_trial_days: value });
      const result = await loadRemotePlans();
      expect(result?.plans).toHaveLength(3);
      expect(result?.signupTrialDays, String(value)).toBeNull();
    }
  });

  it("carries the operator limit: a number, null for unlimited, undefined when not sent", async () => {
    respond({ plans });
    const result = await loadRemotePlans();
    expect(result?.plans.map((p) => [p.slug, p.maxOperators])).toEqual([
      ["s", 3],
      ["b", null],
      ["n", undefined],
    ]);
    respond({
      plans: [
        { slug: "str", sort_order: 0, limits: { max_agents: "10" } },
        { slug: "neg", sort_order: 1, limits: { max_agents: "-1" } },
        { slug: "nul", sort_order: 2, limits: { max_agents: null } },
        { slug: "bad", sort_order: 3, limits: { max_agents: "many" } },
        { slug: "empty", sort_order: 4, limits: { max_agents: "" } },
      ],
    });
    expect((await loadRemotePlans())?.plans.map((p) => p.maxOperators)).toEqual([
      10,
      null,
      undefined,
      undefined,
      undefined,
    ]);
  });
});

describe("monthly AI credit", () => {
  const respond = (plans: unknown[]) =>
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: true, json: async () => ({ plans }) })),
    );

  it("reads ai_credit into toman, dollars and conversations", async () => {
    respond([
      {
        slug: "startup-ai",
        name: "Startup AI",
        sort_order: 0,
        pricing_group: "human_ai",
        ai_credit: { irr: 1_500_000, usd: 2.004, conversations: 300 },
        limits: { max_agents: 2, ai_credits_per_month: 1_500_000 },
      },
      {
        slug: "no-rate",
        name: "No rate",
        sort_order: 1,
        pricing_group: "human_ai",
        ai_credit: { irr: 4_500_000, usd: null, conversations: 900 },
      },
      { slug: "human", name: "Human", sort_order: 2, ai_credit: null },
      { slug: "old-api", name: "Old API", sort_order: 3 },
      {
        slug: "zero",
        name: "Zero",
        sort_order: 4,
        ai_credit: { irr: 0, usd: 0, conversations: 0 },
      },
    ]);
    const result = await loadRemotePlans();
    expect(result?.plans.map((p) => [p.slug, p.aiCredit])).toEqual([
      ["startup-ai", { toman: 150_000, usd: 2, conversations: 300 }],
      ["no-rate", { toman: 450_000, usd: null, conversations: 900 }],
      ["human", null],
      ["old-api", null],
      ["zero", null],
    ]);
    // The legacy limit stays hidden: the page builds the row from ai_credit, in its own currency
    expect(result?.plans[0]?.limits.map((l) => l.label)).toEqual(["تعداد اپراتور"]);
    expect(
      result?.comparisons?.human_ai.rows.some((r) => r.label === "اعتبار هوش مصنوعی ماهانه"),
    ).toBe(false);
  });
});
