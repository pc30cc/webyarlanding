import {
  FEATURE_LABELS_FA,
  LIMIT_LABELS_FA,
  NOT_OFFERED_FEATURE_KEYS,
  type PlansComparison,
  type PublicPlan,
} from "./plans";

/**
 * پلن‌های پیش‌فرض سایت، فقط وقتی API پلن‌های اپلیکیشن در دسترس نیست. همان چهار پلن عمومی اپ
 * (ترتیب، نام، قیمت و سقف‌های کلیدی) تا صفحه قیمت‌گذاری در نبود API چیز متفاوتی نشان ندهد.
 * اسلاگ‌ها همان اسلاگ‌های اپ‌اند (free، startup، pro، business از ۲۰۲۶-۱۱-۳۰). هیچ رفتاری (دکمه،
 * مقصد، آیکن یا نشان) به اسلاگ بسته نیست.
 * قیمت سالانه ۱۰ برابر ماهانه است. امکانات فقط با کلیدهای FEATURE_LABELS_FA نوشته می‌شوند تا
 * برچسب‌ها با پلن‌های همگام‌شده یکی باشد و قابلیتی که اپ ندارد (NOT_OFFERED_FEATURE_KEYS)
 * تبلیغ نشود.
 */
interface FallbackPlanSpec {
  slug: string;
  name: string;
  nameEn: string;
  description: string;
  descriptionEn: string;
  /** قیمت ماهانه به تومان (۰ = رایگان) */
  monthly: number;
  /** قیمت ماهانه به دلار (۰ = رایگان) */
  usdMonthly: number;
  popular: boolean;
  /** سقف‌ها با کلیدهای LIMIT_LABELS_FA؛ ۱- یعنی نامحدود */
  limits: Partial<Record<(typeof LIMIT_ORDER)[number], number>>;
  /** متن خلاصه پیش از امکانات (مثلاً «همه امکانات پلن حرفه‌ای») */
  includes?: string;
  /** کلیدهای امکانات به ترتیب نمایش در کارت */
  features: string[];
}

const LIMIT_ORDER = [
  "max_agents",
  "max_conversations",
  "max_contacts",
  "max_widget_domains",
  "storage_mb",
] as const;

const BASE_FEATURES = ["chat", "chat_widget", "contacts", "visitor_tracking", "knowledge_base"];

const PRO_FEATURES = [
  "voice_video",
  "ai_assistant",
  "telegram",
  "whatsapp",
  "instagram",
  "inbox_team_chat",
  "contact_import",
  "contact_export",
  "web_analytics",
  ...BASE_FEATURES,
];

const BUSINESS_FEATURES = ["call_center", "call_recording", "seo", "brand_radar", "commerce"];

const SPECS: FallbackPlanSpec[] = [
  {
    slug: "free",
    name: "رایگان",
    nameEn: "Free",
    description: "برای شروع و آزمایش وب‌یار",
    descriptionEn: "For getting started and trying Webyar",
    monthly: 0,
    usdMonthly: 0,
    popular: false,
    limits: { max_agents: 1, max_conversations: 10, max_contacts: 20, max_widget_domains: 1 },
    features: BASE_FEATURES,
  },
  {
    slug: "startup",
    name: "استارتاپ",
    nameEn: "Startup",
    description: "برای کسب‌وکارهای نوپا",
    descriptionEn: "For new businesses",
    monthly: 399_000,
    usdMonthly: 29,
    popular: false,
    limits: { max_agents: 1, max_conversations: 1_000, max_contacts: 500, max_widget_domains: 1 },
    features: BASE_FEATURES,
  },
  {
    slug: "pro",
    name: "حرفه‌ای",
    nameEn: "Pro",
    description: "برای تیم‌های در حال رشد",
    descriptionEn: "For growing teams",
    monthly: 1_490_000,
    usdMonthly: 59,
    popular: true,
    limits: {
      max_agents: 5,
      max_conversations: 5_000,
      max_contacts: 5_000,
      max_widget_domains: 2,
      storage_mb: 5_120,
    },
    features: PRO_FEATURES,
  },
  {
    slug: "business",
    name: "تجاری",
    nameEn: "Business",
    description: "برای کسب‌وکارهای بزرگ",
    descriptionEn: "For large businesses",
    monthly: 5_000_000,
    usdMonthly: 99,
    popular: false,
    limits: {
      max_agents: -1,
      max_conversations: -1,
      max_contacts: -1,
      max_widget_domains: 2,
      storage_mb: 51_200,
    },
    includes: "همه امکانات پلن حرفه‌ای",
    features: [...BUSINESS_FEATURES, ...PRO_FEATURES],
  },
];

const faNumber = new Intl.NumberFormat("fa-IR");

/** همان قالب limitText در plans.server.ts */
function limitText(value: number | undefined): string {
  if (value === undefined) return "—";
  return value < 0 ? "نامحدود" : faNumber.format(value);
}

function featureLabel(key: string): string {
  if (NOT_OFFERED_FEATURE_KEYS.has(key)) throw new Error(`fallback plan offers ${key}`);
  const label = FEATURE_LABELS_FA[key];
  if (!label) throw new Error(`unknown feature ${key}`);
  return label;
}

/** پلن‌های پیش‌فرض به همان شکل خروجی API (PublicPlan) */
export const FALLBACK_PLANS: PublicPlan[] = SPECS.map((spec) => {
  const isFree = spec.monthly === 0;
  const own = spec.includes
    ? spec.features.filter((key) => !PRO_FEATURES.includes(key)).map(featureLabel)
    : spec.features.map(featureLabel);
  return {
    slug: spec.slug,
    name: spec.name,
    nameEn: spec.nameEn,
    description: spec.description,
    descriptionEn: spec.descriptionEn,
    isFree,
    monthly: spec.monthly,
    yearly: spec.monthly * 10,
    usdMonthly: spec.usdMonthly,
    usdYearly: spec.usdMonthly * 10,
    features: spec.includes ? [spec.includes, ...own] : own,
    limits: LIMIT_ORDER.filter((key) => spec.limits[key] !== undefined).map((key) => ({
      label: LIMIT_LABELS_FA[key] as string,
      value: limitText(spec.limits[key]),
    })),
    popular: spec.popular,
    group: "human",
  };
});

/** امکانات جدول مقایسه پلن‌های پیش‌فرض به ترتیب نمایش */
const COMPARISON_FEATURES = [
  "chat_widget",
  "voice_video",
  "ai_assistant",
  "telegram",
  "whatsapp",
  "instagram",
  "inbox_team_chat",
  "contact_import",
  "web_analytics",
  "call_center",
  "call_recording",
  "seo",
  "brand_radar",
  "commerce",
];

/** جدول مقایسه پلن‌های پیش‌فرض (ستون‌ها به ترتیب FALLBACK_PLANS) */
export const FALLBACK_COMPARISON: PlansComparison = {
  plans: SPECS.map((spec) => spec.name),
  rows: [
    ...LIMIT_ORDER.map((key) => ({
      label: LIMIT_LABELS_FA[key] as string,
      values: SPECS.map((spec) => limitText(spec.limits[key])),
    })),
    ...COMPARISON_FEATURES.map((key) => ({
      label: featureLabel(key),
      values: SPECS.map((spec) => spec.features.includes(key)),
    })),
  ],
};
