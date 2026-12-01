import path from "node:path";

import sharp from "sharp";

import { OUTPUT_DIR } from "@/features/backgrounds/api/source-files";
import type { BackgroundImage } from "@/features/backgrounds/types/catalogue";
import { type Accent, accentForColour, pickAccent, uptabAccent } from "@/features/backgrounds/utils/accent";
import type { Oklch } from "@/features/backgrounds/utils/oklch";
import { CATALOGUE_DIR } from "@/features/backgrounds/utils/paths";
import { UPTAB_ACCENTS } from "@/features/backgrounds/utils/uptab-accents";

/** Small enough to be quick, big enough to tell what colours a photo has. */
const SAMPLE_WIDTH = 64;

/** UpTab's own blue, for photos without a colour worth an accent. */
export const DEFAULT_ACCENT = uptabAccent(UPTAB_ACCENTS.find(({ id }) => id === "sky")!);

/**
 * A photo's accent, from its thumbnail in public/. Only works where the
 * renditions are on disk: in dev, and while building static pages.
 */
export const sampleAccent = async (
  image: BackgroundImage
): Promise<{ sample: Oklch | null; accent: Accent }> => {
  const { pathname } = new URL((image.thumbnail ?? image.sources[0]).url);
  const file = path.join(OUTPUT_DIR, pathname.slice(`/${CATALOGUE_DIR}/`.length));
  const pixels = await sharp(file).resize({ width: SAMPLE_WIDTH }).removeAlpha().raw().toBuffer();
  const sample = pickAccent(new Uint8Array(pixels))?.sample ?? null;

  return { sample, accent: sample ? accentForColour(sample) : DEFAULT_ACCENT };
};
