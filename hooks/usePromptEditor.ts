"use client";

/**
 * Access hook for the editor's client-only interaction state: the open tabs /
 * active prompt focus, the active right-panel section, and the chat transcript.
 * Returns derived state plus bound action dispatchers so components never
 * dispatch raw actions themselves. (Node positions and connections are server
 * data — see `usePrompts` and `useConnections`.)
 */
import { useCallback, useEffect } from "react";

import {
  loadRightSection,
  saveRightSection,
} from "@/lib/promptEditorPersistence";
import { useAppDispatch, useAppSelector } from "@/stores/hooks";
import {
  closeTab,
  openPromptTab,
  setActiveTab,
  setRightSection,
} from "@/stores/slices/promptEditorSlice";
import type { RightSection } from "@/types/prompt-editor";

export function usePromptEditor() {
  const dispatch = useAppDispatch();
  const openTabs = useAppSelector((s) => s.promptEditor.openTabs);
  const activeTabId = useAppSelector((s) => s.promptEditor.activeTabId);
  const rightSection = useAppSelector((s) => s.promptEditor.rightSection);

  return {
    openTabs,
    activeTabId,
    rightSection,

    openTab: useCallback((id: string) => dispatch(openPromptTab(id)), [dispatch]),
    setActive: useCallback(
      (id: string | null) => dispatch(setActiveTab(id)),
      [dispatch],
    ),
    close: useCallback((id: string) => dispatch(closeTab(id)), [dispatch]),
    setSection: useCallback(
      (section: RightSection) => {
        saveRightSection(section);
        dispatch(setRightSection(section));
      },
      [dispatch],
    ),
  };
}

/**
 * Restore the persisted right-panel section once on client mount.
 *
 * Kept as a mount effect (not baked into the slice's initial state) so the
 * server render and first client render both use the "tabs" default — the
 * saved value is applied afterwards, avoiding a hydration mismatch. Call this
 * exactly once, from the feature root.
 */
export function useRestoreRightSection() {
  const dispatch = useAppDispatch();
  useEffect(() => {
    const saved = loadRightSection();
    if (saved) dispatch(setRightSection(saved));
  }, [dispatch]);
}
