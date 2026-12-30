import type { NextConfig } from "next";
import { readAnalyticsConfig } from "./src/analytics/config";
import { analyticsCspHosts } from "./src/analytics/csp";
import { RETIRED_PATHS } from "./src/data/site";

const isProduction = process.env.NODE_ENV === "production";

/**
 * Which analytics providers this build enables. Read once, at config time,
 * from the same resolver the application uses — so the CSP and the components
 * can never disagree about which provider is on.
 */
const analyticsCsp = analyticsCspHosts(readAnalyticsConfig());

/**
 * Content-Security-Policy for the public site.
 *
 * ## Scope
 *
 * This policy is applied to every path **except `/studio`**. That exclusion
 * is deliberate, not an oversight. Sanity Studio is a large third-party
 * application that builds its own DOM, injects styles at runtime through
 * styled-components, and evaluates code dynamically; pinning a policy to it
 * that has not been exercised against a real Studio session risks breaking
 * the authoring environment the site's owners depend on, with no security
 * benefit that matters — `/studio` is behind Sanity authentication, serves no
 * public content, is `Disallow`ed in robots.txt, and is excluded from the
 * sitemap.
 *
 * ## Honest limits of this policy
 *
 * This is **not** a strict CSP, and it should not be described as one:
 *
 * - `script-src` includes `'unsafe-inline'`. Next.js App Router streams
 *   server-rendered payloads through inline `<script>` tags. Removing
 *   `'unsafe-inline'` requires per-request nonces, which requires middleware,
 *   which would make every page render dynamically and lose the static
 *   generation this site currently gets for eight of its routes. That is a
 *   real trade-off, not a shortcut, and it is recorded in the README.
 * - `style-src` includes `'unsafe-inline'` for the same structural reason.
 * - `'unsafe-eval'` is present **in development only**, where the Next.js
 *   error overlay needs it. Production omits it.
 *
 * What this policy does buy, with no compatibility cost:
 *
 * - `frame-ancestors 'self'` — the site can be framed only by its own origin
 *   (the embedded Studio's Presentation tool, for click-to-edit). Clickjacking
 *   a purchase or contact submission from another site is off the table.
 * - `base-uri 'self'` — an injected `<base>` tag cannot re-point every
 *   relative URL on the page at an attacker's host.
 * - `object-src 'none'` — no plugin content.
 * - `form-action 'self'` — a form cannot be made to POST off-origin. Note
 *   that Checkout and downloads are *navigations*
 *   (`window.location.assign`), not form submissions, so redirecting to
 *   `checkout.stripe.com` and to R2 presigned URLs is unaffected.
 * - Host allow-lists on `img-src`, `media-src`, and `connect-src` — an
 *   injected `<img>`/`fetch` cannot exfiltrate to an arbitrary origin.
 *
 * ## Why each allowance exists
 *
 * - `img-src ... https://cdn.sanity.io` — album art, portraits, gallery
 *   photography, press covers. `data:` covers next/image's inline
 *   placeholders. `blob:` is not needed and is not granted.
 * - `media-src ... https://cdn.sanity.io` — public audio previews are served
 *   straight from the Sanity asset CDN (see `src/content/normalize/preview.ts`).
 *   Paid album ZIPs are never fetched by the browser as media; they are a
 *   top-level navigation to a presigned R2 URL, which no CSP directive
 *   governs.
 * - `connect-src` — `'self'` covers `/api/checkout`, `/api/download`, and
 *   `/api/download/track`. `https://cdn.sanity.io` covers range requests the audio
 *   element makes while seeking. `ws:` is development-only, for HMR.
 * - `font-src 'self'` — next/font self-hosts Google Fonts at build time;
 *   nothing is fetched from fonts.gstatic.com at runtime.
 *
 * Stripe and Resend need no allowances at all: Stripe is reached by
 * redirecting the whole page to Stripe-hosted Checkout, and Resend is only
 * ever called server-side.
 *
 * ## Analytics (Phase 13)
 *
 * Analytics hosts are appended **only for the providers a given build
 * enables** — see `src/analytics/csp.ts`, which documents every host and why
 * it is needed. With no analytics configured this policy is byte-for-byte what
 * it was before that phase. Vercel's Web Analytics and Speed Insights add
 * nothing here at all: both are served from, and report to, this origin.
 * `/purchase` additionally receives a second, analytics-free policy that
 * intersects with this one.
 */
