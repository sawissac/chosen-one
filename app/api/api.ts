import { HttpError } from "@/lib/errors";
import { Prisma } from "@/lib/generated/prisma/client";

/**
 * Standard success envelope for API route handlers.
 */
export function apiSuccess<T>(data: T, status = 200) {
  return Response.json({ data }, { status });
}

/**
 * Standard error envelope for API route handlers.
 */
export function apiError(message: string, status = 400) {
  return Response.json({ error: message }, { status });
}

/**
 * Maps a thrown error to an appropriate API error response, translating
 * errors that carry an HTTP status (see lib/errors.ts) and known Prisma error
 * codes (not found, unique constraint) into 4xx responses.
 */
export function apiErrorFromException(error: unknown) {
  if (error instanceof HttpError) {
    return apiError(error.message, error.status);
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2025") return apiError("Not found", 404);
    if (error.code === "P2002") return apiError("Already exists", 409);
  }
  console.error(error);
  return apiError("Internal server error", 500);
}
