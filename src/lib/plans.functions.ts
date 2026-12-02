import { createServerFn } from "@tanstack/react-start";
import type { RemotePlans } from "./plans";

/**
 * پلن‌های همگام‌شده با اپلیکیشن — null یعنی از پلن‌های پیش‌فرض سایت استفاده شود. قیمت تومانی
 * برای سایت فارسی و قیمت دلاری (usdMonthly/usdYearly) برای زبان‌های دیگر است. signupTrialDays
 * روزهای آزمایش رایگان ثبت‌نام تازه است (null = بدون آزمایش).
 */
export const fetchPublicPlans = createServerFn({ method: "GET" }).handler(
  async (): Promise<RemotePlans | null> => {
    const { loadRemotePlans } = await import("./plans.server");
    return await loadRemotePlans();
  },
);
