import { apiSuccess } from "@/app/api/api";
import { prisma } from "@/lib/prisma";
import { AI_MODELS } from "@/constants/ai-models";
import { DEFAULT_OLLAMA_BASE_URL, ollamaNativeApiUrl } from "@/lib/embeddings";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const projectId = searchParams.get("projectId");

  let googleModels = [...AI_MODELS.google];
  let openrouterModels = [...AI_MODELS.openrouter];
  let ollamaModels = [...AI_MODELS.ollama];

  if (projectId) {
    try {
      // Resolve keys: follow ProjectApiKeys → GlobalApiKeys FK.
      const projectKeyRecord = await prisma.projectApiKeys.findUnique({
        where: { projectId },
        include: { globalApiKeys: true },
      });
      const resolvedKeys = projectKeyRecord?.globalApiKeys ?? null;

      // 1. Fetch Ollama models if ollamaUrl is configured (or fallback to localhost).
      // Discovery lives on the native `/api` surface, not the OpenAI-compat `/v1`
      // one the URL may be stored as, so re-derive it rather than appending.
      const ollamaUrl = resolvedKeys?.ollamaUrl ?? DEFAULT_OLLAMA_BASE_URL;
      try {
        const ollamaRes = await fetch(`${ollamaNativeApiUrl(ollamaUrl)}/tags`, {
          signal: AbortSignal.timeout(3000), // 3 seconds timeout
        });
        if (ollamaRes.ok) {
          const json = await ollamaRes.json();
          if (json && Array.isArray(json.models)) {
            const fetched = json.models.map((m: any) => ({
              label: m.name,
              value: m.model || m.name,
            }));
            if (fetched.length > 0) {
              ollamaModels = fetched;
            }
          }
        }
      } catch (e) {
        console.warn("Failed to fetch Ollama models, using fallback list:", e);
      }

      // 2. Fetch OpenRouter models (if openRouter key is configured, or public endpoint)
      try {
        const headers: HeadersInit = {};
        if (resolvedKeys?.openRouter) {
          headers["Authorization"] = `Bearer ${resolvedKeys.openRouter}`;
        }
        const orRes = await fetch("https://openrouter.ai/api/v1/models", {
          headers,
          signal: AbortSignal.timeout(5000), // 5 seconds timeout
        });
        if (orRes.ok) {
          const json = await orRes.json();
          if (json && Array.isArray(json.data)) {
            const fetched = json.data.map((m: any) => ({
              label: m.name || m.id,
              value: m.id,
            }));
            if (fetched.length > 0) {
              openrouterModels = fetched;
            }
          }
        }
      } catch (e) {
        console.warn("Failed to fetch OpenRouter models, using fallback list:", e);
      }
    } catch (e) {
      console.error("Error resolving keys in /api/models:", e);
    }
  }

  return apiSuccess({
    google: googleModels,
    openrouter: openrouterModels,
    ollama: ollamaModels,
  });
}
