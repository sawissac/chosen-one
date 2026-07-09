"use client";

/**
 * Access hook for the project list.
 *
 * Bridges the RTK Query `promptApi` (remote list + CRUD) with the selected-project
 * UI state in `promptEditorSlice`. Auto-selects the first project when none is
 * chosen, and focuses a project immediately after creating it. Feature
 * components use this instead of touching the store or the API service.
 */
import { useEffect } from "react";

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

  // Auto-select the first project once the list resolves.
  useEffect(() => {
    if (!selectedProjectId && projects.length > 0) {
      dispatch(selectProject(projects[0].id));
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

    select: (id: string | null) => dispatch(selectProject(id)),

    createProject: async (input: CreateProjectInput) => {
      const created = await createMutation(input).unwrap();
      dispatch(selectProject(created.id));
      return created;
    },
    updateProject: (input: UpdateProjectInput) =>
      updateMutation(input).unwrap(),
    deleteProject: (id: string) => deleteMutation(id).unwrap(),

    isCreating: createState.isLoading,
  };
}
