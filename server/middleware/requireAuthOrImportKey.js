import crypto from "crypto";
import User from "../models/User.js";
import { requireAuth } from "./requireAuth.js";

// Authentification par clé d'import (en-tête `x-api-key`), pensée pour l'import de recettes
// depuis un assistant. Elle donne accès au compte désigné par IMPORT_USER_EMAIL, et seulement
// aux routes `GET /` et `POST /` du routeur sur lequel ce middleware est monté
// (ingrédients et recettes perso). Toute autre route exige un jeton utilisateur normal.
// Désactivée tant que IMPORT_API_KEY et IMPORT_USER_EMAIL ne sont pas tous deux définis.

const MIN_KEY_LENGTH = 32;

function safeEqual(a, b) {
  const ha = crypto.createHash("sha256").update(a).digest();
  const hb = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

export function createRequireAuthOrImportKey({
  getKey = () => process.env.IMPORT_API_KEY,
  getEmail = () => process.env.IMPORT_USER_EMAIL,
  findUserIdByEmail = async (email) => (await User.findOne({ email: email.toLowerCase() }))?._id,
  fallback = requireAuth,
} = {}) {
  return async function requireAuthOrImportKey(req, res, next) {
    const provided = req.headers["x-api-key"];
    if (!provided) return fallback(req, res, next);

    // Les raisons du refus vont dans les logs serveur (jamais la clé) ; la réponse reste générique.
    const key = getKey();
    const email = getEmail();
    if (!key) {
      console.warn("[import-key] refusé : IMPORT_API_KEY n'est pas définie sur le serveur");
      return res.status(401).json({ error: "Invalid API key" });
    }
    if (key.length < MIN_KEY_LENGTH) {
      console.warn(`[import-key] refusé : IMPORT_API_KEY trop courte (${key.length} caractères, minimum ${MIN_KEY_LENGTH})`);
      return res.status(401).json({ error: "Invalid API key" });
    }
    if (!email) {
      console.warn("[import-key] refusé : IMPORT_USER_EMAIL n'est pas définie sur le serveur");
      return res.status(401).json({ error: "Invalid API key" });
    }
    if (typeof provided !== "string" || !safeEqual(provided, key)) {
      console.warn(`[import-key] refusé : la clé reçue (${String(provided).length} caractères) ne correspond pas à IMPORT_API_KEY (${key.length} caractères)`);
      return res.status(401).json({ error: "Invalid API key" });
    }
    if (req.path !== "/" || !["GET", "POST"].includes(req.method)) {
      return res.status(403).json({ error: "API key not allowed on this route" });
    }

    try {
      const userId = await findUserIdByEmail(email);
      if (!userId) {
        console.warn("[import-key] refusé : aucun utilisateur ne correspond à IMPORT_USER_EMAIL");
        return res.status(401).json({ error: "Invalid API key" });
      }
      req.userId = userId.toString();
      next();
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  };
}

export const requireAuthOrImportKey = createRequireAuthOrImportKey();
