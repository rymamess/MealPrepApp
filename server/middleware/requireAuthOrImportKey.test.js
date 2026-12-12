import test from "node:test";
import assert from "node:assert/strict";
import { createRequireAuthOrImportKey } from "./requireAuthOrImportKey.js";

const KEY = "k".repeat(40);

function run(mw, { headers = {}, method = "GET", path = "/" } = {}) {
  return new Promise((resolve) => {
    const req = { headers, method, path };
    const res = {
      status(code) { this.code = code; return this; },
      json(body) { resolve({ req, code: this.code, body, next: false }); },
    };
    Promise.resolve(mw(req, res, () => resolve({ req, next: true }))).catch(() => {});
  });
}

const make = (overrides = {}) =>
  createRequireAuthOrImportKey({
    getKey: () => KEY,
    getEmail: () => "me@example.com",
    findUserIdByEmail: async () => "user123",
    fallback: (req, res, next) => next("fallback"),
    ...overrides,
  });

test("sans en-tête x-api-key, on retombe sur l'auth normale", async () => {
  const mw = make({ fallback: (req, res, next) => { req.viaFallback = true; next(); } });
  const r = await run(mw);
  assert.equal(r.next, true);
  assert.equal(r.req.viaFallback, true);
});

test("clé valide : identifie l'utilisateur configuré", async () => {
  const r = await run(make(), { headers: { "x-api-key": KEY } });
  assert.equal(r.next, true);
  assert.equal(r.req.userId, "user123");
});

test("mauvaise clé : 401", async () => {
  const r = await run(make(), { headers: { "x-api-key": "x".repeat(40) } });
  assert.equal(r.code, 401);
});

test("clé trop courte côté serveur : désactivée (401)", async () => {
  const r = await run(make({ getKey: () => "court" }), { headers: { "x-api-key": "court" } });
  assert.equal(r.code, 401);
});

test("clé de 20 caractères (minimum) acceptée, 19 refusée", async () => {
  const k20 = "a".repeat(20);
  const ok = await run(make({ getKey: () => k20 }), { headers: { "x-api-key": k20 } });
  assert.equal(ok.next, true);
  const k19 = "a".repeat(19);
  const ko = await run(make({ getKey: () => k19 }), { headers: { "x-api-key": k19 } });
  assert.equal(ko.code, 401);
});

test("variables non configurées : désactivée (401)", async () => {
  const r = await run(make({ getKey: () => undefined }), { headers: { "x-api-key": KEY } });
  assert.equal(r.code, 401);
  const r2 = await run(make({ getEmail: () => undefined }), { headers: { "x-api-key": KEY } });
  assert.equal(r2.code, 401);
});

test("route non autorisée avec la clé : 403", async () => {
  for (const [method, path] of [["GET", "/abc"], ["DELETE", "/"], ["PUT", "/"], ["POST", "/favorites/toggle"]]) {
    const r = await run(make(), { headers: { "x-api-key": KEY }, method, path });
    assert.equal(r.code, 403, `${method} ${path}`);
  }
});

test("POST / autorisé avec la clé", async () => {
  const r = await run(make(), { headers: { "x-api-key": KEY }, method: "POST", path: "/" });
  assert.equal(r.next, true);
});

test("utilisateur introuvable : 401", async () => {
  const r = await run(make({ findUserIdByEmail: async () => null }), { headers: { "x-api-key": KEY } });
  assert.equal(r.code, 401);
});
