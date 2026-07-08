import { apiError, apiErrorFromException, apiSuccess } from "@/app/api/api";
import { PromptRole } from "@/lib/generated/prisma/enums";
import { prisma } from "@/lib/prisma";

type Params = Promise<{ id: string }>;

const VALID_ROLES = Object.values(PromptRole);

/**
 * GET /api/prompts/[id] — fetch one prompt.
 */
export async function GET(_request: Request, { params }: { params: Params }) {
  try {
    const { id } = await params;
    const prompt = await prisma.prompt.findUnique({ where: { id } });
    if (!prompt) return apiError("Not found", 404);
    return apiSuccess(prompt);
  } catch (error) {
    return apiErrorFromException(error);
  }
}

/**
 * PATCH /api/prompts/[id] — update a prompt. Body: { title?, content?, role? }.
 */
export async function PATCH(request: Request, { params }: { params: Params }) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { title, content, role } = body ?? {};

    if (title !== undefined && (typeof title !== "string" || title.trim().length === 0)) {
      return apiError("`title` must be a non-empty string");
    }
    if (content !== undefined && (typeof content !== "string" || content.trim().length === 0)) {
      return apiError("`content` must be a non-empty string");
    }
    if (role !== undefined && !VALID_ROLES.includes(role)) {
      return apiError(`\`role\` must be one of: ${VALID_ROLES.join(", ")}`);
    }

    const prompt = await prisma.prompt.update({
      where: { id },
      data: {
        ...(title !== undefined ? { title } : {}),
        ...(content !== undefined ? { content } : {}),
        ...(role !== undefined ? { role } : {}),
      },
    });
    return apiSuccess(prompt);
  } catch (error) {
    return apiErrorFromException(error);
  }
}

/**
 * DELETE /api/prompts/[id] — delete a prompt.
 */
export async function DELETE(_request: Request, { params }: { params: Params }) {
  try {
    const { id } = await params;
    await prisma.prompt.delete({ where: { id } });
    return apiSuccess({ id });
  } catch (error) {
    return apiErrorFromException(error);
  }
}
