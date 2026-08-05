import type { Artist, Quote } from "./types";

const PENDING = "Placeholder biography — awaiting confirmation from the artists.";

export const artists: Artist[] = [
  {
    id: "andre",
    name: "Andre Beeka",
    role: "Keys, production",
    verification: "unverified",
    verificationNote: PENDING,
    biography: [
      "Andre plays keys and produces. He came up through working bands — long nights, borrowed gear, and the kind of arranging you only learn in front of an audience.",
    ],
    portrait: {
      kind: "placeholder",
      label: "Andre at the keyboard",
      treatment: "stage",
      ratio: "4/5",
      caption: "Andre · keys, production",
      credit: "Credit placeholder",
    },
  },
  {
    id: "renee",
    name: "Renee Beeka",
    role: "Voice, lyrics",
    verification: "unverified",
    verificationNote: PENDING,
    biography: [
      "Renee sings and writes. The writing still happens fast and loud, then gets tested live before it ever gets recorded.",
    ],
    portrait: {
      kind: "placeholder",
      label: "Renee at the microphone",
      treatment: "bw",
      ratio: "4/5",
      caption: "Renee · voice, lyrics",
      credit: "Credit placeholder",
    },
  },
];

export const partnershipBiography: string[] = [
  "They met on a working gig — a horn-heavy soul band with a standing weekend residency. Andre was on keys, Renee singing. The first thing they wrote together was an arrangement, not a song, and it stayed in the set for years.",
  "Writing happens fast: a groove, a line, a shape sketched at the piano, then taken straight to a rehearsal room to find out whether it survives a band. Songs are played live long before they are recorded.",
  "Recording is done in long days with few overdubs, alongside a small group of players and an engineer who has cut every release since 2019. Full credits are printed on every record.",
];

export const quotes: Quote[] = [
  {
    id: "band-in-a-room",
    text: "If it doesn't work with a band in a room, it isn't a song yet.",
    attribution: "Placeholder quote — pending approval",
    verification: "unverified",
    verificationNote: "Quote is invented for the design and needs artist approval.",
  },
  {
    id: "played-for-people",
    text: "We have never made a record we hadn't already played for people first.",
    attribution: "Placeholder quote — pending approval",
    verification: "unverified",
    verificationNote: "Quote is invented for the design and needs artist approval.",
  },
];
