import { menuCategory } from "@/sanity/schemas/menuCategory";
import { menuGroup } from "@/sanity/schemas/menuGroup";
import { menuItem } from "@/sanity/schemas/menuItem";
import { restaurantSettings } from "@/sanity/schemas/restaurantSettings";
import { seasonalBanner } from "@/sanity/schemas/seasonalBanner";
import { snowfallSettings } from "@/sanity/schemas/snowfallSettings";

export const schemaTypes = [
  restaurantSettings,
  menuGroup,
  menuCategory,
  menuItem,
  seasonalBanner,
  snowfallSettings,
];
