import { apiError, apiErrorFromException, apiSuccess } from "@/app/api/api";
import { prisma } from "@/lib/prisma";

/**
 * GET /api/connections — list connections, optionally filtered by ?projectId=.
 */
export async function GET(request: Request) {
  try {
    const projectId = new URL(request.url).searchParams.get("projectId");
    const connections = await prisma.promptConnection.findMany({
      where: projectId ? { projectId } : undefined,
      orderBy: { createdAt: "asc" },
    });
    return apiSuccess(connections);
  } catch (error) {
    return apiErrorFromException(error);
  }
}

/**
 * POST /api/connections — create a connection between two prompts.
 * Body: { projectId, sourceId, targetId }.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { projectId, sourceId, targetId } = body ?? {};

    if (typeof projectId !== "string" || projectId.trim().length === 0) {
      return apiError("`projectId` is required");
    }
    if (typeof sourceId !== "string" || sourceId.trim().length === 0) {
      return apiError("`sourceId` is required");
    }
    if (typeof targetId !== "string" || targetId.trim().length === 0) {
      return apiError("`targetId` is required");
    }
    if (sourceId === targetId) {
      return apiError("`sourceId` and `targetId` must differ");
    }

    const connection = await prisma.promptConnection.create({
      data: { projectId, sourceId, targetId },
    });
    return apiSuccess(connection, 201);
  } catch (error) {
    return apiErrorFromException(error);
  }
}
