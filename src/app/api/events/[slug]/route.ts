import { Event } from "@/database";
import { connectDB } from "@/lib/mongodb";
import { NextResponse, type NextRequest } from "next/server";

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_SLUG_LENGTH = 100;

// Matches the slugs produced by the Event pre-save hook (slugify + numeric
// collision suffix), so trimming is the only normalization applied.
function isValidSlug(slug: string): boolean {
  return slug.length <= MAX_SLUG_LENGTH && SLUG_PATTERN.test(slug);
}

function logFetchFailure(error: unknown): void {
  // Real error stays server-side; the client only gets a generic message.
  console.error("Failed to fetch event by slug:", error);
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
): Promise<NextResponse> {
  const { slug: rawSlug } = await params;
  const slug = rawSlug.trim();

  if (slug.length === 0) {
    return NextResponse.json(
      { message: "Event slug is required" },
      { status: 400 },
    );
  }

  if (!isValidSlug(slug)) {
    return NextResponse.json(
      { message: "Invalid event slug" },
      { status: 400 },
    );
  }

  try {
    await connectDB();
    const event = await Event.findOne({ slug }).lean();

    if (!event) {
      return NextResponse.json({ message: "Event not found" }, { status: 404 });
    }

    return NextResponse.json(
      { message: "Event fetched successfully", event },
      { status: 200 },
    );
  } catch (error) {
    logFetchFailure(error);
    return NextResponse.json(
      { message: "Failed to fetch event" },
      { status: 500 },
    );
  }
}
