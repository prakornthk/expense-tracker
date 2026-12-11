import { describe, expect, it } from "vitest";
import manifest from "@/app/manifest";

/** AC 1 (ATLA-600): manifest สมบูรณ์ระดับ installable */
describe("PWA manifest", () => {
  const value = manifest();

  it("มี name/short_name/start_url/display: standalone", () => {
    expect(value.name).toBe("Expense Tracker");
    expect(value.short_name).toBeTruthy();
    expect(value.start_url).toBe("/");
    expect(value.display).toBe("standalone");
  });

  it("มี icons ครบ 192/512 + maskable", () => {
    const icons = value.icons ?? [];
    expect(icons.some((i) => i.sizes === "192x192")).toBe(true);
    expect(icons.some((i) => i.sizes === "512x512" && !i.purpose)).toBe(true);
    expect(icons.some((i) => i.purpose === "maskable")).toBe(true);
  });

  it("มี theme/background color", () => {
    expect(value.theme_color).toMatch(/^#[0-9a-f]{6}$/i);
    expect(value.background_color).toMatch(/^#[0-9a-f]{6}$/i);
  });
});
