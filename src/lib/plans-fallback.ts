import {
  FEATURE_LABELS_FA,
  LIMIT_LABELS_FA,
  NOT_OFFERED_FEATURE_KEYS,
  type PlansComparison,
  type PricingGroup,
  type PublicPlan,
} from "./plans";

/**
 * پلن‌های پیش‌فرض سایت، فقط وقتی API پلن‌های اپلیکیشن در دسترس نیست. همان شش پلن عمومی اپ
 * (تصمیم مالک، ۲۰۲۶-۱۲-۰۲: ترتیب، تب، نام، قیمت و سقف‌های کلیدی) تا صفحه قیمت‌گذاری در نبود API
 * همان دو تب و همان کارت‌ها را نشان دهد: سه پلن «پشتیبانی انسانی» (startup، pro، business) و سه
 * پلن «انسان + هوش مصنوعی» (startup-ai، pro-ai، business-ai). پلن رایگان (free) در اپ پنهان است و
 * فقط پلن پشتیبان است، پس اینجا هم نیست. هیچ رفتاری (دکمه، مقصد، آیکن، نشان یا راهنمای «تیم
 * بزرگ‌تر») به اسلاگ بسته نیست.
 * قیمت سالانه ۱۰ برابر ماهانه است. امکانات فقط با کلیدهای FEATURE_LABELS_FA نوشته می‌شوند تا
 * برچسب‌ها با پلن‌های همگام‌شده یکی باشد و قابلیتی که اپ ندارد (NOT_OFFERED_FEATURE_KEYS)
 * تبلیغ نشود؛ پلن‌های «+ هوش مصنوعی» همان پلن پایه به‌اضافه‌ی ایجنت هوش مصنوعی و ساخت پایگاه
 * دانش هوشمندند.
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

const STARTUP_FEATURES = ["chat", "chat_widget", "contacts", "visitor_tracking", "knowledge_base"];

const PRO_FEATURES = [
  "voice_video",
  "telegram",
  "whatsapp",
  "instagram",
  "inbox_team_chat",
  "contact_import",
  "contact_export",
  "web_analytics",
  ...STARTUP_FEATURES,
];

const BUSINESS_FEATURES = [
  "call_center",
  "call_recording",
  "seo",
  "brand_radar",
  "commerce",
  ...PRO_FEATURES,
];

/** آنچه پلن‌های «+ هوش مصنوعی» به پلن پایه‌شان اضافه می‌کنند */
const AI_FEATURES = ["ai_assistant", "ai_kb_builder"];

const STARTUP_LIMITS = {
  max_agents: 3,
  max_conversations: 1_000,
  max_contacts: 1_000,
  max_widget_domains: 1,
  storage_mb: 1_024,
};
const PRO_LIMITS = {
  max_agents: 10,
  max_conversations: 10_000,
  max_contacts: 10_000,
  max_widget_domains: 1,
  storage_mb: 5_120,
};
const BUSINESS_LIMITS = {
  max_agents: -1,
  max_conversations: -1,
  max_contacts: -1,
  max_widget_domains: 1,
  storage_mb: 51_200,
};

const INCLUDES_STARTUP = { text: "همه امکانات پلن استارتاپ", features: STARTUP_FEATURES };
const INCLUDES_PRO = { text: "همه امکانات پلن حرفه‌ای", features: PRO_FEATURES };
const INCLUDES_BUSINESS = { text: "همه امکانات پلن تجاری", features: BUSINESS_FEATURES };

const SPECS: FallbackPlanSpec[] = [
  {
    slug: "startup",
    name: "استارتاپ",
    nameEn: "Startup",
    description: "برای کسب‌وکارهای نوپا",
    descriptionEn: "For new businesses",
    monthly: 399_000,
    usdMonthly: 12,
    popular: false,
    group: "human",
    limits: STARTUP_LIMITS,
    features: STARTUP_FEATURES,
  },
  {
    slug: "pro",
    name: "حرفه‌ای",
    nameEn: "Pro",
    description: "برای تیم‌های در حال رشد",
    descriptionEn: "For growing teams",
    monthly: 1_490_000,
    usdMonthly: 29,
    popular: true,
    group: "human",
    limits: PRO_LIMITS,
    features: PRO_FEATURES,
  },
  {
    slug: "business",
    name: "تجاری",
    nameEn: "Business",
    description: "برای کسب‌وکارهای بزرگ",
    descriptionEn: "For large businesses",
    monthly: 3_990_000,
    usdMonthly: 59,
    popular: false,
    group: "human",
    limits: BUSINESS_LIMITS,
    includes: INCLUDES_PRO,
    features: BUSINESS_FEATURES,
  },
  {
    slug: "startup-ai",
    name: "استارتاپ + هوش مصنوعی",
    nameEn: "Startup + AI",
    description: "برای کسب‌وکارهای نوپا",
    descriptionEn: "For new businesses",
    monthly: 599_000,
    usdMonthly: 19,
    popular: false,
    group: "human_ai",
    limits: STARTUP_LIMITS,
    includes: INCLUDES_STARTUP,
    features: [...AI_FEATURES, ...STARTUP_FEATURES],
  },
  {
    slug: "pro-ai",
    name: "حرفه‌ای + هوش مصنوعی",
    nameEn: "Pro + AI",
    description: "برای تیم‌های در حال رشد",
    descriptionEn: "For growing teams",
    monthly: 1_990_000,
    usdMonthly: 39,
    popular: true,
    group: "human_ai",
    limits: PRO_LIMITS,
    includes: INCLUDES_PRO,
    features: [...AI_FEATURES, ...PRO_FEATURES],
  },
  {
    slug: "business-ai",
    name: "تجاری + هوش مصنوعی",
    nameEn: "Business + AI",
    description: "برای کسب‌وکارهای بزرگ",
    descriptionEn: "For large businesses",
    monthly: 5_000_000,
    usdMonthly: 79,
    popular: false,
    group: "human_ai",
    limits: BUSINESS_LIMITS,
    includes: INCLUDES_BUSINESS,
    features: [...AI_FEATURES, ...BUSINESS_FEATURES],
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
    isFree: false,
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
