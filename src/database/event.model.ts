import mongoose, { Schema, type Model } from "mongoose";

const EVENT_MODES = ["online", "offline", "hybrid"] as const;

export interface IEvent {
  title: string;
  description: string;
  overview: string;
  image: string;
  venue: string;
  location: string;
  date: string;
  time: string;
  mode: (typeof EVENT_MODES)[number];
  audience: string;
  organizer: string;
  agenda: string[];
  tags: string[];
  slug: string; // Generated in the pre-save hook.
  createdAt: Date;
  updatedAt: Date;
}

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]?\d|2[0-3]):([0-5]\d)$/;

const requiredString = {
  type: String,
  required: true,
  trim: true,
  minlength: 1,
} as const;

// Slugs are derived from the title: lowercase, hyphenated, special characters stripped.
export function slugify(title: string): string {
  const slug = title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  if (!slug) {
    throw new Error(`Cannot generate a slug from title "${title}".`);
  }

  return slug;
}

// Dates are stored as ISO 8601 date-only strings. The round-trip rejects
// non-calendar dates such as 2027-02-30, which JavaScript would roll over.
function normalizeDate(input: string): string {
  const value = input.trim();

  if (!DATE_PATTERN.test(value)) {
    throw new Error(
      `Invalid date "${input}": expected an ISO 8601 date in YYYY-MM-DD format.`,
    );
  }

  const parsed = new Date(`${value}T00:00:00.000Z`);

  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== value
  ) {
    throw new Error(`Invalid date "${input}": not a real calendar date.`);
  }

  return value;
}

// Times are stored as ISO 8601 24-hour strings; single-digit hours are padded.
function normalizeTime(input: string): string {
  const match = TIME_PATTERN.exec(input.trim());

  if (!match) {
    throw new Error(
      `Invalid time "${input}": expected an ISO 8601 24-hour time in HH:mm format.`,
    );
  }

  const [, hours, minutes] = match;

  return `${hours.padStart(2, "0")}:${minutes}`;
}

const eventSchema = new Schema<IEvent>(
  {
    title: {
      ...requiredString,
      maxlength: [100, "Title cannot exceed 100 characters"],
    },
    description: {
      ...requiredString,
      maxlength: [1000, "Description cannot exceed 1000 characters"],
    },
    overview: {
      ...requiredString,
      maxlength: [500, "Overview cannot exceed 500 characters"],
    },
    image: requiredString,
    venue: requiredString,
    location: requiredString,
    date: requiredString,
    time: requiredString,
    mode: { type: String, required: true, enum: EVENT_MODES },
    audience: requiredString,
    organizer: requiredString,
    agenda: {
      type: [{ type: String, trim: true }],
      validate: {
        validator: (value: string[]) => value.length > 0,
        message: "agenda must contain at least one item",
      },
    },
    tags: {
      type: [{ type: String, trim: true }],
      validate: {
        validator: (value: string[]) => value.length > 0,
        message: "tags must contain at least one item",
      },
    },
    slug: { type: String, trim: true },
  },
  { timestamps: true },
);

// Case-insensitive collation (strength 2) used to enforce unique event titles.
export const EVENT_TITLE_COLLATION = {
  locale: "en",
  strength: 2,
} as const;

// Declared once here; the slug path must not also set `unique: true`.
eventSchema.index({ slug: 1 }, { unique: true });
eventSchema.index(
  { title: 1 },
  { unique: true, collation: EVENT_TITLE_COLLATION },
);

// These hooks run on `save()` only; `insertMany()` and `findOneAndUpdate()`
// bypass them.
eventSchema.pre("save", async function () {
  // Slugs are regenerated only when the title changes. Slug collisions are
  // rejected by the unique slug index instead of being suffixed.
  if (this.isModified("title")) {
    this.slug = slugify(this.title);
  }

  // Date/time normalization: invalid input throws a clear error.
  this.date = normalizeDate(this.date);
  this.time = normalizeTime(this.time);
});

// Next.js dev (and Turbopack HMR) re-evaluates modules on every hot reload, so
// reuse the compiled model instead of throwing OverwriteModelError.
export const Event: Model<IEvent> =
  (mongoose.models.Event as Model<IEvent> | undefined) ??
  mongoose.model<IEvent>("Event", eventSchema);
