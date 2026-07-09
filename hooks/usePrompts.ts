"use client";

/**
 * Access hook for the prompts of a given project.
 *
 * Wraps the RTK Query prompt endpoints and keeps the canvas/tab client state in
 * sync: whenever the fetched list changes it reconciles node positions, edges
 * and open tabs via `syncLivePrompts`. Pass `null` to skip fetching.
 */
import { useEffect, useMemo } from "react";

import { skipToken } from "@reduxjs/toolkit/query/react";

import { useAppDispatch } from "@/stores/hooks";
import {
  useCreatePromptMutation,
  useDeletePromptMutation,
  useGetPromptsQuery,
  useUpdatePromptMutation,
} from "@/stores/services/promptApi";
import { syncLivePrompts } from "@/stores/slices/promptEditorSlice";
import type {
  CreatePromptInput,
  PromptDTO,
  UpdatePromptInput,
} from "@/types/prompt-editor";

/** Stable empty reference so an unloaded query doesn't retrigger effects. */
const EMPTY_PROMPTS: PromptDTO[] = [];

export function usePrompts(projectId: string | null) {
  const dispatch = useAppDispatch();

  const {
    data: prompts = EMPTY_PROMPTS,
    isLoading,
    isFetching,
  } = useGetPromptsQuery(projectId ?? skipToken);
  const [createMutation, createState] = useCreatePromptMutation();
  const [updateMutation, updateState] = useUpdatePromptMutation();
  const [deleteMutation] = useDeletePromptMutation();

  // Reconcile client canvas state with the live prompt list.
  const promptIds = useMemo(() => prompts.map((p) => p.id), [prompts]);
  useEffect(() => {
    dispatch(syncLivePrompts(promptIds));
  }, [promptIds, dispatch]);

  return {
    prompts,
    isLoading,
    isFetching,

    createPrompt: (input: CreatePromptInput) =>
      createMutation(input).unwrap(),
    updatePrompt: (input: UpdatePromptInput) =>
      updateMutation(input).unwrap(),
    /** Persist a node's canvas position (called on drag-stop). */
    updatePosition: (id: string, posX: number, posY: number) =>
      updateMutation({ id, posX, posY }).unwrap(),
    deletePrompt: (id: string) => {
      if (!projectId) return Promise.reject(new Error("No project selected"));
      return deleteMutation({ id, projectId }).unwrap();
    },

    isCreating: createState.isLoading,
    isSaving: updateState.isLoading,
  };
}
