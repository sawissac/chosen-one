"use client";

/**
 * AvatarPickerDialog — lets the user pick react-nice-avatar styles stored as
 * seed strings in the singleton Profile row.
 *
 * Two tabs are provided:
 *   - **Your Avatar** — stored in `Profile.avatarSeed`; shown in the TopBar.
 *   - **AI Avatar**   — stored in `Profile.aiAvatarSeed`; shown in chat bubbles.
 *
 * Each tab shows a grid of 8 randomly generated previews. Clicking one selects
 * it (highlighted with a primary-colour ring). "Shuffle" regenerates the grid.
 * "Save" persists only the currently active tab's seed via `PATCH /api/profile`.
 *
 * @see https://github.com/nicedoc/react-nice-avatar
 */
import { useState, useCallback } from "react";
import NiceAvatar, { genConfig } from "react-nice-avatar";
import { RefreshCw, UserCircle2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import {
  useGetProfileQuery,
  useUpdateProfileMutation,
} from "@/stores/services/promptApi";

/* -------------------------------------------------------------------------- */
/*  Helpers                                                                     */
/* -------------------------------------------------------------------------- */

/** Generate a random seed string. */
function randomSeed() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

/** Create an array of `n` unique random seeds. */
function makeSeedBatch(n: number): string[] {
  return Array.from({ length: n }, randomSeed);
}

const GRID_SIZE = 8;
const AVATAR_SIZE = 72;

/* -------------------------------------------------------------------------- */
/*  AvatarGrid — shared grid component used by both tabs                        */
/* -------------------------------------------------------------------------- */

interface AvatarGridProps {
  seeds: string[];
  selected: string | null;
  savedSeed: string | null;
  onSelect: (seed: string) => void;
  onShuffle: () => void;
}

/**
 * Renders a 4-column grid of avatar previews.
 * If the saved seed isn't in the current batch a "Current avatar / Keep" banner
 * is shown beneath the grid.
 *
 * @param seeds     - The 8 seeds currently shown in the grid.
 * @param selected  - The locally-selected seed (not yet saved).
 * @param savedSeed - The already-persisted seed from the DB.
 * @param onSelect  - Called when the user clicks a preview.
 * @param onShuffle - Called when the user clicks Shuffle.
 */
function AvatarGrid({ seeds, selected, savedSeed, onSelect, onShuffle }: AvatarGridProps) {
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-4 gap-3">
        {seeds.map((seed) => {
          const config = genConfig(seed);
          const isSelected = selected === seed;
          return (
            <button
              key={seed}
              type="button"
              aria-label={`Select avatar`}
              aria-pressed={isSelected}
              onClick={() => onSelect(seed)}
              className={cn(
                "group relative flex items-center justify-center rounded-xl border-2 p-2",
                "transition-all duration-[--motion-duration-fast] ease-[--motion-ease-standard]",
                "@media (hover: hover) hover:border-primary/60 hover:bg-muted/60",
                "active:scale-[0.96]",
                isSelected
                  ? "border-primary bg-primary/10 shadow-sm"
                  : "border-transparent bg-muted/30",
              )}
            >
              <NiceAvatar
                style={{ width: AVATAR_SIZE, height: AVATAR_SIZE }}
                {...config}
              />
              {isSelected && (
                <span className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground shadow">
                  <svg
                    viewBox="0 0 12 12"
                    className="size-3"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M2 6l3 3 5-5" />
                  </svg>
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Current saved avatar (if not in the grid) */}
      {savedSeed && !seeds.includes(savedSeed) && (
        <div className="flex items-center gap-3 rounded-lg border bg-muted/30 px-3 py-2">
          <NiceAvatar
            style={{ width: 40, height: 40 }}
            {...genConfig(savedSeed)}
          />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium">Current avatar</p>
            <p className="text-[10px] text-muted-foreground">
              Not in the grid — click Keep to reselect it.
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="shrink-0 text-xs"
            onClick={() => onSelect(savedSeed)}
          >
            Keep
          </Button>
        </div>
      )}

      <Button
        type="button"
        variant="outline"
        size="sm"
        className="w-fit gap-2"
        onClick={onShuffle}
      >
        <RefreshCw className="size-3.5" />
        Shuffle
      </Button>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Props                                                                       */
/* -------------------------------------------------------------------------- */

interface AvatarPickerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/* -------------------------------------------------------------------------- */
/*  Root dialog                                                                 */
/* -------------------------------------------------------------------------- */

/**
 * Avatar picker dialog with two tabs — one for the user avatar and one for the
 * AI avatar. Each tab maintains independent grid seeds and selection state.
 *
 * @param open         - Whether the dialog is visible.
 * @param onOpenChange - Callback to toggle the dialog.
 */
export function AvatarPickerDialog({ open, onOpenChange }: AvatarPickerDialogProps) {
  const { data: profile } = useGetProfileQuery();
  const [updateProfile, { isLoading: isSaving }] = useUpdateProfileMutation();

  /* Per-tab state ---------------------------------------------------------- */
  const [userSeeds, setUserSeeds] = useState<string[]>(() => makeSeedBatch(GRID_SIZE));
  const [userSelected, setUserSelected] = useState<string | null>(null);

  const [aiSeeds, setAiSeeds] = useState<string[]>(() => makeSeedBatch(GRID_SIZE));
  const [aiSelected, setAiSelected] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<"user" | "ai">("user");

  /* Reset state when dialog opens ------------------------------------------ */
  const handleOpenChange = useCallback(
    (next: boolean) => {
      if (next) {
        setUserSeeds(makeSeedBatch(GRID_SIZE));
        setUserSelected(profile?.avatarSeed ?? null);
        setAiSeeds(makeSeedBatch(GRID_SIZE));
        setAiSelected(profile?.aiAvatarSeed ?? null);
        setActiveTab("user");
      }
      onOpenChange(next);
    },
    [onOpenChange, profile?.avatarSeed, profile?.aiAvatarSeed],
  );

  /* Save ------------------------------------------------------------------- */
  const handleSave = async () => {
    const patch =
      activeTab === "user"
        ? { avatarSeed: userSelected }
        : { aiAvatarSeed: aiSelected };

    const hasSomething = activeTab === "user" ? userSelected : aiSelected;
    if (!hasSomething) return;

    try {
      await updateProfile(patch).unwrap();
      toast.success(
        activeTab === "user" ? "Your avatar saved" : "AI avatar saved",
      );
      onOpenChange(false);
    } catch {
      toast.error("Failed to save avatar");
    }
  };

  const canSave = activeTab === "user" ? !!userSelected : !!aiSelected;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserCircle2 className="size-4" />
            Avatar settings
          </DialogTitle>
          <DialogDescription>
            Choose an avatar for yourself and a separate one for the AI in chat.
          </DialogDescription>
        </DialogHeader>

        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as "user" | "ai")}
          className="w-full"
        >
          <TabsList className="w-full">
            <TabsTrigger value="user" className="flex-1">
              Your Avatar
            </TabsTrigger>
            <TabsTrigger value="ai" className="flex-1">
              AI Avatar
            </TabsTrigger>
          </TabsList>

          <TabsContent value="user" className="mt-4">
            <AvatarGrid
              seeds={userSeeds}
              selected={userSelected}
              savedSeed={profile?.avatarSeed ?? null}
              onSelect={setUserSelected}
              onShuffle={() => setUserSeeds(makeSeedBatch(GRID_SIZE))}
            />
          </TabsContent>

          <TabsContent value="ai" className="mt-4">
            <AvatarGrid
              seeds={aiSeeds}
              selected={aiSelected}
              savedSeed={profile?.aiAvatarSeed ?? null}
              onSelect={setAiSelected}
              onShuffle={() => setAiSeeds(makeSeedBatch(GRID_SIZE))}
            />
          </TabsContent>
        </Tabs>

        {/* Actions */}
        <div className="flex justify-end gap-2 pt-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={!canSave || isSaving}
            onClick={handleSave}
          >
            Save
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
