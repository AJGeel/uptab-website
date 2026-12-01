"use client";

import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";
import { ChevronLeftIcon, ChevronRightIcon, XMarkIcon } from "@heroicons/react/24/outline";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { type ReactNode, useEffect, useState } from "react";
import { useMediaQuery } from "usehooks-ts";

import { AccentPreview } from "@/features/backgrounds/components/AccentPreview";
import type { BackgroundImage } from "@/features/backgrounds/types/catalogue";
import type { PhotoAccent } from "@/features/backgrounds/utils/accent";
import { hashtag } from "@/features/backgrounds/utils/hashtag";
import { formatOklch } from "@/features/backgrounds/utils/oklch";
import { cn } from "@/utils/cn";
import { targetBlank } from "@/utils/targetBlank";

const iconButtonClass =
  "rounded-full bg-white/10 p-2 text-white duration-150 hover:bg-white/20 active:scale-90";

const SPRING = { type: "spring", bounce: 0, duration: 0.5 } as const;
const FADE = { duration: 0.3, ease: "easeOut" } as const;

/** One photo, fading in once it's loaded and out when the next one takes over. */
const FadingImage = ({ image }: { image: BackgroundImage }) => {
  const [isLoaded, setIsLoaded] = useState(false);
  const largest = image.sources[image.sources.length - 1];

  return (
    <motion.img
      srcSet={image.sources.map(({ url, width }) => `${new URL(url).pathname} ${width}w`).join(", ")}
      sizes="(min-width: 1024px) 80vw, 100vw"
      src={new URL(largest.url).pathname}
      alt={image.author ? `Photo by ${image.author}` : "Photo"}
      ref={(element) => {
        if (element?.complete) {
          setIsLoaded(true);
        }
      }}
      onLoad={() => setIsLoaded(true)}
      initial={{ opacity: 0 }}
      animate={{ opacity: isLoaded ? 1 : 0 }}
      exit={{ opacity: 0 }}
      transition={FADE}
      // Cover, so the photos fill the frame while it changes shape between them
      className="absolute inset-0 size-full object-cover"
    />
  );
};

/**
 * The photo's frame. It stays put between photos and springs to the next
 * one's shape and colour, while the photos cross-fade inside it.
 */
const LightboxPhoto = ({ image }: { image: BackgroundImage }) => (
  <motion.div
    initial={false}
    animate={{ "--ratio": image.aspectRatio, backgroundColor: image.color }}
    transition={SPRING}
    className="relative mx-auto w-full max-w-[min(100%,calc(75vh*var(--ratio)))] overflow-hidden rounded-xl"
    style={{ aspectRatio: "var(--ratio)" }}
  >
    <AnimatePresence initial={false}>
      <FadingImage key={image.id} image={image} />
    </AnimatePresence>
  </motion.div>
);

/** Cross-fades content as its key changes. The old and new copies share one grid cell, so nothing jumps. */
const CrossFade = ({ id, children, className }: { id: string; children: ReactNode; className?: string }) => (
  <div className={cn("grid", className)}>
    <AnimatePresence initial={false}>
      <motion.div
        key={id}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={FADE}
        className="[grid-area:1/1]"
      >
        {children}
      </motion.div>
    </AnimatePresence>
  </div>
);

