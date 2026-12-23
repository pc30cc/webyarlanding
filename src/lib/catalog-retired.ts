import type { CatalogType } from "./catalog.functions";

/**
 * صفحه‌های محصول/راه‌کار که برداشته شده‌اند (مالک، ۲۰۲۶-۱۲-۲۳: فقط چیزهای واقعی). آدرس قدیمی به
 * فهرست همان بخش می‌رود. فقط وقتی استفاده می‌شود که آیتمی با آن
 * اسلاگ منتشر نباشد، پس ساختن دوباره‌ی همان آدرس در پنل کار می‌کند.
 */
const RETIRED: Record<CatalogType, readonly string[]> = {
  solution: ["real-estate", "education", "saas", "services"],
  product: ["api"],
};

export function retiredCatalogPath(type: CatalogType, slug: string): string | null {
  if (!RETIRED[type].includes(slug)) return null;
  return type === "solution" ? "/solutions" : "/products";
}
