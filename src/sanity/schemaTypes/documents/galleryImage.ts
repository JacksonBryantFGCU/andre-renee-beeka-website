import { defineField, defineType } from "sanity";
import { Play } from "lucide-react";

type GalleryItemParent = { mediaType?: string } | undefined;

/** Items created before videos existed have no `mediaType` and are photos. */
const isVideo = (parent: unknown) => (parent as GalleryItemParent)?.mediaType === "video";

/** Formats every current browser can play. */
const VIDEO_EXTENSIONS = new Set(["mp4", "webm"]);

export const galleryImage = defineType({
  name: "galleryImage",
  title: "Gallery Photo or Video",
  type: "document",
  groups: [
    { name: "basics", title: "Basics" },
    { name: "advanced", title: "Advanced" },
  ],
  fields: [
    defineField({
      name: "mediaType",
      title: "Photo or video?",
      group: "basics",
      type: "string",
      options: {
        list: [
          { title: "Photo", value: "photo" },
          { title: "Video", value: "video" },
        ],
        layout: "radio",
        direction: "horizontal",
      },
      initialValue: "photo",
    }),
    defineField({
      name: "title",
      title: "Title",
      group: "basics",
      description: "A short name for the photo or video. Used in the Studio list and the viewer.",
      type: "string",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "slug",
      title: "Slug",
      group: "basics",
      description: "Short web-friendly ID. Click \"Generate\" to make it from the title.",
      type: "slug",
      options: { source: "title", maxLength: 96 },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "video",
      title: "Video file",
      group: "basics",
      description:
        "Upload an MP4 (best) or WebM file. iPhone .mov files need to be exported as MP4 first. Shorter, smaller files start playing faster \u2014 aim for under 100 MB.",
      type: "file",
      options: { accept: "video/mp4,video/webm" },
      hidden: ({ parent }) => !isVideo(parent),
      validation: (rule) =>
        rule.custom((value, context) => {
          if (!isVideo(context.parent)) return true;
          // File asset IDs end in the original extension: `file-<sha1>-mp4`.
          const ref = (value as { asset?: { _ref?: string } } | undefined)?.asset?._ref;
          if (!ref) return "Upload a video file.";
          const extension = ref.split("-").pop()?.toLowerCase() ?? "";
          return (
            VIDEO_EXTENSIONS.has(extension) ||
            "This format won't play in every browser. Please upload an MP4 or WebM file."
          );
        }),
    }),
    defineField({
      name: "image",
      title: "Image",
      group: "basics",
      description:
        "The photo itself, shown in the gallery at its own shape. For a video this is an optional cover picture \u2014 without one, the start of the video is shown. Drag the circle to choose what stays visible where the home page crops it.",
      type: "image",
      options: { hotspot: true },
      validation: (rule) =>
        rule.custom((value, context) => {
          if (isVideo(context.parent)) return true;
          return (value as { asset?: unknown } | undefined)?.asset ? true : "Required";
        }),
    }),
    defineField({
      name: "altText",
      title: "Alt text",
      group: "basics",
      description: "Describe what's in the photo or video for people using screen readers, e.g. \"Andre playing a red Stratocaster on a dark stage\".",
      type: "string",
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "caption",
      title: "Caption",
      group: "basics",
      description: "Optional. A line shown under the photo or video.",
      type: "string",
    }),
    defineField({
      name: "photographer",
      title: "Photographer",
      group: "basics",
      description: "Optional. Who took the photo or video \u2014 shown as a credit if \"Credit line\" is empty.",
      type: "string",
    }),
    defineField({
      name: "credit",
      title: "Credit line",
      group: "basics",
      description: "Optional. The exact credit text to show, e.g. \"Photo \u00a9 Jane Smith\".",
      type: "string",
    }),
    defineField({
      name: "category",
      title: "Category",
      group: "basics",
      description: "Which filter tab on the Gallery page this appears under.",
      type: "string",
      options: {
        list: [
          { title: "Performance", value: "performance" },
          { title: "Studio", value: "studio" },
          { title: "Archive", value: "archive" },
          { title: "Portraits", value: "portraits" },
          { title: "Behind the Scenes", value: "behindTheScenes" },
          { title: "Community", value: "community" },
          { title: "Album Artwork", value: "albumArtwork" },
        ],
      },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: "aspectRatio",
      title: "Aspect ratio",
      group: "basics",
      description: "No longer used \u2014 the gallery reads each photo's real shape from the file.",
      type: "string",
      // Kept so values saved on existing photos stay valid.
      hidden: true,
      options: {
        list: [
          { title: "4:5", value: "4:5" },
          { title: "3:2", value: "3:2" },
          { title: "4:3", value: "4:3" },
          { title: "16:9", value: "16:9" },
          { title: "1:1", value: "1:1" },
        ],
      },
    }),
    defineField({
      name: "treatment",
      title: "Treatment",
      group: "advanced",
      description: "Not used on the website yet \u2014 photos are shown as uploaded.",
      type: "string",
      options: {
        list: [
          { title: "Natural", value: "natural" },
          { title: "Black and white", value: "blackAndWhite" },
          { title: "Blue", value: "blue" },
          { title: "Cool stage light", value: "coolStageLight" },
          { title: "Archival", value: "archival" },
        ],
      },
      initialValue: "natural",
    }),
    defineField({
      name: "featured",
      title: "Featured",
      group: "basics",
      description: "Turn on to show this photo in the home page photo strip. Photos only.",
      type: "boolean",
      hidden: ({ parent }) => isVideo(parent),
      initialValue: false,
    }),
    defineField({
      name: "displayOrder",
      title: "Display order",
      group: "basics",
      description: "Sets the order in the gallery. Lower numbers come first (1, 2, 3\u2026). Items without a number go last.",
      type: "number",
    }),
    defineField({
      name: "verification",
      title: "Verification",
      group: "advanced",
      description: "Leave as \"Unverified\" until the artists confirm these facts. Unverified items show a small \"unconfirmed\" note on the site.",
      type: "verification",
    }),
  ],
  orderings: [
    { title: "Display order", name: "displayOrderAsc", by: [{ field: "displayOrder", direction: "asc" }] },
    { title: "Category", name: "categoryAsc", by: [{ field: "category", direction: "asc" }] },
  ],
  preview: {
    select: { title: "title", category: "category", mediaType: "mediaType", media: "image" },
    prepare: ({ title, category, mediaType, media }) => ({
      title,
      subtitle: [mediaType === "video" ? "Video" : null, category].filter(Boolean).join(" \u00b7 "),
      media: media ?? (mediaType === "video" ? Play : undefined),
    }),
  },
});
