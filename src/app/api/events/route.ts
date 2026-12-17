import { Event, EVENT_TITLE_COLLATION, slugify } from "@/database";
import { connectDB } from "@/lib/mongodb";
import { NextRequest, NextResponse } from "next/server";
import { v2 as cloudinary } from "cloudinary";

const TITLE_CONFLICT_MESSAGE = "An event with this title already exists.";
const SLUG_CONFLICT_MESSAGE =
  "An event with this generated slug already exists.";

interface DuplicateKeyError {
  code: number;
  keyPattern?: Record<string, unknown>;
  keyValue?: Record<string, unknown>;
}

function isDuplicateKeyError(error: unknown): error is DuplicateKeyError {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === 11000
  );
}

function getConflictMessage(error: DuplicateKeyError): string {
  const fields = new Set([
    ...Object.keys(error.keyPattern ?? {}),
    ...Object.keys(error.keyValue ?? {}),
  ]);

  if (fields.has("title")) return TITLE_CONFLICT_MESSAGE;
  if (fields.has("slug")) return SLUG_CONFLICT_MESSAGE;

  return "An event with the same title or slug already exists.";
}

export async function POST(req: NextRequest) {
  let title: string | undefined;

  try {
    await connectDB();
    const formData = await req.formData();
    let event;

    try {
      event = Object.fromEntries(formData.entries());
    } catch {
      return NextResponse.json(
        { message: "Invalid JSON data format" },
        { status: 400 },
      );
    }

    // image upload
    const file = formData.get("image") as File;
    if (!file)
      return NextResponse.json(
        { message: "Image file is required" },
        { status: 400 },
      );

      let tags = JSON.parse(formData.get('tags') as string)
      let agenda = JSON.parse(formData.get('agenda') as string)

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    if (typeof event.title !== "string" || event.title.trim().length === 0) {
      return NextResponse.json(
        { message: "Event title is required" },
        { status: 400 },
      );
    }

    const normalizedTitle = event.title.trim();
    event.title = normalizedTitle;
    title = normalizedTitle;

    const duplicateTitle = await Event.exists({ title }).collation(
      EVENT_TITLE_COLLATION,
    );
    if (duplicateTitle) {
      return NextResponse.json(
        { message: TITLE_CONFLICT_MESSAGE },
        { status: 409 },
      );
    }

    let slug: string;
    try {
      slug = slugify(title);
    } catch {
      return NextResponse.json(
        { message: "Event title must contain letters or numbers." },
        { status: 400 },
      );
    }

    const duplicateSlug = await Event.exists({ slug });
    if (duplicateSlug) {
      return NextResponse.json(
        { message: SLUG_CONFLICT_MESSAGE },
        { status: 409 },
      );
    }

    const uploadResult = await new Promise((resolve, reject) => {
      cloudinary.uploader
        .upload_stream(
          { resource_type: "image", folder: "DevEvent" },
          (error, results) => {
            if (error) return reject(error);
            resolve(results);
          },
        )
        .end(buffer);
    });
    event.image = (uploadResult as { secure_url: string }).secure_url;

    // The pre-save hook generates the slug from the title; the unique title and
    // slug indexes remain the final guard against concurrent requests.
    const createdEvent = await Event.create({
      ...event,
      tags: tags,
      agenda: agenda
    });
    return NextResponse.json(
      {
        message: "Event created successfully",
        event: createdEvent,
      },
      { status: 201 },
    );
  } catch (e) {
    console.error(e);

    if (isDuplicateKeyError(e)) {
      let message = getConflictMessage(e);

      if (title) {
        try {
          const titleExists = await Event.exists({ title }).collation(
            EVENT_TITLE_COLLATION,
          );
          if (titleExists) message = TITLE_CONFLICT_MESSAGE;
        } catch {
          // Keep the message inferred from the duplicate key error.
        }
      }

      return NextResponse.json({ message }, { status: 409 });
    }

    return NextResponse.json(
      { message: "Event Creation Failed" },
      { status: 500 },
    );
  }
}

export async function GET() {
  try {
    await connectDB();
    const events = await Event.find().sort({ createdAt: -1 });

    return NextResponse.json(
      { message: "Events fetched successfully", events },
      { status: 200 },
    );
  } catch (e) {
    return NextResponse.json(
      { message: "Events fetched failed", error: e },
      { status: 500 },
    );
  }
}
