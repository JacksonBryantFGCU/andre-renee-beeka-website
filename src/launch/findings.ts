/**
 * The shared vocabulary for both launch diagnostics (`pnpm content:preflight`
 * and `pnpm launch:preflight`).
 *
 * A finding is a fact plus a severity, and severity is a function of the mode
 * the check ran in. Almost everything this project currently reports is
 * expected in development and blocking for production — placeholder artwork,
 * unverified collaborator relationships, Stripe test mode — so encoding that
 * as `production(...)` rather than as two hand-written checks keeps the two
 * modes from drifting apart.
 */

export type Severity = "blocking" | "warning" | "info";

export type PreflightMode = "development" | "production";

export interface Finding {
  severity: Severity;
  /**
   * What the finding is about: `site`, `route:/gallery`,
   * `album:the-long-room`, `gallery:performance`. Never contains an email
   * address, an object key, a Stripe identifier, or a secret.
   */
  scope: string;
  /** Machine-readable code, stable across wording changes. */
  code: string;
  /** One line, safe to paste into a shared terminal log. */
  message: string;
}

export interface FindingInput {
  scope: string;
  code: string;
  message: string;
}

export function blocking(input: FindingInput): Finding {
  return { severity: "blocking", ...input };
}

export function warning(input: FindingInput): Finding {
  return { severity: "warning", ...input };
}

export function info(input: FindingInput): Finding {
  return { severity: "info", ...input };
}

/**
 * A finding that blocks a production launch but is merely informational
 * during development — the shape almost every content-readiness check takes,
 * because placeholder content is the *expected* state right now.
 */
export function productionBlocking(mode: PreflightMode, input: FindingInput): Finding {
  return mode === "production" ? blocking(input) : info(input);
}

/** Blocks production, and is worth flagging in development too. */
export function productionBlockingWarnInDev(mode: PreflightMode, input: FindingInput): Finding {
  return mode === "production" ? blocking(input) : warning(input);
}

export interface FindingSummary {
  blocking: Finding[];
  warnings: Finding[];
  info: Finding[];
  /** True when nothing blocking was found. */
  ready: boolean;
}

export function summarize(findings: readonly Finding[]): FindingSummary {
  const blockingFindings = findings.filter((f) => f.severity === "blocking");

  return {
    blocking: blockingFindings,
    warnings: findings.filter((f) => f.severity === "warning"),
    info: findings.filter((f) => f.severity === "info"),
    ready: blockingFindings.length === 0,
  };
}

export function parseMode(argv: readonly string[]): PreflightMode | null {
  // The Sanity CLI that runs these scripts rejects unknown `--flags` before
  // the script starts but forwards bare words, so `-- production` is the form
  // that works. The flag form is accepted for the day that changes.
  const flagIndex = argv.indexOf("--mode");
  const flagged = flagIndex === -1 ? undefined : argv[flagIndex + 1];
  const candidate = flagged ?? argv.find((arg) => arg === "development" || arg === "production");

  return candidate === "development" || candidate === "production" ? candidate : null;
}

/**
 * `j…t@gmail.com` — enough to confirm which address is configured, not enough
 * to harvest from a shared log or a screenshot. Mirrors the masking already
 * used by `pnpm contact:diagnose`.
 */
export function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!domain) return "(malformed)";
  const head = local.slice(0, 1);
  return `${head}…@${domain}`;
}
