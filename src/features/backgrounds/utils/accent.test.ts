import { describe, expect, it } from "vitest";

import { accentForColour, accentForHue, pickAccent } from "./accent";
import { contrast, oklchToHex, rgbToOklch } from "./oklch";
import { UPTAB_ACCENTS } from "./uptab-accents";

/** A photo as raw RGB pixels: `count` pixels of each colour. */
const photo = (...parts: [rgb: [number, number, number], count: number][]) =>
  new Uint8Array(parts.flatMap(([rgb, count]) => Array.from({ length: count }, () => rgb).flat()));

describe("accent", () => {
  it("converts to OKLCH and back", () => {
    expect(oklchToHex(rgbToOklch({ r: 0x13, g: 0x8c, b: 0xd0 }))).toBe("#138cd0");
  });

  it("has no accent for a grey photo", () => {
    expect(pickAccent(photo([[200, 200, 200], 900], [[30, 30, 30], 100]))).toBeNull();
  });

  it("picks a vivid subject over a large dull sky", () => {
    const pick = pickAccent(photo([[140, 180, 210], 850], [[210, 90, 50], 150]));

    expect(pick?.sample.h).toBeGreaterThan(20);
    expect(pick?.sample.h).toBeLessThan(60);
  });

  it("reproduces UpTab's own accents at their hues", () => {
    for (const accent of UPTAB_ACCENTS) {
      const { 500: [l, , h] } = accent.ramp;
      const { light } = accentForHue(h);

      expect(light.fill.l).toBeCloseTo(l, 3);
    }
  });

  it("fills with the photo's own colour, and keeps text in a pastel readable", () => {
    const pastel = rgbToOklch({ r: 0xe6, g: 0x90, b: 0xa6 });
    const { light, dark } = accentForColour(pastel);

    expect(oklchToHex(light.fill)).toBe("#e690a6");
    expect(light.onFill.l).toBeLessThan(0.5);
    expect(contrast(light.text, light.neutrals.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(dark.text, dark.neutrals.surface)).toBeGreaterThanOrEqual(4.5);
  });

  it("leans the dark theme's greys most of the way to the photo's hue, keeping their lightness", () => {
    const { light, dark } = accentForColour({ l: 0.6, c: 0.12, h: 40 });

    const fromWarm = (hue: number) => Math.min(Math.abs(hue - 40), 360 - Math.abs(hue - 40));

    expect(dark.neutrals.surface.l).toBe(0.28);
    // Most of the way from UpTab's blue (264°) to the photo's 40°, not all of it
    expect(fromWarm(dark.neutrals.surface.h)).toBeGreaterThan(0);
    expect(fromWarm(dark.neutrals.surface.h)).toBeLessThan(fromWarm(264) / 2);
    expect(fromWarm(dark.neutrals.line.h)).toBeLessThan(fromWarm(264) / 2);
    expect(light.neutrals.line.h).toBe(264);
    expect(accentForHue(40).dark.neutrals.surface.h).toBe(264);
  });

  it("brightens a colour too dark to show as a fill", () => {
    expect(accentForColour({ l: 0.3, c: 0.08, h: 20 }).dark.fill.l).toBeCloseTo(0.45);
  });

  it("puts dark text on yellow fills, and on orange in the dark theme, like UpTab", () => {
    expect(accentForHue(90).light.onFill.l).toBeLessThan(0.5);
    expect(accentForHue(41.116).light.onFill.l).toBeCloseTo(1);
    expect(accentForHue(41.116).dark.onFill.l).toBeLessThan(0.5);
    expect(accentForHue(277).dark.onFill.l).toBeCloseTo(1);
  });
});
