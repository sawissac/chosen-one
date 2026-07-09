import { apiErrorFromException, apiSuccess } from "@/app/api/api";
import { prisma } from "@/lib/prisma";

interface Context {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/projects/:id/keys
 * Returns the project's key selection, including the resolved GlobalApiKeys entry.
 */
export async function GET(_request: Request, context: Context) {
  try {
    const { id } = await context.params;

    const keys = await prisma.projectApiKeys.findUnique({
      where: { projectId: id },
      include: { globalApiKeys: true },
    });

    return apiSuccess(keys);
  } catch (error) {
    return apiErrorFromException(error);
  }
}

/**
 * PATCH /api/projects/:id/keys
 * Sets (or clears) the project's selected global key set.
 * Body: { globalApiKeysId: string | null }
 */
export async function PATCH(request: Request, context: Context) {
  try {
    const { id } = await context.params;
    const body = await request.json();

    // Accept explicit null to clear the FK, or a string ID to set it.
    const globalApiKeysId =
      body.globalApiKeysId === null ? null : (body.globalApiKeysId as string | undefined);

    const keys = await prisma.projectApiKeys.upsert({
      where: { projectId: id },
      update: { globalApiKeysId: globalApiKeysId ?? null },
      create: { projectId: id, globalApiKeysId: globalApiKeysId ?? null },
      include: { globalApiKeys: true },
    });

    return apiSuccess(keys);
  } catch (error) {
    return apiErrorFromException(error);
  }
}
