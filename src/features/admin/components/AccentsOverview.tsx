import { cardClass } from "@/features/admin/components/ui/card";
import { getCatalogue } from "@/features/backgrounds/api/get-catalogue";
import { sampleAccent } from "@/features/backgrounds/api/sample-accent";
import { AccentPreview } from "@/features/backgrounds/components/AccentPreview";
import type { BackgroundImage } from "@/features/backgrounds/types/catalogue";
import { type Accent, accentForHue, uptabAccent } from "@/features/backgrounds/utils/accent";
import { contrast, formatOklch, type Oklch, oklchToHex, rgbToOklch } from "@/features/backgrounds/utils/oklch";
import { UPTAB_ACCENTS } from "@/features/backgrounds/utils/uptab-accents";
import { cn } from "@/utils/cn";

/**
 * Claude's picks by eye, to check the algorithm against. null: no colour
 * worth an accent. The weights were tuned on these two per theme…
 */
const TUNED_PICKS: Record<string, string | null> = {
  "kalen-emsley-bkci-8qcdvq-unsplash": "#4f86b8",
  "michael-dxqb5d1njmy-unsplash": "#8db83a",
  "body-of-water-beside-wind-mills": "#4b7fae",
  koppelpoort: "#a85a40",
  "andrew-small-efhcuc-fjru-unsplash": "#e690a6",
  "earl-wilcox-hgz1cjrhk9m-unsplash": "#d08a78",
  "simone-hutsch-l8fyk9rs-ou-unsplash": "#d2603c",
  "amir-hosseini-3cl6impbd-8-unsplash": "#b8735a",
  "ricardo-gomez-angel-jg4pkrwaico-unsplash": null,
  "alexandre-gr-goire-w-eawnigom0-unsplash": "#e8a050",
  tanzania: "#ec6a55",
  "royce-fonseca-48brzya67po-unsplash": null,
  "erika-benjumea-mvbaw4klvvm-unsplash": "#1c8cc0",
  "jason-pan-oqe9zom7zle-unsplash": "#7a8a5a",
  "jongsun-lee-f-pszo-jee8-unsplash": "#f0902a",
  "guillermo-ferla-qflm-2aij-m-unsplash": null,
};

/** …and not on these, one per theme, picked before seeing the algorithm's answer. */
const HOLDOUT_PICKS: Record<string, string | null> = {
  "rohit-tandon-9wg5jcepbsw-unsplash": "#5a7fb0",
  "halve-zolenlijn": "#b8743a",
  "david-brooke-martin-0dlky4ipoc8-unsplash": "#f08a20",
  "leo-manjarrez-vygi0cvz-c-unsplash": "#88aac4",
  "ricardo-gomez-angel-dtsac-s-7fs-unsplash": "#c8a060",
  "leopard-kruger": "#b07a70",
  "jack-wong-rth-feb548-unsplash": "#2a9a9a",
  "gabriele-garanzelli-pzo-citnjdi-unsplash": null,
};

const HAND_PICKS = { ...TUNED_PICKS, ...HOLDOUT_PICKS };

/** Within this many degrees of hue, the algorithm agrees with the hand pick. */
const AGREEMENT = 25;

const hexToOklch = (hex: string) =>
  rgbToOklch({
    r: parseInt(hex.slice(1, 3), 16),
    g: parseInt(hex.slice(3, 5), 16),
    b: parseInt(hex.slice(5, 7), 16),
  });

const hueDistance = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));

type Row = {
  image: BackgroundImage;
  sample: Oklch | null;
  accent: Accent;
  handPick?: string | null;
  agrees?: boolean;
};

const analyse = async (image: BackgroundImage): Promise<Row> => {
  const { sample, accent } = await sampleAccent(image);
  const row: Row = { image, sample, accent };

  if (!(image.id in HAND_PICKS)) {
    return row;
  }

  const handPick = HAND_PICKS[image.id];
  const agrees =
    handPick === null || sample === null
      ? handPick === sample
      : hueDistance(hexToOklch(handPick).h, sample.h) <= AGREEMENT;

  return { ...row, handPick, agrees };
};

const Swatch = ({ color, label, value }: { color: string; label: string; value?: string }) => (
  <div className="flex items-center gap-2">
    <span style={{ background: color }} className="size-5 shrink-0 rounded-sm ring-1 ring-white/15" />
    <span className="w-16 shrink-0 text-dark-muted">{label}</span>
    <span className="truncate font-mono text-dark-body">{value ?? color}</span>
  </div>
);

const Previews = ({ accent }: { accent: Accent }) => (
  <>
    <AccentPreview mode={accent.light} theme="light" />
    <AccentPreview mode={accent.dark} theme="dark" />
  </>
);

const rowClass = "grid items-start gap-3 md:grid-cols-[minmax(0,1fr)_17rem_17rem]";

