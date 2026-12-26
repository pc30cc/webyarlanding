import { Download } from "lucide-react";
import { siWordpress } from "simple-icons";
import { useSiteTranslation } from "@/components/site/SiteLanguage";
import { SpotlightCard } from "@/components/site/magic";

/** فایل زیپ افزونه‌ی وردپرس؛ پنل وب‌یار آن را می‌سازد و همیشه تازه‌ترین نسخه همین نشانی است. */
export const WORDPRESS_PLUGIN_URL = "https://app.webyar.ai/downloads/webyar-live-chat.zip";

/** شناسه‌ی بخش افزونه‌ی وردپرس در صفحه‌ی دانلود (/download#wordpress) */
export const WORDPRESS_PLUGIN_ANCHOR = "wordpress";

const STEPS = [
  "فایل زیپ را دانلود کنید و در وردپرس از «افزونه‌ها ← افزودن ← بارگذاری افزونه» نصب و فعالش کنید.",
  "در پنل وب‌یار، شناسه فضای کاری را از کنار کد ویجت (بخش «ویجت ← نصب») کپی کنید.",
  "شناسه را در صفحه افزونه بچسبانید و «اتصال» را بزنید؛ گفتگو روی سایتتان دیده می‌شود.",
];

/** کارت دانلود افزونه‌ی وردپرس در صفحه‌ی دانلود */
export function WordPressPluginSection() {
  const translateText = useSiteTranslation();
  return (
    <section
      id={WORDPRESS_PLUGIN_ANCHOR}
      aria-labelledby="wordpress-plugin-title"
      className="container-page scroll-mt-28 pb-20 sm:pb-28"
    >
      <SpotlightCard className="p-6 sm:p-10">
        <div className="grid gap-8 lg:grid-cols-2 lg:items-center lg:gap-14">
          <div>
            <div className="flex items-center gap-4">
              <span
                className="grid h-16 w-16 shrink-0 place-items-center rounded-[18px] text-white"
                style={{
                  background: "linear-gradient(145deg,#3aa0cf 0%,#21759b 55%,#135172 100%)",
                }}
              >
                <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="h-9 w-9">
                  <path d={siWordpress.path} />
                </svg>
              </span>
              <h2
                id="wordpress-plugin-title"
                className="text-[22px] leading-[1.5] font-extrabold text-foreground sm:text-3xl"
              >
                {translateText("افزونه وردپرس وب‌یار")}
              </h2>
            </div>
            <p className="mt-5 text-base leading-[1.9] text-muted-foreground">
              {translateText(
                "ابزارک گفتگو را بدون کدنویسی به سایت وردپرسی خود اضافه کنید و انتخاب کنید در کدام صفحه‌ها دیده شود.",
              )}
            </p>
            <a
              href={WORDPRESS_PLUGIN_URL}
              download
              rel="nofollow"
              className="mt-6 inline-flex min-h-[52px] w-full items-center justify-center gap-3 rounded-2xl bg-primary px-6 py-2 text-[15px] font-bold text-primary-foreground transition-transform hover:-translate-y-0.5 sm:w-auto"
            >
              <Download className="h-5 w-5 shrink-0" aria-hidden="true" />
              {translateText("دانلود افزونه وردپرس")}
            </a>
            <p className="mt-3 text-sm text-muted-foreground">
              {translateText("وردپرس ۶.۰ و PHP ۷.۴ یا بالاتر")}
            </p>
          </div>
          <ol className="space-y-5">
            {STEPS.map((step, i) => (
              <li key={step} className="flex gap-4">
                <span
                  aria-hidden="true"
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary/10 text-sm font-bold text-primary"
                >
                  {translateText(["۱", "۲", "۳"][i])}
                </span>
                <span className="text-[15px] leading-[1.9] text-foreground">
                  {translateText(step)}
                </span>
              </li>
            ))}
          </ol>
        </div>
      </SpotlightCard>
    </section>
  );
}
