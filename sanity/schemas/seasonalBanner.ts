import { defineField, defineType } from "sanity";

export const seasonalBanner = defineType({
  name: "seasonalBanner",
  title: "Seasonal banner",
  type: "object",
  description:
    "The image banner at the top of the homepage quick links, above the Menu button.",
  options: { collapsible: true, collapsed: false },
  fields: [
    defineField({
      name: "isVisible",
      title: "Show on homepage",
      type: "boolean",
      initialValue: true,
      description: "Turn off to hide the banner without deleting its content.",
    }),
    defineField({
      name: "title",
      title: "Banner text (Polish)",
      type: "string",
      description:
        "Short uppercase line, for example: nowe jesienne menu baru. Keep it under about 40 characters so it stays on one line.",
    }),
    defineField({
      name: "titleEn",
      title: "Banner text (English)",
      type: "string",
    }),
    defineField({
      name: "image",
      title: "Background photo",
      type: "image",
      options: { hotspot: true },
      description:
        "Wide crop works best. Use the hotspot to choose which part stays visible in the narrow strip.",
    }),
    defineField({
      name: "imageAlt",
      title: "Photo alt text (Polish)",
      type: "string",
      description:
        "Leave empty when the photo is purely decorative — the banner text already describes the link.",
    }),
    defineField({
      name: "imageAltEn",
      title: "Photo alt text (English)",
      type: "string",
    }),
    defineField({
      name: "linkTarget",
      title: "Banner links to",
      type: "string",
      initialValue: "newMenuItem",
      options: {
        list: [
          { title: "Newest item marked New (on the menu page)", value: "newMenuItem" },
          { title: "Menu page", value: "menuPage" },
          { title: "Custom link", value: "customUrl" },
        ],
        layout: "radio",
      },
      description:
        "With the first option the banner hides itself automatically while no menu item is marked New.",
    }),
    defineField({
      name: "customUrl",
      title: "Custom link",
      type: "string",
      hidden: ({ parent }) => parent?.linkTarget !== "customUrl",
      description: "Full address (https://…) or a path on this site (/menu).",
      validation: (rule) =>
        rule.custom((value, context) => {
          const parent = context.parent as { linkTarget?: string } | undefined;

          if (parent?.linkTarget !== "customUrl") {
            return true;
          }

          if (!value) {
            return "Add a link or pick another target above.";
          }

          // The (?!\/) rejects the protocol-relative "//host" form, which
          // looks like a path but leaves the site.
          return /^(https?:\/\/|\/(?!\/))/.test(value)
            ? true
            : "Use https://… or a path starting with a single /.";
        }),
    }),
    defineField({
      name: "overlayStrength",
      title: "Dark overlay strength",
      type: "number",
      initialValue: 80,
      validation: (rule) => rule.min(0).max(100),
      description:
        "0-100. 0 = no overlay, 100 = darkest, 80 = the current look. Raise it when the banner text is hard to read on a bright photo.",
    }),
  ],
  preview: {
    select: { title: "title", media: "image", isVisible: "isVisible" },
    prepare({ title, media, isVisible }) {
      return {
        title: title || "Seasonal banner",
        subtitle: isVisible === false ? "Hidden" : "Visible",
        media,
      };
    },
  },
});
