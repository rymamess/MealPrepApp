import mongoose from "mongoose";

// Un appareil abonné aux notifications (web push). L'endpoint identifie l'appareil.
const PushSubscriptionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  endpoint: { type: String, required: true, unique: true },
  keys: {
    p256dh: { type: String, required: true },
    auth: { type: String, required: true },
  },
});

export default mongoose.model("PushSubscription", PushSubscriptionSchema, "pushSubscriptions");
