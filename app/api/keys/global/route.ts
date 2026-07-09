import { apiError, apiErrorFromException, apiSuccess } from "@/app/api/api";
import { prisma } from "@/lib/prisma";

/**
 * GET /api/keys/global
 * Returns the full list of named global API key sets.
 */
export async function GET() {
  try {
    const keys = await prisma.globalApiKeys.findMany({
      orderBy: { createdAt: "desc" },
    });
    return apiSuccess(keys);
  } catch (error) {
    return apiErrorFromException(error);
  }
}

/**
 * POST /api/keys/global
 * Creates a new named global key set.
 * Body: { name, google?, openRouter?, ollamaUrl? }
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { name, google, openRouter, ollamaUrl } = body ?? {};

    if (typeof name !== "string" || name.trim().length === 0) {
      return apiError("`name` is required");
    }

    const keys = await prisma.globalApiKeys.create({
      data: {
        name: name.trim(),
        google: google ?? null,
        openRouter: openRouter ?? null,
        ollamaUrl: ollamaUrl ?? null,
      },
    });

    return apiSuccess(keys, 201);
  } catch (error) {
    return apiErrorFromException(error);
  }
}
