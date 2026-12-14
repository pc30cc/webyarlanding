import {
  CALL_CHANNEL_KEYS,
  CALL_LIMIT_KEYS,
  COMPARISON_FEATURE_KEYS,
  COMPARISON_LIMIT_KEYS,
  FEATURE_LABELS_FA,
  HIDDEN_LIMIT_KEYS,
  LIMIT_LABELS_FA,
  NOT_OFFERED_FEATURE_KEYS,
  PRICING_GROUPS,
  parseAiCredit,
  parsePricingGroup,
  parseSignupTrialDays,
  planCallLabel,
  planHasFeature,
  type PlansComparison,
  type PricingGroup,
  type PublicPlan,
  type RemotePlans,
} from "./plans";
import { loadSettings } from "./settings.server";

interface RemotePlan {
  slug?: string;
  name?: string;
  description?: string;
  prices?: Record<string, { monthly?: number; yearly?: number }>;
  entitlements?: Record<string, unknown>;
  limits?: Record<string, unknown>;
  is_free?: boolean;
  sort_order?: number;
  localized?: Record<string, { name?: string; description?: string }>;
  default_currency?: string;
  /** تب صفحه قیمت‌گذاری: human یا human_ai (غایب = human) */
  pricing_group?: string;
  /** برچسب «پیشنهادی» که سوپرادمین روی کارت پلن در اپلیکیشن می‌گذارد */
  is_popular?: boolean;
  /** اعتبار هوش مصنوعی ماهانه: { irr, usd, conversations } یا null (پلن بدون اعتبار) */
  ai_credit?: unknown;
}

/** مبلغ ذخیره‌شده در اپلیکیشن ریال است؛ نمایش سایت تومان است */
function rialToToman(value: unknown): number | null {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n / 10);
}

/** قیمت‌های غیرریالی در اپلیکیشن به واحد خرد (سنت) ذخیره می‌شوند: 2900 یعنی ۲۹ دلار */
function usdAmount(value: unknown): number | null {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n) / 100;
}

function limitText(value: unknown): string {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return "—";
  if (n < 0) return "نامحدود";
  return new Intl.NumberFormat("fa-IR").format(n);
}

function normalize(remote: RemotePlan, index: number): PublicPlan {
  const fa = remote.localized?.["fa"];
  const entitlements = remote.entitlements ?? {};
  const limits = remote.limits ?? {};
  const irr = remote.prices?.["IRR"] ?? {};
  const usd = remote.prices?.["USD"] ?? {};

  // voice و video زیر ردیف تماس (voice_video) می‌آیند: یک ردیف، نه سه (planCallLabel).
  const features = Object.keys(FEATURE_LABELS_FA).flatMap((key) => {
    if (CALL_CHANNEL_KEYS.has(key)) return [];
    if (key === "voice_video") {
      const label = planCallLabel(entitlements);
      return label ? [label] : [];
    }
    return planHasFeature(entitlements, key) ? [FEATURE_LABELS_FA[key] as string] : [];
  });

  const hasCalls = planCallLabel(entitlements) !== null;
  const limitRows = Object.keys(LIMIT_LABELS_FA)
    .filter(
      (key) => !HIDDEN_LIMIT_KEYS.has(key) && limits[key] !== undefined && limits[key] !== null,
    )
    // سقف تماس فقط برای پلنی که تماس دارد (CALL_LIMIT_KEYS).
    .filter((key) => hasCalls || !CALL_LIMIT_KEYS.has(key))
    .map((key) => ({
      label: LIMIT_LABELS_FA[key] as string,
      value: limitText(limits[key]),
    }));

  return {
    slug: remote.slug || `plan-${index}`,
    name: fa?.name?.trim() || remote.name || "پلن",
    nameEn: remote.localized?.["en"]?.name?.trim() || remote.name?.trim(),
    descriptionEn: remote.localized?.["en"]?.description?.trim() || remote.description?.trim(),
    description: fa?.description?.trim() || remote.description || "",
    isFree: remote.is_free === true,
    monthly: remote.is_free ? 0 : rialToToman(irr.monthly),
    yearly: remote.is_free ? 0 : rialToToman(irr.yearly),
    usdMonthly: remote.is_free ? 0 : usdAmount(usd.monthly),
    usdYearly: remote.is_free ? 0 : usdAmount(usd.yearly),
    defaultCurrency: remote.default_currency?.trim().toUpperCase() || undefined,
    features,
    limits: limitRows,
    // در loadRemotePlans از is_popular یا (API قدیمی) پلن میانی هر تب تعیین می‌شود
    popular: false,
    group: parsePricingGroup(remote.pricing_group),
    maxOperators: operatorLimit(limits["max_agents"]),
    // ردیف «اعتبار هوش مصنوعی ماهانه» از این فیلد است، نه از سقف پنهان ai_credits_per_month
    aiCredit: parseAiCredit(remote.ai_credit),
  };
}

/**
 * سقف اپراتور (limits.max_agents): عدد نامنفی همان سقف (به عدد صحیح)، منفی نامحدود (null، مثل
 * limitText) و غایب یا نامعتبر undefined (نامعلوم).
 */
