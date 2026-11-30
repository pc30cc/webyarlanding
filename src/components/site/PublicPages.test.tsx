import { afterEach, describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ComponentType, ReactNode } from "react";
import { SiteLanguageProvider } from "./SiteLanguage";
import { DEFAULT_SETTINGS } from "@/lib/settings";
import type { Locale } from "@/lib/locales";
import englishMessages from "@/lib/site-translations.en.json";
import turkishMessages from "@/lib/site-translations.tr.json";
import arabicMessages from "@/lib/site-translations.ar.json";
import { LEGAL_AR } from "@/lib/legal-ar";
import { LEGAL_TR } from "@/lib/legal-tr";

const state = vi.hoisted(() => ({
  data: {} as Record<string, unknown>,
  pathname: "/",
  search: {} as Record<string, unknown>,
}));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: (path: string) => (options: unknown) => ({
    options,
    fullPath: path,
    useLoaderData: () => state.data[path.replace(/\/$/, "") || "/"],
    useSearch: () => state.search,
  }),
  getRouteApi: () => ({ useLoaderData: () => state.data["root"] }),
  Link: ({
    children,
    to,
    params: _params,
    hash: _hash,
    ...props
  }: {
    children: ReactNode;
    to: string;
    params?: unknown;
    hash?: unknown;
  }) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
  useRouterState: ({ select }: { select: (s: unknown) => unknown }) =>
    select({ location: { pathname: state.pathname } }),
  useNavigate: () => vi.fn(),
  notFound: () => new Error("not found"),
}));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/settings.functions", () => ({ fetchSettings: vi.fn() }));
vi.mock("@/lib/seo.functions", () => ({ getPublicSeoPage: vi.fn() }));
vi.mock("@/lib/apps.functions", () => ({
  getPublicApps: vi.fn(),
  getPublicApp: vi.fn(),
}));
vi.mock("@/lib/catalog.functions", () => ({
  getPublicCatalog: vi.fn(),
  getPublicCatalogItem: vi.fn(),
}));
vi.mock("@/lib/visitor-geo.functions", () => ({ getVisitorForeign: vi.fn() }));
vi.mock("@/lib/plans.functions", () => ({
  getPublicPlans: vi.fn(),
  fetchPublicPlans: vi.fn(),
}));
vi.mock("@/lib/blog.functions", () => ({
  getPublishedPost: vi.fn(),
  listPublishedPosts: vi.fn(),
  listPublishedPostsPage: vi.fn(),
  listCategories: vi.fn(),
  BLOG_PAGE_SIZE: 9,
}));
vi.mock("@/lib/contact.functions", () => ({ submitContactMessage: vi.fn() }));
vi.mock("@/lib/captcha.functions", () => ({ getCaptchaChallenge: vi.fn() }));

import { Route as Home } from "@/routes/index";
import { Route as About } from "@/routes/about";
import { Route as Pricing } from "@/routes/pricing";
import { Route as Products } from "@/routes/products.index";
import { Route as Product } from "@/routes/products.$slug";
import { Route as Solutions } from "@/routes/solutions.index";
import { Route as Solution } from "@/routes/solutions.$slug";
import { Route as Download } from "@/routes/download.index";
import { Route as App } from "@/routes/download.$slug";
import { Route as Contact } from "@/routes/contact";
import { Route as Sla } from "@/routes/sla";
import { Route as Help } from "@/routes/help";
import { Route as Terms } from "@/routes/terms";
import { Route as Privacy } from "@/routes/privacy";
import { Route as Blog } from "@/routes/blog.index";
import { Route as Post } from "@/routes/blog.$slug";
import { Route as Tag } from "@/routes/tag.$slug";

const routes = [
  ["/", Home],
  ["/about", About],
  ["/pricing", Pricing],
  ["/products", Products],
  ["/products/$slug", Product],
  ["/solutions", Solutions],
  ["/solutions/$slug", Solution],
  ["/download", Download],
  ["/download/$slug", App],
  ["/contact", Contact],
  ["/sla", Sla],
  ["/help", Help],
  ["/terms", Terms],
  ["/privacy", Privacy],
  ["/blog", Blog],
  ["/blog/$slug", Post],
  ["/tag/$slug", Tag],
] as const;

