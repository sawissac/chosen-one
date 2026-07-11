/**
 * Client-only localStorage persistence for the Prompt Editor's UI chrome:
 * the resizable panel layout (left/center/right widths), the active
 * right-panel section, and the selected project in the left panel.
 *
 * All reads are SSR-guarded and defensive: a missing `window`, corrupt JSON,
 * an unknown section value, or a storage quota error resolves to "no persisted
 * value" (callers fall back to their coded defaults) rather than throwing. This
 * keeps server render and the first client render identical — the saved state
 * is only applied after mount, so there is no hydration mismatch.
 */
import {
  PANEL_LAYOUT_STORAGE_KEY,
  RIGHT_SECTION_STORAGE_KEY,
  RIGHT_SECTIONS,
  SELECTED_PROJECT_STORAGE_KEY,
} from "@/constants/prompt-editor";
import type { RightSection } from "@/types/prompt-editor";

/** Map of panel id → percentage of the group (0..100), as produced by `getLayout()`. */
export type PanelLayout = Record<string, number>;

const canUseStorage = () => typeof window !== "undefined";

/** Read the persisted panel layout, or `null` when absent/invalid. */
export function loadPanelLayout(): PanelLayout | null {
  if (!canUseStorage()) return null;
  try {
    const raw = window.localStorage.getItem(PANEL_LAYOUT_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (
      parsed !== null &&
      typeof parsed === "object" &&
      !Array.isArray(parsed) &&
      Object.values(parsed).every((v) => typeof v === "number")
    ) {
      return parsed as PanelLayout;
    }
  } catch {
    /* corrupt JSON — fall through to null */
  }
  return null;
}

/** Persist the current panel layout. */
export function savePanelLayout(layout: PanelLayout): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.setItem(PANEL_LAYOUT_STORAGE_KEY, JSON.stringify(layout));
  } catch {
    /* quota exceeded / private mode — persistence is best-effort */
  }
}

/** Valid section values, derived from the rail catalog so the two never drift. */
const VALID_SECTIONS = new Set<RightSection>(RIGHT_SECTIONS.map((s) => s.value));

/** Read the persisted right-panel section, or `null` when absent/unknown. */
export function loadRightSection(): RightSection | null {
  if (!canUseStorage()) return null;
  try {
    const raw = window.localStorage.getItem(RIGHT_SECTION_STORAGE_KEY);
    if (raw && VALID_SECTIONS.has(raw as RightSection)) {
      return raw as RightSection;
    }
  } catch {
    /* ignore */
  }
  return null;
}

/** Persist the active right-panel section. */
export function saveRightSection(section: RightSection): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.setItem(RIGHT_SECTION_STORAGE_KEY, section);
  } catch {
    /* best-effort */
  }
}

/**
 * Read the persisted selected-project id, or `null` when absent.
 *
 * The id is only a *candidate*: the project may have been deleted since it was
 * saved, so callers must validate it against the fetched project list before
 * selecting it (see `useProjects`).
 */
export function loadSelectedProject(): string | null {
  if (!canUseStorage()) return null;
  try {
    return window.localStorage.getItem(SELECTED_PROJECT_STORAGE_KEY);
  } catch {
    return null;
  }
}

/** Persist the selected project id; `null` clears the stored value. */
export function saveSelectedProject(id: string | null): void {
  if (!canUseStorage()) return;
  try {
    if (id === null) {
      window.localStorage.removeItem(SELECTED_PROJECT_STORAGE_KEY);
    } else {
      window.localStorage.setItem(SELECTED_PROJECT_STORAGE_KEY, id);
    }
  } catch {
    /* best-effort */
  }
}
