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

import { CafeBazaarBadge } from "@/components/site/brand-icons";
import { retiredCatalogPath } from "@/lib/catalog-retired";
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

/** The element of one public route component with the test fixtures (and its loader state). */
function routeElement(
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
  return {
    post,
    element: (
      <QueryClientProvider client={new QueryClient()}>
        <SiteLanguageProvider settings={settings} locale={language} messages={messages}>
          <Component />
        </SiteLanguageProvider>
      </QueryClientProvider>
    ),
  };
}

/** Server-renders one public route component with the test fixtures. */
function renderRoute(entry: RouteEntry, language: Locale, data: Record<string, unknown> = {}) {
  const { element, post } = routeElement(entry, language, data);
  const html = renderToStaticMarkup(element);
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
  const panel = (container: HTMLElement, group: string) =>
    container.querySelector<HTMLElement>(`#pricing-panel-${group}`);
  const cards = (root: HTMLElement | null | undefined) =>
    [...(root?.querySelectorAll(".grid.mb-10 h3") ?? [])].map((h3) => h3.textContent);
  const popular = (container: HTMLElement) =>
    [...container.querySelectorAll(".grid.mb-10 h3")]
      .filter((h3) => h3.closest(".ring-2"))
      .map((h3) => h3.textContent);
  const tableHeads = (root: HTMLElement | null | undefined) =>
    [...(root?.querySelectorAll("thead th") ?? [])].slice(1).map((th) => th.textContent);

  it("shows the three public plans in one list, no tabs, with toman prices on the Persian site", () => {
    const { container, html } = renderRoute(pricing, "fa");
    expect(container.querySelector('[role="tablist"]')).toBeNull();
    expect(cards(container)).toEqual(["رایگان", "رشد", "حرفه‌ای"]);
    const text = container.textContent ?? "";
    for (const price of ["۵۹۰٬۰۰۰", "۱٬۴۹۰٬۰۰۰"]) expect(text).toContain(price);
    expect(text).not.toContain("استارتاپ");
    expect(text).not.toContain("$");
    expect(popular(container)).toEqual(["حرفه‌ای"]);
    expect(tableHeads(container)).toEqual(["رایگان", "رشد", "حرفه‌ای"]);
    expect(text).not.toContain("تیم بزرگ‌تری");
    expect(offers(html)).toEqual([
      ["رایگان", "0", "IRR"],
      ["رشد", "5900000", "IRR"],
      ["حرفه‌ای", "14900000", "IRR"],
    ]);
  });

  it("shows dollar prices and the localized plan names in other languages", () => {
    const signup = structuredClone(DEFAULT_SETTINGS);
    signup.auth.signupUrl = "https://app.example.test/signup";
    const en = renderRoute(pricing, "en", { settings: signup });
    expect(cards(en.container)).toEqual(["Free", "Growth", "Pro"]);
    const text = en.container.textContent ?? "";
    for (const price of ["$19", "$39"]) expect(text).toContain(price);
    expect(text).not.toContain("Contact us");
    expect(text).not.toContain("Contact sales");
    expect(popular(en.container)).toEqual(["Pro"]);
    // Every plan goes to sign-up: none goes to /contact
    const ctas = [...en.container.querySelectorAll('.grid.mb-10 a:not([href*="/download/"])')];
    expect(ctas).toHaveLength(3);
    for (const a of ctas) expect(a.getAttribute("href")).toBe("https://app.example.test/signup");
    expect(offers(en.html)).toEqual([
      ["Free", "0", "USD"],
      ["Growth", "19", "USD"],
      ["Pro", "39", "USD"],
    ]);
    const tr = renderRoute(pricing, "tr");
    expect(cards(tr.container)).toEqual(["Ücretsiz", "Büyüme", "Profesyonel"]);
    expect(tr.container.textContent).toContain("$39");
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
    // Every plan stays; only its call and AI rows go
    expect(container.querySelector('[role="tablist"]')).toBeNull();
    expect(cards(container)).toEqual(["رایگان", "رشد", "حرفه‌ای"]);
    expect(tableHeads(container)).toEqual(["رایگان", "رشد", "حرفه‌ای"]);
    const text =
      (container.querySelector(".grid.mb-10")?.textContent ?? "") +
      (container.querySelector("table")?.textContent ?? "");
    expect(text).toContain("تعداد اپراتور");
    for (const word of ["تماس صوتی", "مرکز تماس", "ضبط تماس", "هوش مصنوعی"])
      expect(text).not.toContain(word);
  });
});