type RouteEntry = (typeof routes)[number];

/** Server-renders one public route component with the test fixtures. */
function renderRoute(
  [path, route]: RouteEntry,
  language: Locale,
  data: Record<string, unknown> = {},
) {
  const settings = structuredClone(DEFAULT_SETTINGS);
  settings.localization.language = language;
  settings.brand.legalEnglishChrome = false;
  settings.localization.english = {
    "عنوان مقاله آزمایشی": "Sample article",
    "# متن مقاله آزمایشی": "# Sample article content",
  };
  const item = {
    id: "1",
    title: "چت زنده",
    shortDesc: "چت زنده",
    description: "چت زنده",
    bullets: ["چت زنده"],
    slug: "chat",
    icon: "MessageSquare",
  };
  const app = {
    id: "1",
    platform: "ios",
    name: "وب‌یار برای آیفون",
    subtitle: "صندوق گفتگو و تماس، در جیب شما",
    shortDesc: "چت زنده",
    description: "چت زنده",
    features: ["چت زنده"],
    screenshots: [],
    downloadUrl: "",
    slug: "ios",
    version: "1.0",
    size: "",
    minOs: "",
  };
  const post = {
    id: "1",
    slug: "sample",
    title: "عنوان مقاله آزمایشی",
    excerpt: "چت زنده",
    content: "# متن مقاله آزمایشی",
    author: "سارا احمدی",
    tags: [],
    publishedAt: "2026-10-04T00:00:00Z",
    createdAt: "2026-10-04T00:00:00Z",
    updatedAt: "2026-10-04T00:00:00Z",
    coverImage: "",
  };
  // دیکشنری همان زبان، مثل loader ریشه
  const dictionaries: Partial<Record<Locale, Record<string, string>>> = {
    en: englishMessages,
    tr: turkishMessages,
    ar: arabicMessages,
  };
  const messages: Record<string, string> = dictionaries[language] ?? {};
  state.pathname = path;
  state.data["root"] = {
    settings,
    productCatalog: [],
    solutionCatalog: [],
    locale: language,
    messages,
  };
  state.data[path] = {
    settings,
    seoOverride: null,
    apps: [app],
    app,
    others: [],
    categories: [],
    item,
    categoryTitle: "محصولات",
    related: [],
    remotePlans: null,
    ...data,
    page: { posts: [post], page: 1, total: 1, pageSize: 9 },
    post,
    posts: [post],
    slug: "CRM",
  };
  const Component = route.options.component as ComponentType;
  const html = renderToStaticMarkup(
    <QueryClientProvider client={new QueryClient()}>
      <SiteLanguageProvider settings={settings} locale={language} messages={messages}>
        <Component />
      </SiteLanguageProvider>
    </QueryClientProvider>,
  );
  const container = document.createElement("div");
  container.innerHTML = html;
  container.querySelectorAll("script,style").forEach((node) => node.remove());
  return { container, post, html };
}

