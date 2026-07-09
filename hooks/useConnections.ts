"use client";

/**
 * Access hook for a project's persisted node connections (edges).
 *
 * Wraps the RTK Query connection endpoints and exposes them in the canvas'
 * `FlowEdgeState` shape. `connect` persists a new edge (skipping duplicates and
 * self-links) and reveals the right-panel Combined viewer; `disconnect` and
 * `clearAll` remove edges. Pass `null` to skip fetching.
 */
import { useCallback, useMemo } from "react";

import { skipToken } from "@reduxjs/toolkit/query/react";

import { useAppDispatch } from "@/stores/hooks";
import {
  useCreateConnectionMutation,
  useDeleteConnectionMutation,
  useGetConnectionsQuery,
} from "@/stores/services/promptApi";
import { setRightSection } from "@/stores/slices/promptEditorSlice";
import type { ConnectionDTO, FlowEdgeState } from "@/types/prompt-editor";

/** Stable empty reference so an unloaded query doesn't retrigger effects. */
const EMPTY_CONNECTIONS: ConnectionDTO[] = [];

export function useConnections(projectId: string | null) {
  const dispatch = useAppDispatch();

  const {
    data: connections = EMPTY_CONNECTIONS,
    isLoading,
    isFetching,
  } = useGetConnectionsQuery(projectId ?? skipToken);

  const [createMutation] = useCreateConnectionMutation();
  const [deleteMutation] = useDeleteConnectionMutation();

  const edges: FlowEdgeState[] = useMemo(
    () =>
      connections.map((c) => ({
        id: c.id,
        source: c.sourceId,
        target: c.targetId,
      })),
    [connections],
  );

  const connect = useCallback(
    async (source: string, target: string) => {
      if (!projectId || source === target) return;
      const exists = connections.some(
        (c) => c.sourceId === source && c.targetId === target,
      );
      if (!exists) {
        try {
          await createMutation({
            projectId,
            sourceId: source,
            targetId: target,
          }).unwrap();
        } catch {
          /* duplicate/parallel connect — ignore */
        }
      }
      dispatch(setRightSection("combined"));
    },
    [projectId, connections, createMutation, dispatch],
  );

  const disconnect = useCallback(
    (id: string) => {
      if (!projectId) return;
      return deleteMutation({ id, projectId })
        .unwrap()
        .catch(() => {});
    },
    [projectId, deleteMutation],
  );

  const clearAll = useCallback(() => {
    if (!projectId) return;
    connections.forEach((c) => deleteMutation({ id: c.id, projectId }));
  }, [projectId, connections, deleteMutation]);

  return {
    connections,
    edges,
    isLoading,
    isFetching,
    connect,
    disconnect,
    clearAll,
  };
}
