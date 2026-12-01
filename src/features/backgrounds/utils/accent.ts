import { type Neutrals, neutralsFor } from "./neutrals";
import { contrast, fitGamut, type Oklch, rgbToOklch } from "./oklch";
import { toOklch, UPTAB_ACCENTS, type UptabAccent } from "./uptab-accents";

/**
 * An UpTab accent colour from a photo: the photo's most striking colour, with
 * a ramp around it like UpTab's own accents (see uptab's tailwind.css).
 */

const HUE_BUCKETS = 36;
/** Below this chroma a pixel is grey: fog, snow, night sky. */
const MIN_CHROMA = 0.04;
/** Shadows and blown highlights don't show a colour, whatever their chroma. */
const MIN_LIGHTNESS = 0.25;
const MAX_LIGHTNESS = 0.96;
/** The colourful pixels must add up to this, or the photo is monochrome. */
const MIN_COLOURFULNESS = 0.00003;

export type AccentPick = {
  /** The photo's own colour for the hue: median lightness and strong chroma. */
  sample: Oklch;
  /** How colourful the photo is, as the mean squared chroma of all pixels. */
  colourfulness: number;
};

/** A hue has to cover this share of the photo, or it's a stray highlight. */
const MIN_SHARE = 0.01;
/**
 * How much area counts, against how vivid a hue is. Well below 1, so a vivid
 * subject beats the sky or grass around it.
 */
const AREA_WEIGHT = 0.25;
/**
 * Reds, oranges and pinks are what people look at: the brick, the flower,
 * the sunset. Blue and green are mostly the backdrop.
 */
const WARM_BIAS = 2;

const isWarm = (hue: number) => hue < 80 || hue > 330;

const median = (values: number[]) => values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)];
const upperQuartile = (values: number[]) =>
  values.toSorted((a, b) => a - b)[Math.floor(values.length * 0.75)];

/**
 * The most striking hue of a photo, from raw RGB pixels (3 bytes each), or
 * null for a monochrome one. Each hue scores by how vivid its strongest
 * pixels are, a little by its area, and more if it's warm. Neighbouring hue
 * buckets pool, so a hue on a bucket edge isn't split in two.
 */
export const pickAccent = (pixels: Uint8Array): AccentPick | null => {
  const buckets = Array.from({ length: HUE_BUCKETS }, () => [] as Oklch[]);
  const total = pixels.length / 3;
  let weightSum = 0;

  for (let offset = 0; offset < pixels.length; offset += 3) {
    const color = rgbToOklch({ r: pixels[offset], g: pixels[offset + 1], b: pixels[offset + 2] });

    if (color.c < MIN_CHROMA || color.l < MIN_LIGHTNESS || color.l > MAX_LIGHTNESS) {
      continue;
    }

    buckets[Math.floor(color.h / (360 / HUE_BUCKETS)) % HUE_BUCKETS].push(color);
    weightSum += color.c ** 2;
  }

  const colourfulness = weightSum / total;

  if (colourfulness < MIN_COLOURFULNESS) {
    return null;
  }

  const windowOf = (index: number) =>
    [-1, 0, 1].flatMap((offset) => buckets[(index + offset + HUE_BUCKETS) % HUE_BUCKETS]);
  const scored = buckets
    .map((_, index) => {
      const colors = windowOf(index);
      const share = colors.length / total;
      const hue = (index + 0.5) * (360 / HUE_BUCKETS);
      const score =
        share < MIN_SHARE
          ? 0
          : upperQuartile(colors.map(({ c }) => c)) * share ** AREA_WEIGHT * (isWarm(hue) ? WARM_BIAS : 1);

      return { colors, score };
    })
    .toSorted((a, b) => b.score - a.score);

  if (scored[0].score === 0) {
    return null;
  }

  const best = scored[0].colors;

  // Chroma-weighted circular mean, so the vivid pixels set the hue
  const [x, y] = best.reduce(
    ([sumX, sumY], { c, h }) => [
      sumX + c ** 2 * Math.cos((h * Math.PI) / 180),
      sumY + c ** 2 * Math.sin((h * Math.PI) / 180),
    ],
    [0, 0]
  );

  return {
    sample: {
      l: median(best.map(({ l }) => l)),
      c: upperQuartile(best.map(({ c }) => c)),
      h: ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360,
    },
    colourfulness,
  };
};

export const RAMP_STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950] as const;
export type Ramp = Record<(typeof RAMP_STEPS)[number], Oklch>;

/** The colours UpTab's components take from an accent, in one theme. */
export type AccentMode = {
  /** 500: buttons, rings, progress bars, and tints at 10–25%. */
  fill: Oklch;
  /** Text on the fill. */
  onFill: Oklch;
  /** Links: 600 in the light theme, 300 in the dark one. */
  text: Oklch;
  /** Highlighted menu items and chips: 800 light, 300 dark. */
  strongText: Oklch;
  /** The greys the accent sits among. */
  neutrals: Neutrals;
};

export type Accent = { ramp: Ramp; light: AccentMode; dark: AccentMode };
/** What a page needs to show an accent, without the ramp behind it. */
export type PhotoAccent = Pick<Accent, "light" | "dark">;

const WHITE = rgbToOklch({ r: 255, g: 255, b: 255 });

