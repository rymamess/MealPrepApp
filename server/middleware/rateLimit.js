import { rateLimit } from "express-rate-limit";

// Limite les essais de connexion / d'inscription (force brute).
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Trop de tentatives, réessaie plus tard", code: "RATE_LIMITED" },
});
