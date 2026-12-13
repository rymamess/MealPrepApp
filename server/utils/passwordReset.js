import crypto from "crypto";
import bcrypt from "bcryptjs";

export const RESET_CODE_TTL_MS = 15 * 60 * 1000;
export const RESET_RESEND_COOLDOWN_MS = 60 * 1000;
export const RESET_MAX_ATTEMPTS = 5;

export function generateResetCode() {
  return crypto.randomInt(0, 1_000_000).toString().padStart(6, "0");
}

export async function buildPasswordReset(code, now = Date.now()) {
  return {
    codeHash: await bcrypt.hash(code, 10),
    expiresAt: new Date(now + RESET_CODE_TTL_MS),
    attempts: 0,
    requestedAt: new Date(now),
  };
}

export function isOnCooldown(reset, now = Date.now()) {
  return !!reset && now - reset.requestedAt.getTime() < RESET_RESEND_COOLDOWN_MS;
}

// Retourne "ok" | "invalid" | "expired" | "locked". L'appelant gère le compteur de tentatives.
export async function checkResetCode(reset, code, now = Date.now()) {
  if (!reset) return "invalid";
  if (reset.expiresAt.getTime() < now) return "expired";
  if (reset.attempts >= RESET_MAX_ATTEMPTS) return "locked";
  return (await bcrypt.compare(code, reset.codeHash)) ? "ok" : "invalid";
}
