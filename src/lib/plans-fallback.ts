import {
  FEATURE_LABELS_FA,
  LIMIT_LABELS_FA,
  NOT_OFFERED_FEATURE_KEYS,
  type PlansComparison,
  type PricingGroup,
  type PublicPlan,
} from "./plans";

/**
 * پلن‌های پیش‌فرض سایت، فقط وقتی API پلن‌های اپلیکیشن در دسترس نیست. همان سه پلن عمومی اپ
 * (تصمیم مالک، ۲۰۲۶-۱۲-۲۳): رایگان (free، بدون هوش مصنوعی)، رشد (startup-ai) و حرفه‌ای (pro-ai)،
 * همه در یک فهرست بدون تب. تلگرام و بله در هر سه پلن‌اند، واتس‌اپ و
 * اینستاگرام فقط در حرفه‌ای. هیچ رفتاری (دکمه، مقصد، آیکن یا نشان)
 * به اسلاگ بسته نیست.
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
  /** قیمت ماهانه به تومان */
  monthly: number;
  /** قیمت ماهانه به دلار */
  usdMonthly: number;
  popular: boolean;
  group: PricingGroup;
  /** سقف‌ها با کلیدهای LIMIT_LABELS_FA؛ ۱- یعنی نامحدود */
  limits: Partial<Record<(typeof LIMIT_ORDER)[number], number>>;
  /**
   * پلنی که همه امکاناتش را دارد: کارت با «همه امکانات پلن …» شروع می‌شود و بعد فقط امکاناتی
   * که آن پلن ندارد.
   */
  includes?: { text: string; features: string[] };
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

const FREE_FEATURES = ["chat", "chat_widget", "telegram", "bale", "knowledge_base"];

const GROWTH_FEATURES = [
  "ai_assistant",
  "ai_operator_assist",
  "ai_kb_builder",
  "widget_powered_by_toggle",
  "contacts",
  "visitor_tracking",
  "inbox_team_chat",
  "contact_import",
  "contact_export",
  "web_analytics",
  ...FREE_FEATURES,
];

const PRO_FEATURES = [
  "voice_video",
  "call_center",
  "call_recording",
  "whatsapp",
  "instagram",
  "commerce",
  "seo",
  "brand_radar",
  "email_inbox",
  ...GROWTH_FEATURES,
];

const SPECS: FallbackPlanSpec[] = [
  {
    slug: "free",
    name: "رایگان",
    nameEn: "Free",
    description: "چت آنلاین سایت، رایگان برای همیشه",
    descriptionEn: "Live chat for your website, free forever",
    monthly: 0,
    usdMonthly: 0,
    popular: false,
    group: "human",
    limits: {
      max_agents: 2,
      max_conversations: 1_000,
      max_contacts: 1_000,
      max_widget_domains: 1,
      storage_mb: 100,
    },
    features: FREE_FEATURES,
  },
  {
    slug: "startup-ai",
    name: "رشد",
    nameEn: "Growth",
    description: "برای تیم‌های در حال رشد",
    descriptionEn: "For growing teams",
    monthly: 590_000,
    usdMonthly: 19,
    popular: false,
    group: "human",
    limits: {
      max_agents: 5,
      max_conversations: 5_000,
      max_contacts: 5_000,
      max_widget_domains: 1,
      storage_mb: 5_120,
    },
    includes: { text: "همه امکانات پلن رایگان", features: FREE_FEATURES },
    features: GROWTH_FEATURES,
  },
  {
    slug: "pro-ai",
    name: "حرفه‌ای",
    nameEn: "Pro",
    description: "برای کسب‌وکارهای بزرگ",
    descriptionEn: "For large businesses",
    monthly: 1_490_000,
    usdMonthly: 39,
    popular: true,
    group: "human",
    limits: {
      max_agents: 15,
      max_conversations: -1,
      max_contacts: -1,
      max_widget_domains: 5,
      storage_mb: 20_480,
    },
    includes: { text: "همه امکانات پلن رشد", features: GROWTH_FEATURES },
    features: PRO_FEATURES,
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
  const { includes } = spec;
  const own = (
    includes ? spec.features.filter((key) => !includes.features.includes(key)) : spec.features
  ).map(featureLabel);
  const maxAgents = spec.limits.max_agents;
  return {
    slug: spec.slug,
    name: spec.name,
    nameEn: spec.nameEn,
    description: spec.description,
    descriptionEn: spec.descriptionEn,
    isFree: spec.monthly === 0,
    monthly: spec.monthly,
    yearly: spec.monthly * 10,
    usdMonthly: spec.usdMonthly,
    usdYearly: spec.usdMonthly * 10,
    features: includes ? [includes.text, ...own] : own,
    limits: LIMIT_ORDER.filter((key) => spec.limits[key] !== undefined).map((key) => ({
      label: LIMIT_LABELS_FA[key] as string,
      value: limitText(spec.limits[key]),
    })),
    popular: spec.popular,
    group: spec.group,
    maxOperators: maxAgents === undefined ? undefined : maxAgents < 0 ? null : maxAgents,
  };
});

/** امکانات جدول مقایسه پلن‌های پیش‌فرض به ترتیب نمایش */
const COMPARISON_FEATURES = [
  "chat_widget",
  "voice_video",
  "ai_assistant",
  "ai_kb_builder",
  "widget_powered_by_toggle",
  "telegram",
  "whatsapp",
  "instagram",
  "bale",
  "inbox_team_chat",
  "contact_import",
  "web_analytics",
  "call_center",
  "call_recording",
  "seo",
  "brand_radar",
  "commerce",
];

/**
 * جدول مقایسه چند پلن (ستون‌ها به ترتیب همان پلن‌ها): سقف‌هایی که حداقل یکی تعریف کرده و
 * امکاناتی که حداقل یکی دارد (ردیف تماماً خالی، مثل هوش مصنوعی در تب انسانی، نشان داده نمی‌شود).
 */
function comparisonOf(specs: FallbackPlanSpec[]): PlansComparison {
  return {
    plans: specs.map((spec) => spec.name),
    rows: [
      ...LIMIT_ORDER.filter((key) => specs.some((spec) => spec.limits[key] !== undefined)).map(
        (key) => ({
          label: LIMIT_LABELS_FA[key] as string,
          values: specs.map((spec) => limitText(spec.limits[key])),
        }),
      ),
      ...COMPARISON_FEATURES.filter((key) => specs.some((spec) => spec.features.includes(key))).map(
        (key) => ({
          label: featureLabel(key),
          values: specs.map((spec) => spec.features.includes(key)),
        }),
      ),
    ],
  };
}

/** جدول مقایسه همه پلن‌های پیش‌فرض (ستون‌ها به ترتیب FALLBACK_PLANS) */
export const FALLBACK_COMPARISON: PlansComparison = comparisonOf(SPECS);

/** جدول مقایسه هر تب (ستون‌ها به ترتیب پلن‌های همان تب در FALLBACK_PLANS) */
export const FALLBACK_COMPARISONS: Record<PricingGroup, PlansComparison> = {
  human: comparisonOf(SPECS.filter((spec) => spec.group === "human")),
  human_ai: comparisonOf(SPECS.filter((spec) => spec.group === "human_ai")),
};
