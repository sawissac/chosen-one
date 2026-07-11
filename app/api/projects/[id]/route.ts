import { apiError, apiErrorFromException, apiSuccess } from "@/app/api/api";
import { CHAT_PROVIDERS, isChatProvider } from "@/lib/chat-model";
import {
  EMBEDDING_MODELS,
  EMBEDDING_PROVIDERS,
  type EmbeddingProvider,
} from "@/constants/ai-models";
import { prisma } from "@/lib/prisma";

type Params = Promise<{ id: string }>;

const isEmbeddingProvider = (value: unknown): value is EmbeddingProvider =>
  typeof value === "string" && (EMBEDDING_PROVIDERS as readonly string[]).includes(value);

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
 * PATCH /api/projects/[id] — update a project.
 * Body: { name?, description?, selectedProvider?, selectedModel?, summaryProvider?,
 *   summaryModel?, embedProvider?, embedModel? }.
 *
 * Changing `embedProvider` or `embedModel` is refused (409) while the project
 * still has embedded chunks: vectors from two different embedding spaces are not
 * comparable, so mixing them would silently corrupt retrieval. Delete the
 * project's documents first, then re-ingest under the new provider.
 */
export async function PATCH(request: Request, { params }: { params: Params }) {
  try {
    const { id } = await params;
    const body = await request.json();
    const {
      name,
      description,
      selectedProvider,
      selectedModel,
      summaryProvider,
      summaryModel,
      embedProvider,
      embedModel,
    } = body ?? {};

    if (name !== undefined && (typeof name !== "string" || name.trim().length === 0)) {
      return apiError("`name` must be a non-empty string");
    }
    // Summary model may be cleared (null); when set it must be a chat provider + model.
    if (summaryProvider !== undefined && summaryProvider !== null && !isChatProvider(summaryProvider)) {
      return apiError(`\`summaryProvider\` must be one of: ${CHAT_PROVIDERS.join(", ")}`);
    }
    if (
      summaryModel !== undefined &&
      summaryModel !== null &&
      (typeof summaryModel !== "string" || summaryModel.trim().length === 0)
    ) {
      return apiError("`summaryModel` must be a non-empty string");
    }
    if (embedProvider !== undefined && !isEmbeddingProvider(embedProvider)) {
      return apiError(`\`embedProvider\` must be one of: ${EMBEDDING_PROVIDERS.join(", ")}`);
    }
    if (embedModel !== undefined && (typeof embedModel !== "string" || embedModel.length === 0)) {
      return apiError("`embedModel` must be a non-empty string");
    }

    if (embedProvider !== undefined || embedModel !== undefined) {
      const current = await prisma.project.findUnique({
        where: { id },
        select: { embedProvider: true, embedModel: true },
      });
      if (!current) return apiError("Not found", 404);

      const nextProvider = (embedProvider ?? current.embedProvider) as EmbeddingProvider;
      const nextModel = embedModel ?? current.embedModel;

      // The model must belong to the (possibly new) provider and be 768-dim.
      if (!isEmbeddingProvider(nextProvider)) {
        return apiError(`\`embedProvider\` must be one of: ${EMBEDDING_PROVIDERS.join(", ")}`);
      }
      const allowedModels = EMBEDDING_MODELS[nextProvider].map((m) => m.value);
      if (!allowedModels.includes(nextModel)) {
        return apiError(
          `\`embedModel\` must be one of: ${allowedModels.join(", ")} for provider "${nextProvider}"`
        );
      }

      const changed =
        nextProvider !== current.embedProvider || nextModel !== current.embedModel;
      if (changed) {
        const chunkCount = await prisma.documentChunk.count({ where: { projectId: id } });
        if (chunkCount > 0) {
          return apiError(
            "Cannot change the embedding provider or model while this project has embedded documents. Delete the knowledge base first, then re-ingest.",
            409
          );
        }
      }
    }

    const project = await prisma.project.update({
      where: { id },
      data: {
        ...(name !== undefined ? { name } : {}),
        ...(description !== undefined ? { description } : {}),
        ...(selectedProvider !== undefined ? { selectedProvider: selectedProvider ?? null } : {}),
        ...(selectedModel !== undefined ? { selectedModel: selectedModel ?? null } : {}),
        ...(summaryProvider !== undefined ? { summaryProvider: summaryProvider ?? null } : {}),
        ...(summaryModel !== undefined ? { summaryModel: summaryModel ?? null } : {}),
        ...(embedProvider !== undefined ? { embedProvider } : {}),
        ...(embedModel !== undefined ? { embedModel } : {}),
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
