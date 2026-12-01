import type { CSSProperties } from "react";

import type { AccentMode } from "@/features/backgrounds/utils/accent";
import { contrast, formatOklch } from "@/features/backgrounds/utils/oklch";
import { cn } from "@/utils/cn";

const Ratio = ({ label, value, min }: { label: string; value: number; min: number }) => (
  <span
    title={`${label}: ${value.toFixed(2)}:1, wants ${min}:1`}
    className={cn("rounded-sm px-1 tabular-nums", value < min ? "bg-amber-400/20 text-amber-600" : "opacity-60")}
  >
    {label} {value.toFixed(1)}
  </span>
);

/**
 * A few of UpTab's accent-coloured components, in one theme: the primary
 * button, a highlighted menu item, a chip, a link and a focused field.
 */
export const AccentPreview = ({
  mode,
  theme,
  showRatios = true,
}: {
  mode: AccentMode;
  theme: "light" | "dark";
  /** Contrast ratios under the preview, for checking colours rather than showing them off. */
  showRatios?: boolean;
}) => {
  const { surface, ink, line } = mode.neutrals;
  const fill = formatOklch(mode.fill);
  const style = {
    "--surface": formatOklch(surface),
    "--text": formatOklch(ink),
    "--line": formatOklch(line),
    "--fill": fill,
    "--on-fill": formatOklch(mode.onFill),
    "--link": formatOklch(mode.text),
    "--strong": formatOklch(mode.strongText),
    // Tints as UpTab uses them: menu items at 10% (25% in the dark), chips at 15%
    "--tint": `color-mix(in oklab, ${fill} ${theme === "light" ? 10 : 25}%, transparent)`,
    "--chip": `color-mix(in oklab, ${fill} 15%, transparent)`,
  } as CSSProperties;

  return (
    <div style={style} className="flex flex-col gap-2 rounded-xl bg-(--surface) p-3 text-xs text-(--text)">
      <div className="flex items-center gap-2">
        <span className="rounded-lg bg-(--fill) px-3 py-1.5 font-medium text-(--on-fill)">Connect</span>
        <span className="rounded-full bg-(--chip) px-2 py-0.5 font-medium text-(--strong)">Today</span>
        <span className="font-medium text-(--link) underline">Learn more</span>
      </div>
      <div className="rounded-lg bg-(--tint) px-2.5 py-1.5 text-(--strong)">Open in new tab</div>
      <div className="flex items-center gap-2">
        <span className="flex-1 rounded-lg border border-(--line) px-2.5 py-1 opacity-80 ring-2 ring-(--fill)">
          Search bookmarks
        </span>
        <span className="h-1.5 w-12 overflow-hidden rounded-full bg-(--line)">
          <span className="block h-full w-2/3 rounded-full bg-(--fill)" />
        </span>
      </div>
      {showRatios && (
        <div className="flex flex-wrap gap-1 text-[10px]">
          <Ratio label="on fill" value={contrast(mode.onFill, mode.fill)} min={3} />
          <Ratio label="fill" value={contrast(mode.fill, surface)} min={3} />
          <Ratio label="link" value={contrast(mode.text, surface)} min={4.5} />
        </div>
      )}
    </div>
  );
};
