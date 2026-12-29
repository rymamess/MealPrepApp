import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { authLimiter } from "./rateLimit.js";

test("la 31e tentative en 15 minutes est refusée (429)", async () => {
  const app = express();
  app.post("/login", authLimiter, (req, res) => res.sendStatus(401));
  const server = app.listen(0);
  try {
    const url = `http://127.0.0.1:${server.address().port}/login`;
    const codes = [];
    for (let i = 0; i < 31; i++) codes.push((await fetch(url, { method: "POST" })).status);
    assert.equal(codes[29], 401);
    assert.equal(codes[30], 429);
  } finally {
    server.close();
  }
});
