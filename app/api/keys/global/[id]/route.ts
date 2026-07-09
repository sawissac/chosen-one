import { apiErrorFromException, apiSuccess } from "@/app/api/api";
import { prisma } from "@/lib/prisma";

interface Context {
  params: Promise<{ id: string }>;
}

/**
 * PATCH /api/keys/global/:id
 * Updates a named global key set.
 * Body: { name?, google?, openRouter?, ollamaUrl? }
 */
export async function PATCH(request: Request, context: Context) {
  try {
    const { id } = await context.params;
    const body = await request.json();

    const keys = await prisma.globalApiKeys.update({
      where: { id },
      data: {
        ...(typeof body.name === "string" && { name: body.name.trim() }),
        google: body.google ?? undefined,
        openRouter: body.openRouter ?? undefined,
        ollamaUrl: body.ollamaUrl ?? undefined,
      },
    });

    return apiSuccess(keys);
  } catch (error) {
    return apiErrorFromException(error);
  }
}

/**
 * DELETE /api/keys/global/:id
 * Deletes a named global key set.
 * Any ProjectApiKeys referencing it will have their FK set to null (SetNull).
 */
export async function DELETE(_request: Request, context: Context) {
  try {
    const { id } = await context.params;
    await prisma.globalApiKeys.delete({ where: { id } });
    return apiSuccess({ id });
  } catch (error) {
    return apiErrorFromException(error);
  }
}