describe("app icons on the pricing cards", () => {
  it("links every listed app to its own page, on every plan", () => {
    const pricing = routes.find(([path]) => path === "/pricing")!;
    const apps = [
      { platform: "ios", slug: "webyar-ios", downloadUrl: "" },
      {
        platform: "android",
        slug: "webyar-android",
        downloadUrl: "https://app.example.test/a.apk",
      },
      { platform: "mac", slug: "webyar-mac", downloadUrl: "https://app.example.test/a.dmg" },
    ];
    const { container } = renderRoute(pricing, "fa", { apps });
    const cards = [...container.querySelectorAll(".grid.mb-10 h3")].map(
      (h3) => h3.closest(".rounded-2xl")!.textContent ?? "",
    );
    expect(cards).toHaveLength(3);
    expect(container.querySelectorAll('.grid.mb-10 a[href*="/download/"]')).toHaveLength(9);
    for (const text of cards) {
      expect(text).toContain("اپلیکیشن‌هاآیفوناندرویدمک");
    }
  });
});

describe("retired catalog pages", () => {
  it("sends the removed pages to their list and leaves unknown slugs a 404", () => {
    for (const slug of ["real-estate", "education", "saas", "services"])
      expect(retiredCatalogPath("solution", slug)).toBe("/solutions");
    expect(retiredCatalogPath("product", "api")).toBe("/products");
    expect(retiredCatalogPath("solution", "api")).toBeNull();
    expect(retiredCatalogPath("product", "nope")).toBeNull();
  });
});

