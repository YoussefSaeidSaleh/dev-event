import mongoose, { Schema, type Model, type Types } from "mongoose";

import { Event } from "./event.model";

export interface IBooking {
  eventId: Types.ObjectId;
  email: string;
  createdAt: Date;
  updatedAt: Date;
}

const EMAIL_PATTERN =
  /^[a-zA-Z0-9.!#$%&'*+\/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;

const bookingSchema = new Schema<IBooking>(
  {
    eventId: {
      type: Schema.Types.ObjectId,
      ref: "Event",
      required: true,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      match: [EMAIL_PATTERN, "email must be a valid email address"],
    },
  },
  { timestamps: true },
);

// One booking per email per event.
bookingSchema.index({ eventId: 1, email: 1 }, { unique: true });

// These hooks run on `save()` only; `insertMany()` and `findOneAndUpdate()`
// bypass them.
bookingSchema.pre("save", async function () {
  if (!this.isNew && !this.isModified("eventId")) return;

  const eventExists = await Event.exists({ _id: this.eventId });

  if (!eventExists) {
    throw new Error(`Event "${this.eventId.toString()}" does not exist.`);
  }
});

// Next.js dev (and Turbopack HMR) re-evaluates modules on every hot reload, so
// reuse the compiled model instead of throwing OverwriteModelError.
export const Booking: Model<IBooking> =
  (mongoose.models.Booking as Model<IBooking> | undefined) ??
  mongoose.model<IBooking>("Booking", bookingSchema);
