"use client";

/**
 * Access hook for the project list.
 *
 * Bridges the RTK Query `promptApi` (remote list + CRUD) with the selected-project
 * UI state in `promptEditorSlice`. When no project is chosen it restores the
 * last selection persisted in localStorage (falling back to the first project
 * when the saved one no longer exists), and focuses a project immediately
 * after creating it. Every selection change is persisted so the left panel
 * reopens on the same project across reloads. Feature components use this
 * instead of touching the store or the API service.
 */
import { useEffect } from "react";

import {
  loadSelectedProject,
  saveSelectedProject,
} from "@/lib/promptEditorPersistence";
import { useAppDispatch, useAppSelector } from "@/stores/hooks";
import {
  useCreateProjectMutation,
  useDeleteProjectMutation,
  useGetProjectsQuery,
  useUpdateProjectMutation,
} from "@/stores/services/promptApi";
import { selectProject } from "@/stores/slices/promptEditorSlice";
import type {
  CreateProjectInput,
  ProjectDTO,
  UpdateProjectInput,
} from "@/types/prompt-editor";

/** Stable empty reference so an unloaded query doesn't retrigger effects. */
const EMPTY_PROJECTS: ProjectDTO[] = [];

export function useProjects() {
  const dispatch = useAppDispatch();
  const selectedProjectId = useAppSelector(
    (s) => s.promptEditor.selectedProjectId,
  );

  const {
    data: projects = EMPTY_PROJECTS,
    isLoading,
    isError,
    refetch,
  } = useGetProjectsQuery();
  const [createMutation, createState] = useCreateProjectMutation();
  const [updateMutation] = useUpdateProjectMutation();
  const [deleteMutation] = useDeleteProjectMutation();

  // Once the list resolves with nothing selected, restore the persisted
  // selection; fall back to the first project when the saved id is gone
  // (deleted project / stale storage).
  useEffect(() => {
    if (!selectedProjectId && projects.length > 0) {
      const saved = loadSelectedProject();
      const restored =
        saved && projects.some((p) => p.id === saved) ? saved : projects[0].id;
      dispatch(selectProject(restored));
    }
  }, [selectedProjectId, projects, dispatch]);

  const selectedProject =
    projects.find((p) => p.id === selectedProjectId) ?? null;

  return {
    projects,
    isLoading,
    isError,
    refetch,
    selectedProjectId,
    selectedProject,

    select: (id: string | null) => {
      saveSelectedProject(id);
      dispatch(selectProject(id));
    },

    createProject: async (input: CreateProjectInput) => {
      const created = await createMutation(input).unwrap();
      saveSelectedProject(created.id);
      dispatch(selectProject(created.id));
      return created;
    },
    updateProject: (input: UpdateProjectInput) =>
      updateMutation(input).unwrap(),
    deleteProject: async (id: string) => {
      const result = await deleteMutation(id).unwrap();
      // Deleting the focused project: drop the selection (stored + slice) so
      // the restore effect re-picks a live project instead of a dead id.
      if (id === selectedProjectId) {
        saveSelectedProject(null);
        dispatch(selectProject(null));
      }
      return result;
    },

    isCreating: createState.isLoading,
  };
}
