import { i18nFromMatches, localizeStructuredData } from "@/lib/site-i18n";
import { useSiteI18n, useSiteTranslation, useLocalizeHref } from "@/components/site/SiteLanguage";
import { LOCALE_INFO, type Locale } from "@/lib/locales";
import { useRef, useState, type KeyboardEvent } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { motion } from "framer-motion";
import {
  Check,
  CheckCircle2,
  Zap,
  Star,
  Crown,
  Rocket,
  ChevronLeft,
  Sparkles,
  Users,
} from "lucide-react";
import { fetchSettings } from "@/lib/settings.functions";
import { fetchPublicPlans } from "@/lib/plans.functions";
import { getVisitorForeign } from "@/lib/visitor-geo.functions";
import {
  AI_CREDIT_LABEL_FA,
  LIMIT_LABELS_FA,
  PRICING_GROUPS,
  PRICING_GROUP_LABELS_FA,
  biggerPlanInOtherTab,
  comparisonForGroup,
  parseDefaultTab,
  parsePricingGroup,
  parseSignupTrialDays,
  planCtaState,
  planShownMonthlyPrice,
  planSortPrice,
  tabFromParam,
  tabToParam,
  type PlanAiCredit,
  type PlansComparison,
  type PlansTabParam,
  type PricingGroup,
  type PublicPlan,
} from "@/lib/plans";
import { FALLBACK_COMPARISON, FALLBACK_PLANS } from "@/lib/plans-fallback";
import { useCurrentPlanSlug } from "@/lib/useCurrentPlan";
import { getPublicSeoPage } from "@/lib/seo.functions";
import { buildPageMeta, buildBreadcrumbJsonLd, localizedUrl, safeJsonLdHtml } from "@/lib/seo-meta";
import { SiteLayout } from "@/components/site/SiteLayout";
import { StaggerChildren, childVariant } from "@/components/site/animations";

export const Route = createFileRoute("/pricing")({
  // ?plans=human یا ?plans=ai تب صفحه را انتخاب می‌کند؛ اختیاری تا لینک‌های /pricing تغییری نخواهند
  validateSearch: (search: Record<string, unknown>): { plans?: PlansTabParam } => {
    const value = search["plans"];
    return value === "human" || value === "ai" ? { plans: value } : {};
  },
  loader: async ({ context }) => {
    const [settings, seoOverride, remotePlans] = await Promise.all([
      fetchSettings(),
      getPublicSeoPage({ data: { path: "/pricing", locale: context.urlLocale } }),
      fetchPublicPlans(),
    ]);
    // قیمت دلاری برای بازدیدکننده خارج از ایران (فقط وقتی گزینه‌اش روشن است؛ در غیر این
    // صورت داده‌های صفحه دقیقاً مثل قبل است)
    if (settings.plans?.usdForForeignVisitors === true && (await getVisitorForeign()))
      return { settings, seoOverride, remotePlans, visitorUsd: true as const };
    return { settings, seoOverride, remotePlans };
  },
  head: ({ loaderData, matches, match }) => {
    if (!loaderData) return {};
    return buildPageMeta({
      i18n: i18nFromMatches(matches, match, loaderData),
      settings: loaderData.settings,
      path: "/pricing",
      override: loaderData.seoOverride,
      fallbackTitle: "امکانات و قیمت | وب‌یار",
      fallbackDescription: "پلن مناسب کسب‌وکار خود را از میان پلن‌های وب‌یار انتخاب کنید.",
    });
  },
  component: PricingPage,
});

interface DisplayPlan {
  slug: string;
  icon: typeof Zap;
  name: string;
  desc: string;
  price: string;
  unit: string;
  cta: string;
  /**
   * پلن بدون قیمت در ارز نمایش صفحه (نه ماهانه و نه سالانه): دکمه «تماس با فروش» و /contact.
   * فقط نبود قیمت این را تعیین می‌کند، هرگز اسلاگ پلن.
   */
  contactSales: boolean;
  note?: string | undefined;
  /** قیمت ماهانه برای داده ساختاریافته (Offer) */
  offer?: { price: number; currency: "IRR" | "USD" } | undefined;
  popular?: boolean;
  limits: { label: string; value: string }[];
  features: string[];
  /** تب پلن (فقط پلن‌های همگام‌شده با اپ؛ پلن‌های پیش‌فرض سایت تب ندارند) */
  group?: PricingGroup | undefined;
  /**
   * قیمت ماهانه برای مقایسه با پلن فعلی کاربر (ارتقاء / در دسترس نیست): رایگان ۰ و قیمت
   * اعلام‌نشده (تماس بگیرید) بی‌نهایت.
   */
  sortPrice: number;
  /**
   * قیمت ماهانه به ارزی که صفحه نشان می‌دهد، برای راهنمای «تیم بزرگ‌تر» بین دو تب: رایگان ۰ و
   * بدون قیمت در آن ارز (تماس بگیرید) بی‌نهایت.
   */
  comparePrice: number;
  /** تعداد اپراتور نامحدود */
  unlimitedOperators?: boolean | undefined;
}