describe("Cafe Bazaar badge", () => {
  const badge = (locale: "fa" | "en") => {
    const html = renderToStaticMarkup(
      <SiteLanguageProvider settings={DEFAULT_SETTINGS} locale={locale}>
        <CafeBazaarBadge />
      </SiteLanguageProvider>,
    );
    return html.match(/href="([^"]+)"/)?.[1] ?? null;
  };
  it("is on the Persian site only", () => {
    expect(badge("fa")).toBe("https://cafebazaar.ir/app/com.webyar.ai");
    expect(badge("en")).toBeNull();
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
      expect(grid?.className).toContain("md:grid-cols-2");
      expect(grid?.className).toContain("mx-auto");
      expect(grid?.className).not.toContain("grid-cols-3");
    }
    // The one-list page without tabs is sized the same way: four plans sit in one row of four
    const allHuman = {
      ...remotePlans,
      plans: remotePlans.plans.map((p) => ({ ...p, group: "human" as const })),
    };
    const single = renderRoute(pricing, "fa", { remotePlans: allHuman });
    expect(allHuman.plans).toHaveLength(4);
    expect(single.container.querySelector(".xl\\:grid-cols-4")).not.toBeNull();
    expect(single.container.querySelector(".lg\\:grid-cols-3")).toBeNull();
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
      ["fa", "انتخاب این پلن", "تماس با فروش"],
      ["en", "Choose this plan", "Contact sales"],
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

  describe("free-trial banner", () => {
    const trialBanner = (container: HTMLElement) =>
      container.querySelector("#pricing-trial-title")?.closest("section") ?? null;

    it("shows the app's trial days in the Human + AI panel, with Persian digits", () => {
      const { container } = renderRoute(pricing, "fa", {
        ...withPlans(),
        remotePlans: { ...remotePlans, signupTrialDays: 21 },
      });
      const banner = trialBanner(container);
      expect(banner?.closest("#pricing-panel-human_ai")).not.toBeNull();
      expect(panel(container, "human")?.querySelector("#pricing-trial-title")).toBeNull();
      expect(banner?.textContent).toContain("۲۱ روز آزمایش رایگان با همهٔ امکانات");
      expect(banner?.textContent).toContain("بلافاصله بعد از ثبت‌نام، بدون پرداخت");
      expect(banner?.textContent).not.toContain("21");
      expect(banner?.textContent).not.toContain("۱۴");
      const link = banner?.querySelector("a");
      expect(link?.textContent).toBe("شروع آزمایش رایگان");
      // The same sign-up address as the cards' "Start free"
      expect(link?.getAttribute("href")).toBe(DEFAULT_SETTINGS.auth.signupUrl);
      // Above the panel's cards
      const firstCard = panel(container, "human_ai")?.querySelector("h3");
      expect(
        banner &&
          firstCard &&
          banner.compareDocumentPosition(firstCard) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    });

    it("translates the banner in every language", () => {
      const data = { ...withPlans(), remotePlans: { ...remotePlans, signupTrialDays: 7 } };
      const text = (locale: Locale) => trialBanner(renderRoute(pricing, locale, data).container);
      expect(text("en")?.textContent).toContain("Try everything free for 7 days");
      expect(text("en")?.textContent).toContain("Starts the moment you sign up, no payment");
      expect(text("en")?.textContent).toContain("Start free trial");
      expect(text("tr")?.textContent).toContain("7 gün boyunca her şeyi ücretsiz deneyin");
      expect(text("tr")?.textContent).toContain("Ücretsiz denemeyi başlat");
      expect(text("ar")?.textContent).toContain("جرّب كل شيء مجانًا لمدة 7 يومًا");
      expect(text("ar")?.textContent).toContain("ابدأ التجربة المجانية");
      expect(text("en")?.textContent).not.toMatch(/[\u0600-\u06ff]/);
    });

    it("renders nothing when the app reports no trial", () => {
      for (const signupTrialDays of [null, 0, undefined]) {
        const { container } = renderRoute(pricing, "fa", {
          remotePlans: { ...remotePlans, signupTrialDays },
        });
        expect(container.querySelector("#pricing-trial-title")).toBeNull();
        expect(container.textContent).not.toContain("آزمایش رایگان");
      }
      // The site's own fallback plans never get one either
      expect(renderRoute(pricing, "fa").container.textContent).not.toContain("آزمایش رایگان");
    });

    it("sits above the single plan list when the page has no tabs", () => {
      const humanOnly = {
        ...remotePlans,
        plans: remotePlans.plans.filter((p) => p.group === "human"),
        signupTrialDays: 10,
      };
      const { container } = renderRoute(pricing, "fa", { remotePlans: humanOnly });
      expect(container.querySelector('[role="tablist"]')).toBeNull();
      const banner = trialBanner(container);
      expect(banner?.textContent).toContain("۱۰ روز آزمایش رایگان");
      const firstCard = container.querySelector("h3");
      expect(
        banner &&
          firstCard &&
          banner.compareDocumentPosition(firstCard) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    });
  });

  describe("bigger-team pointer", () => {
    // The Human tab tops out at 3 operators; ai-pro has 10. Business-like plan in the other tab:
    // the priciest, unlimited operators, listed first on purpose
    const operators: Record<string, number | null> = {
      free: 1,
      basic: 3,
      "ai-start": 3,
      "ai-pro": 10,
    };
    const withOperators = <P extends { slug: string }>(p: P) => ({
      ...p,
      maxOperators: operators[p.slug],
    });
    const withBigger = (extra: Record<string, unknown> = {}) => {
      const plans = [
        ...remotePlans.plans.filter((p) => p.group === "human").map(withOperators),
        plan("team-xl", "human_ai", {
          monthly: 2500000,
          usdMonthly: 99,
          maxOperators: null,
          ...extra,
        }),
        ...remotePlans.plans.filter((p) => p.group === "human_ai").map(withOperators),
      ];
      const names = (group?: string) =>
        plans.filter((p) => !group || p.group === group).map((p) => p.name);
      return {
        plans,
        comparison: comparison(names()),
        comparisons: {
          human: comparison(names("human")),
          human_ai: comparison(names("human_ai")),
        },
      };
    };
    const pointerButton = (container: HTMLElement) =>
      [...container.querySelectorAll("button")].find((b) =>
        ["دیدن پلن", "See plan", "Planı gör", "عرض الخطة"].includes(b.textContent ?? ""),
      );

    it("names the priciest plan of the other tab with more operators, and its unlimited operators", () => {
      const { container } = renderRoute(pricing, "fa", { remotePlans: withBigger() });
      const human = panel(container, "human");
      expect(human?.textContent).toContain(
        "تیم بزرگ‌تری دارید؟ پلن «plan-team-xl» با اپراتور نامحدود در تب «انسان + هوش مصنوعی» است.",
      );
      expect(pointerButton(human!)?.getAttribute("aria-controls")).toBe("pricing-panel-human_ai");
      expect(pointerButton(panel(container, "human_ai")!)).toBeUndefined();
      expect(panel(container, "human_ai")?.textContent).not.toContain("تیم بزرگ‌تری");
      // Under the human cards, before its comparison table
      const lastCard = [...(human?.querySelectorAll("h3") ?? [])].at(-1);
      const button = pointerButton(human!);
      expect(
        lastCard &&
          button &&
          lastCard.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      const en = renderRoute(pricing, "en", { remotePlans: withBigger() }).container;
      expect(panel(en, "human")?.textContent).toContain(
        "Bigger team? The plan-team-xl plan, with unlimited operators, is in the Human + AI tab.",
      );
      expect(pointerButton(en)?.textContent).toBe("See plan");
      const tr = renderRoute(pricing, "tr", { remotePlans: withBigger() }).container;
      expect(pointerButton(tr)?.textContent).toBe("Planı gör");
    });

    it("leaves the operators out when the plan's operators are limited", () => {
      const { container } = renderRoute(pricing, "fa", {
        remotePlans: withBigger({ maxOperators: 50 }),
      });
      expect(panel(container, "human")?.textContent).toContain(
        "تیم بزرگ‌تری دارید؟ پلن «plan-team-xl» در تب «انسان + هوش مصنوعی» است.",
      );
      expect(container.textContent).not.toContain("اپراتور نامحدود");
    });

    it("renders nothing when no plan of the other tab has more operators, or there are no tabs", () => {
      // The human tab's own plan has unlimited operators: a pricier unlimited plan is not more
      const humanUnlimited = withBigger();
      humanUnlimited.plans = humanUnlimited.plans.map((p) =>
        p.slug === "basic" ? { ...p, maxOperators: null } : p,
      );
      const unlimited = renderRoute(pricing, "fa", { remotePlans: humanUnlimited }).container;
      expect(unlimited.querySelector('[role="tablist"]')).not.toBeNull();
      expect(unlimited.textContent).not.toContain("تیم بزرگ‌تری");
      expect(pointerButton(unlimited)).toBeUndefined();
      // Pricier but with the same operators: still nothing
      const samePlans = withBigger({ maxOperators: 3 });
      samePlans.plans = samePlans.plans.map((p) =>
        p.slug === "ai-pro" ? { ...p, maxOperators: 3 } : p,
      );
      const same = renderRoute(pricing, "fa", { remotePlans: samePlans }).container;
      expect(same.textContent).not.toContain("تیم بزرگ‌تری");
      // No operator limits sent at all (an older app): nothing either
      const noLimits = renderRoute(pricing, "fa", { remotePlans }).container;
      expect(noLimits.textContent).not.toContain("تیم بزرگ‌تری");
      // No tabs (the AI switch hides the other tab): nothing either
      const settings = structuredClone(DEFAULT_SETTINGS);
      settings.aiMarketing.enabled = false;
      const noTabs = renderRoute(pricing, "fa", { remotePlans: withBigger(), settings }).container;
      expect(noTabs.querySelector('[role="tablist"]')).toBeNull();
      expect(noTabs.textContent).not.toContain("تیم بزرگ‌تری");
    });

    it("decides by operators, never by slug", () => {
      // Slugs of today's lineup, but the human "business" tops out at 5 and startup-ai has 6
      const data = {
        plans: [
          plan("business", "human", { monthly: 3990000, usdMonthly: 59, maxOperators: 5 }),
          plan("startup-ai", "human_ai", { monthly: 599000, usdMonthly: 19, maxOperators: 6 }),
          plan("business-ai", "human_ai", { monthly: 5000000, usdMonthly: 79, maxOperators: 5 }),
        ],
        comparison: comparison(["plan-business", "plan-startup-ai", "plan-business-ai"]),
      };
      expect(
        panel(renderRoute(pricing, "fa", { remotePlans: data }).container, "human")?.textContent,
      ).toContain("تیم بزرگ‌تری دارید؟ پلن «plan-startup-ai» در تب «انسان + هوش مصنوعی» است.");
    });

    it("compares prices in the currency the page shows", () => {
      // The toman page's priciest plan is the dearest in dollars only on a cheap tier
      const data = { remotePlans: withBigger({ usdMonthly: 40 }) };
      expect(panel(renderRoute(pricing, "fa", data).container, "human")?.textContent).toContain(
        "پلن «plan-team-xl» با اپراتور نامحدود",
      );
      expect(panel(renderRoute(pricing, "en", data).container, "human")?.textContent).toContain(
        "Bigger team? The plan-ai-pro plan is in the Human + AI tab.",
      );
    });

    it("counts every human plan, and names no plan without a price in the shown currency", () => {
      // A human plan priced in toman only still counts by its operators on the dollar page
      const tomanOnlyHuman = withBigger();
      tomanOnlyHuman.plans.splice(
        2,
        0,
        plan("human-toman", "human", { monthly: 3000000, usdMonthly: null, maxOperators: null }),
      );
      for (const locale of ["fa", "en"] as const) {
        const page = renderRoute(pricing, locale, { remotePlans: tomanOnlyHuman }).container;
        expect(page.textContent, locale).not.toMatch(/تیم بزرگ‌تری|Bigger team/);
      }
      // A plan of the other tab without a dollar price is not named on the dollar page
      const noUsd = { remotePlans: withBigger({ usdMonthly: null }) };
      expect(panel(renderRoute(pricing, "en", noUsd).container, "human")?.textContent).toContain(
        "Bigger team? The plan-ai-pro plan is in the Human + AI tab.",
      );
    });

    it("switches to the Human + AI tab like a click on it, without a reload", async () => {
      const { render, fireEvent, screen } = await import("@testing-library/react");
      window.history.replaceState(null, "", "/pricing?utm=x");
      const scrollIntoView = vi.fn();
      Element.prototype.scrollIntoView = scrollIntoView;
      vi.stubGlobal(
        "fetch",
        vi.fn(async () => ({ ok: false, json: async () => ({}) })),
      );
      // framer-motion's in-view animations need one; jsdom has none
      vi.stubGlobal(
        "IntersectionObserver",
        class {
          observe() {}
          unobserve() {}
          disconnect() {}
        },
      );
      const settings = structuredClone(DEFAULT_SETTINGS);
      settings.plans.defaultTab = "human";
      const { element } = routeElement(pricing, "fa", { remotePlans: withBigger(), settings });
      const { container } = render(element);
      try {
        expect(selectedTab(container)).toBe("pricing-tab-human");
        fireEvent.click(screen.getByRole("button", { name: "دیدن پلن" }));
        expect(selectedTab(container)).toBe("pricing-tab-human_ai");
        expect(panel(container, "human_ai")?.hidden).toBe(false);
        expect(panel(container, "human")?.hidden).toBe(true);
        const url = new URL(window.location.href);
        expect(url.pathname).toBe("/pricing");
        expect(url.searchParams.get("plans")).toBe("ai");
        expect(url.searchParams.get("utm")).toBe("x");
        expect(document.activeElement?.id).toBe("pricing-tab-human_ai");
        expect(scrollIntoView).toHaveBeenCalledTimes(1);
      } finally {
        // @ts-expect-error jsdom has no scrollIntoView of its own
        delete Element.prototype.scrollIntoView;
        vi.unstubAllGlobals();
        window.history.replaceState(null, "", "/");
      }
    });
  });

  describe("monthly AI credit in the limits", () => {
    const AI_LABEL = "اعتبار هوش مصنوعی ماهانه";
    const withCredit = () => ({
      ...remotePlans,
      plans: remotePlans.plans.map((p) =>
        p.slug === "ai-start"
          ? {
              ...p,
              limits: [
                { label: "تعداد اپراتور", value: "۲" },
                { label: "تعداد مخاطب", value: "۱٬۰۰۰" },
                { label: "تعداد دامنه", value: "۱" },
              ],
              aiCredit: { toman: 150_000, usd: 2, conversations: 300 },
            }
          : p.slug === "ai-pro"
            ? { ...p, aiCredit: { toman: 500_000, usd: null, conversations: 1000 } }
            : { ...p, aiCredit: null },
      ),
    });
    const card = (container: HTMLElement, name: string) =>
      [...container.querySelectorAll("h3")]
        .find((h) => h.textContent === name)
        ?.closest<HTMLElement>(".relative") ?? null;
    // The card's limits list: [label, value] in order
    const limits = (container: HTMLElement, name: string) =>
      [...(card(container, name)?.querySelectorAll("li") ?? [])]
        .map((li) => [...li.querySelectorAll("span")].map((span) => span.textContent))
        .filter((spans) => spans.length === 2);
    const aiRow = (container: HTMLElement, group: string) =>
      [...(panel(container, group)?.querySelectorAll("tbody tr") ?? [])]
        .map((tr) => [...tr.querySelectorAll("td")].map((td) => td.textContent))
        // a section title is a single cell
        .filter((cells) => cells.length > 1)
        .find(([label]) => /AI|هوش مصنوعی|Yapay|الذكاء/.test(label ?? ""));

    it("shows toman and about N conversations with Persian digits, after the operators", () => {
      const { container } = renderRoute(pricing, "fa", { remotePlans: withCredit() });
      expect(limits(container, "plan-ai-start").slice(0, 3)).toEqual([
        ["تعداد اپراتور", "۲"],
        [AI_LABEL, "۱۵۰٬۰۰۰ تومان (حدود ۳۰۰ گفتگو)"],
        ["تعداد دامنه", "۱"],
      ]);
      expect(limits(container, "plan-ai-pro")).toEqual([
        [AI_LABEL, "۵۰۰٬۰۰۰ تومان (حدود ۱٬۰۰۰ گفتگو)"],
      ]);
      // A plan without AI credit has no row
      expect(panel(container, "human")?.textContent).not.toContain(AI_LABEL);
      expect(card(container, "plan-basic")?.textContent).not.toContain("گفتگو)");
    });

    it("shows dollars in other languages and no row when the dollar amount is missing", () => {
      const en = renderRoute(pricing, "en", { remotePlans: withCredit() }).container;
      expect(limits(en, "plan-ai-start")[1]).toEqual([
        "Monthly AI credit",
        "$2 (about 300 conversations)",
      ]);
      // usd null on a dollar page: the row is left out, never a toman amount
      expect(limits(en, "plan-ai-pro")).toEqual([]);
      expect(en.textContent).not.toContain("Toman");
      expect(en.textContent).not.toContain("500,000");
      const tr = renderRoute(pricing, "tr", { remotePlans: withCredit() }).container;
      expect(limits(tr, "plan-ai-start")[1]).toEqual([
        "Aylık yapay zekâ kredisi",
        "$2 (yaklaşık 300 sohbet)",
      ]);
      const ar = renderRoute(pricing, "ar", { remotePlans: withCredit() }).container;
      expect(limits(ar, "plan-ai-start")[1]).toEqual([
        "رصيد الذكاء الاصطناعي الشهري",
        "$2 (نحو 300 محادثة)",
      ]);
    });

    it("rounds dollars to a whole dollar from $1 up and to cents below $1", () => {
      const priced = (startUsd: number, proUsd: number) => ({
        ...withCredit(),
        plans: withCredit().plans.map((p) =>
          p.slug === "ai-start"
            ? { ...p, aiCredit: { toman: 1_100_000, usd: startUsd, conversations: 2200 } }
            : p.slug === "ai-pro"
              ? { ...p, aiCredit: { toman: 40_000, usd: proUsd, conversations: 80 } }
              : p,
        ),
      });
      const en = renderRoute(pricing, "en", { remotePlans: priced(14.67, 0.5) }).container;
      expect(limits(en, "plan-ai-start")[1]).toEqual([
        "Monthly AI credit",
        "$15 (about 2,200 conversations)",
      ]);
      expect(limits(en, "plan-ai-pro")).toEqual([
        ["Monthly AI credit", "$0.50 (about 80 conversations)"],
      ]);
      expect(en.textContent).not.toContain("$14.67");
      expect(aiRow(en, "human_ai")).toEqual([
        "Monthly AI credit",
        "$15 (about 2,200 conversations)",
        "$0.50 (about 80 conversations)",
      ]);
      // Exactly $1 stays whole; just under $1 keeps its cents
      const edge = renderRoute(pricing, "en", { remotePlans: priced(1, 0.99) }).container;
      expect(limits(edge, "plan-ai-start")[1]?.[1]).toBe("$1 (about 2,200 conversations)");
      expect(limits(edge, "plan-ai-pro")[0]?.[1]).toBe("$0.99 (about 80 conversations)");
    });

    it("shows dollars with Latin digits on the Persian page for a foreign visitor", () => {
      const fa = renderRoute(pricing, "fa", {
        remotePlans: withCredit(),
        visitorUsd: true,
      }).container;
      expect(limits(fa, "plan-ai-start")[1]).toEqual([AI_LABEL, "$2 (حدود ۳۰۰ گفتگو)"]);
      // ai-pro has no dollar amount: no row, and no toman amount anywhere in the card
      expect(limits(fa, "plan-ai-pro")).toEqual([]);
      expect(card(fa, "plan-ai-start")?.textContent).not.toContain("۱۵۰٬۰۰۰");
      expect(card(fa, "plan-ai-pro")?.textContent).not.toContain("۵۰۰٬۰۰۰");
    });

    it("adds the row to the Human + AI comparison table only", () => {
      const fa = renderRoute(pricing, "fa", { remotePlans: withCredit() }).container;
      expect(aiRow(fa, "human_ai")).toEqual([
        AI_LABEL,
        "۱۵۰٬۰۰۰ تومان (حدود ۳۰۰ گفتگو)",
        "۵۰۰٬۰۰۰ تومان (حدود ۱٬۰۰۰ گفتگو)",
      ]);
      expect(aiRow(fa, "human")).toBeUndefined();
      const en = renderRoute(pricing, "en", { remotePlans: withCredit() }).container;
      expect(aiRow(en, "human_ai")).toEqual([
        "Monthly AI credit",
        "$2 (about 300 conversations)",
        "—",
      ]);
    });

    it("leaves the comparison without the row when no plan has a credit in the page currency", () => {
      const noUsd = {
        ...withCredit(),
        plans: withCredit().plans.map((p) =>
          p.aiCredit ? { ...p, aiCredit: { ...p.aiCredit, usd: null } } : p,
        ),
      };
      const en = renderRoute(pricing, "en", { remotePlans: noUsd }).container;
      expect(aiRow(en, "human_ai")).toBeUndefined();
      expect(en.textContent).not.toContain("Monthly AI credit");
      // Without any credit the Persian page has no row either
      const fa = renderRoute(pricing, "fa", withPlans()).container;
      expect(fa.textContent).not.toContain(AI_LABEL);
    });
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

describe("the WordPress plugin on the download page", () => {
  const download = routes.find((entry) => entry[0] === "/download")!;
  for (const locale of ["fa", "en", "tr", "ar"] as const) {
    it(`offers the zip in ${locale}, and the footer links to it`, () => {
      const { container } = renderRoute(download, locale);
      const section = container.querySelector("#wordpress")!;
      expect(section.querySelector("a[download]")?.getAttribute("href")).toBe(
        "https://app.webyar.ai/downloads/webyar-live-chat.zip",
      );
      expect(section.querySelectorAll("ol > li")).toHaveLength(3);
      // Persian-only letters: none may be left in another language, Arabic included.
      if (locale !== "fa") expect(section.textContent).not.toMatch(/[پچژگکی]/);
      const footer = { fa: "افزونه وردپرس", en: "WordPress plugin", tr: "WordPress eklentisi", ar: "إضافة ووردبريس" };
      expect(container.querySelector("footer")?.textContent).toContain(footer[locale]);
    });
  }
});