describe("public pages in English", () => {
  for (const entry of routes) {
    const path = entry[0];
    it("renders " + path + " without Persian UI text", () => {
      const { container, post } = renderRoute(entry, "en");
      if (path.startsWith("/blog") || path.startsWith("/tag")) {
        expect(container.textContent).toContain(post.title);
        if (path === "/blog/$slug") expect(container.textContent).toContain("متن مقاله آزمایشی");
        for (const element of container.querySelectorAll("*")) {
          for (const attr of ["alt", "aria-label"]) {
            const value = element.getAttribute(attr);
            if (value) element.setAttribute(attr, value.replace(post.title, ""));
          }
        }
        for (const node of container.querySelectorAll("*")) {
          for (const child of node.childNodes) {
            if (child.nodeType === 3)
              child.textContent =
                child.textContent
                  ?.replace(post.title, "")
                  .replace(post.excerpt, "")
                  .replace(post.author, "")
                  .replace("متن مقاله آزمایشی", "") ?? "";
          }
        }
      }
      const persian = container.textContent?.match(/[\u0600-\u06ff][\u0600-\u06ff\s،]*/g);
      expect(persian, path + ": " + persian?.join(" | ")).toBeNull();
      for (const element of container.querySelectorAll(
        "[alt],[title],[placeholder],[aria-label]",
      )) {
        for (const attribute of ["alt", "title", "placeholder", "aria-label"]) {
          expect(element.getAttribute(attribute) || "", path + " " + attribute).not.toMatch(
            /[\u0600-\u06ff]/,
          );
        }
      }
      expect(container.querySelector(".site-theme")?.getAttribute("dir")).toBe("ltr");
      expect(container.querySelector(".site-theme")?.getAttribute("lang")).toBe("en");
    });
  }
});

describe("public pages in Persian", () => {
  for (const entry of routes) {
    it("keeps the Persian design for " + entry[0], () => {
      const { container } = renderRoute(entry, "fa");
      expect(container.querySelector(".site-theme")?.getAttribute("dir")).toBe("rtl");
      expect(container.querySelector(".site-theme")?.getAttribute("lang")).toBe("fa");
    });
  }
});

describe("public pages in other languages", () => {
  for (const [locale, dir] of [
    ["tr", "ltr"],
    ["ar", "rtl"],
  ] as const) {
    for (const entry of routes) {
      it("uses the " + locale + " direction for " + entry[0], () => {
        const { container } = renderRoute(entry, locale);
        // صفحات حقوقی هم متن همان زبان را دارند
        expect(container.querySelector(".site-theme")?.getAttribute("dir")).toBe(dir);
        expect(container.querySelector(".site-theme")?.getAttribute("lang")).toBe(locale);
      });
    }
  }
});