const PLAN_ICONS = [Zap, Star, Crown];

// وقتی videoCall.enabled یا aiMarketing.enabled خاموش است، هر آیتم امکانات/محدودیت یا ردیف
// مقایسه‌ای که به همان موضوع اشاره دارد حذف می‌شود — چه از پلن‌های استاتیک این فایل بیاید، چه از
// پلن‌های همگام‌شده با اپ (mapRemotePlans)، تا هیچ اشاره‌ای در صفحه باقی نماند.
const CALL_KEYWORDS = [
  "تماس تصویری",
  "تماس ویدیویی",
  "ویدیویی",
  "تماس صوتی",
  "مرکز تماس",
  "صف تماس",
  "اشتراک‌گذاری صفحه",
  "ضبط تماس",
];
const AI_KEYWORDS = ["هوش مصنوعی", "دستیار هوشمند", "ایجنت"];
function mentionsCall(text: string): boolean {
  return CALL_KEYWORDS.some((k) => text.includes(k));
}
function mentionsAi(text: string): boolean {
  return AI_KEYWORDS.some((k) => text.includes(k));
}
function stripMentions(plans: DisplayPlan[], opts: { call: boolean; ai: boolean }): DisplayPlan[] {
  const keep = (text: string) =>
    (opts.call || !mentionsCall(text)) && (opts.ai || !mentionsAi(text));
  return plans.map((p) => ({
    ...p,
    features: p.features.filter(keep),
    limits: p.limits.filter((l) => keep(l.label)),
  }));
}

const faNumber = new Intl.NumberFormat("fa-IR");

/**
 * قیمت دلاری به شکل $29 یا $24.17 با جداکننده‌های زبان صفحه (ترکی: $24,17). بدون Intl تا
 * خروجی سرور و مرورگر (با داده‌های ICU متفاوت) همیشه یکی باشد.
 */
function formatUsd(amount: number, locale: Locale): string {
  const { groupSeparator, decimalSeparator } = LOCALE_INFO[locale];
  const [whole = "0", cents] = (Math.round(amount * 100) / 100).toFixed(2).split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, groupSeparator);
  return `$${grouped}${cents && cents !== "00" ? decimalSeparator + cents : ""}`;
}

/**
 * مقدار ردیف «اعتبار هوش مصنوعی ماهانه» به ارز صفحه: «۱۵۰٬۰۰۰ تومان (حدود ۳۰۰ گفتگو)» یا
 * «$2 (حدود ۹۰۰ گفتگو)» که مترجم برای زبان‌های دیگر برمی‌گرداند. دلار از ۱ به بالا به دلار کامل و
 * کمتر از آن با دو رقم اعشار گرد می‌شود. پلن بدون اعتبار، یا صفحه دلاری بدون مبلغ دلاری
 * (اپلیکیشن نرخ را نخواند): undefined یعنی ردیفی نیست.
 */
function aiCreditValue(
  credit: PlanAiCredit | null | undefined,
  usd: boolean,
  locale: Locale,
): string | undefined {
  if (!credit) return undefined;
  let amount: string;
  if (usd) {
    if (credit.usd === null || !(credit.usd > 0)) return undefined;
    const dollars = credit.usd >= 1 ? Math.round(credit.usd) : Math.round(credit.usd * 100) / 100;
    // مثل قیمت کارت‌ها: صفحه فارسی (بازدیدکننده خارجی) با ارقام لاتین
    amount = formatUsd(dollars, LOCALE_INFO[locale].currency === "USD" ? locale : "en");
  } else {
    if (!(credit.toman > 0)) return undefined;
    amount = `${faNumber.format(credit.toman)} تومان`;
  }
  return credit.conversations && credit.conversations > 0
    ? `${amount} (حدود ${faNumber.format(credit.conversations)} گفتگو)`
    : amount;
}

/**
 * ردیف اعتبار هوش مصنوعی بعد از ردیف «تعداد اپراتور» (تا در سه ردیف اول کارت دیده شود)، وگرنه
 * پیش از اولین ردیف امکانات (ردیف بله/خیر) یا در انتها.
 */
function insertAiCreditRow<T extends { label: string; values?: (string | boolean)[] }>(
  rows: T[],
  row: T,
): T[] {
  const operators = rows.findIndex((r) => r.label === LIMIT_LABELS_FA["max_agents"]);
  const firstFeature = rows.findIndex((r) => r.values?.some((v) => typeof v === "boolean"));
  const at = operators >= 0 ? operators + 1 : firstFeature >= 0 ? firstFeature : rows.length;
  return [...rows.slice(0, at), row, ...rows.slice(at)];
}

