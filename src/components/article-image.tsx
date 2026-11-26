/**
 * An article image from Sanity's image CDN, at a few widths for the browser to
 * choose from. With `aspect` it is cut to that shape around the author's
 * focus point; without, it keeps the original's shape. A plain <img>: the CDN
 * already resizes and re-encodes, so next/image would add nothing.
 */
import { type ArticleImage as Image, articleImageUrl } from "@/lib/articles";
import { cx } from "@/lib/cx";

const WIDTHS = [400, 800, 1200, 1600];

export function ArticleImage({ image, aspect, sizes, eager = false, className }: {
  image: Image;
  /** width / height, e.g. 16 / 9. */
  aspect?: number;
  /** The `sizes` attribute: how wide the image is shown at each viewport width. */
  sizes: string;
  /** For the image at the top of a page; others load when scrolled near. */
  eager?: boolean;
  className?: string;
}) {
  const ratio = aspect ?? (image.dimensions ? image.dimensions.width / image.dimensions.height : undefined);
  // Never ask for more pixels than the original has.
  const widths = WIDTHS.filter((w, i) => i === 0 || !image.dimensions || w <= image.dimensions.width);
  const base = widths[Math.min(1, widths.length - 1)]!;
  return (
    <img
      src={articleImageUrl(image, base, aspect)}
      srcSet={widths.map((w) => `${articleImageUrl(image, w, aspect)} ${w}w`).join(", ")}
      sizes={sizes}
      width={base}
      height={ratio ? Math.round(base / ratio) : undefined}
      alt={image.alt}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      className={cx("block h-auto w-full bg-surface-muted", className)}
    />
  );
}
