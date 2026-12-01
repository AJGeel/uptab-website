import { describe, expect, it } from "vitest";

import type { BackgroundImage } from "@/features/backgrounds/types/catalogue";

import { oklchToHex } from "./oklch";
import { DEFAULT_ACCENT, photoAccent } from "./photo-accent";

const image = (accent?: string | null) => ({ id: "photo", accent }) as BackgroundImage;

describe("photoAccent", () => {
  it("fills with the colour from the catalogue", () => {
    const { color, accent } = photoAccent(image("#e690a6"));

    expect(color).not.toBeNull();
    expect(oklchToHex(accent.light.fill)).toBe("#e690a6");
  });

  it("falls back to UpTab's blue for a monochrome photo, or a catalogue from before accents", () => {
    expect(photoAccent(image(null))).toEqual({ color: null, accent: DEFAULT_ACCENT });
    expect(photoAccent(image())).toEqual({ color: null, accent: DEFAULT_ACCENT });
  });
});
