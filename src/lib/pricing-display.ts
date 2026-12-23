import {
  AI_CREDIT_LABEL_FA,
  FEATURE_LABELS_FA,
  LIMIT_LABELS_FA,
  type PlansComparison,
} from "./plans";

/**
 * نمایش صفحه قیمت‌گذاری: فقط ترتیب، گروه‌بندی و خلاصه‌سازی داده‌ی پلن‌ها. هیچ عدد یا امکانی اینجا
 * ساخته نمی‌شود؛ هرچه دیده می‌شود از اپلیکیشن (یا پلن‌های پیش‌فرض سایت) آمده است.
 */

const feature = (key: string) => FEATURE_LABELS_FA[key] as string;
const limit = (key: string) => LIMIT_LABELS_FA[key] as string;

const STORAGE_MB_LABEL = limit("storage_mb");
export const STORAGE_LABEL_FA = "فضای فایل";

/** سقف‌های مهم‌تر کارت، به ترتیب نمایش؛ بقیه به ترتیب خودشان بعد از این‌ها */
const LIMIT_PRIORITY = [
  limit("max_agents"),
  AI_CREDIT_LABEL_FA,
  limit("max_conversations"),
  limit("max_widget_domains"),
  limit("max_call_minutes_per_month"),
  STORAGE_LABEL_FA,
];

/** امکانات مهم‌تر کارت، به ترتیب نمایش */
const FEATURE_PRIORITY = [
  "ai_assistant",
  "ai_operator_assist",
  "ai_kb_builder",
  "voice_video",
  "call_center",
  "whatsapp",
  "instagram",
  "commerce",
  "chat",
  "chat_widget",
  "telegram",
  "bale",
  "knowledge_base",
  "widget_powered_by_toggle",
  "email_inbox",
  "seo",
  "inbox_team_chat",
  "web_analytics",
].map(feature);

function byPriority<T>(
  list: readonly T[],
  priority: readonly string[],
  label: (item: T) => string,
) {
  const rank = (item: T) => {
    const index = priority.indexOf(label(item));
    return index < 0 ? priority.length : index;
  };
  return [...list].sort((a, b) => rank(a) - rank(b));
}

/** «فضای ذخیره‌سازی (مگابایت): ۵٬۱۲۰» به شکل خوانا «فضای فایل: ۵ گیگابایت» */
export function readableLimit(label: string, value: string): { label: string; value: string } {
  if (label !== STORAGE_MB_LABEL) return { label, value };
  const digits = value.replace(/[^۰-۹]/g, "");
  if (!digits) return { label: STORAGE_LABEL_FA, value };
  const mb = Number([...digits].map((d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d)).join(""));
  return {
    label: STORAGE_LABEL_FA,
    value:
      mb >= 1024 && mb % 1024 === 0
        ? `${new Intl.NumberFormat("fa-IR").format(mb / 1024)} گیگابایت`
        : `${value} مگابایت`,
  };
}

export function cardLimits(limits: readonly { label: string; value: string }[]) {
  return byPriority(
    limits.map((l) => readableLimit(l.label, l.value)),
    LIMIT_PRIORITY,
    (l) => l.label,
  );
}

const INCLUDES_PREFIX = "همه امکانات پلن ";

/**
 * امکانات کارت: اگر پلن همه‌ی امکانات پلن قبلی همان فهرست را دارد، فقط آنچه اضافه می‌کند با تیتر
 * «همه امکانات پلن X، به‌علاوه:»؛ وگرنه همه‌ی امکانات خودش. پلن‌های پیش‌فرض سایت این تیتر را از
 * قبل در ردیف اول دارند.
 */
export function cardFeatures(
  features: readonly string[],
  previous: { name: string; features: readonly string[] } | undefined,
): { includes: string | null; features: string[] } {
  const sorted = (list: readonly string[]) => byPriority(list, FEATURE_PRIORITY, (f) => f);
  if (features[0]?.startsWith(INCLUDES_PREFIX))
    return { includes: features[0], features: sorted(features.slice(1)) };
  const own = new Set(features);
  if (previous && previous.features.length > 0 && previous.features.every((f) => own.has(f))) {
    const added = features.filter((f) => !previous.features.includes(f));
    if (added.length > 0)
      return { includes: `${INCLUDES_PREFIX}${previous.name}`, features: sorted(added) };
  }
  return { includes: null, features: sorted(features) };
}

export interface ComparisonSection {
  title: string;
  rows: PlansComparison["rows"];
}

const SECTIONS: { title: string; labels: string[] }[] = [
  {
    title: "ظرفیت",
    labels: [
      limit("max_agents"),
      limit("max_conversations"),
      limit("max_contacts"),
      limit("max_visitors"),
      limit("max_widget_domains"),
      STORAGE_LABEL_FA,
    ],
  },
  {
    title: "هوش مصنوعی",
    labels: [
      feature("ai_assistant"),
      AI_CREDIT_LABEL_FA,
      feature("ai_operator_assist"),
      feature("ai_kb_builder"),
    ],
  },
  {
    title: "گفتگو و کانال‌ها",
    labels: [
      ...["chat", "chat_widget", "widget_powered_by_toggle", "knowledge_base"],
      ...["telegram", "bale", "whatsapp", "instagram", "email_inbox", "inbox_team_chat"],
    ].map(feature),
  },
  {
    title: "تماس",
    labels: [
      ...["voice_video", "call_center", "call_queue", "call_recording", "call_callbacks"].map(
        feature,
      ),
      limit("max_call_minutes_per_month"),
      limit("max_concurrent_calls"),
    ],
  },
  {
    title: "مشتریان و فروش",
    labels: [
      ...["contacts", "contact_import", "contact_export", "visitor_tracking"],
      ...["web_analytics", "commerce", "seo", "brand_radar"],
    ].map(feature),
  },
];

/** جدول مقایسه در چند بخش؛ ردیفی که هیچ پلنی ندارد حذف می‌شود و ردیف ناشناخته در «سایر» می‌آید */
export function comparisonSections(table: PlansComparison): ComparisonSection[] {
  const rows = table.rows
    .filter((row) => !row.values.every((v) => v === false))
    .map((row) => {
      const values = row.values.map((v) =>
        typeof v === "string" ? readableLimit(row.label, v).value : v,
      );
      return { label: readableLimit(row.label, "").label, values };
    });
  const known = new Set(SECTIONS.flatMap((s) => s.labels));
  return [
    ...SECTIONS.map(({ title, labels }) => ({
      title,
      rows: labels.flatMap((label) => rows.filter((row) => row.label === label)),
    })),
    { title: "سایر", rows: rows.filter((row) => !known.has(row.label)) },
  ].filter((section) => section.rows.length > 0);
}
