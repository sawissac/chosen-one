import { apiError, apiErrorFromException, apiSuccess } from "@/app/api/api";
import { prisma } from "@/lib/prisma";

type Params = Promise<{ id: string }>;

/**
 * GET /api/projects/[id] — fetch one project, including its prompts.
 */
export async function GET(_request: Request, { params }: { params: Params }) {
  try {
    const { id } = await params;
    const project = await prisma.project.findUnique({
      where: { id },
      include: { prompts: true },
    });
    if (!project) return apiError("Not found", 404);
    return apiSuccess(project);
  } catch (error) {
    return apiErrorFromException(error);
  }
}

/**
 * PATCH /api/projects/[id] — update a project. Body: { name?, description?, selectedProvider?, selectedModel? }.
 */
export async function PATCH(request: Request, { params }: { params: Params }) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { name, description, selectedProvider, selectedModel } = body ?? {};

    if (name !== undefined && (typeof name !== "string" || name.trim().length === 0)) {
      return apiError("`name` must be a non-empty string");
    }

    const project = await prisma.project.update({
      where: { id },
      data: {
        ...(name !== undefined ? { name } : {}),
        ...(description !== undefined ? { description } : {}),
        ...(selectedProvider !== undefined ? { selectedProvider: selectedProvider ?? null } : {}),
        ...(selectedModel !== undefined ? { selectedModel: selectedModel ?? null } : {}),
      },
    });
    return apiSuccess(project);
  } catch (error) {
    return apiErrorFromException(error);
  }
}

/**
 * DELETE /api/projects/[id] — delete a project (cascades to its prompts).
 */
export async function DELETE(_request: Request, { params }: { params: Params }) {
  try {
    const { id } = await params;
    await prisma.project.delete({ where: { id } });
    return apiSuccess({ id });
  } catch (error) {
    return apiErrorFromException(error);
  }
}
