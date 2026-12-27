/**
 * UUID v4 using Node.js built-in crypto — no browser polyfill needed.
 * Avoids the localStorage issue triggered by uuid@11 in Node.js 22.
 */
import { randomUUID } from "crypto";

export function uuid(): string {
  return randomUUID();
}
