import mongoose from "mongoose";

/** Shape of the connection cache we keep on the global object. */
interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

// Next.js dev (and Turbopack HMR) re-evaluates modules on every hot reload.
// A module-scoped cache would be recreated each time and leak a new connection
// pool per reload, eventually exhausting MongoDB's connection limit. globalThis
// survives module re-evaluation, so the connection is created exactly once.
declare global {
  var mongooseCache: MongooseCache | undefined;
}

const cached: MongooseCache = (globalThis.mongooseCache ??= {
  conn: null,
  promise: null,
});

/**
 * Returns a cached Mongoose connection, opening one on first call.
 *
 * Always `await connectDB()` before any model query: `bufferCommands: false`
 * makes queries fail fast instead of silently queuing while disconnected.
 */
export async function connectDB(): Promise<typeof mongoose> {
  // Read the URI at call time, not module load, so a missing variable fails
  // at request time with a clear error instead of crashing `next build`.
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    throw new Error(
      "Missing MONGODB_URI environment variable. Add it to your .env.local file.",
    );
  }

  if (cached.conn) return cached.conn;

  // Cache the in-flight promise, not just the result, so concurrent callers
  // during a cold start share one connection instead of racing to create several.
  if (!cached.promise) {
    cached.promise = mongoose.connect(uri, { bufferCommands: false });
  }

  try {
    cached.conn = await cached.promise;
  } catch (error) {
    // Drop a rejected promise so the next call retries instead of rethrowing
    // a permanently poisoned cache entry.
    cached.promise = null;
    throw error;
  }

  return cached.conn;
}



