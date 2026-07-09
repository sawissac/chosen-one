/**
 * Prompt Editor UI-state slice (client-only).
 *
 * Server data now covers the graph too: prompts (incl. their `posX`/`posY`
 * node positions) and connections live in the RTK Query cache — see
 * `stores/services/promptApi.ts`. This slice owns only interaction state with
 * no backend: which project is selected, the open center tabs, the active
 * right-panel section, and the demo chat transcript.
 *
 * Components never read this slice directly; they go through the access hooks
 * in `hooks/`.
 */
import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

import type { ChatMessage, RightSection } from "@/types/prompt-editor";

interface PromptEditorState {
  selectedProjectId: string | null;
  /** Center tabbar/right-editor focus: ordered prompt ids. */
  openTabs: string[];
  activeTabId: string | null;
  rightSection: RightSection;
  chatMessages: ChatMessage[];
}

const initialState: PromptEditorState = {
  selectedProjectId: null,
  openTabs: [],
  activeTabId: null,
  rightSection: "tabs",
  chatMessages: [],
};

const promptEditorSlice = createSlice({
  name: "promptEditor",
  initialState,
  reducers: {
    selectProject(state, action: PayloadAction<string | null>) {
      if (state.selectedProjectId === action.payload) return;
      state.selectedProjectId = action.payload;
      state.openTabs = [];
      state.activeTabId = null;
    },
    /**
     * Drop open tabs referencing prompts that no longer exist. Called from the
     * access hook whenever the fetched prompt list changes.
     */
    syncLivePrompts(state, action: PayloadAction<string[]>) {
      const live = new Set(action.payload);
      const nextTabs = state.openTabs.filter((id) => live.has(id));
      if (nextTabs.length !== state.openTabs.length) state.openTabs = nextTabs;
      if (state.activeTabId && !live.has(state.activeTabId)) {
        state.activeTabId = state.openTabs.at(-1) ?? null;
      }
    },
    /** Open a prompt in the tab list and focus its editor. */
    openPromptTab(state, action: PayloadAction<string>) {
      const id = action.payload;
      if (!state.openTabs.includes(id)) state.openTabs.push(id);
      state.activeTabId = id;
      if (state.rightSection === "tabs") state.rightSection = "editor";
    },
    setActiveTab(state, action: PayloadAction<string | null>) {
      state.activeTabId = action.payload;
    },
    closeTab(state, action: PayloadAction<string>) {
      const id = action.payload;
      const idx = state.openTabs.indexOf(id);
      state.openTabs = state.openTabs.filter((t) => t !== id);
      if (state.activeTabId === id) {
        state.activeTabId = state.openTabs[idx] ?? state.openTabs.at(-1) ?? null;
      }
    },
    setRightSection(state, action: PayloadAction<RightSection>) {
      state.rightSection = action.payload;
    },
    addChatMessage(state, action: PayloadAction<ChatMessage>) {
      state.chatMessages.push(action.payload);
    },
    clearChat(state) {
      state.chatMessages = [];
    },
  },
});

export const {
  selectProject,
  syncLivePrompts,
  openPromptTab,
  setActiveTab,
  closeTab,
  setRightSection,
  addChatMessage,
  clearChat,
} = promptEditorSlice.actions;

export const promptEditorReducer = promptEditorSlice.reducer;