const PhotoRow = ({ row }: { row: Row }) => (
  <div className={rowClass}>
    <div className="flex gap-3">
      {/* eslint-disable-next-line @next/next/no-img-element -- a local thumbnail, nothing to optimise */}
      <img src={new URL(row.image.thumbnail!.url).pathname} alt="" className="h-20 w-32 shrink-0 rounded-md object-cover" />
      <div className="flex min-w-0 flex-col gap-1 text-xs">
        <p className="truncate font-medium" title={row.image.id}>{row.image.id}</p>
        <Swatch color={row.image.color} label="dominant" />
        <div className="flex items-center gap-2">
          <span className="flex w-5 shrink-0 flex-col overflow-hidden rounded-sm">
            {row.image.palette.map((color) => (
              <span key={color} style={{ background: color }} className="h-[calc(1.25rem/3)]" />
            ))}
          </span>
          <span className="w-16 shrink-0 text-dark-muted">palette</span>
          <span className="truncate font-mono text-dark-body">{row.image.palette.join(" ") || "—"}</span>
        </div>
        {row.sample ? (
          <>
            <Swatch color={formatOklch(row.sample)} label="photo" value={`${oklchToHex(row.sample)} · ${row.sample.h.toFixed(0)}°`} />
            <Swatch color={formatOklch(accentForHue(row.sample.h).light.fill)} label="hue only" value={oklchToHex(accentForHue(row.sample.h).light.fill)} />
          </>
        ) : (
          <p className="text-amber-300">Monochrome: falls back to Blue</p>
        )}
        {row.handPick !== undefined && (
          <div className="flex items-center gap-2">
            {row.handPick ? <Swatch color={row.handPick} label="by eye" /> : <span className="text-dark-muted">by eye: none</span>}
            <span className={cn("rounded-sm px-1", row.agrees ? "bg-emerald-400/15 text-emerald-300" : "bg-rose-400/15 text-rose-300")}>
              {row.agrees ? "agrees" : "differs"}
            </span>
            {row.image.id in HOLDOUT_PICKS && <span className="text-dark-muted">held out</span>}
          </div>
        )}
      </div>
    </div>
    <Previews accent={row.accent} />
  </div>
);

/** Accent colours picked from every photo, shown the way UpTab would use them. */
export const AccentsOverview = async () => {
  const catalogue = await getCatalogue();
  const rows = await Promise.all(catalogue.images.filter((image) => image.thumbnail).map(analyse));
  const score = (picks: Record<string, string | null>, colourful: boolean) => {
    const checked = rows.filter((row) => row.image.id in picks && (picks[row.image.id] !== null) === colourful);

    return `${checked.filter((row) => row.agrees).length} of ${checked.length}`;
  };
  const monochrome = rows.filter((row) => !row.sample).length;
  const coloured = rows.filter((row) => row.sample);
  const clamped = coloured.filter((row) => row.accent.light.fill.l !== row.sample!.l).length;
  const darkOnFill = coloured.filter((row) => row.accent.light.onFill.l < 0.5).length;
  const faint = (theme: "light" | "dark") =>
    coloured.filter((row) => contrast(row.accent[theme].fill, row.accent[theme].neutrals.surface) < 3).length;

  return (
    <>
      <div className="flex flex-col gap-3">
        <h1 className="text-4xl font-extrabold tracking-[-0.045em]">Accent colours</h1>
        <div className={cn(cardClass, "flex flex-col gap-2 text-sm text-dark-body")}>
          <p>
            <strong className="text-dark-text">How:</strong> each photo&apos;s 240 px thumbnail, sampled at 64 px, in OKLCH.
            Greys, shadows and highlights are skipped. Hues are grouped in 10° buckets, which pool with their neighbours,
            and each scores by how vivid its strongest pixels are, a little by area (share<sup>0.25</sup>), and double if warm.
            The winner&apos;s own colour (median lightness, strong chroma) becomes the fill, as is: pastel when the photo is.
            The rest of the ramp is UpTab&apos;s for that hue, blended from its two nearest accents and muted as much as the
            colour is. Link and menu text are darkened (light) or lightened (dark) until they reach 4.5:1; text on the
            fill is white, or dark where white would be too faint. &ldquo;Hue only&rdquo; is the earlier take: UpTab&apos;s
            ramp at the photo&apos;s hue.
          </p>
          <p>
            <strong className="text-dark-text">Against Claude&apos;s eye</strong> (within {AGREEMENT}° of hue): on the 16
            photos the weights were tuned on, {score(TUNED_PICKS, true)} colourful ones agree, plus{" "}
            {score(TUNED_PICKS, false)} monochrome. On 8 held-out photos, {score(HOLDOUT_PICKS, true)} colourful ones agree,
            plus {score(HOLDOUT_PICKS, false)} monochrome. Area-weighted picks (the current palette) chose sky or grass over
            the subject; only a strong vividness and warmth bias brought brick, flowers and the orange tower through.
            Remaining misses are judgement calls: grass vs water, sky vs moss.
          </p>
          <p>
            <strong className="text-dark-text">Across {rows.length} photos:</strong> {monochrome} are monochrome (fog, snow,
            stars) and fall back to Blue. Brick, copper and sunsets now stay distinct, where by hue alone they all became
            one vivid orange. {clamped} colours were too dark or too pale to fill a button, and were brightened or darkened
            just enough. {darkOnFill} take dark text on the fill. The cost of pastels: {faint("light")} fills are faint
            on white and {faint("dark")} on the dark surface (below 3:1), so rings and progress bars in them barely show,
            as with UpTab&apos;s own Yellow on white. In UpTab itself, light-theme links (text-sky-600, a handful of places)
            in Orange, Green and Blue fall below 4.5:1 on white; the text-sky-800 menu and chip text is fine.
          </p>
        </div>
      </div>

      <section className="flex flex-col gap-4">
        <h2 className="text-xl font-bold">UpTab&apos;s accents</h2>
        <div className={cn(rowClass, "text-xs text-dark-muted")}>
          <span />
          <span>Light</span>
          <span>Dark</span>
        </div>
        {UPTAB_ACCENTS.map((accent) => (
          <div key={accent.id} className={rowClass}>
            <p className="text-sm font-medium">{accent.label}</p>
            <Previews accent={uptabAccent(accent)} />
          </div>
        ))}
      </section>

      {catalogue.themes.map((theme) => (
        <section key={theme.id} className="flex flex-col gap-4">
          <h2 className="text-xl font-bold">{theme.name}</h2>
          {rows
            .filter((row) => row.image.theme === theme.id)
            .map((row) => (
              <PhotoRow key={row.image.id} row={row} />
            ))}
        </section>
      ))}
    </>
  );
};
