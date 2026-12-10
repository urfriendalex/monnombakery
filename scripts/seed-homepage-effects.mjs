/**
 * One-shot migration: fills in the seasonal banner and snowfall settings on the
 * restaurant-settings singleton, so both appear in the Studio with the values
 * the site shipped with instead of as empty fields.
 *
 * Safe to re-run: every write uses setIfMissing, so anything already edited in
 * the Studio is left alone. Pass --snow-on to also switch the snowfall on.
 */
import { createClient } from "@sanity/client";
import { createReadStream } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectId = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID;
const dataset = process.env.NEXT_PUBLIC_SANITY_DATASET ?? "production";
const token = process.env.SANITY_API_WRITE_TOKEN;
const apiVersion = process.env.NEXT_PUBLIC_SANITY_API_VERSION ?? "2026-05-21";

if (!projectId || !token) {
  throw new Error(
    "Set NEXT_PUBLIC_SANITY_PROJECT_ID and SANITY_API_WRITE_TOKEN in .env.local first.",
  );
}

const enableSnow = process.argv.includes("--snow-on");
const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const bannerImagePath = path.join(rootDir, "public/menu/autumn-bar-menu.jpg");

const client = createClient({ projectId, dataset, apiVersion, token, useCdn: false });

const settings = await client.fetch(
  `*[_type == "restaurantSettings"][0]{ _id, seasonalBanner, snowfall }`,
);

if (!settings?._id) {
  throw new Error("No restaurantSettings document found.");
}

const missing = {};

// Only upload once we know setIfMissing will actually store the reference;
// otherwise every re-run would leave another orphaned asset behind.
if (!settings.seasonalBanner) {
  console.log("Uploading the current banner photo to Sanity…");
  const asset = await client.assets.upload(
    "image",
    createReadStream(bannerImagePath),
    { filename: "autumn-bar-menu.jpg" },
  );

  missing.seasonalBanner = {
    _type: "seasonalBanner",
    isVisible: true,
    title: "nowe jesienne menu baru",
    titleEn: "new autumn bar menu",
    image: { _type: "image", asset: { _type: "reference", _ref: asset._id } },
    linkTarget: "newMenuItem",
    overlayStrength: 80,
  };
}

if (!settings.snowfall) {
  missing.snowfall = {
    _type: "snowfallSettings",
    isEnabled: enableSnow,
    autoPlay: true,
    showToggle: true,
    density: 160,
    maxSize: 10,
    speed: 100,
    wind: 100,
    color: "#8ca5c0",
  };
}

let patch = client.patch(settings._id);

if (Object.keys(missing).length > 0) {
  patch = patch.setIfMissing(missing);
}

// --snow-on is an explicit instruction, so it also applies to a snowfall
// block that already exists.
if (enableSnow) {
  patch = patch.set({ "snowfall.isEnabled": true });
}

await patch.commit();

console.log(
  [
    `Done on ${settings._id}.`,
    missing.seasonalBanner ? "Seasonal banner seeded." : "Seasonal banner left as it was.",
    missing.snowfall ? "Snowfall settings seeded." : "Snowfall settings left as they were.",
    enableSnow ? "Snowfall is switched on." : "Snowfall stays off until you tick it in the Studio.",
  ].join(" "),
);
