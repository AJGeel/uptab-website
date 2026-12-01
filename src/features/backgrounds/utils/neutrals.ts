import { type Oklch, rgbToOklch } from "./oklch";

/** The greys an accent sits among, in one theme. */
export type Neutrals = {
  /** Panels and fields. */
  surface: Oklch;
  /** Body text. */
  ink: Oklch;
  /** Borders and tracks: gray-200. */
  line: Oklch;
};

/** The hue of UpTab's greys: a faint blue. */
const GREY_HUE = 264;
/** How far the dark greys lean from that blue to another hue: most of the way, not all. */
const LEAN = 0.7;

const radians = (degrees: number) => (degrees * Math.PI) / 180;

/** A grey, leant towards a hue in OKLab: lightness stays, so contrast does too. */
const lean = (grey: Oklch, hue: number): Oklch => {
  const a = grey.c * ((1 - LEAN) * Math.cos(radians(grey.h)) + LEAN * Math.cos(radians(hue)));
  const b = grey.c * ((1 - LEAN) * Math.sin(radians(grey.h)) + LEAN * Math.sin(radians(hue)));

  return { l: grey.l, c: Math.hypot(a, b), h: ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360 };
};

const DARK: Neutrals = {
  surface: { l: 0.28, c: 0.017, h: GREY_HUE },
  ink: { l: 0.96, c: 0.006, h: GREY_HUE },
  line: { l: 0.4, c: 0.017, h: GREY_HUE },
};

/**
 * UpTab's greys, from its tailwind.css. The dark theme's can lean towards
 * another hue, keeping their lightness, so contrast stays put.
 */
export const neutralsFor = (theme: "light" | "dark", hue?: number): Neutrals => {
  if (theme === "light") {
    return {
      surface: { l: 1, c: 0, h: 0 },
      ink: rgbToOklch({ r: 0x02, g: 0x0e, b: 0x2c }),
      line: { l: 0.928, c: 0.006, h: GREY_HUE },
    };
  }

  return hue === undefined
    ? DARK
    : { surface: lean(DARK.surface, hue), ink: lean(DARK.ink, hue), line: lean(DARK.line, hue) };
};
