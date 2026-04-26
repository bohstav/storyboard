"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter, usePathname } from "next/navigation";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  FolderPlus,
  Home,
  Settings,
  Palette,
  MoreHorizontal,
  Pencil,
  Archive,
  ArchiveRestore,
} from "lucide-react";
import type { Project } from "@/lib/types";
import { apiFetch } from "@/lib/api-client";

export function AppSidebar() {
  const router = useRouter();
  const pathname = usePathname();
  const [projects, setProjects] = useState<Project[]>([]);
  const [showNewProject, setShowNewProject] = useState(false);
  const [newProjectName, setNewProjectName] = useState("");
  const [creating, setCreating] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [showArchived, setShowArchived] = useState(false);

  useEffect(() => {
    fetch("/api/projects")
      .then((r) => r.json())
      .then((data) => setProjects(data.projects || []))
      .catch(() => {});
  }, []);

  const handleCreateProject = useCallback(async () => {
    if (!newProjectName.trim() || creating) return;
    setCreating(true);

    try {
      const res = await apiFetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newProjectName.trim() }),
      });

      if (res.ok) {
        const { project } = await res.json();
        setProjects((prev) => [project, ...prev]);
        setNewProjectName("");
        setShowNewProject(false);
        router.push(`/projects/${project.slug}`);
      }
    } finally {
      setCreating(false);
    }
  }, [newProjectName, creating, router]);

  const handleRename = useCallback(
    async (slug: string) => {
      if (!renameValue.trim()) {
        setRenamingId(null);
        return;
      }

      const res = await apiFetch(`/api/projects/${slug}/rename`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: renameValue.trim() }),
      });

      if (res.ok) {
        const { project } = await res.json();
        setProjects((prev) =>
          prev.map((p) => (p.slug === slug ? project : p))
        );
        if (pathname === `/projects/${slug}`) {
          router.push(`/projects/${project.slug}`);
        }
      }
      setRenamingId(null);
    },
    [renameValue, pathname, router]
  );

  const handleArchive = useCallback(
    async (slug: string, archive: boolean) => {
      const res = await apiFetch(`/api/projects/${slug}/archive`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ archived: archive }),
      });

      if (res.ok) {
        const { project } = await res.json();
        setProjects((prev) =>
          prev.map((p) => (p.slug === slug ? project : p))
        );
        if (archive && pathname === `/projects/${slug}`) {
          router.push("/");
        }
      }
    },
    [pathname, router]
  );

  async function handleLogout() {
    await apiFetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const activeProjects = projects.filter((p) => !p.archivedAt);
  const archivedProjects = projects.filter((p) => p.archivedAt);

  return (
    <Sidebar>
      <SidebarHeader>
        <div className="flex items-center gap-2 px-2 py-1">
          <span className="text-lg font-semibold">Storyboard</span>
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Navigation</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  render={<a href="/" />}
                  data-active={pathname === "/"}
                >
                  <Home className="w-4 h-4" />
                  Home
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton
                  render={<a href="/assets" />}
                  data-active={pathname === "/assets"}
                >
                  <Palette className="w-4 h-4" />
                  Brand Assets
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton
                  render={<a href="/settings" />}
                  data-active={pathname === "/settings"}
                >
                  <Settings className="w-4 h-4" />
                  Settings
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <div className="flex items-center justify-between px-2">
            <SidebarGroupLabel className="p-0">Projects</SidebarGroupLabel>
            <Button
              variant="ghost"
              size="icon-xs"
              onClick={() => setShowNewProject(!showNewProject)}
            >
              <FolderPlus className="w-3.5 h-3.5" />
            </Button>
          </div>
          <SidebarGroupContent>
            <SidebarMenu>
              {showNewProject && (
                <SidebarMenuItem>
                  <div className="px-2 py-1">
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleCreateProject();
                      }}
                    >
                      <Input
                        value={newProjectName}
                        onChange={(e) => setNewProjectName(e.target.value)}
                        placeholder="Project name..."
                        className="h-7 text-sm"
                        autoFocus
                        onKeyDown={(e) => {
                          if (e.key === "Escape") {
                            setShowNewProject(false);
                            setNewProjectName("");
                          }
                        }}
                      />
                    </form>
                  </div>
                </SidebarMenuItem>
              )}
              {activeProjects.length === 0 && !showNewProject && (
                <SidebarMenuItem>
                  <SidebarMenuButton disabled>
                    <span className="text-muted-foreground text-sm">
                      No projects yet
                    </span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              )}
              {activeProjects.map((project) => (
                <SidebarMenuItem key={project.id}>
                  {renamingId === project.id ? (
                    <div className="px-2 py-1">
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          handleRename(project.slug);
                        }}
                      >
                        <Input
                          value={renameValue}
                          onChange={(e) => setRenameValue(e.target.value)}
                          className="h-7 text-sm"
                          autoFocus
                          onBlur={() => handleRename(project.slug)}
                          onKeyDown={(e) => {
                            if (e.key === "Escape") {
                              setRenamingId(null);
                            }
                          }}
                        />
                      </form>
                    </div>
                  ) : (
                    <div className="flex items-center group/project">
                      <SidebarMenuButton
                        render={<a href={`/projects/${project.slug}`} />}
                        data-active={
                          pathname === `/projects/${project.slug}`
                        }
                        className="flex-1"
                      >
                        {project.name}
                      </SidebarMenuButton>
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          className="p-1 rounded-md opacity-0 group-hover/project:opacity-100 hover:bg-muted transition-opacity mr-1"
                          render={<button />}
                        >
                          <MoreHorizontal className="w-3.5 h-3.5" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent side="right" align="start">
                          <DropdownMenuItem
                            onSelect={() => {
                              setRenamingId(project.id);
                              setRenameValue(project.name);
                            }}
                          >
                            <Pencil className="w-4 h-4" />
                            Rename
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onSelect={() =>
                              handleArchive(project.slug, true)
                            }
                          >
                            <Archive className="w-4 h-4" />
                            Archive
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  )}
                </SidebarMenuItem>
              ))}

              {archivedProjects.length > 0 && (
                <>
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      onClick={() => setShowArchived(!showArchived)}
                    >
                      <Archive className="w-4 h-4" />
                      <span className="text-muted-foreground text-sm">
                        Archived ({archivedProjects.length})
                      </span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                  {showArchived &&
                    archivedProjects.map((project) => (
                      <SidebarMenuItem key={project.id}>
                        <div className="flex items-center group/project pl-4">
                          <SidebarMenuButton
                            render={
                              <a href={`/projects/${project.slug}`} />
                            }
                            data-active={
                              pathname === `/projects/${project.slug}`
                            }
                            className="flex-1 opacity-60"
                          >
                            {project.name}
                          </SidebarMenuButton>
                          <Button
                            variant="ghost"
                            size="icon-xs"
                            className="opacity-0 group-hover/project:opacity-100 mr-1"
                            onClick={() =>
                              handleArchive(project.slug, false)
                            }
                          >
                            <ArchiveRestore className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </SidebarMenuItem>
                    ))}
                </>
              )}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <Button
          variant="ghost"
          size="sm"
          className="w-full justify-start"
          onClick={handleLogout}
        >
          Sign Out
        </Button>
      </SidebarFooter>
    </Sidebar>
  );
}
