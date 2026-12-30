import mongoose from "mongoose";

// Rappel écrit par l'utilisateur.
const CustomReminderSchema = new mongoose.Schema({
  text: { type: String, required: true, trim: true, maxlength: 150 },
  repeat: { type: String, enum: ["daily", "weekly", "once"], required: true },
  day: { type: Number, min: 0, max: 6 }, // « weekly »
  date: { type: String }, // « once », AAAA-MM-JJ
  time: { type: String, required: true },
  enabled: { type: Boolean, default: true },
  lastSentDate: { type: String, default: null },
});

// Réglages des rappels d'un utilisateur. Les heures sont locales (`timezone`) ;
// `last…Date` (AAAA-MM-JJ local) évite d'envoyer deux fois le même rappel le même jour.
const NotificationSettingsSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
  timezone: { type: String, default: "Europe/Paris" },
  defrostEnabled: { type: Boolean, default: true },
  defrostDay: { type: Number, min: 0, max: 6, default: 6 }, // 0 = dimanche
  defrostTime: { type: String, default: "19:00" },
  shoppingEnabled: { type: Boolean, default: true },
  shoppingDay: { type: Number, min: 0, max: 6, default: 6 }, // 0 = dimanche
  shoppingTime: { type: String, default: "10:00" },
  lastDefrostDate: { type: String, default: null },
  lastShoppingDate: { type: String, default: null },
  reminders: { type: [CustomReminderSchema], default: [] },
});

export default mongoose.model("NotificationSettings", NotificationSettingsSchema, "notificationSettings");
