import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";

import { ui, type Locale } from "@/lib/i18n";
import { imageObjectPosition, sanityImageUrl } from "@/lib/sanity/image";
import type { MenuItem, SeasonalBanner as SeasonalBannerContent } from "@/types/menu";

/**
 * Only used while Sanity has no seasonal banner at all, so the homepage keeps
 * showing the banner it shipped with. Once a banner exists, its own photo (or
 * the deliberate absence of one) is what renders.
 */
const FALLBACK_IMAGE = "/menu/autumn-bar-menu.jpg";
const DEFAULT_OVERLAY_STRENGTH = 80;

type SeasonalBannerProps = {
  banner?: SeasonalBannerContent;
  locale: Locale;
  menuPath: string;
  newItem?: MenuItem;
  indexLabel: string;
};

/** Resolves where the banner points, or null when it has nothing to link to. */
function resolveHref({
  banner,
  menuPath,
  newItem,
}: Pick<SeasonalBannerProps, "banner" | "menuPath" | "newItem">) {
  const target = banner?.linkTarget ?? "newMenuItem";

  if (target === "menuPage") {
    return menuPath;
  }

  if (target === "customUrl") {
    return banner?.customUrl?.trim() || null;
  }

  return newItem ? `${menuPath}#${newItem._id}` : null;
}

export function SeasonalBanner({
  banner,
  locale,
  menuPath,
  newItem,
  indexLabel,
}: SeasonalBannerProps) {
  if (banner?.isVisible === false) {
    return null;
  }

  const copy = ui[locale];
  const href = resolveHref({ banner, menuPath, newItem });

  if (!href) {
    return null;
  }

  const title = banner?.title?.trim() || copy.newAutumnMenu;
  const imageUrl = banner
    ? sanityImageUrl(banner.image, { width: 920 })
    : FALLBACK_IMAGE;
  const objectPosition = imageObjectPosition(banner?.image);
  const alt = banner?.imageAlt?.trim() ?? "";
  const overlayStrength = Math.min(
    100,
    Math.max(0, banner?.overlayStrength ?? DEFAULT_OVERLAY_STRENGTH),
  );
  // Anything that is not a single-slash path leaves the site, including the
  // protocol-relative "//host" form.
  const isExternal = !href.startsWith("/") || href.startsWith("//");
  const label = newItem && (banner?.linkTarget ?? "newMenuItem") === "newMenuItem"
    ? `${title}: ${newItem.name}`
    : title;

  const content = (
    <>
      {imageUrl ? (
        <Image
          src={imageUrl}
          alt={alt}
          fill
          priority
          sizes="(max-width: 460px) 100vw, 460px"
          style={objectPosition ? { objectPosition } : undefined}
        />
      ) : null}
      <span className="landing-link-seasonal-copy">{title}</span>
      <span className="landing-link-seasonal-index" aria-hidden="true">
        {indexLabel}
      </span>
    </>
  );

  const className = "landing-link landing-link-seasonal";
  const style = { "--seasonal-overlay": overlayStrength / 100 } as CSSProperties;

  if (isExternal) {
    return (
      <a
        className={className}
        style={style}
        href={href}
        target="_blank"
        rel="noreferrer"
        aria-label={label}
      >
        {content}
      </a>
    );
  }

  return (
    <Link className={className} style={style} href={href} aria-label={label}>
      {content}
    </Link>
  );
}

/** Mirrors SeasonalBanner's own visibility rules, for the quick-link numbering. */
export function isSeasonalBannerVisible({
  banner,
  menuPath,
  newItem,
}: Pick<SeasonalBannerProps, "banner" | "menuPath" | "newItem">) {
  if (banner?.isVisible === false) {
    return false;
  }

  return resolveHref({ banner, menuPath, newItem }) !== null;
}