function buildContentSecurityPolicy(): string {
  const scriptSrc = ["'self'", "'unsafe-inline'"];
  if (!isProduction) scriptSrc.push("'unsafe-eval'");

  const connectSrc = ["'self'", "https://cdn.sanity.io"];
  if (!isProduction) connectSrc.push("ws:");

  // Analytics hosts are added only for the providers this build actually
  // enables — see src/analytics/csp.ts for what each one is for and which
  // advertising hosts are deliberately absent. Vercel's providers contribute
  // nothing here: their scripts and beacons are same-origin.
  scriptSrc.push(...analyticsCsp.scriptSrc);
  connectSrc.push(...analyticsCsp.connectSrc);

  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "base-uri": ["'self'"],
    "object-src": ["'none'"],
    // Same-origin only: Studio's Presentation tool (served from /studio on
    // this same origin) shows the site in a frame for click-to-edit. Every
    // other origin is still refused, so clickjacking stays off the table.
    "frame-ancestors": ["'self'"],
    "form-action": ["'self'"],
    "script-src": scriptSrc,
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "https://cdn.sanity.io", ...analyticsCsp.imgSrc],
    "media-src": ["'self'", "https://cdn.sanity.io"],
    "font-src": ["'self'"],
    "connect-src": connectSrc,
    "manifest-src": ["'self'"],
  };

  const policy = Object.entries(directives)
    .map(([directive, values]) => `${directive} ${values.join(" ")}`)
    .join("; ");

  // Only meaningful over HTTPS, and would break a plain-http dev server.
  return isProduction ? `${policy}; upgrade-insecure-requests` : policy;
}

/**
 * A second, analytics-free policy for `/purchase`.
 *
 * The browser enforces every Content-Security-Policy header it receives, so
 * two policies on one response intersect: a host allowed by one but absent
 * from the other is blocked. This uses that to make the analytics exclusion of
 * `/purchase/**` structural rather than a matter of the client boundary
 * behaving correctly — even if a bug mounted a provider on the Checkout return
 * page, the browser would refuse to load its script or send its beacon, and
 * the page's `?session_id=` could not leave the origin.
 *
 * Emitted only when a build actually enables an analytics provider; with none
 * enabled it would restrict nothing that is not already restricted.
 */
const purchaseAnalyticsLockdown =
  analyticsCsp.scriptSrc.length > 0 ||
  analyticsCsp.connectSrc.length > 0 ||
  analyticsCsp.imgSrc.length > 0
    ? [
        {
          key: "Content-Security-Policy",
          value: [
            `script-src 'self' 'unsafe-inline'${isProduction ? "" : " 'unsafe-eval'"}`,
            `connect-src 'self' https://cdn.sanity.io${isProduction ? "" : " ws:"}`,
            "img-src 'self' data: https://cdn.sanity.io",
          ].join("; "),
        },
      ]
    : [];

/**
 * Headers applied site-wide, including `/studio` (none of these interfere
 * with it — the CSP, which would, is applied separately below).
 */
const baseSecurityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Sends the full URL only to same-origin destinations, and just the origin
  // cross-origin. `/purchase/success` tightens this further to `same-origin`
  // because its URL carries a Checkout Session ID.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Belt-and-braces alongside `frame-ancestors 'self'`, for the CSP-less
  // `/studio` path and for any agent that honours only this header.
  // SAMEORIGIN (not DENY) so Studio's Presentation tool can frame the site.
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  // This site asks for none of these. `payment=()` is safe specifically
  // because Checkout is Stripe-hosted on Stripe's own origin — this page
  // never invokes the Payment Request API itself.
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
  },
];

