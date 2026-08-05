import type { GalleryCollection, GalleryImage, MediaTreatment } from "./types";

function shot(
  id: string,
  label: string,
  treatment: MediaTreatment,
  wide = false,
): GalleryImage {
  return {
    id,
    wide,
    media: {
      kind: "placeholder",
      label,
      treatment,
      ratio: wide ? "16/9" : "4/5",
      caption: label,
      credit: "Credit placeholder",
    },
  };
}

export const galleryCollections: GalleryCollection[] = [
  {
    id: "performance",
    name: "Performance",
    images: [
      shot("live-1", "Full band mid-set", "bw"),
      shot("live-2", "Vocal mic under amber light", "stage"),
      shot("live-3", "Audience silhouettes", "blue"),
      shot("live-4", "Encore, house lights up", "bw", true),
      shot("live-5", "Soundcheck, empty room", "archive"),
    ],
  },
  {
    id: "studio",
    name: "Studio",
    images: [
      shot("studio-1", "Mixing console at 2 a.m.", "bw", true),
      shot("studio-2", "Hands on the keys", "stage"),
      shot("studio-3", "Tape machine running", "archive"),
      shot("studio-4", "Drum kit in the live room", "bw"),
      shot("studio-5", "Cables and stands", "blue"),
    ],
  },
  {
    id: "archive",
    name: "Archive",
    images: [
      shot("arch-1", "Contact sheet, early sessions", "archive"),
      shot("arch-2", "Handwritten lyric sheet", "archive"),
      shot("arch-3", "Tape logs", "archive"),
      shot("arch-4", "Show bill", "archive", true),
      shot("arch-5", "Road case", "archive"),
    ],
  },
  {
    id: "portraits",
    name: "Portraits",
    images: [
      shot("port-1", "Andre, keys", "stage"),
      shot("port-2", "Renee, microphone", "bw"),
      shot("port-3", "Both, backstage", "bw", true),
      shot("port-4", "Renee, rehearsal", "blue"),
      shot("port-5", "Andre, console", "archive"),
    ],
  },
];

/** Square archival material shown on the Across the Years page. */
export const roadCaseImages: GalleryImage[] = [
  {
    id: "lyric-sheet",
    wide: false,
    media: {
      kind: "placeholder",
      label: "Handwritten lyric sheet",
      treatment: "archive",
      ratio: "1/1",
      caption: "Lyric sheet",
      credit: "Credit placeholder",
    },
  },
  {
    id: "tape-logs",
    wide: false,
    media: {
      kind: "placeholder",
      label: "Tape boxes and session notes",
      treatment: "archive",
      ratio: "1/1",
      caption: "Tape logs",
      credit: "Credit placeholder",
    },
  },
  {
    id: "road-case",
    wide: false,
    media: {
      kind: "placeholder",
      label: "Worn equipment case",
      treatment: "archive",
      ratio: "1/1",
      caption: "Road case",
      credit: "Credit placeholder",
    },
  },
  {
    id: "show-bill",
    wide: false,
    media: {
      kind: "placeholder",
      label: "Old show poster",
      treatment: "archive",
      ratio: "1/1",
      caption: "Show bill",
      credit: "Credit placeholder",
    },
  },
];

/** /gallery page header, from the approved v3 gallery page. */
export const galleryIntro = {
  eyebrow: "Contact sheets",
  title: "Gallery",
  body: "Stages, sessions, archival material, and the hours in between. Every photograph carries a caption and a photographer credit.",
  /** Label for the category selector. */
  navLabel: "Collections",
  /** Hint shown beneath the lightbox. */
  lightboxHint: "Arrow keys move between photographs · Esc closes",
};

export const galleryMeta = {
  title: "Gallery | Andre & Renee Beeka",
  description:
    "Performance, studio, archival, and portrait photography. Every frame on this page is a captioned placeholder pending real photography.",
};

export const galleryCaption =
  "Placeholder photography · mixed black and white, amber stage light, blue duotone, and archival treatments";
