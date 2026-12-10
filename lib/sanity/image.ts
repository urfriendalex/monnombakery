import type { SanityImage, SanityImageCrop } from "@/types/menu";

export function imageUrlFor(image?: SanityImage, width = 1200) {
  if (!image?.asset) {
    return null;
  }

  if (image.asset.url) {
    return image.asset.url;
  }

  const projectId = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID;
  const dataset = process.env.NEXT_PUBLIC_SANITY_DATASET ?? "production";
  const ref = image.asset._ref;

  if (!projectId || !ref) {
    return null;
  }

  const [, id, dimensions, extension] = ref.split("-");

  if (!id || !dimensions || !extension) {
    return null;
  }

  return `https://cdn.sanity.io/images/${projectId}/${dataset}/${id}-${dimensions}.${extension}?w=${width}&auto=format&fit=max`;
}

/** A crop only counts once it actually trims something off. */
function usableCrop(crop?: SanityImageCrop) {
  if (!crop) {
    return null;
  }

  const { top, bottom, left, right } = crop;
  const sides = [top, bottom, left, right];

  if (sides.some((side) => typeof side !== "number" || side < 0)) {
    return null;
  }

  if (left + right >= 1 || top + bottom >= 1) {
    return null;
  }

  return sides.some((side) => side > 0) ? crop : null;
}

/**
 * Like imageUrlFor, but always asks the Sanity CDN for a resized, re-encoded
 * copy, and applies the crop set in the Studio. imageUrlFor returns asset.url
 * untouched when the query resolved the asset, which serves the full-size,
 * uncropped original — too heavy, and the wrong framing, for a banner that
 * renders at a few hundred pixels wide.
 */
export function sanityImageUrl(
  image?: SanityImage,
  { width = 1200, quality = 74 }: { width?: number; quality?: number } = {},
) {
  const base = imageUrlFor(image, width);

  if (!base) {
    return null;
  }

  const [path] = base.split("?");

  if (!path.startsWith("https://cdn.sanity.io/")) {
    return base;
  }

  const params = new URLSearchParams({
    w: String(width),
    q: String(quality),
    auto: "format",
    fit: "max",
  });

  const crop = usableCrop(image?.crop);
  const dimensions = image?.asset?.metadata?.dimensions;

  // rect takes pixels, so the crop can only be applied when the asset's own
  // dimensions came back with the query.
  if (crop && dimensions?.width && dimensions?.height) {
    const left = Math.round(crop.left * dimensions.width);
    const top = Math.round(crop.top * dimensions.height);
    const cropWidth = Math.round((1 - crop.left - crop.right) * dimensions.width);
    const cropHeight = Math.round((1 - crop.top - crop.bottom) * dimensions.height);

    if (cropWidth > 0 && cropHeight > 0) {
      params.set("rect", `${left},${top},${cropWidth},${cropHeight}`);
    }
  }

  return `${path}?${params.toString()}`;
}

/**
 * Turns a Sanity hotspot into a CSS object-position value. Hotspot coordinates
 * are relative to the whole asset, so they are re-based onto the cropped region
 * that sanityImageUrl actually serves.
 */
export function imageObjectPosition(image?: SanityImage) {
  const hotspot = image?.hotspot;

  if (!hotspot || typeof hotspot.x !== "number" || typeof hotspot.y !== "number") {
    return null;
  }

  const crop = usableCrop(image?.crop);
  const x = crop ? (hotspot.x - crop.left) / (1 - crop.left - crop.right) : hotspot.x;
  const y = crop ? (hotspot.y - crop.top) / (1 - crop.top - crop.bottom) : hotspot.y;
  const clamp = (value: number) => Math.min(100, Math.max(0, value * 100));

  return `${clamp(x).toFixed(2)}% ${clamp(y).toFixed(2)}%`;
}
