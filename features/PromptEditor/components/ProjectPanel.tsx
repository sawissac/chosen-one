"use client";

/**
 * Left panel: the project list with full CRUD.
 *
 * Selecting a project drives the whole editor (canvas + prompts). Each row has
 * an overflow menu to rename or delete; delete is guarded by a confirm dialog
 * (cascades to the project's prompts). All mutations report via toast.
 */
import { FolderOpen, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { useProjects } from "@/hooks/useProjects";
import { cn } from "@/lib/utils";
import type { ProjectDTO } from "@/types/prompt-editor";

import {
  ProjectFormDialog,
  type ProjectFormValues,
} from "./ProjectFormDialog";

export function ProjectPanel() {
  const {
    projects,
    isLoading,
    selectedProjectId,
    select,
    createProject,
    updateProject,
    deleteProject,
    isCreating,
  } = useProjects();

  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<ProjectDTO | null>(null);
  const [deleting, setDeleting] = useState<ProjectDTO | null>(null);

  const handleCreate = async (values: ProjectFormValues) => {
    try {
      await createProject({
        name: values.name,
        description: values.description || null,
      });
      setCreateOpen(false);
      toast.success("Project created");
    } catch {
      toast.error("Could not create project");
    }
  };

  const handleEdit = async (values: ProjectFormValues) => {
    if (!editing) return;
    try {
      await updateProject({
        id: editing.id,
        name: values.name,
        description: values.description || null,
      });
      setEditing(null);
      toast.success("Project updated");
    } catch {
      toast.error("Could not update project");
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    const name = deleting.name;
    try {
      await deleteProject(deleting.id);
      setDeleting(null);
      toast.success(`Deleted “${name}”`);
    } catch {
      toast.error("Could not delete project");
    }
  };

  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex items-center justify-between gap-2 border-b px-3 py-3">
        <h2 className="text-sm font-semibold">Projects</h2>
        <Button
          size="sm"
          className="h-7 gap-1 px-2"
          onClick={() => setCreateOpen(true)}
          disabled={isCreating}
        >
          <Plus className="size-4" />
          New
        </Button>
      </div>

      <ScrollArea className="flex-1">
        <div className="flex flex-col gap-0.5 p-2">
          {isLoading ? (
            Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-11 w-full rounded-md" />
            ))
          ) : projects.length === 0 ? (
            <EmptyProjects onCreate={() => setCreateOpen(true)} />
          ) : (
            projects.map((project) => (
              <ProjectRow
                key={project.id}
                project={project}
                active={project.id === selectedProjectId}
                onSelect={() => select(project.id)}
                onEdit={() => setEditing(project)}
                onDelete={() => setDeleting(project)}
              />
            ))
          )}
        </div>
      </ScrollArea>

      <ProjectFormDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        mode="create"
        pending={isCreating}
        onSubmit={handleCreate}
      />
      <ProjectFormDialog
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        mode="edit"
        initial={
          editing
            ? { name: editing.name, description: editing.description ?? "" }
            : undefined
        }
        onSubmit={handleEdit}
      />

      <AlertDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{deleting?.name}”?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently deletes the project and all of its prompts. This
              action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function ProjectRow({
  project,
  active,
  onSelect,
  onEdit,
  onDelete,
}: {
  project: ProjectDTO;
  active: boolean;
  onSelect: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <div
      className={cn(
        "group flex items-center gap-2 rounded-md px-2 py-1.5 transition-colors duration-[--motion-duration-fast] ease-[--motion-ease-standard]",
        active
          ? "bg-sidebar-accent text-sidebar-accent-foreground"
          : "hover:bg-sidebar-accent/60",
      )}
    >
      <button
        type="button"
        onClick={onSelect}
        className="flex min-w-0 flex-1 items-center gap-2 text-left active:scale-[0.99]"
      >
        <FolderOpen
          className={cn(
            "size-4 shrink-0",
            active ? "text-sidebar-accent-foreground" : "text-muted-foreground",
          )}
        />
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium">
            {project.name}
          </span>
          {project.description ? (
            <span className="block truncate text-xs text-muted-foreground">
              {project.description}
            </span>
          ) : null}
        </span>
      </button>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="size-7 shrink-0 opacity-0 transition-opacity duration-[--motion-duration-fast] focus-visible:opacity-100 group-hover:opacity-100 data-[state=open]:opacity-100"
            aria-label={`Actions for ${project.name}`}
          >
            <MoreHorizontal className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={onEdit}>
            <Pencil className="size-4" />
            Rename
          </DropdownMenuItem>
          <DropdownMenuItem variant="destructive" onClick={onDelete}>
            <Trash2 className="size-4" />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

function EmptyProjects({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-10 text-center">
      <div className="flex size-11 items-center justify-center rounded-full bg-muted">
        <FolderOpen className="size-5 text-muted-foreground" />
      </div>
      <div>
        <p className="text-sm font-medium">No projects yet</p>
        <p className="text-xs text-muted-foreground">
          Create your first project to start adding prompts.
        </p>
      </div>
      <Button size="sm" onClick={onCreate} className="gap-1">
        <Plus className="size-4" />
        New project
      </Button>
    </div>
  );
}
