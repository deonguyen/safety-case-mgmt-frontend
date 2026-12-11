"use client";

import { useEffect, useState, useCallback } from "react";
import { useUserSettingContext } from "@/src/components/context/user-setting-context";
import {
  createSafetyCaseRelease,
  getSafetyCaseReleases,
} from "@/src/services/safety-case-release-service";
import { SafetyCaseReleaseModel } from "@/src/types/safety-case-release-model";
import {
  createSafetyCaseReleaseNodesBulk,
  createSafetyCaseReleaseNode,
  getSafetyCaseReleaseNodes,
} from "@/src/services/safety-case-release-node-service";
import { Button } from "@/src/components/ui/button";
import {
  FileText,
  RefreshCw,
  User,
  AlertCircle,
  PanelRightClose,
  PanelRightOpen,
  CheckCircle2,
  Calendar,
  ShieldCheck,
  Package,
} from "lucide-react";
import { SafetyCaseReleaseNodeModel } from "@/src/types/safety-case-release-node-model";
import { SafetyCaseReleaseLayoutModel } from "@/src/types/safety-case-release-layout-model";
import ViewSafetyCaseReleaseDiagram from "./view-safety-case-release-diagram";

export default function ViewSafetyCaseReleaseClientPage() {
  const { projectId, userSetting } = useUserSettingContext();
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(true);
  const [isLoadingDiagram, setIsLoadingDiagram] = useState<boolean>(false);
  const [diagramError, setDiagramError] = useState<string | null>(null);
  const [isCreatingRelease, setIsCreatingRelease] = useState<boolean>(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [safetyCaseReleases, setSafetyCaseReleases] = useState<SafetyCaseReleaseModel[]>([]);
  const [selectedSafetyCaseRelease, setSelectedSafetyCaseRelease] = useState<SafetyCaseReleaseModel | null>(null);
  const [safetyCaseReleaseNodes, setSafetyCaseReleaseNodes] = useState<SafetyCaseReleaseNodeModel[]>([]);
  const [safetyCaseReleaseLayout, setSafetyCaseReleaseLayout] = useState<SafetyCaseReleaseLayoutModel>();

  const fetchSafetyCaseReleaseDiagram = useCallback(
    async (ReleaseToLoad?: SafetyCaseReleaseModel | null) => {
      const activeRelease =
        ReleaseToLoad !== undefined ? ReleaseToLoad : selectedSafetyCaseRelease;

      setIsLoadingDiagram(true);
      setDiagramError(null);

      if (!activeRelease?.id) {
        setIsLoadingDiagram(false);
        return;
      }
      try {
        const [resSafetyCaseReleaseNodes, resSafetyCaseReleaseLayout] = await Promise.all([
          getSafetyCaseReleaseNodes(activeRelease.id, projectId),
          getSafetyCaseReleaseLayoutBySafetyCaseReleaseId(
            activeRelease.id,
            projectId,
          ),
        ]);

        if (resSafetyCaseReleaseNodes.success && resSafetyCaseReleaseNodes.safetyCaseReleaseNodes) {
          setSafetyCaseReleaseNodes(resSafetyCaseReleaseNodes.safetyCaseReleaseNodes);
        }
        else if (resSafetyCaseReleaseNodes.error) {
          setError(resSafetyCaseReleaseNodes.error);
        }

        if (resSafetyCaseReleaseLayout.success && resSafetyCaseReleaseLayout.safetyCaseReleaseLayout) {
          setSafetyCaseReleaseLayout(resSafetyCaseReleaseLayout.safetyCaseReleaseLayout);
        }
      } catch (err) {
        console.error("Failed to load safety case Release diagram data:", err);
        setDiagramError("Failed to load safety case Release diagram data.");
      } finally {
        setIsLoadingDiagram(false);
      }
    },
    [projectId, selectedSafetyCaseRelease],
  );

  useEffect(() => {
    let isMounted = true;

    async function fetchData() {
      if (!projectId) {
        return;
      }

      setIsLoading(true);
      setError(null);

      try {
        const resReleases = await getSafetyCaseReleases(
          projectId,
        );
        if (isMounted && resReleases.success && resReleases.safetyCaseReleases) {
          setSafetyCaseReleases(resReleases.safetyCaseReleases);
          setSelectedSafetyCaseRelease((curr) => {
            if (!curr && resReleases.safetyCaseReleases!.length > 0) {
              const first = resReleases.safetyCaseReleases![0];
              fetchSafetyCaseReleaseDiagram(first);
              return first;
            }
            if (curr) {
              return resReleases.safetyCaseReleases!.find((r) => r.id === curr.id) || curr;
            }
            return curr;
          });
        } else if (safetyCaseReleases.error) {
          setError(safetyCaseReleases.error);
        }
      } catch (err) {
        console.error("Failed to load safety case releases:", err);
        if (isMounted) setError("Failed to load safety case releases.");
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    fetchData();

    return () => {
      isMounted = false;
    };
  }, [projectId]);

  const handleSelectRelease = useCallback(
    async (Release: SafetyCaseReleaseModel) => {
      setSelectedSafetyCaseRelease(Release);
      fetchSafetyCaseReleaseDiagram(Release);
    },
    [fetchSafetyCaseReleaseDiagram],
  );

  return (
    <div className="flex flex-col gap-4 p-4 h-full">
      {successMessage && (
        <div className="p-3 text-xs font-semibold text-emerald-800 bg-emerald-100 border border-emerald-300 rounded-md shadow-xs flex items-center gap-2">
          <CheckCircle2 className="size-4 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}
      {actionError && (
        <div className="p-3 text-xs font-semibold text-destructive bg-destructive/10 border border-destructive/20 rounded-md shadow-xs flex items-center gap-2">
          <AlertCircle className="size-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}
      <div className="flex items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold tracking-tight">
            Safety Case Releases
          </h1>
          <p className="text-sm text-muted-foreground">
            View released baselines and create new releases from approved review Releases.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsSidebarOpen((prev) => !prev)}
            className="gap-1.5 text-xs h-8"
          >
            {isSidebarOpen ? (
              <>
                <PanelRightClose className="size-3.5" />
                Hide Releases
              </>
            ) : (
              <>
                <PanelRightOpen className="size-3.5" />
                Show Releases
              </>
            )}
          </Button>
        </div>
      </div>

      <div className="relative w-full h-[650px] min-h-[600px] border rounded-lg overflow-hidden bg-background shadow-xs flex">
        {/* Main Content View */}
        <div className="flex-1 h-full min-w-0 flex flex-col relative">
          {selectedSafetyCaseRelease ? (
            <>
              {/* Diagram Canvas */}
              <div className="flex-1 w-full min-h-0 relative">
                {isLoadingDiagram ? (
                  <div className="flex h-full w-full items-center justify-center text-sm text-muted-foreground">
                    Loading Release diagram...
                  </div>
                ) : diagramError ? (
                  <div className="flex h-full w-full items-center justify-center text-sm text-destructive">
                    {diagramError}
                  </div>
                ) : safetyCaseReleaseNodes.length === 0 ? (
                  <div className="flex h-full w-full items-center justify-center text-sm text-muted-foreground">
                    No safety case elements found for this Release.
                  </div>
                ) : (
                  <ViewSafetyCaseReleaseDiagram
                    key={`Release-diagram-${selectedSafetyCaseRelease.id}`}
                    safetyCaseReleaseId={selectedSafetyCaseRelease.id}
                    projectId={projectId}
                    safetyCaseReleaseNodes={safetyCaseReleaseNodes}
                    safetyCaseReleaseLayout={safetyCaseReleaseLayout}
                  // onNodeClick={(node) =>
                  //   setSelectedSafetyCaseReleaseNode((prev) => (prev?.id === node.id ? null : node))
                  // }
                  />
                )}
              </div>
            </>
          ) : (
            <div className="flex h-full w-full items-center justify-center text-sm text-muted-foreground">
              {!projectId
                ? "Please select a project to view review Releases."
                : isLoading
                  ? "Loading Releases..."
                  : "Select a Release from the list on the right to review."}
            </div>
          )}
        </div>

        {/* Right Sidebar: Releases Panel */}
        {isSidebarOpen && (
          <div className="w-[320px] md:w-[360px] h-full border-l bg-card flex flex-col z-10 shrink-0 shadow-xs">
            {/* Panel Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b bg-muted/30 shrink-0">
              <div className="flex items-center gap-2">
                <Package className="size-4 text-primary shrink-0" />
                <h3 className="font-semibold text-sm">Releases</h3>
                <span className="text-xs font-medium px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground">
                  {safetyCaseReleases.length}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                  onClick={async () => {
                    if (!projectId) return;
                    setIsLoading(true);
                    try {
                      const res = await getSafetyCaseReleases(projectId);
                      if (res.success && res.safetyCaseReleases) {
                        setSafetyCaseReleases(res.safetyCaseReleases);
                        if (selectedSafetyCaseRelease) {
                          const refreshed = res.safetyCaseReleases.find(
                            (r) => r.id === selectedSafetyCaseRelease.id,
                          );
                          if (refreshed) {
                            setSelectedSafetyCaseRelease(refreshed);
                            fetchSafetyCaseReleaseDiagram(refreshed);
                          }
                        }
                      }
                    } finally { setIsLoading(false); }
                  }}
                  disabled={isLoading || !projectId}
                  title="Refresh releases"
                >
                  <RefreshCw
                    className={`size-3.5 ${isLoading ? "animate-spin" : ""}`}
                  />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                  onClick={() => setIsSidebarOpen(false)}
                  title="Hide panel"
                >
                  <PanelRightClose className="size-3.5" />
                </Button>
              </div>
            </div>

            {/* Panel Content */}
            <div className="flex-1 overflow-y-auto p-3 space-y-2 min-h-0">
              {isLoading ? (
                <div className="p-4 text-center text-xs text-muted-foreground">
                  Loading releases...
                </div>
              ) : error ? (
                <div className="p-3 text-xs text-destructive bg-destructive/10 rounded flex items-center gap-2">
                  <AlertCircle className="size-4 shrink-0" />
                  <span>{error}</span>
                </div>
              ) : !projectId ? (
                <div className="p-4 text-center text-xs text-muted-foreground">
                  Select a project to see releases.
                </div>
              ) : safetyCaseReleases.length === 0 ? (
                <div className="p-6 text-center text-xs text-muted-foreground">
                  No safety case releases found.
                </div>
              ) : (
                safetyCaseReleases.map((release) => {
                  const isSelected = selectedSafetyCaseRelease?.id === release.id;
                  const rawStatus = (release as any).status;
                  const statusCode =
                    release.status_code ||
                    (typeof rawStatus === "string"
                      ? rawStatus
                      : rawStatus?.code || rawStatus?.name || "");
                  const statusUpper = statusCode.toUpperCase();

                  const releaseDate =
                    release.created_at || (release as any).created_time || release.updated_at;
                  let formattedDate = "";
                  if (releaseDate) {
                    try {
                      const d = new Date(releaseDate);
                      if (!isNaN(d.getTime())) {
                        formattedDate = d.toLocaleDateString(undefined, {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        });
                      }
                    } catch {
                      formattedDate = String(releaseDate);
                    }
                  }

                  const userDisplay =
                    (release as any).released_by_email ||
                    release.reviewer_email ||
                    (release as any).creator_email ||
                    (release as any).created_by_name ||
                    (release as any).created_by;

                  return (
                    <button
                      key={release.id}
                      type="button"
                      onClick={() => handleSelectRelease(release)}
                      className={`w-full text-left p-3 rounded-md border transition-all cursor-pointer flex flex-col gap-1.5 ${isSelected
                        ? "border-primary bg-primary/5 shadow-xs"
                        : "border-border hover:bg-muted/50 hover:border-muted-foreground/30"
                        }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-semibold text-xs text-foreground line-clamp-1">
                          {release.title || `Release #${release.id}`}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          {release.version && (
                            <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-muted text-muted-foreground border shrink-0">
                              v{release.version}
                            </span>
                          )}
                          {statusUpper && (
                            <span
                              className={`text-[10px] font-semibold px-1.5 py-0.2 rounded border shrink-0 ${
                                statusUpper === "RELEASED"
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300"
                                  : "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300"
                              }`}
                            >
                              {statusUpper}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                        {formattedDate && (
                          <div className="flex items-center gap-1 shrink-0">
                            <Calendar className="size-3 shrink-0" />
                            <span>{formattedDate}</span>
                          </div>
                        )}

                        {userDisplay && (
                          <div className="truncate flex items-center gap-1">
                            <User className="size-3 shrink-0" />
                            <span className="truncate">{userDisplay}</span>
                          </div>
                        )}

                        {release.safety_case_report_id && (
                          <div className="flex items-center gap-1 shrink-0">
                            <FileText className="size-3 shrink-0" />
                            <span>Report #{release.safety_case_report_id}</span>
                          </div>
                        )}
                      </div>

                      {release.description && (
                        <p className="text-[11px] text-muted-foreground line-clamp-2 leading-relaxed">
                          {release.description}
                        </p>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
function getSafetyCaseReleaseLayoutBySafetyCaseReleaseId(id: number, projectId: number): any {
  throw new Error("Function not implemented.");
}