const Details = ({
  image,
  themeName,
  accent,
  preview,
}: {
  image: BackgroundImage;
  themeName: string;
  /** Colours the photographer's name: UpTab's dark-theme accent text, which reads at 10:1 or more here. */
  accent?: PhotoAccent;
  /** The UpTab preview, toggled by the colour dots, when the photo has an accent. */
  preview?: { shown: boolean; onToggle: () => void };
}) => {
  const largest = image.sources[image.sources.length - 1];
  const height = Math.round(largest.width / image.aspectRatio);

  return (
    <div
      className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2 text-sm text-white/70"
      style={accent && { ["--accent" as string]: formatOklch(accent.dark.text) }}
    >
      <div className="flex flex-col gap-0.5">
        {image.author && (
          <span>
            Photo by{" "}
            {image.link ? (
              <a href={image.link} {...targetBlank} className="text-(--accent,var(--color-sky-400)) hover:text-white">
                {image.author}
              </a>
            ) : (
              <span className="text-(--accent,inherit)">{image.author}</span>
            )}
          </span>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <span>{hashtag(themeName)}</span>
        <span>
          {largest.width} × {height}
        </span>
        {/* The photo's colours, which also show or hide the UpTab preview */}
        <button
          type="button"
          aria-pressed={preview?.shown ?? false}
          aria-label="Preview UpTab in this photo's colours"
          title="Preview UpTab in this photo's colours"
          disabled={!preview}
          onClick={preview?.onToggle}
          className={cn(
            "-m-1.5 flex items-center gap-1 rounded-full p-1.5 duration-150 enabled:hover:bg-white/10 enabled:active:scale-95",
            preview?.shown && "bg-white/15"
          )}
        >
          {[image.color, ...image.palette].map((color) => (
            <span key={color} className="size-3.5 rounded-full ring-1 ring-white/30" style={{ backgroundColor: color }} />
          ))}
        </button>
      </div>
    </div>
  );
};

/**
 * Browses one theme's photos: the photo as large as fits, with its credit
 * and details. Arrow keys or the buttons step through the theme; Esc closes.
 */
export const Lightbox = ({
  images,
  themeName,
  index,
  accent,
  onChange,
  onClose,
}: {
  images: BackgroundImage[];
  themeName: string;
  index: number | null;
  /** The photo's accent, which UpTab's light and dark themes can be previewed in. */
  accent?: PhotoAccent;
  onChange: (index: number) => void;
  onClose: () => void;
}) => {
  const image = index === null ? undefined : images[index];
  // Stays on while stepping through photos, so they can be compared
  const [showPreview, setShowPreview] = useState(false);
  // Beside the photo on wide screens, below it on narrow ones
  const isWide = useMediaQuery("(min-width: 768px)");
  const collapsed = isWide ? { width: 0, opacity: 0 } : { height: 0, opacity: 0 };
  const expanded = isWide ? { width: "auto", opacity: 1 } : { height: "auto", opacity: 1 };
  const preview = showPreview ? accent : undefined;
  const step = (by: number) =>
    index !== null && onChange((index + by + images.length) % images.length);

  useEffect(() => {
    if (index === null) {
      return undefined;
    }

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") {
        step(1);
      } else if (event.key === "ArrowLeft") {
        step(-1);
      }
    };

    window.addEventListener("keydown", onKey);

    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <MotionConfig reducedMotion="user">
      <Dialog open={image !== undefined} onClose={onClose} className="relative z-50">
        <DialogBackdrop
          transition
          className="fixed inset-0 bg-black/90 backdrop-blur-sm duration-200 data-closed:opacity-0"
        />
        {/* Scrolls on short screens, where the preview below the photo may not fit */}
        <div className="fixed inset-0 flex overflow-y-auto p-4 md:p-10">
          <DialogPanel
            transition
            className="m-auto flex w-full max-w-6xl flex-col gap-4 duration-200 data-closed:scale-95 data-closed:opacity-0"
          >
            {image && (
              <>
                {/* The dialog still needs a title, for screen readers */}
                <DialogTitle className="sr-only">
                  {themeName} photo {(index ?? 0) + 1} of {images.length}
                </DialogTitle>
                <div className="flex items-center justify-between text-sm text-white/70">
                  <span className="flex tabular-nums">
                    <CrossFade id={String(index)}>{(index ?? 0) + 1}</CrossFade>
                    &nbsp;/ {images.length}
                  </span>
                  <button type="button" onClick={onClose} aria-label="Close" className={iconButtonClass}>
                    <XMarkIcon className="size-5" />
                  </button>
                </div>
                <div className="flex items-center gap-2 md:gap-4">
                  <button
                    type="button"
                    onClick={() => step(-1)}
                    aria-label="Previous photo"
                    className={cn(iconButtonClass, "shrink-0")}
                  >
                    <ChevronLeftIcon className="size-5" />
                  </button>
                  <div className="flex min-w-0 grow flex-col items-center md:flex-row">
                    <div className="w-full min-w-0 grow">
                      <LightboxPhoto image={image} />
                    </div>
                    {/* Opening up the preview's own width (or height), so the photo gives way frame by frame */}
                    <AnimatePresence initial={false}>
                      {preview && (
                        <motion.div
                          key="accent-preview"
                          initial={collapsed}
                          animate={expanded}
                          exit={collapsed}
                          transition={SPRING}
                          className="w-full shrink-0 overflow-hidden md:w-auto"
                        >
                          <div className="flex flex-col gap-3 pt-4 md:w-76 md:pt-0 md:pl-4">
                            <AccentPreview mode={preview.light} theme="light" showRatios={false} />
                            <AccentPreview mode={preview.dark} theme="dark" showRatios={false} />
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                  <button
                    type="button"
                    onClick={() => step(1)}
                    aria-label="Next photo"
                    className={cn(iconButtonClass, "shrink-0")}
                  >
                    <ChevronRightIcon className="size-5" />
                  </button>
                </div>
                <CrossFade id={image.id}>
                  <Details
                    image={image}
                    themeName={themeName}
                    accent={accent}
                    preview={accent && { shown: showPreview, onToggle: () => setShowPreview((shown) => !shown) }}
                  />
                </CrossFade>
              </>
            )}
          </DialogPanel>
        </div>
      </Dialog>
    </MotionConfig>
  );
};
