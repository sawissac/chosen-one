"use client";

/**
 * About dialog — the app's self-description.
 *
 * Two tabs: "Features" lists what the app can do (grouped capability catalog)
 * and "Shortcuts" lists every keyboard shortcut, both sourced from
 * `constants/app-info.ts` so the copy lives in one place. Opened from the
 * info button in the top bar; controlled by the parent (open/onOpenChange).
 */
import { NotebookPen } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  APP_FEATURES,
  KEYBOARD_SHORTCUTS,
  type ShortcutEntry,
} from "@/constants/app-info";

export function AboutDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-0 p-0 sm:max-w-xl">
        <DialogHeader className="p-6 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <NotebookPen className="size-4" />
            </div>
            <div className="space-y-0.5 text-left">
              <DialogTitle>Notebook Studio</DialogTitle>
              <DialogDescription>
                Build, connect and test AI prompts on a visual canvas.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <Tabs defaultValue="features" className="min-h-0">
          <div className="px-6">
            <TabsList className="w-full">
              <TabsTrigger value="features" className="flex-1">
                Features
              </TabsTrigger>
              <TabsTrigger value="shortcuts" className="flex-1">
                Shortcuts
              </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent
            value="features"
            className="animate-in fade-in duration-[--motion-duration-base]"
          >
            <ScrollArea className="h-112 max-h-[60dvh]">
              <div className="space-y-5 p-6 pt-4">
                {APP_FEATURES.map((group) => (
                  <section key={group.title}>
                    <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      {group.title}
                    </h3>
                    <ul className="space-y-2.5">
                      {group.features.map((feature) => (
                        <li key={feature.title} className="text-sm">
                          <span className="font-medium">{feature.title}</span>
                          <span className="text-muted-foreground">
                            {" — "}
                            {feature.description}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            </ScrollArea>
          </TabsContent>

          <TabsContent
            value="shortcuts"
            className="animate-in fade-in duration-[--motion-duration-base]"
          >
            <ScrollArea className="h-112 max-h-[60dvh]">
              <div className="space-y-5 p-6 pt-4">
                {KEYBOARD_SHORTCUTS.map((group, i) => (
                  <section key={group.title}>
                    {i > 0 ? <Separator className="mb-5" /> : null}
                    <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      {group.title}
                    </h3>
                    <ul className="space-y-1">
                      {group.shortcuts.map((shortcut) => (
                        <ShortcutRow
                          key={shortcut.description}
                          shortcut={shortcut}
                        />
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            </ScrollArea>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

/** One shortcut line: description on the left, key chips on the right. */
function ShortcutRow({ shortcut }: { shortcut: ShortcutEntry }) {
  return (
    <li className="flex items-center justify-between gap-4 rounded-md py-1.5 text-sm">
      <span className="text-muted-foreground">{shortcut.description}</span>
      <span className="flex shrink-0 items-center gap-1">
        {shortcut.keys.map((key) => (
          <Badge
            key={key}
            variant="outline"
            className="rounded-md px-1.5 font-mono text-[11px] font-medium text-foreground"
          >
            {key}
          </Badge>
        ))}
      </span>
    </li>
  );
}
