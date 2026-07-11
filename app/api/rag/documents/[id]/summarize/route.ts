import { apiError, apiErrorFromException, apiSuccess } from "@/app/api/api";
import { isChatProvider } from "@/lib/chat-model";
import { prisma } from "@/lib/prisma";
import { summarizeDocument } from "@/lib/rag-summary";
import { after } from "next/server";

type Params = Promise<{ id: string }>;

/** Summarizing a large document is many sequential model calls. */
export const maxDuration = 800;

/**
 * POST /api/rag/documents/[id]/summarize — (re)generate a document's summary.
 *
 * Ingestion already schedules this automatically. The endpoint exists for the
 * cases automation cannot cover:
 *
 *  - retrying a `failed` document after fixing its cause (a missing API key, a
 *    chat model whose context was too small);
 *  - rescuing a document stranded in `running` because the server restarted
 *    mid-summary — nothing else can claim such a row (see `summarizeDocument`);
 *  - re-summarizing a `ready` document after switching to a better model.
 *
 * The last two require `force`. Like ingestion, the work is scheduled with
 * `after()`: the response returns immediately with `summaryStatus: "running"`
 * and the client polls the documents list.
 *
 * `provider` + `model` override the chat model this one run uses, letting the
 * user pick a larger-context model for the summary than the project's chat model
 * — the very reason a `ready` document gets re-summarized. Both must be sent
 * together; omitting them falls back to the project's saved chat model.
 *
 * Body: { force?: boolean, provider?: ChatProvider, model?: string }
 * Response: { data: { id, summaryStatus } }
 */
export async function POST(request: Request, { params }: { params: Params }) {
  try {
    const { id } = await params;

    // An absent body is a plain, non-forced retry.
    const body = await request.json().catch(() => ({}));
    const force = body?.force;
    const provider = body?.provider;
    const model = body?.model;

    if (force !== undefined && typeof force !== "boolean") {
      return apiError("`force` must be a boolean");
    }

    // Model override is all-or-nothing: a provider without its model (or vice
    // versa) can't resolve to a model, so reject the half-specified case.
    const hasOverride = provider !== undefined || model !== undefined;
    if (hasOverride) {
      if (!isChatProvider(provider)) {
        return apiError("`provider` must be one of: google, openrouter, ollama");
      }
      if (typeof model !== "string" || model.trim().length === 0) {
        return apiError("`model` is required when `provider` is set");
      }
    }

    const document = await prisma.document.findUnique({
      where: { id },
      select: { summaryStatus: true },
    });

    if (!document) return apiError("Not found", 404);

    if (!force && document.summaryStatus === "running") {
      return apiError("Already summarizing. Pass `force: true` to restart it.", 409);
    }
    if (!force && document.summaryStatus === "ready") {
      return apiError("Already summarized. Pass `force: true` to regenerate.", 409);
    }

    after(() =>
      summarizeDocument(id, {
        force: force === true,
        ...(hasOverride ? { provider, model: model.trim() } : {}),
      })
    );

    return apiSuccess({ id, summaryStatus: "running" }, 202);
  } catch (error) {
    return apiErrorFromException(error);
  }
}