/**
 * HSTS is production-only and deliberately conservative: two years, but
 * without `preload`. Preload submission is effectively irreversible for the
 * domain, and this project does not yet own a permanent production domain —
 * that decision belongs in the launch checklist, not in a config default.
 * `includeSubDomains` is included because no subdomain of the production
 * origin is expected to serve plain HTTP.
 */
const productionOnlyHeaders = isProduction
  ? [
      {
        key: "Strict-Transport-Security",
        value: "max-age=63072000; includeSubDomains",
      },
    ]
  : [];

const nextConfig: NextConfig = {
  images: {
    // Sanity-hosted media (album art, portraits, gallery photos, press
    // covers) is served from the project's CDN host. next/image refuses any
    // remote source that isn't explicitly allow-listed here.
    remotePatterns: [
      {
        protocol: "https",
        hostname: "cdn.sanity.io",
        pathname: "/images/**",
      },
    ],
  },
  async redirects() {
    return [
      // Pages removed or renamed when the site was simplified. Temporary, so browsers do
      // not remember it if one of them ever comes back.
      ...RETIRED_PATHS.map((source) => ({
        source,
        destination: source === "/across-the-years" ? "/artists" : "/",
        permanent: false,
      })),
      {
        // Studio moved to named workspaces (/studio/site and /studio/practice
        // — see sanity.config.ts). Keep bookmarks and links in the old
        // single-workspace shape (/studio/structure/…, /studio/presentation…)
        // working by sending them to the Website workspace.
        source: "/studio/:tool(structure|presentation|vision|releases|intent)/:path*",
        destination: "/studio/site/:tool/:path*",
        permanent: false,
      },
      {
        source: "/studio/:tool(structure|presentation|vision|releases|intent)",
        destination: "/studio/site/:tool",
        permanent: false,
      },
    ];
  },
  async headers() {
    return [
      {
        // Everything, Studio included.
        source: "/:path*",
        headers: [...baseSecurityHeaders, ...productionOnlyHeaders],
      },
      {
        // Every path whose first segment is not `studio`. Next.js merges
        // header rules by appending, and two Content-Security-Policy headers
        // are intersected by the browser rather than overriding each other —
        // so the exclusion has to happen in the matcher, not by declaring a
        // second, looser policy for Studio.
        source: "/:path((?!studio).*)",
        headers: [{ key: "Content-Security-Policy", value: buildContentSecurityPolicy() }],
      },
      {
        // The Checkout return page carries a `session_id` query parameter.
        // It already sets a page-level `robots: noindex` (see
        // `src/app/purchase/success/page.tsx`); these headers additionally
        // stop an intermediate cache from storing a response tied to one
        // customer's Session and stop the URL (with its query string) from
        // leaking via a Referer header if this page ever gains an outbound
        // link. This `Referrer-Policy` overrides the site-wide one above.
        // See README "HTTP caching and privacy headers" for the full
        // reasoning, including why the Session ID is not scrubbed from the
        // visible URL via `history.replaceState`.
        source: "/purchase/success",
        headers: [
          { key: "Cache-Control", value: "private, no-store" },
          { key: "Referrer-Policy", value: "same-origin" },
        ],
      },
      // Analytics lockdown for every Checkout return path. See
      // `purchaseAnalyticsLockdown` above — this intersects with the site-wide
      // policy rather than replacing it, and is omitted entirely when no
      // analytics provider is enabled for this build.
      ...(purchaseAnalyticsLockdown.length > 0
        ? [{ source: "/purchase/:path*", headers: purchaseAnalyticsLockdown }]
        : []),
    ];
  },
};

export default nextConfig;
