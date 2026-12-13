import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { sendMail } from "../utils/mailer.js";
import {
  buildPasswordReset,
  checkResetCode,
  generateResetCode,
  isOnCooldown,
  RESET_CODE_TTL_MS,
  RESET_MAX_ATTEMPTS,
} from "../utils/passwordReset.js";

const router = express.Router();

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;
const TOKEN_EXPIRY = "30d";

function issueToken(user) {
  return jwt.sign({ sub: user._id.toString() }, process.env.JWT_SECRET, { expiresIn: TOKEN_EXPIRY });
}

function publicUser(user) {
  return { id: user._id, email: user.email, name: user.name };
}

router.post("/register", async (req, res) => {
  try {
    const { email, password, name } = req.body;

    if (!email || !EMAIL_RE.test(email)) {
      return res.status(400).json({ error: "Invalid email address" });
    }
    if (!password || password.length < MIN_PASSWORD_LENGTH) {
      return res.status(400).json({ error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters` });
    }

    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      return res.status(409).json({ error: "An account with this email already exists" });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({ email: email.toLowerCase(), passwordHash, name });

    const token = issueToken(user);
    res.status(201).json({ token, user: publicUser(user) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) return res.status(401).json({ error: "Invalid credentials" });

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) return res.status(401).json({ error: "Invalid credentials" });

    const token = issueToken(user);
    res.json({ token, user: publicUser(user) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get("/me", requireAuth, async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ error: "User not found" });
    res.json({ user: publicUser(user) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/change-password", requireAuth, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: "Current and new passwords are required" });
    }
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      return res.status(400).json({ error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters` });
    }

    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ error: "User not found" });

    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) return res.status(401).json({ error: "Current password is incorrect" });

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    await user.save();

    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Réponse identique que le compte existe ou non, pour ne pas révéler les e-mails inscrits.
router.post("/forgot-password", async (req, res) => {
  try {
    const { email } = req.body;
    if (!email || !EMAIL_RE.test(email)) {
      return res.status(400).json({ error: "Invalid email address" });
    }

    const user = await User.findOne({ email: email.toLowerCase() });
    if (user && !isOnCooldown(user.passwordReset)) {
      const code = generateResetCode();
      user.passwordReset = await buildPasswordReset(code);
      await user.save();
      try {
        await sendMail({
          to: user.email,
          subject: "MealPrep — code de réinitialisation",
          text:
            `Ton code de réinitialisation MealPrep : ${code}\n\n` +
            `Il est valable ${RESET_CODE_TTL_MS / 60000} minutes. ` +
            `Si tu n'as rien demandé, ignore simplement ce message.`,
        });
      } catch (mailErr) {
        console.error("forgot-password: envoi impossible", mailErr.message);
      }
    }

    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/reset-password", async (req, res) => {
  try {
    const { email, code, newPassword } = req.body;

    if (!email || !code || !newPassword) {
      return res.status(400).json({ error: "Email, code and new password are required" });
    }
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      return res.status(400).json({ error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters` });
    }

    const user = await User.findOne({ email: email.toLowerCase() });
    const status = user ? await checkResetCode(user.passwordReset, String(code).trim()) : "invalid";

    if (status === "ok") {
      user.passwordHash = await bcrypt.hash(newPassword, 10);
      user.passwordReset = undefined;
      await user.save();
      return res.json({ ok: true });
    }

    if (user?.passwordReset && status === "invalid") {
      user.passwordReset.attempts += 1;
      await user.save();
    }
    if (status === "expired") return res.status(400).json({ error: "Reset code expired" });
    if (status === "locked") return res.status(429).json({ error: "Too many attempts, request a new code" });
    res.status(400).json({ error: "Invalid reset code" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
