"use client";

import { useSyncExternalStore } from "react";
import {
  getAnalyticsConsentSnapshot,
  getServerAnalyticsConsentSnapshot,
  subscribeToAnalyticsConsent,
} from "./consent";

/**
 * Subscribes a component to the visitor's analytics preference.
 *
 * `useSyncExternalStore` with a distinct server snapshot, in the same shape as
 * `useAudioPreview`'s binding to the audio engine: the server always renders
 * the `unset` state (it cannot read `localStorage`), and the client corrects
 * it after `hydrateAnalyticsConsent()` runs. That ordering is why the consent
 * banner is never present in the server-rendered HTML — it appears after
 * hydration or not at all, and can therefore never be part of the LCP.
 */
export function useAnalyticsConsent() {
  return useSyncExternalStore(
    subscribeToAnalyticsConsent,
    getAnalyticsConsentSnapshot,
    getServerAnalyticsConsentSnapshot,
  );
}
