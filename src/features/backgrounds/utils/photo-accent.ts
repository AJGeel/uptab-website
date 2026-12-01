import type { BackgroundImage } from "@/features/backgrounds/types/catalogue";
import { type Accent, accentForColour, uptabAccent } from "@/features/backgrounds/utils/accent";
import { hexToOklch, type Oklch } from "@/features/backgrounds/utils/oklch";
import { UPTAB_ACCENTS } from "@/features/backgrounds/utils/uptab-accents";

/** UpTab's own blue, for photos without a colour worth an accent. */
export const DEFAULT_ACCENT = uptabAccent(UPTAB_ACCENTS.find(({ id }) => id === "sky")!);

/** A photo's accent, from the colour the catalogue build picked for it. */
export const photoAccent = (image: BackgroundImage): { color: Oklch | null; accent: Accent } => {
  const color = image.accent ? hexToOklch(image.accent) : null;

  return { color, accent: color ? accentForColour(color) : DEFAULT_ACCENT };
};
