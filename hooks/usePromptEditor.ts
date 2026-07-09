"use client";

/**
 * Access hook for the editor's client-only interaction state: the open tabs /
 * active prompt focus, the active right-panel section, and the chat transcript.
 * Returns derived state plus bound action dispatchers so components never
 * dispatch raw actions themselves. (Node positions and connections are server
 * data — see `usePrompts` and `useConnections`.)
 */
import { useCallback } from "react";

import { useAppDispatch, useAppSelector } from "@/stores/hooks";
import {
  addChatMessage,
  clearChat,
  closeTab,
  openPromptTab,
  setActiveTab,
  setRightSection,
} from "@/stores/slices/promptEditorSlice";
import type { ChatMessage, RightSection } from "@/types/prompt-editor";

export function usePromptEditor() {
  const dispatch = useAppDispatch();
  const openTabs = useAppSelector((s) => s.promptEditor.openTabs);
  const activeTabId = useAppSelector((s) => s.promptEditor.activeTabId);
  const rightSection = useAppSelector((s) => s.promptEditor.rightSection);
  const chatMessages = useAppSelector((s) => s.promptEditor.chatMessages);

  return {
    openTabs,
    activeTabId,
    rightSection,
    chatMessages,

    openTab: useCallback((id: string) => dispatch(openPromptTab(id)), [dispatch]),
    setActive: useCallback(
      (id: string | null) => dispatch(setActiveTab(id)),
      [dispatch],
    ),
    close: useCallback((id: string) => dispatch(closeTab(id)), [dispatch]),
    setSection: useCallback(
      (section: RightSection) => dispatch(setRightSection(section)),
      [dispatch],
    ),
    sendChat: useCallback(
      (message: ChatMessage) => dispatch(addChatMessage(message)),
      [dispatch],
    ),
    resetChat: useCallback(() => dispatch(clearChat()), [dispatch]),
  };
}