/**
 * ردیف «اعتبار هوش مصنوعی ماهانه» در جدول مقایسه یک تب، اگر حداقل یکی از پلن‌هایش (به ترتیب
 * ستون‌ها) در ارز صفحه اعتبار دارد؛ پلن بدون اعتبار «—».
 */
function withAiCreditRow(
  table: PlansComparison,
  plans: PublicPlan[],
  usd: boolean,
  locale: Locale,
): PlansComparison {
  if (table.plans.length !== plans.length) return table;
  if (table.rows.some((r) => r.label === AI_CREDIT_LABEL_FA)) return table;
  const values = plans.map((plan) => aiCreditValue(plan.aiCredit, usd, locale));
  if (values.every((v) => v === undefined)) return table;
  return {
    ...table,
    rows: insertAiCreditRow(table.rows, {
      label: AI_CREDIT_LABEL_FA,
      values: values.map((v) => v ?? "—"),
    }),
  };
}

/**
 * تبدیل پلن‌های همگام‌شده اپلیکیشن به مدل نمایش صفحه قیمت‌گذاری. سایت فارسی قیمت تومانی
 * و بقیه زبان‌ها قیمت دلاری همان پلن‌ها را از API اپلیکیشن نشان می‌دهند.
 */
function mapRemotePlans(
  remote: PublicPlan[],
  period: "monthly" | "yearly",
  locale: Locale,
  usd: boolean,
): DisplayPlan[] {
  const english = locale === "en";
  // قیمت دلاری در صفحه فارسی (بازدیدکننده خارج از ایران) با ارقام و جداکننده لاتین
  const usdLocale: Locale = LOCALE_INFO[locale].currency === "USD" ? locale : "en";
  // آیکن کارت بر اساس جایگاه پلن در تب خودش
  const positions: Record<PricingGroup, number> = { human: 0, human_ai: 0 };
  return remote.map((plan) => {
    const group = parsePricingGroup(plan.group);
    const index = positions[group]++;
    const monthlyPrice = usd ? plan.usdMonthly : plan.monthly;
    const yearlyPrice = usd ? plan.usdYearly : plan.yearly;
    // null یعنی قیمت اعلام نشده (تماس بگیرید)؛ نباید به ۰ (رایگان) تبدیل شود.
    const yearlyTotal = yearlyPrice;
    const amount = period === "yearly" ? yearlyTotal : monthlyPrice;
    const perMonth =
      period === "yearly" && amount
        ? usd
          ? Math.round((amount / 12) * 100) / 100
          : Math.round(amount / 12)
        : amount;
    const isFree = plan.isFree || perMonth === 0;
    // نه قیمت ماهانه و نه سالانه در ارز صفحه: پلن «تماس با فروش» است
    const contactSales = !isFree && !monthlyPrice && !yearlyPrice;
    const format = (value: number) => (usd ? formatUsd(value, usdLocale) : faNumber.format(value));
    const aiCredit = aiCreditValue(plan.aiCredit, usd, locale);
    return {
      note:
        period === "yearly" && !isFree && yearlyTotal
          ? usd
            ? `مجموع سالانه ${format(yearlyTotal)}`
            : `مجموع سالانه ${format(yearlyTotal)} تومان`
          : undefined,
      slug: plan.slug,
      icon: PLAN_ICONS[Math.min(index, PLAN_ICONS.length - 1)] ?? Star,
      name: english && plan.nameEn ? plan.nameEn : plan.name,
      desc: english && plan.descriptionEn ? plan.descriptionEn : plan.description,
      price: isFree ? "رایگان" : perMonth ? format(perMonth) : "تماس بگیرید",
      unit:
        isFree || !perMonth
          ? ""
          : usd
            ? period === "yearly"
              ? "در ماه، پرداخت سالانه"
              : "در ماه"
            : period === "yearly"
              ? "تومان / ماه، سالانه"
              : "تومان / ماه",
      offer: isFree
        ? { price: 0, currency: usd ? "USD" : "IRR" }
        : perMonth
          ? usd
            ? { price: perMonth, currency: "USD" }
            : { price: perMonth * 10, currency: "IRR" }
          : undefined,
      // هر پلن قیمت‌دار همان دکمه بقیه را دارد؛ «تماس با فروش» (و /contact در renderPlans) فقط
      // برای پلنی است که در ارز صفحه قیمت ندارد، هرگز به خاطر اسلاگش.
      cta: isFree ? "شروع کنید" : contactSales ? "تماس با فروش" : "شروع رایگان",
      contactSales,
      popular: plan.popular,
      limits: aiCredit
        ? insertAiCreditRow(plan.limits, { label: AI_CREDIT_LABEL_FA, value: aiCredit })
        : plan.limits,
      features: plan.features,
      group,
      // مقایسه با پلن فعلی کاربر با قیمت اصلی پلن، نه ارز نمایش صفحه
      sortPrice: isFree ? 0 : planSortPrice(plan),
      comparePrice: planShownMonthlyPrice(plan, usd ? "USD" : "IRR"),
      unlimitedOperators: plan.unlimitedOperators === true,
    };
  });
}

