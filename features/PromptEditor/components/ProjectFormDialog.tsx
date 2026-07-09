"use client";

/**
 * Create/edit dialog for a project. The form body (`ProjectForm`) is rendered
 * as a child of `DialogContent`, which Radix unmounts when closed — so its
 * state initialises fresh from `initial` on every open (no prop→state effect).
 * Submits a trimmed name + optional description and locks the button while the
 * request is in flight.
 */
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export interface ProjectFormValues {
  name: string;
  description: string;
}

interface ProjectFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  initial?: ProjectFormValues;
  pending?: boolean;
  onSubmit: (values: ProjectFormValues) => void;
}

export function ProjectFormDialog({
  open,
  onOpenChange,
  mode,
  initial,
  pending = false,
  onSubmit,
}: ProjectFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {mode === "create" ? "New project" : "Rename project"}
          </DialogTitle>
          <DialogDescription>
            {mode === "create"
              ? "Group related prompts into a project."
              : "Update the project name and description."}
          </DialogDescription>
        </DialogHeader>

        <ProjectForm
          mode={mode}
          initial={initial}
          pending={pending}
          onSubmit={onSubmit}
          onCancel={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

function ProjectForm({
  mode,
  initial,
  pending,
  onSubmit,
  onCancel,
}: {
  mode: "create" | "edit";
  initial?: ProjectFormValues;
  pending: boolean;
  onSubmit: (values: ProjectFormValues) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");

  const trimmed = name.trim();
  const canSubmit = trimmed.length > 0 && !pending;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (canSubmit) onSubmit({ name: trimmed, description });
      }}
    >
      <div className="grid gap-4 py-2">
        <div className="grid gap-2">
          <Label htmlFor="project-name">Name</Label>
          <Input
            id="project-name"
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Support Assistant"
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="project-description">
            Description <span className="text-muted-foreground">(optional)</span>
          </Label>
          <Textarea
            id="project-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What is this project for?"
            rows={3}
          />
        </div>
      </div>

      <DialogFooter className="pt-2">
        <Button variant="ghost" type="button" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={!canSubmit}>
          {mode === "create" ? "Create" : "Save"}
        </Button>
      </DialogFooter>
    </form>
  );
}
