"use client";

import { useState } from "react";

import { Lightbox } from "@/features/backgrounds/components/Lightbox";
import { ThemeGallery } from "@/features/backgrounds/components/ThemeGallery";
import type { Catalogue } from "@/features/backgrounds/types/catalogue";
import type { PhotoAccent } from "@/features/backgrounds/utils/accent";

/**
 * The public gallery: every published photo, per theme, with one lightbox
 * for all of them. While the lightbox is open, every row stops drifting.
 */
export const Gallery = ({
  catalogue: { themes, images },
  accents,
}: {
  catalogue: Catalogue;
  accents: Record<string, PhotoAccent>;
}) => {
  const [open, setOpen] = useState<{ themeId: string; index: number } | null>(null);
  const imagesOf = (themeId: string) => images.filter((image) => image.theme === themeId);
  const openTheme = themes.find((theme) => theme.id === open?.themeId);
  const openImage = openTheme && open ? imagesOf(openTheme.id)[open.index] : undefined;

  return (
    // Clipped sideways, so the drifting rows can never widen the page
    <div className="flex flex-col gap-[clamp(2.5rem,5vw,4rem)] overflow-x-clip">
      {themes.map((theme, index) => (
        <ThemeGallery
          key={theme.id}
          theme={theme}
          images={imagesOf(theme.id)}
          reverse={index % 2 === 1}
          paused={open !== null}
          onOpen={(index) => setOpen({ themeId: theme.id, index })}
        />
      ))}
      <Lightbox
        images={openTheme ? imagesOf(openTheme.id) : []}
        themeName={openTheme?.name ?? ""}
        index={open?.index ?? null}
        accent={openImage && accents[openImage.id]}
        onChange={(index) => setOpen((current) => current && { ...current, index })}
        onClose={() => setOpen(null)}
      />
    </div>
  );
};
