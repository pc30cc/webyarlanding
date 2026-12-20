import { describe, expect, it } from "vitest";
import { FEATURE_LABELS_FA, planHasFeature } from "./plans";

// «حذف برند وب‌یار از ابزارک» follows the app's widget_powered_by_toggle (the workspace may
// switch the widget's "Powered by" credit off), not the deprecated remove_powered_by.
describe("remove-branding row", () => {
  it("reads the app's widget_powered_by_toggle", () => {
    expect(FEATURE_LABELS_FA["widget_powered_by_toggle"]).toBe("حذف برند وب‌یار از ابزارک");
    expect(FEATURE_LABELS_FA["remove_powered_by"]).toBeUndefined();
  });

  it("is ticked only for a plan that grants it", () => {
    expect(
      planHasFeature(
        { widget_powered_by_toggle: true, remove_powered_by: false },
        "widget_powered_by_toggle",
      ),
    ).toBe(true);
    expect(planHasFeature({ widget_powered_by_toggle: false }, "widget_powered_by_toggle")).toBe(
      false,
    );
    expect(planHasFeature({}, "widget_powered_by_toggle")).toBe(false);
  });
});
