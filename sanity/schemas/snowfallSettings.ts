import { defineField, defineType } from "sanity";

export const snowfallSettings = defineType({
  name: "snowfallSettings",
  title: "Snowfall effect",
  type: "object",
  description:
    "Flying snowflakes over the homepage only. The menu pages are never affected.",
  options: { collapsible: true, collapsed: true },
  fields: [
    defineField({
      name: "isEnabled",
      title: "Enable snowfall",
      type: "boolean",
      initialValue: false,
      description:
        "Master switch. While this is off, no snow code runs on the site at all.",
    }),
    defineField({
      name: "autoPlay",
      title: "Start automatically",
      type: "boolean",
      initialValue: true,
      hidden: ({ parent }) => !parent?.isEnabled,
      description:
        "On: snow falls as soon as the homepage opens. Off: it stays still until a visitor presses the button. Visitors who ask their device for reduced motion never get snow automatically, and a visitor's own choice is remembered on their device.",
    }),
    defineField({
      name: "showToggle",
      title: "Show the on/off button",
      type: "boolean",
      initialValue: true,
      hidden: ({ parent }) => !parent?.isEnabled,
      description:
        "Adds a small snowflake button next to the language switch on the homepage.",
      validation: (rule) =>
        rule.custom((value, context) => {
          const parent = context.parent as
            | { isEnabled?: boolean; autoPlay?: boolean }
            | undefined;

          if (!parent?.isEnabled || value !== false) {
            return true;
          }

          return parent?.autoPlay === false
            ? "With both the button and automatic start off, visitors can never see the snow."
            : true;
        }).warning(),
    }),
    defineField({
      name: "density",
      title: "Amount of snowflakes",
      type: "number",
      initialValue: 160,
      hidden: ({ parent }) => !parent?.isEnabled,
      validation: (rule) => rule.min(20).max(600),
      description:
        "20-600, counted for a large desktop screen; phones automatically get fewer. 160 is a calm snowfall, 400 is a snowstorm.",
    }),
    defineField({
      name: "maxSize",
      title: "Snowflake size",
      type: "number",
      initialValue: 10,
      hidden: ({ parent }) => !parent?.isEnabled,
      validation: (rule) => rule.min(3).max(20),
      description:
        "3-20. Size of the largest, closest flakes; distant flakes scale down from this.",
    }),
    defineField({
      name: "speed",
      title: "Falling speed",
      type: "number",
      initialValue: 100,
      hidden: ({ parent }) => !parent?.isEnabled,
      validation: (rule) => rule.min(25).max(300),
      description:
        "25-300 percent. 100 is the default, 50 is half as fast, 200 is twice as fast.",
    }),
    defineField({
      name: "wind",
      title: "Wind and sway",
      type: "number",
      initialValue: 100,
      hidden: ({ parent }) => !parent?.isEnabled,
      validation: (rule) => rule.min(0).max(300),
      description:
        "0-300 percent. 0 makes the snow fall straight down, higher values drift it sideways.",
    }),
    defineField({
      name: "color",
      title: "Snowflake colour",
      type: "string",
      initialValue: "#8ca5c0",
      hidden: ({ parent }) => !parent?.isEnabled,
      validation: (rule) =>
        rule.custom((value) =>
          !value || /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(value)
            ? true
            : "Use a hex colour such as #8ca5c0.",
        ),
      description:
        "Hex colour. The default #8ca5c0 is a soft blue-grey that stays visible on the cream page; a near-white such as #eef5ff disappears on it.",
    }),
  ],
  preview: {
    select: { isEnabled: "isEnabled", density: "density" },
    prepare({ isEnabled, density }) {
      return {
        title: "Snowfall effect",
        subtitle: isEnabled ? `On · ${density ?? 160} flakes` : "Off",
      };
    },
  },
});