describe("legal pages in Turkish and Arabic", () => {
  const route = (path: string) => routes.find(([p]) => p === path)!;
  const email = DEFAULT_SETTINGS.brand.email || "support@webyar.ai";
  const cases = [
    ["tr", "ltr", LEGAL_TR],
    ["ar", "rtl", LEGAL_AR],
  ] as const;
  const pages = [
    ["/privacy", "privacyTitle", "privacyMetaTitle"],
    ["/terms", "termsTitle", "termsMetaTitle"],
    ["/help", "helpTitle", "helpMetaTitle"],
  ] as const;

  for (const [locale, dir, pack] of cases) {
    for (const [path, titleKey, metaTitleKey] of pages) {
      it(`renders the ${locale} pack text on ${path}`, () => {
        const { container } = renderRoute(route(path), locale);
        const shell = container.querySelector(".site-theme");
        expect(shell?.getAttribute("dir")).toBe(dir);
        expect(shell?.getAttribute("lang")).toBe(locale);
        // محتوای صفحه هم جهت همان زبان را دارد
        const article = container.querySelector(`[dir="${dir}"] h1`);
        expect(article?.textContent).toBe(pack[titleKey]);
        expect(container.querySelector("h1")?.textContent).toBe(pack[titleKey]);
        const text = container.textContent ?? "";
        // نه متن انگلیسی، نه فارسی
        expect(text).not.toMatch(/Privacy Policy|Terms of Use|Support & Help Center/);
        expect(text).not.toMatch(/سیاست حریم خصوصی|قوانین استفاده|پشتیبانی و مرکز راهنما/);

        // عنوان سربرگ (head) هم از همان بسته می‌آید
        const root = state.data["root"] as { settings: typeof DEFAULT_SETTINGS };
        const settings = root.settings;
        const head = (
          route(path)[1].options as unknown as {
            head: (ctx: unknown) => { meta: { title?: string }[] };
          }
        ).head({
          loaderData: { settings, seoOverride: null },
          matches: [{ routeId: "__root__", loaderData: state.data["root"] }],
          match: {},
        });
        expect(head.meta[0]).toEqual({ title: pack[metaTitleKey] });
        expect(head.meta).toContainEqual({ name: "robots", content: "index,follow" });
      });
    }

    it(`puts spaces around the email link in ${locale} help sentences`, () => {
      const { container } = renderRoute(route("/help"), locale);
      const links = [...container.querySelectorAll(`a[href^="mailto:${email}"]`)];
      const sentences: [string, string][] = [
        [pack.deletionBefore, pack.deletionAfter],
        [pack.stuckBefore, pack.stuckAfter],
      ];
      for (const [before, after] of sentences) {
        expect(before).toMatch(/\s$/);
        expect(after).toMatch(/^\s/);
        const link = links.find((a) => a.parentElement?.textContent?.startsWith(before.trim()));
        expect(link?.textContent).toBe(email);
        expect(link?.getAttribute("dir")).toBe("ltr");
        // در متن نهایی ایمیل از دو طرف با فاصله جدا شده است
        expect(link?.parentElement?.textContent).toBe(before + email + after);
        expect(link?.parentElement?.textContent).toContain(` ${email} `);
      }
      // موضوع ایمیل حذف حساب به زبان همان صفحه است
      expect(
        links.some(
          (a) =>
            a.getAttribute("href") ===
            `mailto:${email}?subject=${encodeURIComponent(pack.deletionSubject)}`,
        ),
      ).toBe(true);
    });

    it(`puts spaces around the email in ${locale} privacy and terms sections`, () => {
      for (const path of ["/privacy", "/terms"]) {
        const { container } = renderRoute(route(path), locale);
        const blocks = [...container.querySelectorAll("p, li")]
          .map((node) => node.textContent ?? "")
          .filter((text) => text.includes(email));
        expect(blocks.length).toBeGreaterThan(0);
        // ایمیل به کلمه‌های کناری نچسبیده است (فاصله پیش از آن؛ پس از آن فاصله، نقطه یا پایان متن)
        for (const text of blocks) {
          let start = text.indexOf(email);
          while (start !== -1) {
            expect(text[start - 1] ?? " ").toMatch(/\s/);
            expect(text[start + email.length] ?? " ").toMatch(/[\s.]/);
            start = text.indexOf(email, start + email.length);
          }
        }
      }
    });
  }
});

describe("pricing with plans from the app API", () => {
  const plan = (slug: string, extra: Record<string, unknown>) => ({
    slug,
    name: slug,
    description: "",
    isFree: false,
    monthly: null,
    yearly: null,
    usdMonthly: null,
    usdYearly: null,
    features: [],
    limits: [],
    popular: false,
    ...extra,
  });
  const remotePlans = {
    plans: [
      plan("free", { isFree: true, monthly: 0, yearly: 0, usdMonthly: 0, usdYearly: 0 }),
      plan("startup", { monthly: 399000, yearly: 3990000, usdMonthly: 29, usdYearly: 290 }),
      // قیمت اعلام نشده: «تماس بگیرید»، نه رایگان
      plan("custom", {}),
    ],
    comparison: { plans: [], rows: [] },
  };
  const pricing = routes.find(([path]) => path === "/pricing")!;
  const offers = (html: string) =>
    [...html.matchAll(/"price":"([0-9.]+)","priceCurrency":"([A-Z]+)"/g)].map((m) => [m[1], m[2]]);

  it("shows toman on the Persian site and keeps unannounced prices as contact", () => {
    const { container } = renderRoute(pricing, "fa", { remotePlans });
    const text = container.textContent ?? "";
    expect(text).toContain("۳۹۹٬۰۰۰");
    expect(text).toContain("تومان / ماه");
    expect(text).toContain("تماس بگیرید");
    expect(text).not.toContain("$");
  });

  it("shows dollars in every other language", () => {
    for (const locale of ["en", "tr", "ar"] as const) {
      const { container } = renderRoute(pricing, locale, { remotePlans });
      const text = container.textContent ?? "";
      expect(text, locale).toContain("$29");
      expect(text, locale).not.toContain("399");
    }
    const { container } = renderRoute(pricing, "en", { remotePlans });
    expect(container.textContent).toContain("Contact us");
  });

  it("uses the page currency in the offers structured data", () => {
    const fa = renderRoute(pricing, "fa", { remotePlans });
    const en = renderRoute(pricing, "en", { remotePlans });
    // JSON-LD scripts are removed from container; read them from the raw markup instead
    expect(offers(fa.html)).toEqual([
      ["0", "IRR"],
      ["3990000", "IRR"],
    ]);
    expect(offers(en.html)).toEqual([
      ["0", "USD"],
      ["29", "USD"],
    ]);
  });
});