function operatorLimit(value: unknown): number | null | undefined {
  if (typeof value === "string" && value.trim() === "") return undefined;
  const n = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  if (!Number.isFinite(n)) return undefined;
  return n < 0 ? null : Math.floor(n);
}

/** کلیدهای مرتب‌شده: ابتدا کلیدهای مهم، سپس بقیه کلیدهای شناخته‌شده */
function orderedKeys(priority: string[], all: string[]): string[] {
  return [...priority.filter((k) => all.includes(k)), ...all.filter((k) => !priority.includes(k))];
}

function buildComparison(remotes: RemotePlan[], plans: PublicPlan[]): PlansComparison {
  const rows: PlansComparison["rows"] = [];

  const limitKeys = orderedKeys(COMPARISON_LIMIT_KEYS, Object.keys(LIMIT_LABELS_FA));
  for (const key of limitKeys) {
    if (HIDDEN_LIMIT_KEYS.has(key)) continue;
    if (!remotes.some((r) => r.limits?.[key] !== undefined && r.limits?.[key] !== null)) continue;
    // سقف تماس پلنی که تماس ندارد «—» است؛ اگر هیچ پلنی تماس ندارد، ردیف نشان داده نمی‌شود.
    const callLimit = CALL_LIMIT_KEYS.has(key);
    const hasCalls = remotes.map((r) => planCallLabel(r.entitlements ?? {}) !== null);
    if (callLimit && !hasCalls.some(Boolean)) continue;
    rows.push({
      label: LIMIT_LABELS_FA[key] as string,
      values: remotes.map((r, i) => (callLimit && !hasCalls[i] ? "—" : limitText(r.limits?.[key]))),
    });
  }

  const featureKeys = orderedKeys(COMPARISON_FEATURE_KEYS, Object.keys(FEATURE_LABELS_FA));
  for (const key of featureKeys) {
    if (NOT_OFFERED_FEATURE_KEYS.has(key) || CALL_CHANNEL_KEYS.has(key)) continue;
    if (!remotes.some((r) => r.entitlements?.[key] !== undefined)) continue;
    rows.push({
      label: FEATURE_LABELS_FA[key] as string,
      values: remotes.map((r) =>
        key === "voice_video"
          ? planCallLabel(r.entitlements ?? {}) !== null
          : planHasFeature(r.entitlements ?? {}, key),
      ),
    });
  }
  return { plans: plans.map((p) => p.name), rows };
}

/**
 * برچسب «پیشنهادی»: اگر API روی حداقل یک پلن is_popular بولی بفرستد، دقیقاً همان (چند پلن هم
 * می‌توانند پیشنهادی باشند)؛ وگرنه (API قدیمی) پلن میانی هر تبی که حداقل ۳ پلن دارد.
 */
function applyPopular(remotes: RemotePlan[], plans: PublicPlan[]): void {
  if (remotes.some((r) => typeof r.is_popular === "boolean")) {
    plans.forEach((plan, i) => {
      plan.popular = remotes[i]?.is_popular === true;
    });
    return;
  }
  for (const group of PRICING_GROUPS) {
    const members = plans.filter((p) => p.group === group);
    if (members.length >= 3) (members[1] as PublicPlan).popular = true;
  }
}

/** جدول مقایسه جداگانه برای پلن‌های هر تب */
function buildGroupComparisons(
  remotes: RemotePlan[],
  plans: PublicPlan[],
): Record<PricingGroup, PlansComparison> {
  const result = {} as Record<PricingGroup, PlansComparison>;
  for (const group of PRICING_GROUPS) {
    const indexes = plans.flatMap((p, i) => (p.group === group ? [i] : []));
    result[group] = buildComparison(
      indexes.map((i) => remotes[i] as RemotePlan),
      indexes.map((i) => plans[i] as PublicPlan),
    );
  }
  return result;
}

/** خواندن پلن‌ها از API اپلیکیشن — در صورت خطا null تا سایت پلن‌های پیش‌فرض را نشان دهد */
export async function loadRemotePlans(): Promise<RemotePlans | null> {
  try {
    const settings = await loadSettings();
    if (!settings.plans?.enabled) return null;
    const url = (settings.plans.apiUrl || "").trim();
    if (!url) return null;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(url, {
      headers: { accept: "application/json" },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return null;

    const body = (await res.json()) as { plans?: RemotePlan[]; signup_trial_days?: unknown };
    const remotes = (body.plans ?? []).filter((p) => p && (p.slug || p.name));
    if (remotes.length === 0) return null;
    remotes.sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));

    const plans = remotes.map((r, i) => normalize(r, i));
    applyPopular(remotes, plans);
    return {
      plans,
      comparison: buildComparison(remotes, plans),
      comparisons: buildGroupComparisons(remotes, plans),
      // روزهای آزمایش رایگان ثبت‌نام تازه؛ غایب، نامعتبر یا ۰ = بدون بنر آزمایش رایگان
      signupTrialDays: parseSignupTrialDays(body.signup_trial_days),
    };
  } catch (error) {
    console.error("loadRemotePlans failed:", error);
    return null;
  }
}