/** Light and dark modes of one of UpTab's own accents, exactly as tailwind.css has them. */
export const uptabAccent = (accent: UptabAccent): Accent => {
  const ramp = Object.fromEntries(
    RAMP_STEPS.map((step) => [step, toOklch(accent.ramp[step])])
  ) as Ramp;
  const onFill = accent.onAccent ? toOklch(accent.onAccent) : WHITE;

  return {
    ramp,
    light: { fill: ramp[500], onFill, text: ramp[600], strongText: ramp[800], neutrals: neutralsFor("light") },
    dark: {
      fill: accent.dark500 ? toOklch(accent.dark500) : ramp[500],
      onFill: accent.darkOnAccent ? toOklch(accent.darkOnAccent) : onFill,
      text: ramp[300],
      strongText: ramp[300],
      neutrals: neutralsFor("dark"),
    },
  };
};

/** Signed shortest turn from one hue to another, -180 to 180. */
const hueDelta = (from: number, to: number) => ((to - from + 540) % 360) - 180;

const ANCHORS = UPTAB_ACCENTS.map((accent) => ({ accent, hue: accent.ramp[500][2] })).toSorted(
  (a, b) => a.hue - b.hue
);

/** The two UpTab accents either side of a hue, and how far it is between them. */
const neighbours = (hue: number) => {
  const index = ANCHORS.findLastIndex((anchor) => anchor.hue <= hue);
  const before = ANCHORS.at(index) ?? ANCHORS[ANCHORS.length - 1];
  const after = ANCHORS[(index + 1) % ANCHORS.length];
  const span = (after.hue - before.hue + 360) % 360;

  return { before: before.accent, after: after.accent, t: ((hue - before.hue + 360) % 360) / span };
};

const lerp = (from: number, to: number, t: number) => from + (to - from) * t;

/**
 * A step for any hue, blended from the two nearest UpTab accents: their
 * lightness and chroma, and their small hue drift along the ramp (orange's
 * pale steps lean yellow, for one).
 */
const blendStep = (
  hue: number,
  pick: (accent: UptabAccent) => [number, number, number]
): Oklch => {
  const { before, after, t } = neighbours(hue);
  const [from, to] = [pick(before), pick(after)];
  const drift = lerp(
    hueDelta(before.ramp[500][2], from[2]),
    hueDelta(after.ramp[500][2], to[2]),
    t
  );

  return fitGamut({ l: lerp(from[0], to[0], t), c: lerp(from[1], to[1], t), h: (hue + drift + 360) % 360 });
};

/** Below this, white text on the fill is too faint; UpTab's orange (≈3.6) is the lowest that keeps it. */
const MIN_WHITE_CONTRAST = 3.4;

const onFillFor = (fill: Oklch): Oklch =>
  contrast(WHITE, fill) >= MIN_WHITE_CONTRAST ? WHITE : { l: 0.24, c: 0.05, h: fill.h };

/**
 * An accent for any hue, the way UpTab would have made it: a ramp between its
 * two nearest accents, and white or dark text on the fill, whichever UpTab's
 * own accents would pick at that contrast.
 */
export const accentForHue = (hue: number): Accent => {
  const ramp = Object.fromEntries(
    RAMP_STEPS.map((step) => [step, blendStep(hue, (accent) => accent.ramp[step])])
  ) as Ramp;
  const darkFill = blendStep(hue, (accent) => accent.dark500 ?? accent.ramp[500]);

  return {
    ramp,
    light: {
      fill: ramp[500],
      onFill: onFillFor(ramp[500]),
      text: ramp[600],
      strongText: ramp[800],
      neutrals: neutralsFor("light"),
    },
    dark: {
      fill: darkFill,
      onFill: onFillFor(darkFill),
      text: ramp[300],
      strongText: ramp[300],
      neutrals: neutralsFor("dark"),
    },
  };
};

/**
 * Lightness the photo's colour may keep as a fill. Darker vanishes on the
 * dark surface, paler on the white one; anything between, pastels included,
 * stays exactly as the photo has it.
 */
const FILL_LIGHTNESS = { min: 0.45, max: 0.88 };
const MIN_TEXT_CONTRAST = 4.5;

/** Moves a colour's lightness away from the surface until text in it reads. */
const readableOn = (color: Oklch, surface: Oklch): Oklch => {
  const direction = surface.l > 0.5 ? -0.01 : 0.01;
  let result = fitGamut(color);

  while (contrast(result, surface) < MIN_TEXT_CONTRAST && result.l > 0 && result.l < 1) {
    result = fitGamut({ ...result, l: result.l + direction });
  }

  return result;
};

/**
 * An accent that is the photo's own colour: the fill is the colour itself,
 * and the rest of the ramp is UpTab's for that hue, as muted as the colour
 * is. Text in it gets just dark or light enough to read. The dark theme's
 * greys lean to the same hue.
 */
export const accentForColour = (color: Oklch): Accent => {
  const { ramp: hueRamp } = accentForHue(color.h);
  const fill = fitGamut({
    ...color,
    l: Math.min(FILL_LIGHTNESS.max, Math.max(FILL_LIGHTNESS.min, color.l)),
  });
  const vividness = Math.min(1, fill.c / hueRamp[500].c);
  const ramp = Object.fromEntries(
    RAMP_STEPS.map((step) => [
      step,
      step === 500 ? fill : fitGamut({ ...hueRamp[step], c: hueRamp[step].c * vividness }),
    ])
  ) as Ramp;
  const light = neutralsFor("light");
  const dark = neutralsFor("dark", color.h);
  const darkText = readableOn(ramp[300], dark.surface);

  return {
    ramp,
    light: {
      fill,
      onFill: onFillFor(fill),
      text: readableOn(ramp[600], light.surface),
      strongText: readableOn(ramp[800], light.surface),
      neutrals: light,
    },
    dark: { fill, onFill: onFillFor(fill), text: darkText, strongText: darkText, neutrals: dark },
  };
};