describe("pricing fallback plans when the plans API is unreachable", () => {
  const pricing = routes.find(([path]) => path === "/pricing")!;
  const offers = (html: string) =>
    [...html.matchAll(/"name":"([^"]+)","price":"([0-9.]+)","priceCurrency":"([A-Z]+)"/g)].map(
      (m) => [m[1], m[2], m[3]],
    );
  const cards = (container: HTMLElement) => [...container.querySelectorAll(".lg\\:grid-cols-4 h3")];
  const popular = (container: HTMLElement) =>
    cards(container)
      .filter((h3) => h3.closest(".ring-2"))
      .map((h3) => h3.textContent);

  it("shows the four public plans in order with toman prices on the Persian site", () => {
    const { container, html } = renderRoute(pricing, "fa");
    expect(cards(container).map((h3) => h3.textContent)).toEqual([
      "رایگان",
      "استارتاپ",
      "حرفه‌ای",
      "تجاری",
    ]);
    const text = container.textContent ?? "";
    for (const price of ["۳۹۹٬۰۰۰", "۱٬۴۹۰٬۰۰۰", "۵٬۰۰۰٬۰۰۰"]) expect(text).toContain(price);
    expect(text).not.toContain("سازمانی");
    expect(text).not.toContain("$");
    expect(popular(container)).toEqual(["حرفه‌ای"]);
    // چهار کارت در شبکه چهارستونه
    expect(container.querySelector(".lg\\:grid-cols-4")?.children).toHaveLength(4);
    // جدول مقایسه همان چهار پلن
    expect(
      [...container.querySelectorAll("thead th")].slice(1).map((th) => th.textContent),
    ).toEqual(["رایگان", "استارتاپ", "حرفه‌ای", "تجاری"]);
    expect(offers(html)).toEqual([
      ["رایگان", "0", "IRR"],
      ["استارتاپ", "3990000", "IRR"],
      ["حرفه‌ای", "14900000", "IRR"],
      ["تجاری", "50000000", "IRR"],
    ]);
  });

  it("shows dollar prices and the localized plan names in other languages", () => {
    const signup = structuredClone(DEFAULT_SETTINGS);
    signup.auth.signupUrl = "https://app.example.test/signup";
    const en = renderRoute(pricing, "en", { settings: signup });
    expect(cards(en.container).map((h3) => h3.textContent)).toEqual([
      "Free",
      "Startup",
      "Pro",
      "Business",
    ]);
    const text = en.container.textContent ?? "";
    for (const price of ["$29", "$59", "$99"]) expect(text).toContain(price);
    expect(text).not.toContain("Contact us");
    expect(text).not.toContain("Contact sales");
    expect(popular(en.container)).toEqual(["Pro"]);
    // Every priced plan, Business included, has the same button to sign-up: none goes to /contact
    const ctas = [...en.container.querySelectorAll(".lg\\:grid-cols-4 a")].map((a) => [
      a.textContent?.trim(),
      a.getAttribute("href"),
    ]);
    expect(ctas.map(([label]) => label)).toEqual([
      "Get started",
      "Start free",
      "Start free",
      "Start free",
    ]);
    for (const [, href] of ctas) expect(href).toBe("https://app.example.test/signup");
    expect(offers(en.html)).toEqual([
      ["Free", "0", "USD"],
      ["Startup", "29", "USD"],
      ["Pro", "59", "USD"],
      ["Business", "99", "USD"],
    ]);
    const tr = renderRoute(pricing, "tr");
    expect(cards(tr.container).map((h3) => h3.textContent)).toEqual([
      "Ücretsiz",
      "Girişim",
      "Profesyonel",
      "İşletme",
    ]);
    expect(tr.container.textContent).toContain("$59");
  });

  it("labels the yearly toggle as two months free, since yearly is 10x monthly", () => {
    const settings = structuredClone(DEFAULT_SETTINGS);
    settings.plans = { ...settings.plans, showYearly: true };
    const fa = renderRoute(pricing, "fa", { settings }).container.textContent ?? "";
    expect(fa).toContain("۲ ماه رایگان");
    expect(fa).not.toContain("۲۰٪");
    const en = renderRoute(pricing, "en", { settings }).container.textContent ?? "";
    expect(en).toContain("2 months free");
    expect(en).not.toContain("20% off");
  });

  it("keeps calls and AI off the fallback plans when those features are switched off", () => {
    const settings = structuredClone(DEFAULT_SETTINGS);
    settings.videoCall.enabled = false;
    settings.aiMarketing.enabled = false;
    const { container } = renderRoute(pricing, "fa", { settings });
    expect(cards(container)).toHaveLength(4);
    const text =
      (container.querySelector(".lg\\:grid-cols-4")?.textContent ?? "") +
      (container.querySelector("table")?.textContent ?? "");
    expect(text).toContain("تعداد اپراتور");
    for (const word of ["تماس صوتی", "مرکز تماس", "ضبط تماس", "هوش مصنوعی"])
      expect(text).not.toContain(word);
  });
});