/** آیکن کارت پلن‌های پیش‌فرض: رایگان، استارتاپ، حرفه‌ای، تجاری */
const FALLBACK_ICONS = [Zap, Rocket, Star, Crown];

/**
 * پلن‌های پیش‌فرض سایت وقتی API پلن‌ها در دسترس نیست (FALLBACK_PLANS) با همان قواعد نمایش
 * پلن‌های همگام‌شده: قیمت تومانی در سایت فارسی و قیمت دلاری در بقیه زبان‌ها. بدون تب.
 */
function fallbackPlans(period: "monthly" | "yearly", locale: Locale, usd: boolean): DisplayPlan[] {
  return mapRemotePlans(FALLBACK_PLANS, period, locale, usd).map((plan, i) => ({
    ...plan,
    icon: FALLBACK_ICONS[i] ?? Star,
    group: undefined,
  }));
}

/**
 * چیدمان کارت‌ها به اندازه‌ی تعداد پلن‌های همان فهرست (هر تب ممکن است ۱، ۲ یا ۴ پلن داشته باشد):
 * ۱ و ۲ کارت وسط‌چین با عرض محدود، نه در ستون‌های اول یک شبکه‌ی سه‌ستونه با خانه‌ی خالی.
 * کلاس‌ها کامل نوشته شده‌اند تا Tailwind آن‌ها را بسازد.
 */
const PLAN_GRID_CLASSES: Record<number, string> = {
  1: "mx-auto max-w-sm",
  2: "mx-auto max-w-3xl sm:grid-cols-2",
  4: "sm:grid-cols-2 lg:grid-cols-4",
};
function planGridClass(count: number): string {
  return `mb-16 grid grid-cols-1 gap-5 ${PLAN_GRID_CLASSES[count] ?? "sm:grid-cols-3"}`;
}

function filterComparison(
  comparison: PlansComparison,
  opts: { call: boolean; ai: boolean },
): PlansComparison {
  return {
    ...comparison,
    rows: comparison.rows.filter(
      (r) => (opts.call || !mentionsCall(r.label)) && (opts.ai || !mentionsAi(r.label)),
    ),
  };
}

const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
function toAsciiNumber(input: string): string | null {
  const cleaned = input
    .split("")
    .map((ch) => {
      const idx = PERSIAN_DIGITS.indexOf(ch);
      return idx >= 0 ? String(idx) : ch;
    })
    .join("")
    .replace(/[^\d]/g, "");
  return cleaned || null;
}

function pricingIntro(callEnabled: boolean, aiEnabled: boolean, english = false): string {
  if (english)
    return (
      (callEnabled ? "From live chat and video calls to " : "From live chat to ") +
      (aiEnabled
        ? "an AI assistant, CRM, automation and reporting. "
        : "CRM, automation and reporting. ") +
      "Choose the right plan from Webyar’s complete feature set."
    );
  const start = callEnabled ? "از چت زنده و تماس تصویری تا" : "از چت زنده تا";
  const mid = aiEnabled
    ? " دستیار هوش مصنوعی، CRM، اتوماسیون و گزارش‌گیری"
    : " CRM، اتوماسیون و گزارش‌گیری";
  return `${start}${mid}. پلن مناسب کسب‌وکار خود را از میان امکانات کامل وب‌یار انتخاب کنید.`;
}

function ComparisonCell({ value }: { value: string | boolean }) {
  const translateText = useSiteTranslation();

  if (typeof value === "boolean") {
    return value ? (
      <Check className="mx-auto h-4 w-4 text-success" />
    ) : (
      <span className="text-muted-foreground">-</span>
    );
  }
  return <span>{translateText(value)}</span>;
}

