import type { MetadataRoute } from "next";
import { getIndexingPolicy } from "@/seo/indexing";
import { buildRobots } from "@/seo/robots-policy";

/**
 * `/robots.txt`.
 *
 * The policy itself lives in `src/seo/robots-policy.ts` so it can be tested
 * against every environment without spawning a server or mutating
 * `process.env` inside a route module. See that file for the two behaviours
 * and the reasoning.
 */
export default function robots(): MetadataRoute.Robots {
  return buildRobots(getIndexingPolicy());
}