describe("pricing tabs: human support and human + AI", () => {
  afterEach(() => {
    state.search = {};
  });
  const plan = (slug: string, group: string | undefined, extra: Record<string, unknown> = {}) => ({
    slug,
    name: `plan-${slug}`,
    description: "",
    isFree: false,
    monthly: null,
    yearly: null,
    usdMonthly: null,
    usdYearly: null,
    features: [],
    limits: [],
    popular: false,
    ...(group ? { group } : {}),
    ...extra,
  });
  const comparison = (names: string[]) => ({
    plans: names,
    rows: [{ label: "تعداد اپراتور", values: names.map(() => "۱") }],
  });
  const remotePlans = {
    plans: [
      plan("free", "human", { isFree: true, monthly: 0, yearly: 0, usdMonthly: 0, usdYearly: 0 }),
      plan("basic", "human", { monthly: 200000, usdMonthly: 10 }),
      plan("ai-start", "human_ai", { monthly: 300000, usdMonthly: 15, popular: true }),
      plan("ai-pro", "human_ai", { monthly: 900000, usdMonthly: 45 }),
    ],
    comparison: comparison(["plan-free", "plan-basic", "plan-ai-start", "plan-ai-pro"]),
    comparisons: {
      human: comparison(["plan-free", "plan-basic"]),
      human_ai: comparison(["plan-ai-start", "plan-ai-pro"]),
    },
  };
  const pricing = routes.find(([path]) => path === "/pricing")!;
  const withPlans = (patch: (settings: typeof DEFAULT_SETTINGS) => void = () => {}) => {
    const settings = structuredClone(DEFAULT_SETTINGS);
    patch(settings);
    return { remotePlans, settings };
  };
  const selectedTab = (container: HTMLElement) =>
    container.querySelector('[role="tab"][aria-selected="true"]')?.id;
  const panel = (container: HTMLElement, group: string) =>
    container.querySelector<HTMLElement>(`#pricing-panel-${group}`);

  it("server-renders both panels and hides the inactive one", () => {
    const { container } = renderRoute(pricing, "fa", withPlans());
    const tabs = container.querySelectorAll('[role="tablist"] [role="tab"]');
    expect([...tabs].map((t) => t.textContent)).toEqual(["پشتیبانی انسانی", "انسان + هوش مصنوعی"]);
    // Default setting: human_ai
    expect(selectedTab(container)).toBe("pricing-tab-human_ai");
    const human = panel(container, "human");
    const ai = panel(container, "human_ai");
    expect(human?.getAttribute("role")).toBe("tabpanel");
    expect(human?.hasAttribute("hidden")).toBe(true);
    expect(ai?.hasAttribute("hidden")).toBe(false);
    expect(ai?.getAttribute("aria-labelledby")).toBe("pricing-tab-human_ai");
    expect(container.querySelector("#pricing-tab-human")?.getAttribute("aria-controls")).toBe(
      "pricing-panel-human",
    );
    expect(container.querySelector("#pricing-tab-human")?.getAttribute("tabindex")).toBe("-1");
    // Every plan is in the HTML, each in its own panel, with its own comparison table
    expect(human?.textContent).toContain("plan-basic");
    expect(human?.textContent).not.toContain("plan-ai-start");
    expect(ai?.textContent).toContain("plan-ai-pro");
    expect(ai?.textContent).not.toContain("plan-free");
    expect([...(human?.querySelectorAll("th") ?? [])].map((th) => th.textContent)).toEqual([
      "امکانات",
      "plan-free",
      "plan-basic",
    ]);
    // The popular badge comes from the plan, not from its position
    expect(ai?.textContent).toContain("پیشنهادی");
    expect(human?.textContent).not.toContain("پیشنهادی");
  });

  it("sizes each panel's card grid to its number of plans", () => {
    const { container } = renderRoute(pricing, "fa", withPlans());
    // Two plans per tab: two centred columns, no empty third column
    for (const group of ["human", "human_ai"]) {
      const grid = panel(container, group)?.firstElementChild;
      expect(grid?.className).toContain("sm:grid-cols-2");
      expect(grid?.className).toContain("mx-auto");
      expect(grid?.className).not.toContain("sm:grid-cols-3");
    }
    // The one-list page without tabs is sized the same way: four plans sit in one row of four
    const allHuman = {
      ...remotePlans,
      plans: remotePlans.plans.map((p) => ({ ...p, group: "human" as const })),
    };
    const single = renderRoute(pricing, "fa", { remotePlans: allHuman });
    expect(allHuman.plans).toHaveLength(4);
    expect(single.container.querySelector(".lg\\:grid-cols-4")).not.toBeNull();
    expect(single.container.querySelector(".sm\\:grid-cols-3")).toBeNull();
  });

  it("opens the tab chosen in the admin settings", () => {
    const { container } = renderRoute(
      pricing,
      "fa",
      withPlans((s) => {
        s.plans.defaultTab = "human";
      }),
    );
    expect(selectedTab(container)).toBe("pricing-tab-human");
    expect(panel(container, "human_ai")?.hasAttribute("hidden")).toBe(true);
  });

  it("lets ?plans= override the setting", () => {
    state.search = { plans: "human" };
    expect(selectedTab(renderRoute(pricing, "fa", withPlans()).container)).toBe(
      "pricing-tab-human",
    );
    state.search = { plans: "ai" };
    const { container } = renderRoute(
      pricing,
      "fa",
      withPlans((s) => {
        s.plans.defaultTab = "human";
      }),
    );
    expect(selectedTab(container)).toBe("pricing-tab-human_ai");
  });

  it("renders one list without tabs when a group has no plans", () => {
    const humanOnly = {
      ...remotePlans,
      plans: remotePlans.plans.filter((p) => p.group === "human"),
    };
    const { container } = renderRoute(pricing, "fa", { remotePlans: humanOnly });
    expect(container.querySelector('[role="tablist"]')).toBeNull();
    expect(container.querySelector('[role="tabpanel"]')).toBeNull();
    expect(container.textContent).toContain("plan-basic");
    // Plans from an older API carry no group: they all count as human, so no tabs either
    const legacy = renderRoute(pricing, "fa", {
      remotePlans: { ...remotePlans, plans: remotePlans.plans.map(({ group: _g, ...p }) => p) },
    });
    expect(legacy.container.querySelector('[role="tablist"]')).toBeNull();
    expect(legacy.container.textContent).toContain("plan-ai-pro");
    // The one table has a column for every plan shown, not the stale two-column "human" table
    expect([...legacy.container.querySelectorAll("th")].map((th) => th.textContent)).toEqual([
      "امکانات",
      "plan-free",
      "plan-basic",
      "plan-ai-start",
      "plan-ai-pro",
    ]);
  });

  it("shows no made-up plans when the AI switch hides every synced plan", () => {
    const aiOnly = {
      ...remotePlans,
      plans: remotePlans.plans.filter((p) => p.group === "human_ai"),
    };
    const settings = structuredClone(DEFAULT_SETTINGS);
    settings.aiMarketing.enabled = false;
    const { container } = renderRoute(pricing, "fa", { remotePlans: aiOnly, settings });
    expect(container.textContent).not.toContain("plan-ai-start");
    expect(container.textContent).not.toContain("استارتاپ");
    expect(container.textContent).not.toContain("۳۹۹٬۰۰۰");
    expect(container.querySelector("table")).toBeNull();
  });

  it("hides the human + AI tab and its plans when AI is switched off", () => {
    const { container } = renderRoute(
      pricing,
      "fa",
      withPlans((s) => {
        s.aiMarketing.enabled = false;
      }),
    );
    expect(container.querySelector('[role="tablist"]')).toBeNull();
    expect(container.textContent).toContain("plan-basic");
    expect(container.textContent).not.toContain("plan-ai-start");
    expect(container.textContent).not.toContain("انسان + هوش مصنوعی");
  });

  it("gives a priced plan the normal button whatever its slug, and Contact sales only without a price", () => {
    const settings = structuredClone(DEFAULT_SETTINGS);
    settings.auth.signupUrl = "https://app.example.test/signup";
    const aiPlans = {
      ...remotePlans,
      plans: [
        ...remotePlans.plans.filter((p) => p.group === "human"),
        // Old and new slugs of the Business plan, moved into the Human + AI tab with a price
        plan("enterprise", "human_ai", { monthly: 5000000, yearly: 50000000, usdMonthly: 99 }),
        plan("business", "human_ai", { monthly: 6000000, yearly: 60000000, usdMonthly: 129 }),
        // No price at all: the only card that asks to contact sales
        plan("custom", "human_ai"),
      ],
      comparisons: {
        ...remotePlans.comparisons,
        human_ai: comparison(["plan-enterprise", "plan-business", "plan-custom"]),
      },
    };
    for (const [locale, start, contact] of [
      ["fa", "شروع رایگان", "تماس با فروش"],
      ["en", "Start free", "Contact sales"],
    ] as const) {
      const { container } = renderRoute(pricing, locale, { remotePlans: aiPlans, settings });
      const ai = panel(container, "human_ai");
      const ctas = Object.fromEntries(
        [...(ai?.querySelectorAll("h3") ?? [])].map((h3) => {
          const a = h3.closest(".rounded-2xl")?.querySelector("a");
          return [h3.textContent, [a?.textContent?.trim(), a?.getAttribute("href")]];
        }),
      );
      expect(ctas, locale).toEqual({
        "plan-enterprise": [start, "https://app.example.test/signup"],
        "plan-business": [start, "https://app.example.test/signup"],
        "plan-custom": [contact, expect.stringMatching(/\/contact$/)],
      });
    }
  });

  it("translates the tab labels", () => {
    const labels = (locale: Locale) =>
      [...renderRoute(pricing, locale, withPlans()).container.querySelectorAll('[role="tab"]')].map(
        (t) => t.textContent,
      );
    expect(labels("en")).toEqual(["Human support", "Human + AI"]);
    expect(labels("tr")).toEqual(["İnsan desteği", "İnsan + Yapay Zekâ"]);
  });
});
