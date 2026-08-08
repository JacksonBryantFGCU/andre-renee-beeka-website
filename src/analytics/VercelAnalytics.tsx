"use client";

import { useEffect } from "react";
import {
  ensureVercelQueue,
  VERCEL_SPEED_INSIGHTS_SRC,
  VERCEL_WEB_ANALYTICS_SRC,
} from "./vercel-beacon";

/**
 * Vercel Web Analytics and Speed Insights.
 *
 * ## These are not assumed to be available
 *
 * This is a commercial client site. Vercel's Hobby plan is not a valid
 * production tier for commercial use, and Web Analytics / Speed Insights
 * availability and quota depend on the account's plan. Nothing in this
 * codebase enables, upgrades, or bills for either: both are off unless a
 * deployment explicitly sets its flag, and the site is fully functional with
 * both off — which is the committed default.
 *
 * If a flag is on but the capability is not actually enabled for the project,
 * the same-origin script simply 404s. No error surfaces, no data is sent, and
 * nothing else on the page is affected.
 *
 * ## Two separate components on purpose
 *
 * Web Analytics answers "who visited which route"; Speed Insights answers "how
 * did it actually perform for them". They are separately configured, separately
 * mounted, and neither depends on the other.
 *
 * Speed Insights earns its place specifically because this site now animates
 * site-wide (Phase 12). Reveal-on-scroll wrappers, staggered entrances, and
 * parallax are the classic source of real-user INP and CLS regressions that
 * never reproduce on a developer's machine: the animations are cheap on a
 * desktop with a fast GPU and expensive on a mid-range phone. Field Core Web
 * Vitals are the only way to see that, and they are the check on whether the
 * motion system is costing visitors anything.
 */

/**
 * Web Analytics. Automatic page views are the script's own job — including
 * across client-side route changes — so nothing here observes navigation.
 *
 * The queue shim is installed in an effect (not during render) so that a
 * custom event fired before the script finishes loading is replayed rather
 * than lost.
 */
export function VercelWebAnalytics() {
  useEffect(() => {
    ensureVercelQueue(window);
  }, []);

  return <script defer src={VERCEL_WEB_ANALYTICS_SRC} />;
}

/**
 * Speed Insights. Reports Core Web Vitals from real visitors and sends
 * nothing else — no custom events are dispatched to it, and this project adds
 * no route-level attribution beyond what the script collects itself.
 */
export function VercelSpeedInsights() {
  return <script defer src={VERCEL_SPEED_INSIGHTS_SRC} />;
}
