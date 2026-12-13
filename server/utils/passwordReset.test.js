import test from "node:test";
import assert from "node:assert/strict";
import {
  buildPasswordReset,
  checkResetCode,
  generateResetCode,
  isOnCooldown,
  RESET_CODE_TTL_MS,
  RESET_MAX_ATTEMPTS,
  RESET_RESEND_COOLDOWN_MS,
} from "./passwordReset.js";

test("generateResetCode produit 6 chiffres", () => {
  for (let i = 0; i < 50; i++) assert.match(generateResetCode(), /^\d{6}$/);
});

test("code correct accepté, incorrect refusé", async () => {
  const reset = await buildPasswordReset("012345");
  assert.equal(await checkResetCode(reset, "012345"), "ok");
  assert.equal(await checkResetCode(reset, "000000"), "invalid");
  assert.equal(await checkResetCode(undefined, "012345"), "invalid");
});

test("code expiré", async () => {
  const now = Date.now();
  const reset = await buildPasswordReset("123456", now);
  assert.equal(await checkResetCode(reset, "123456", now + RESET_CODE_TTL_MS + 1), "expired");
});

test("trop de tentatives bloque même le bon code", async () => {
  const reset = await buildPasswordReset("123456");
  reset.attempts = RESET_MAX_ATTEMPTS;
  assert.equal(await checkResetCode(reset, "123456"), "locked");
});

test("délai avant renvoi", async () => {
  const now = Date.now();
  const reset = await buildPasswordReset("123456", now);
  assert.equal(isOnCooldown(reset, now + 1000), true);
  assert.equal(isOnCooldown(reset, now + RESET_RESEND_COOLDOWN_MS + 1), false);
  assert.equal(isOnCooldown(undefined, now), false);
});