function PricingPage() {
  const translateText = useSiteTranslation();
  const localizeHref = useLocalizeHref();

  const loaderData = Route.useLoaderData();
  const search = Route.useSearch();
  const { settings, remotePlans } = loaderData;
  const i18n = useSiteI18n();
  const [period, setPeriod] = useState<"monthly" | "yearly">("monthly");
  // نمایش همه امکانات برای همه پلن‌ها به‌صورت هم‌زمان تا ارتفاع کارت‌ها هماهنگ بماند
  const [expanded, setExpanded] = useState(false);
  // تب اولیه: ?plans= آدرس، وگرنه تب پیش‌فرض تنظیمات. پلن فعلی کاربر تب را عوض نمی‌کند.
  const [tab, setTab] = useState<PricingGroup>(
    () => tabFromParam(search.plans) ?? parseDefaultTab(settings.plans?.defaultTab),
  );
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const currentSlug = useCurrentPlanSlug(settings.plans?.apiUrl || "");
  const showYearly = settings.plans?.showYearly === true;
  const activePeriod = showYearly ? period : "monthly";
  const callEnabled = settings.videoCall.enabled;
  const aiEnabled = settings.aiMarketing.enabled;
  const usd =
    LOCALE_INFO[i18n.locale].currency === "USD" ||
    ("visitorUsd" in loaderData && loaderData.visitorUsd === true);
  const mentions = { call: callEnabled, ai: aiEnabled };
  const remoteAll = remotePlans
    ? stripMentions(mapRemotePlans(remotePlans.plans, activePeriod, i18n.locale, usd), mentions)
    : [];
  // پلن‌های پیش‌فرض سایت فقط وقتی اپ هیچ پلنی نفرستاده؛ نمایش هوش مصنوعی خاموش: تب «انسان +
  // هوش مصنوعی» و پلن‌هایش کاملاً پنهان می‌شوند (حتی اگر فهرست خالی شود، قیمت ساختگی نشان نمی‌دهیم)
  const fromApp = remoteAll.length > 0;
  const plans = fromApp
    ? remoteAll.filter((p) => aiEnabled || p.group !== "human_ai")
    : stripMentions(fallbackPlans(activePeriod, i18n.locale, usd), mentions);
  // پلن‌های پیش‌فرض سایت تب ندارند؛ تب‌ها فقط وقتی هر دو گروه حداقل یک پلن دارند
  const groups = fromApp ? PRICING_GROUPS.filter((g) => plans.some((p) => p.group === g)) : [];
  const tabbed = groups.length === PRICING_GROUPS.length;
  // پلن فعلی کاربر حتی اگر در تب پنهان باشد، برای مقایسه قیمت پیدا می‌شود
  const currentPlan = currentSlug
    ? (fromApp ? remoteAll : plans).find((p) => p.slug === currentSlug)
    : undefined;
  // جدول هر تب فقط ستون‌های همان تب (داده‌ی قدیمی بدون comparisons از جدول کلی برش می‌خورد)
  const groupComparison = (group: PricingGroup): PlansComparison =>
    comparisonForGroup(remotePlans as NonNullable<typeof remotePlans>, group);
  // ردیف اعتبار هوش مصنوعی پلن‌های همان تب (به ارز صفحه) به جدول همگام‌شده‌ی آن افزوده می‌شود
  const withGroupAiCredit = (table: PlansComparison, group: PricingGroup): PlansComparison =>
    withAiCreditRow(
      table,
      (remotePlans?.plans ?? []).filter((p) => parsePricingGroup(p.group) === group),
      usd,
      i18n.locale,
    );
  // بدون تب: یک جدول مثل قبل (جدول همگام‌شده، یا اگر خالی باشد جدول پیش‌فرض سایت با نام
  // کارت‌ها به زبان صفحه)
  const singleComparison = fromApp && groups[0] ? groupComparison(groups[0]) : undefined;
  const fallbackComparison: PlansComparison = fromApp
    ? FALLBACK_COMPARISON
    : { ...FALLBACK_COMPARISON, plans: plans.map((p) => p.name) };
  const comparison: PlansComparison =
    fromApp && !groups[0]
      ? { plans: [], rows: [] }
      : filterComparison(
          singleComparison?.rows.length && groups[0]
            ? withGroupAiCredit(singleComparison, groups[0])
            : fallbackComparison,
          mentions,
        );
  const pricingUrl = localizedUrl(settings, i18n.locale, "/pricing");
  // بنر آزمایش رایگان فقط وقتی اپلیکیشن برای ثبت‌نام تازه روز آزمایش گزارش می‌کند (هرگز عدد ثابت)
  const trialDays = plans.length > 0 ? parseSignupTrialDays(remotePlans?.signupTrialDays) : null;
  // راهنمای «تیم بزرگ‌تر» در تب انسانی: گران‌ترین پلن تب دیگر که از همه پلن‌های این تب گران‌تر است
  const biggerPlan = tabbed ? biggerPlanInOtherTab(plans) : undefined;
  const tablistRef = useRef<HTMLDivElement | null>(null);

  const selectTab = (group: PricingGroup) => {
    setTab(group);
    // آدرس بدون ناوبری و پرش اسکرول به‌روز می‌شود؛ بقیه پارامترها حفظ می‌شوند
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("plans", tabToParam(group));
      // History.prototype عمداً: روتر window.history.replaceState را می‌پوشاند و با آن مسیر
      // (و داده‌هایش) دوباره بارگذاری می‌شد
      History.prototype.replaceState.call(window.history, window.history.state, "", url.toString());
    } catch {
      // مرورگر قدیمی یا محیط بدون history — فقط تب عوض می‌شود
    }
  };

  // دکمه «دیدن پلن»: دقیقاً مثل کلیک روی تب «انسان + هوش مصنوعی» (همان state و ?plans=ai)، سپس
  // فوکوس روی همان تب و اسکرول تا تب‌ها و پلن‌های آن دیده شوند؛ بدون بارگذاری دوباره صفحه
  const showAiTab = () => {
    selectTab("human_ai");
    tabRefs.current[groups.indexOf("human_ai")]?.focus({ preventScroll: true });
    let reduceMotion = false;
    try {
      reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch {
      // بدون matchMedia اسکرول بی‌انیمیشن
      reduceMotion = true;
    }
    tablistRef.current?.scrollIntoView?.({
      behavior: reduceMotion ? "auto" : "smooth",
      block: "start",
    });
  };

  const onTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const index = groups.indexOf(tab);
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    const next = rtl ? "ArrowLeft" : "ArrowRight";
    const previous = rtl ? "ArrowRight" : "ArrowLeft";
    let target: number;
    if (event.key === next) target = (index + 1) % groups.length;
    else if (event.key === previous) target = (index - 1 + groups.length) % groups.length;
    else if (event.key === "Home") target = 0;
    else if (event.key === "End") target = groups.length - 1;
    else return;
    event.preventDefault();
    const group = groups[target];
    if (!group) return;
    selectTab(group);
    tabRefs.current[target]?.focus();
  };

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: settings.brand.name,
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      url: pricingUrl,
      offers: plans
        .map((plan) => {
          // قیمت‌ها به تومان نمایش داده می‌شوند ولی تومان کد ارز استاندارد ندارد؛ برای
          // داده ساختاریافته به ریال (×۱۰) تبدیل می‌شود تا موتور جستجو قیمت درست را ببیند.
          // زبان‌های دیگر قیمت دلاری دارند.
          const fallback = plan.price === "رایگان" ? "0" : toAsciiNumber(plan.price);
          const offer =
            plan.offer ??
            (fallback && !usd
              ? { price: Number(fallback) * 10, currency: "IRR" as const }
              : undefined);
          if (!offer) return null;
          return {
            "@type": "Offer",
            name: plan.name,
            price: String(offer.price),
            priceCurrency: offer.currency,
            url: pricingUrl,
          };
        })
        .filter(Boolean),
    },
    buildBreadcrumbJsonLd(i18n, settings, [
      { name: "خانه", path: "/" },
      { name: "قیمت‌گذاری", path: "/pricing" },
    ]),
  ];

  // کارت‌ها همیشه به اندازه‌ی تعداد پلن‌ها چیده می‌شوند (چهار پلن: یک ردیف چهارتایی از lg)
  const renderPlans = (list: DisplayPlan[]) => (
    <StaggerChildren className={planGridClass(list.length)}>
      {list.map((plan) => {
        const state = planCtaState(plan, currentPlan);
        const isCurrent = state === "current";
        const isUpgrade = state === "upgrade";
        // پلن‌های ارزان‌تر و پلن رایگان برای کاربر واردشده قابل انتخاب نیستند
        const isBlocked = state === "blocked";
        const ctaLabel = isCurrent
          ? "پلن فعلی شما"
          : isBlocked
            ? "در دسترس نیست"
            : isUpgrade && !plan.contactSales
              ? "ارتقاء پلن"
              : plan.cta;
        const hiddenCount =
          Math.max(0, plan.features.length - 5) + Math.max(0, plan.limits.length - 3);

        return (
          <motion.div
            key={plan.slug}
            variants={childVariant}
            className={`relative flex flex-col rounded-2xl border bg-card p-6 shadow-card transition-transform hover:scale-[1.02] ${plan.popular ? "border-primary ring-2 ring-primary/10" : "border-border"}`}
          >
            {plan.popular && (
              <div className="absolute -top-3 inset-x-0 mx-auto w-fit rounded-full bg-brand px-4 py-1 text-xs font-bold text-primary-foreground">
                {translateText("پیشنهادی")}
              </div>
            )}
            <div className="mb-5 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary/50">
                <plan.icon className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h3 className="text-base font-bold text-foreground">{translateText(plan.name)}</h3>
                <p className="text-[11px] text-muted-foreground">{translateText(plan.desc)}</p>
              </div>
            </div>
            <div className="mb-5 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
              <span className="text-2xl font-black text-foreground">
                {translateText(plan.price)}
              </span>
              {plan.unit && (
                <span className="text-xs text-muted-foreground">{translateText(plan.unit)}</span>
              )}
            </div>
            {plan.note && (
              <p className="-mt-3 mb-5 text-[11px] text-muted-foreground">
                {translateText(plan.note)}
              </p>
            )}
            {plan.limits.length > 0 && (
              <div className="mb-5 rounded-xl border border-border/60 bg-secondary/30 p-3">
                <p className="mb-2 text-[11px] font-bold text-foreground">
                  {translateText("محدودیت‌ها و سقف‌ها")}
                </p>
                <ul className="space-y-1.5">
                  {(expanded ? plan.limits : plan.limits.slice(0, 3)).map((l) => (
                    <li
                      key={l.label}
                      className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground"
                    >
                      <span>{translateText(l.label)}</span>
                      <span className="text-end font-bold text-foreground">
                        {translateText(l.value)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <p className="mb-2 text-[11px] font-bold text-foreground">{translateText("امکانات")}</p>
            <ul className="mb-3 space-y-2">
              {(expanded ? plan.features : plan.features.slice(0, 5)).map((f) => (
                <li key={f} className="flex items-center gap-2 text-xs text-muted-foreground">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-success" />
                  {translateText(f)}
                </li>
              ))}
            </ul>
            <div className="mb-6 grow">
              {hiddenCount > 0 && (
                <button
                  type="button"
                  onClick={() => setExpanded((v) => !v)}
                  className="text-xs font-bold text-primary hover:underline"
                >
                  {translateText(expanded ? "نمایش کمتر" : "مشاهده همه امکانات")}
                </button>
              )}
            </div>
            {isCurrent ? (
              <div className="flex w-full items-center justify-center gap-1 rounded-xl border border-success/40 bg-success/10 px-4 py-2.5 text-sm font-bold text-success">
                <CheckCircle2 className="h-3.5 w-3.5" /> {translateText(ctaLabel)}
              </div>
            ) : isBlocked ? (
              <button
                type="button"
                disabled
                aria-disabled="true"
                className="flex w-full cursor-not-allowed items-center justify-center gap-1 rounded-xl border border-border bg-secondary/40 px-4 py-2.5 text-sm font-bold text-muted-foreground opacity-70"
              >
                {translateText(ctaLabel)}
              </button>
            ) : (
              <a
                href={localizeHref(
                  plan.contactSales
                    ? "/contact"
                    : isUpgrade
                      ? settings.auth.panelUrl || settings.auth.signupUrl || "/contact"
                      : settings.auth.signupUrl || "/contact",
                )}
                className={`flex w-full items-center justify-center gap-1 rounded-xl px-4 py-2.5 text-sm font-bold transition-colors ${
                  isUpgrade || (plan.popular && !currentPlan)
                    ? "bg-brand text-primary-foreground"
                    : "border border-border text-foreground hover:bg-secondary"
                }`}
              >
                {translateText(ctaLabel)} <ChevronLeft className="h-3.5 w-3.5" />
              </a>
            )}
          </motion.div>
        );
      })}
    </StaggerChildren>
  );

  const signupHref = localizeHref(settings.auth.signupUrl || "/contact");

  const renderTrialBanner = () =>
    trialDays ? (
      <section
        aria-labelledby="pricing-trial-title"
        className="mx-auto mb-10 flex max-w-4xl flex-col items-center gap-4 rounded-2xl border border-primary bg-card p-5 text-center shadow-card ring-2 ring-primary/10 sm:flex-row sm:p-6 sm:text-start"
      >
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand">
          <Sparkles className="h-5 w-5 text-primary-foreground" aria-hidden="true" />
        </div>
        <div className="min-w-0 grow">
          <h2
            id="pricing-trial-title"
            className="text-base font-extrabold text-foreground sm:text-lg"
          >
            {translateText(`${faNumber.format(trialDays)} روز آزمایش رایگان با همهٔ امکانات`)}
          </h2>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            {translateText("بلافاصله بعد از ثبت‌نام، بدون پرداخت")}
          </p>
        </div>
        <a
          href={signupHref}
          className="flex w-full shrink-0 items-center justify-center gap-1 rounded-xl bg-brand px-5 py-2.5 text-sm font-bold text-primary-foreground sm:w-auto"
        >
          {translateText("شروع آزمایش رایگان")}
          <ChevronLeft className="h-3.5 w-3.5 ltr:rotate-180" aria-hidden="true" />
        </a>
      </section>
    ) : null;

  const renderBiggerTeam = () =>
    biggerPlan ? (
      <div className="mx-auto -mt-8 mb-16 flex max-w-3xl flex-col items-center gap-3 rounded-2xl border border-border bg-secondary/30 p-4 text-center sm:flex-row sm:text-start">
        <Users className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
        <p className="min-w-0 grow text-sm text-foreground">
          {translateText(
            biggerPlan.unlimitedOperators
              ? `تیم بزرگ‌تری دارید؟ پلن «${biggerPlan.name}» با اپراتور نامحدود در تب «${PRICING_GROUP_LABELS_FA.human_ai}» است.`
              : `تیم بزرگ‌تری دارید؟ پلن «${biggerPlan.name}» در تب «${PRICING_GROUP_LABELS_FA.human_ai}» است.`,
          )}
        </p>
        <button
          type="button"
          onClick={showAiTab}
          aria-controls="pricing-panel-human_ai"
          className="flex shrink-0 items-center justify-center gap-1 rounded-xl border border-border bg-card px-4 py-2 text-sm font-bold text-foreground transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {translateText("دیدن پلن")}
          <ChevronLeft className="h-3.5 w-3.5 ltr:rotate-180" aria-hidden="true" />
        </button>
      </div>
    ) : null;

  const renderComparison = (table: PlansComparison) =>
    table.rows.length === 0 || table.plans.length === 0 ? null : (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
      >
        <h2 className="mb-6 text-center text-xl font-bold text-foreground">
          {translateText("مقایسه امکانات")}
        </h2>
        <div className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="border-b border-border bg-secondary/30">
                <th className="px-5 py-3 text-start text-xs font-semibold text-foreground">
                  {translateText("امکانات")}
                </th>
                {table.plans.map((name) => (
                  <th
                    key={name}
                    className="px-5 py-3 text-center text-xs font-semibold text-foreground"
                  >
                    {translateText(name)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((row) => (
                <tr key={row.label} className="border-b border-border/50 last:border-0">
                  <td className="px-5 py-3 text-muted-foreground">{translateText(row.label)}</td>
                  {row.values.map((value, i) => (
                    <td key={i} className="px-5 py-3 text-center text-foreground">
                      <ComparisonCell value={value} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </motion.div>
    );

  return (
    <SiteLayout settings={settings}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={safeJsonLdHtml(localizeStructuredData(i18n, jsonLd))}
      />
      <div className="container-page max-w-7xl py-16 sm:py-24">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-10 text-center"
        >
          <h1 className="mb-4 text-3xl font-extrabold text-foreground sm:text-5xl">
            {translateText("امکانات و قیمت‌گذاری")}
          </h1>
          <p className="mx-auto max-w-2xl text-base leading-[1.9] text-muted-foreground">
            {translateText(pricingIntro(callEnabled, aiEnabled, i18n.locale === "en"))}
          </p>
        </motion.div>

        {showYearly && (
          <div className={`${tabbed ? "mb-6" : "mb-14"} flex justify-center`}>
            <div className="inline-flex rounded-full bg-card p-1.5 shadow-card">
              {(["monthly", "yearly"] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPeriod(p)}
                  className={`flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold transition-colors ${
                    period === p
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {translateText(p === "monthly" ? "ماهانه" : "سالانه")}
                  {p === "yearly" && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs ${
                        period === "yearly"
                          ? "bg-primary-foreground/20"
                          : "bg-success/15 text-success"
                      }`}
                    >
                      {translateText("۲ ماه رایگان")}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}

        {tabbed ? (
          <>
            <div ref={tablistRef} className="mb-14 flex scroll-mt-28 justify-center">
              <div
                role="tablist"
                aria-label={translateText("نوع پلن‌ها")}
                className="inline-flex max-w-full rounded-2xl border border-border bg-card p-1.5 shadow-card"
              >
                {groups.map((group, index) => {
                  const selected = group === tab;
                  return (
                    <button
                      key={group}
                      ref={(el) => {
                        tabRefs.current[index] = el;
                      }}
                      type="button"
                      role="tab"
                      id={`pricing-tab-${group}`}
                      aria-selected={selected}
                      aria-controls={`pricing-panel-${group}`}
                      tabIndex={selected ? 0 : -1}
                      onClick={() => selectTab(group)}
                      onKeyDown={onTabKeyDown}
                      className={`rounded-xl px-4 py-2.5 text-center text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card sm:px-6 ${
                        selected
                          ? "bg-primary text-primary-foreground"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {translateText(PRICING_GROUP_LABELS_FA[group])}
                    </button>
                  );
                })}
              </div>
            </div>
            {/* هر دو پنل در HTML سرور هستند (سئو)؛ پنل غیرفعال فقط hidden است */}
            {groups.map((group) => {
              const table = groupComparison(group);
              return (
                <div
                  key={group}
                  role="tabpanel"
                  id={`pricing-panel-${group}`}
                  aria-labelledby={`pricing-tab-${group}`}
                  hidden={group !== tab}
                  tabIndex={0}
                  className="rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {group === "human_ai" && renderTrialBanner()}
                  {renderPlans(plans.filter((p) => p.group === group))}
                  {group === "human" && renderBiggerTeam()}
                  {table.rows.length
                    ? renderComparison(filterComparison(withGroupAiCredit(table, group), mentions))
                    : null}
                </div>
              );
            })}
          </>
        ) : (
          <>
            {renderTrialBanner()}
            {renderPlans(plans)}
            {renderComparison(comparison)}
          </>
        )}
      </div>
    </SiteLayout>
  );
}
