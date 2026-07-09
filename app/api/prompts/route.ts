import { apiError, apiErrorFromException, apiSuccess } from "@/app/api/api";
import { PromptRole } from "@/lib/generated/prisma/enums";
import { prisma } from "@/lib/prisma";

const VALID_ROLES = Object.values(PromptRole);

/**
 * GET /api/prompts — list prompts, optionally filtered by ?projectId=.
 */
export async function GET(request: Request) {
  try {
    const projectId = new URL(request.url).searchParams.get("projectId");
    const prompts = await prisma.prompt.findMany({
      where: projectId ? { projectId } : undefined,
      orderBy: { createdAt: "desc" },
    });
    return apiSuccess(prompts);
  } catch (error) {
    return apiErrorFromException(error);
  }
}

/**
 * POST /api/prompts — create a prompt. Body: { title, content, projectId, role? }.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { title, content, projectId, role, posX, posY } = body ?? {};

    if (typeof title !== "string" || title.trim().length === 0) {
      return apiError("`title` is required");
    }
    if (typeof content !== "string" || content.trim().length === 0) {
      return apiError("`content` is required");
    }
    if (typeof projectId !== "string" || projectId.trim().length === 0) {
      return apiError("`projectId` is required");
    }
    if (role !== undefined && !VALID_ROLES.includes(role)) {
      return apiError(`\`role\` must be one of: ${VALID_ROLES.join(", ")}`);
    }
    if (posX !== undefined && typeof posX !== "number") {
      return apiError("`posX` must be a number");
    }
    if (posY !== undefined && typeof posY !== "number") {
      return apiError("`posY` must be a number");
    }

    const prompt = await prisma.prompt.create({
      data: {
        title,
        content,
        projectId,
        ...(role ? { role } : {}),
        ...(typeof posX === "number" ? { posX } : {}),
        ...(typeof posY === "number" ? { posY } : {}),
      },
    });
    return apiSuccess(prompt, 201);
  } catch (error) {
    return apiErrorFromException(error);
  }
}
