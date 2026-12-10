import Link from "next/link";

import { FaqDisclosure } from "@/components/FaqDisclosure";
import { Footer } from "@/components/Footer";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import {
  SeasonalBanner,
  isSeasonalBannerVisible,
} from "@/components/SeasonalBanner";
import { SiteShell } from "@/components/SiteShell";
import { Snowfall } from "@/components/Snowfall";
import { localizedPath, ui, type Locale } from "@/lib/i18n";
import { getMenuItemsInPageOrder } from "@/lib/menu-order";
import { absoluteUrl, siteName, siteUpdatedAt } from "@/lib/seo";
import { getMenuPageData } from "@/lib/sanity/queries";

export async function HomeExperience({ locale }: { locale: Locale }) {
  const copy = ui[locale];
  const { settings, groups, categories, items } = await getMenuPageData(locale);
  const homePath = localizedPath(locale, "/");
  const menuPath = localizedPath(locale, "/menu");
  const firstNewItem = getMenuItemsInPageOrder(groups, categories, items).find(
    (item) => item.isNew,
  );
  const seasonalBanner = settings.seasonalBanner;
  const showSeasonalBanner = isSeasonalBannerVisible({
    banner: seasonalBanner,
    menuPath,
    newItem: firstNewItem,
  });
  const actionNumber = (index: number) =>
    `/${String(index + (showSeasonalBanner ? 1 : 0)).padStart(2, "0")}`;
  const snowfall = settings.snowfall;
  const description = settings.seoDescription ?? copy.homeDescription;
  const organizationJsonLd = {
    "@context": "https://schema.org",
    "@type": "Bakery",
    name: siteName,
    url: absoluteUrl(homePath),
    description,
    image: absoluteUrl("/menu/photos/sniadanie-losos.jpeg"),
    address: settings.address,
    telephone: settings.phone,
    email: settings.email,
    sameAs: [settings.instagramUrl].filter(Boolean),
    dateModified: siteUpdatedAt,
    inLanguage: locale,
  };
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    inLanguage: locale,
    mainEntity: [
      {
        "@type": "Question",
        name: copy.faqMenuQuestion,
        acceptedAnswer: {
          "@type": "Answer",
          text: `${copy.faqMenuAnswer} menu: ${absoluteUrl(menuPath)}.`,
        },
      },
      {
        "@type": "Question",
        name: copy.faqLocationQuestion,
        acceptedAnswer: {
          "@type": "Answer",
          text: settings.address
            ? `${copy.faqLocationPrefix} ${settings.address}.`
            : copy.faqLocationFallback,
        },
      },
      {
        "@type": "Question",
        name: copy.faqNewsQuestion,
        acceptedAnswer: {
          "@type": "Answer",
          text: `${copy.faqNewsAnswer} ${copy.faqNewsInstagram} Instagram.`,
        },
      },
    ],
  };

  return (
    <SiteShell locale={locale}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }} />
      <main aria-label="Start" className="landing-stack">
        <section className="landing-intro" aria-labelledby="landing-heading">
          <div className="landing-meta-row">
            <p className="landing-kicker">mon nom bakery</p>
            <div className="landing-meta-controls">
              {snowfall?.isEnabled ? (
                <Snowfall settings={snowfall} locale={locale} />
              ) : null}
              <LanguageSwitch locale={locale} path="/" placement="home" />
            </div>
          </div>
          <Link className="landing-intro-link" href={menuPath}>
            <h1 id="landing-heading">{copy.homeHeading}</h1>
            <p className="landing-description">{settings.description ?? copy.homeDescription}</p>
          </Link>
        </section>

        <nav className="landing-actions" aria-label={copy.quickLinks}>
          <SeasonalBanner
            banner={seasonalBanner}
            locale={locale}
            menuPath={menuPath}
            newItem={firstNewItem}
            indexLabel={actionNumber(0)}
          />
          <Link className="landing-link landing-link-primary" href={menuPath}>
            <span>Menu</span><span aria-hidden="true">{actionNumber(1)}</span>
          </Link>
          {settings.mapUrl ? (
            <a className="landing-link" href={settings.mapUrl} target="_blank" rel="noreferrer">
              <span>Google Maps</span><span aria-hidden="true">{actionNumber(2)}</span>
            </a>
          ) : null}
          {settings.instagramUrl ? (
            <a className="landing-link" href={settings.instagramUrl} target="_blank" rel="noreferrer">
              <span>Instagram</span><span aria-hidden="true">{actionNumber(3)}</span>
            </a>
          ) : null}
          <a className="landing-link landing-link-tip" href="https://globaltips.io/t/313459?app" target="_blank" rel="noreferrer">
            <span>{copy.leaveTip}</span><span aria-hidden="true">{actionNumber(4)}</span>
          </a>
        </nav>

        <section className="landing-info" aria-labelledby="info-heading">
          <h2 id="info-heading">Info</h2>
          <div className="landing-info-grid">
            {settings.address ? <p><span>{copy.address}</span>{settings.address}</p> : null}
            {settings.openingHoursWeekdays ? <p><span>{copy.weekdays}</span>{settings.openingHoursWeekdays}</p> : null}
            {settings.openingHoursWeekend ? <p><span>{copy.weekend}</span>{settings.openingHoursWeekend}</p> : null}
          </div>
        </section>

        <FaqDisclosure address={settings.address} mapUrl={settings.mapUrl} instagramUrl={settings.instagramUrl} locale={locale} />
      </main>
      <Footer settings={settings} locale={locale} path="/" />
    </SiteShell>
  );
}
