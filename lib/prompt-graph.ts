/**
 * Pure helpers for the prompt canvas graph. No React/Redux — safe to unit test
 * and reuse anywhere. Node ids equal prompt ids throughout the editor.
 */
import { NODE_MAX_WIDTH } from "@/constants/prompt-editor";
import type { FlowEdgeState, PromptDTO } from "@/types/prompt-editor";

/** Deterministic 3-column grid placement for a node at a given index. */
export function gridPosition(index: number): { x: number; y: number } {
  const col = index % 3;
  const row = Math.floor(index / 3);
  return { x: 40 + col * (NODE_MAX_WIDTH + 80), y: 40 + row * 260 };
}

/**
 * Merge the connected graph into a single prompt.
 *
 * An edge `A → B` means "A feeds into B" (A is context for B), so a segment
 * must appear only after every segment that points into it. For a branching
 * graph (a DAG — e.g. a diamond where one node has two parents) this is a
 * **topological order**, computed with Kahn's algorithm. Ties (nodes whose
 * prerequisites are all satisfied at the same time) break by the prompt list
 * order for a stable, deterministic result. Any leftover nodes from an
 * accidental cycle are appended so nothing is silently dropped.
 *
 * A single prompt needs no connections: with no edges and exactly one prompt,
 * that prompt is the whole graph and is returned as-is. Multiple unconnected
 * prompts stay ambiguous (no defined order), so they still combine to nothing.
 *
 * Returns the flattened visit order and the merged, role-labelled markdown.
 */
export function combinePrompts(
  prompts: PromptDTO[],
  edges: FlowEdgeState[],
): { ids: string[]; text: string } {
  if (edges.length === 0) {
    if (prompts.length === 1) {
      return { ids: [prompts[0].id], text: promptSegment(prompts[0]) };
    }
    return { ids: [], text: "" };
  }

  const byId = new Map(prompts.map((p) => [p.id, p]));
  const rank = new Map(prompts.map((p, i) => [p.id, i])); // stable tie-break
  const byRank = (a: string, b: string) =>
    (rank.get(a) ?? 0) - (rank.get(b) ?? 0);

  // Build the subgraph over nodes touched by an edge: adjacency + in-degree.
  const involved = new Set<string>();
  const outgoing = new Map<string, string[]>();
  const indegree = new Map<string, number>();
  for (const e of edges) {
    involved.add(e.source);
    involved.add(e.target);
  }
  for (const id of involved) {
    outgoing.set(id, []);
    indegree.set(id, 0);
  }
  for (const e of edges) {
    outgoing.get(e.source)!.push(e.target);
    indegree.set(e.target, (indegree.get(e.target) ?? 0) + 1);
  }

  // Kahn's algorithm: repeatedly emit a ready node (all prerequisites emitted),
  // choosing the lowest-rank ready node so the order is deterministic.
  const ready = [...involved]
    .filter((id) => (indegree.get(id) ?? 0) === 0)
    .sort(byRank);
  const ordered: string[] = [];
  const seen = new Set<string>();

  while (ready.length > 0) {
    const id = ready.shift()!;
    if (seen.has(id)) continue;
    seen.add(id);
    ordered.push(id);
    for (const next of (outgoing.get(id) ?? []).slice().sort(byRank)) {
      indegree.set(next, (indegree.get(next) ?? 0) - 1);
      if ((indegree.get(next) ?? 0) === 0 && !seen.has(next)) ready.push(next);
    }
    ready.sort(byRank);
  }

  // Cycle fallback — append any node the sort couldn't place.
  for (const id of [...involved].sort(byRank)) {
    if (!seen.has(id)) ordered.push(id);
  }

  const text = ordered
    .map((id) => byId.get(id))
    .filter((p): p is PromptDTO => Boolean(p))
    .map(promptSegment)
    .join("\n\n---\n\n");

  return { ids: ordered, text };
}

/** One prompt rendered as a role-labelled markdown segment of the combined text. */
function promptSegment(prompt: PromptDTO): string {
  return `## ${prompt.role} · ${prompt.title}\n\n${prompt.content}`;
}
