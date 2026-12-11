"use client";

import { useEffect, useState, useCallback } from "react";
import { useUserSettingContext } from "@/src/components/context/user-setting-context";
import { SafetyCaseModel } from "@/src/types/safety-case-model";
import { SafetyCaseReportModel } from "@/src/types/safety-case-report-model";
import {
  getSafetyCaseReports,
  getSafetyCaseReportById,
} from "@/src/services/safety-case-report-service";
import {
  getSafetyCaseReportNodes,
} from "@/src/services/safety-case-report-node-service";
import {
  createSafetyCaseRelease,
  getSafetyCaseReleases,
} from "@/src/services/safety-case-release-service";
import { SafetyCaseReleaseModel } from "@/src/types/safety-case-release-model";
import {
  createSafetyCaseReleaseNodesBulk,
  createSafetyCaseReleaseNode,
} from "@/src/services/safety-case-release-node-service";
import {
  getSafetyCaseReportLayoutBySafetyCaseReportId,
} from "@/src/services/safety-case-report-layout-service";
import { Button } from "@/src/components/ui/button";
import {
  FileText,
  RefreshCw,
  User,
  AlertCircle,
  PanelRightClose,
  PanelRightOpen,
  CheckCircle2,
  Package,
  Calendar,
  ShieldCheck,
} from "lucide-react";
import { SafetyCaseReleaseDiagram } from "./safety-case-release-diagram";
import { SafetyCaseReportStatusModel } from "@/src/types/safety-case-report-status-model";
import { getSafetyCaseReportStatuses } from "@/src/services/safety-case-report-status-service";
import { SafetyCaseReportLayoutModel } from "@/src/types/safety-case-report-layout-model";
import { SafetyCaseReportNodeModel } from "@/src/types/safety-case-report-node-model";
import { SafetyCaseReleaseStatusModel } from "@/src/types/safety-case-release-status-model";
import { SafetyCaseReleaseLayoutModel } from "@/src/types/safety-case-release-layout-model";
import { SafetyCaseReleaseNodeModel } from "@/src/types/safety-case-release-node-model";
import { getSafetyCaseReleaseStatuses } from "@/src/services/safety-case-release-status-service";

export default function CreateSafetyCaseReleaseClientPage() {
  const { projectId, userSetting } = useUserSettingContext();
  //const [reports, setReports] = useState<SafetyCaseReportModel[]>([]);
  const [selectedReport, setSelectedReport] =
    useState<SafetyCaseReportModel | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [releases, setReleases] = useState<SafetyCaseReleaseModel[]>([]);
  const [selectedRelease, setSelectedRelease] =
    useState<SafetyCaseReleaseModel | null>(null);
  const [isLoadingReleases, setIsLoadingReleases] = useState<boolean>(false);
  const [releasesError, setReleasesError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"releases" | "reports">("releases");
  const [reportSafetyCases, setReportSafetyCases] = useState<SafetyCaseModel[]>(
    [],
  );
  const [reportLayout, setReportLayout] =
    useState<SafetyCaseReportLayoutModel>();
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(true);
  const [isLoadingDiagram, setIsLoadingDiagram] = useState<boolean>(false);
  const [diagramError, setDiagramError] = useState<string | null>(null);
  const [selectedNode, setSelectedNode] = useState<SafetyCaseModel | null>(
    null,
  );
  const [isCreatingRelease, setIsCreatingRelease] = useState<boolean>(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [safetyCaseReportStatuses, setSafetyCaseReportStatuses] = useState<
    SafetyCaseReportStatusModel[]
  >([]);
  const [safetyCaseReleaseStatuses, setSafetyCaseReleasetStatuses] = useState<
    SafetyCaseReleaseStatusModel[]
  >([]);
  const [approvedSafetyCaseReportStatus, setApprovedSafetyCaseReportStatus] =
    useState<SafetyCaseReportStatusModel>();
  
  const [safetyCaseReports, setSafetyCaseReports] = useState<SafetyCaseReportModel[]>([]);
  const [selectedSafetyCaseReport, setSelectedSafetyCaseReport]=useState<SafetyCaseReportModel|null>(null);
  const [safetyCaseReportNodes, setSafetyCaseReportNodes] = useState<SafetyCaseReportNodeModel[]>([]);
  const [safetyCaseReportLayout, setSafetyCaseReportLayout] = useState<SafetyCaseReportLayoutModel>();

  const [safetyCaseReleaseNodes, setSafetyCaseReleaseNodes] = useState<SafetyCaseReleaseNodeModel[]>();
  const [safetyCaseReleaseLayout, setSafetyCaseReleaseLayout]=useState<SafetyCaseReleaseLayoutModel>();

  const fetchReportDiagram = useCallback(
    async (reportToLoad?: SafetyCaseReportModel | null) => {
      const activeReport =
        reportToLoad !== undefined ? reportToLoad : selectedReport;

      if (!activeReport || !projectId) {
        setReportSafetyCases([]);
        setReportLayout(undefined);
        return;
      }

      setIsLoadingDiagram(true);
      setDiagramError(null);
      try {
        const [resReport, resNodes, resLayout] = await Promise.all([
          getSafetyCaseReportById(activeReport.id),
          getSafetyCaseReportNodes(activeReport.id, projectId),
          getSafetyCaseReportLayoutBySafetyCaseReportId(
            activeReport.id,
            projectId,
          ),
        ]);

        if (resReport.success && resReport.safetyCaseReport) {
          setSelectedReport(resReport.safetyCaseReport);
        }

        if (resNodes.success && resNodes.safetyCaseReportNodes) {
          setReportSafetyCases(
            resNodes.safetyCaseReportNodes as unknown as SafetyCaseModel[],
          );
        } else if (resNodes.error) {
          setDiagramError(resNodes.error);
        } else {
          setReportSafetyCases([]);
        }

        if (resLayout?.success && resLayout.safetyCaseLayout) {
          setReportLayout(resLayout.safetyCaseLayout);
        } else {
          setReportLayout(undefined);
        }
      } catch (err) {
        console.error("Failed to load safety case report diagram data:", err);
        setDiagramError("Failed to load safety case report diagram data.");
      } finally {
        setIsLoadingDiagram(false);
      }
    },
    [projectId, selectedReport],
  );

  // const fetchReports = useCallback(async () => {
  //   if (!projectId || !approvedSafetyCaseReportStatus?.id) {
  //     setReports([]);
  //     return;
  //   }

  //   setIsLoading(true);
  //   setError(null);
  //   try {
  //     const reportRes = await getSafetyCaseReports(
  //       approvedSafetyCaseReportStatus.id,
  //       projectId,
  //     );
  //     if (reportRes.success && reportRes.safetyCaseReports) {
  //       setReports(reportRes.safetyCaseReports);
  //       setSelectedReport((curr) => {
  //         if (!curr && reportRes.safetyCaseReports!.length > 0) {
  //           const firstReport = reportRes.safetyCaseReports![0];
  //           fetchReportDiagram(firstReport);
  //           return firstReport;
  //         }
  //         return curr;
  //       });
  //     } else if (reportRes.error) {
  //       setError(reportRes.error);
  //     } else {
  //       setReports([]);
  //     }
  //   } catch (err) {
  //     console.error("Failed to load approved safety case reports:", err);
  //     setError("Failed to load safety case reports.");
  //   } finally {
  //     setIsLoading(false);
  //   }
  // }, [approvedSafetyCaseReportStatus?.id, projectId, fetchReportDiagram]);

  // const fetchReleases = useCallback(async () => {
  //   if (!projectId) {
  //     setReleases([]);
  //     return;
  //   }

  //   setIsLoadingReleases(true);
  //   setReleasesError(null);
  //   try {
  //     const res = await getSafetyCaseReleases(projectId);
  //     if (res.success && res.safetyCaseReleases) {
  //       setReleases(res.safetyCaseReleases);
  //     } else if (res.error) {
  //       setReleasesError(res.error);
  //     } else {
  //       setReleases([]);
  //     }
  //   } catch (err) {
  //     console.error("Failed to load safety case releases:", err);
  //     setReleasesError("Failed to load safety case releases.");
  //   } finally {
  //     setIsLoadingReleases(false);
  //   }
  // }, [projectId]);

  // useEffect(() => {
  //   fetchReleases();
  // }, [fetchReleases]);

  // useEffect(() => {
  //   fetchReports();
  // }, [fetchReports]);

  useEffect(() => {
    if (!selectedSafetyCaseReport) return;
    fetchReportDiagram(selectedSafetyCaseReport);
  }, [selectedSafetyCaseReport]);


  useEffect(() => {
    let isMounted = true;

    async function fetchData() {
      if (!projectId) {
        return;
      }

      if(!approvedSafetyCaseReportStatus?.id){
        return;
      }

      try {
        const safetyCaseReports = await getSafetyCaseReports(
          approvedSafetyCaseReportStatus?.id,
          projectId,
        );
        if (isMounted && safetyCaseReports.success && safetyCaseReports.safetyCaseReports) {
          setSafetyCaseReports(safetyCaseReports.safetyCaseReports);
          setSelectedReport((curr) => {
            if (!curr && safetyCaseReports.safetyCaseReports!.length > 0) { 
              const firstReport = safetyCaseReports.safetyCaseReports![0];
            }
            return curr;
          });
        } else if (safetyCaseReports.error) {
          setError(safetyCaseReports.error);
        }
      } catch (err) {
        console.error("Failed to load safety case report statuses:", err);
      }
    }

    fetchData();

    return () => {
      isMounted = false;
    };
  }, [projectId, approvedSafetyCaseReportStatus?.id]);

  useEffect(() => {
    let isMounted = true;

    async function fetchData() {
      if (!projectId) {
        return;
      }

      try {
        const res = await getSafetyCaseReportStatuses();
        if (isMounted && res.safetyCaseReportStatuses) {
          setSafetyCaseReportStatuses(res.safetyCaseReportStatuses);
          setApprovedSafetyCaseReportStatus(
            res.safetyCaseReportStatuses.find(
              (status) => status.code === "APPROVED",
            ),
          );
        }

        const res2 = await getSafetyCaseReleaseStatuses();
        if (isMounted && res2.safetyCaseReleaseStatuses) {
          setSafetyCaseReleasetStatuses(res2.safetyCaseReleaseStatuses);
        }
      } catch (err) {
        console.error("Failed to load safety case report statuses:", err);
      }
    }

    fetchData();

    return () => {
      isMounted = false;
    };
  }, []);

  const handleSelectReport = useCallback(
    async (report: SafetyCaseReportModel) => {
      setSelectedReport(report);
      setSelectedRelease(null);
      fetchReportDiagram(report);
    },
    [fetchReportDiagram],
  );

  const handleSelectRelease = useCallback(
    async (release: SafetyCaseReleaseModel) => {
      setSelectedRelease(release);
      const reportId = (release as any).safety_case_report_id;
      if (reportId) {
        const matchedReport = reports.find((r) => r.id === reportId);
        if (matchedReport) {
          setSelectedReport(matchedReport);
          fetchReportDiagram(matchedReport);
        } else {
          const reportRes = await getSafetyCaseReportById(reportId).catch(() => null);
          if (reportRes?.success && reportRes.safetyCaseReport) {
            setSelectedReport(reportRes.safetyCaseReport);
            fetchReportDiagram(reportRes.safetyCaseReport);
          }
        }
      }
    },
    [reports, fetchReportDiagram],
  );

  const handleCreateRelease = async () => {
    if (!selectedReport || !projectId) return;

    setIsCreatingRelease(true);
    setActionError(null);
    setSuccessMessage(null);

    try {
      const releasePayload = {
        description: selectedReport.description || "",
        project_id: projectId,
        safety_case_report_id: selectedReport.id,
        title: selectedReport.title || `Release - ${selectedReport.title}`,
        version: selectedReport.version || "0.0.1",
      };

      const res = await createSafetyCaseRelease(releasePayload as any);
      if (!res.success || !res.safetyCaseRelease) {
        setActionError(res.error || "Failed to create safety case release.");
        return;
      }

      const releaseId = res.safetyCaseRelease.id;

      if (reportSafetyCases.length > 0) {
        const releaseNodesPayload = reportSafetyCases.map((node) => ({
          code: node.code,
          level_id: node.level_id,
          name: node.name,
          owner_id: node.owner_id,
          parent_id: node.parent_id,
          project_id: projectId,
          safety_case_id: node.safety_case_id,
          safety_case_release_id: releaseId,
          safety_case_report_id: selectedReport.id,
          safety_case_report_node_id: node.id,
          statement: node.statement,
          status_id: node.status_id
          type_id: node.type_id,
          version: releasePayload.version,
        }));

        try {
          const bulkRes = await createSafetyCaseReleaseNodesBulk(releaseNodesPayload);
          if (!bulkRes.success) {
            await Promise.allSettled(
              releaseNodesPayload.map((n) => createSafetyCaseReleaseNode(n)),
            );
          }
        } catch {
          await Promise.allSettled(
            releaseNodesPayload.map((n) => createSafetyCaseReleaseNode(n)),
          );
        }
      }

      // await fetchReleases();
      setSelectedRelease(res.safetyCaseRelease);
      setActiveTab("releases");
      setSuccessMessage(
        `Safety case release "${res.safetyCaseRelease.title || `#${releaseId}`}" created successfully!`,
      );
      setTimeout(() => setSuccessMessage(null), 4000);
    } catch (err) {
      console.error("Failed to create safety case release:", err);
      setActionError(err instanceof Error ? err.message : "Failed to create release.");
    } finally {
      setIsCreatingRelease(false);
    }
  };
  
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
            View released baselines and create new releases from approved review reports.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {selectedReport && (
            <Button
              size="sm"
              className="gap-1.5 text-xs h-8 bg-emerald-600 hover:bg-emerald-700 text-white"
              onClick={handleCreateRelease}
              disabled={isCreatingRelease || isLoadingDiagram}
              title="Create release from this approved safety case report"
            >
              <ShieldCheck className="size-3.5" />
              {isCreatingRelease ? "Releasing..." : "Create Release"}
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsSidebarOpen((prev) => !prev)}
            className="gap-1.5 text-xs h-8"
          >
            {isSidebarOpen ? (
              <>
                <PanelRightClose className="size-3.5" />
                Hide Reports
              </>
            ) : (
              <>
                <PanelRightOpen className="size-3.5" />
                Show Reports
              </>
            )}
          </Button>
        </div>
      </div>

      <div className="relative w-full h-[650px] min-h-[600px] border rounded-lg overflow-hidden bg-background shadow-xs flex">
        {/* Main Content View */}
        <div className="flex-1 h-full min-w-0 flex flex-col relative">
          {selectedReport ? (
            <>
              {/* Diagram Canvas */}
              <div className="flex-1 w-full min-h-0 relative">
                {isLoadingDiagram ? (
                  <div className="flex h-full w-full items-center justify-center text-sm text-muted-foreground">
                    Loading report diagram...
                  </div>
                ) : diagramError ? (
                  <div className="flex h-full w-full items-center justify-center text-sm text-destructive">
                    {diagramError}
                  </div>
                ) : reportSafetyCases.length === 0 ? (
                  <div className="flex h-full w-full items-center justify-center text-sm text-muted-foreground">
                    No safety case elements found for this report.
                  </div>
                ) : (
                  <SafetyCaseReleaseDiagram
                    key={`report-diagram-${selectedReport.id}`}
                    safetyCaseReportId={selectedReport.id}
                    projectId={projectId}
                    safetyCaseReportNodes={reportSafetyCases}
                    safetyCaseReportLayout={reportLayout}
                    onNodeClick={(node) =>
                      setSelectedNode((prev) => (prev?.id === node.id ? null : node))
                    }
                  />
                )}
              </div>
            </>
          ) : (
            <div className="flex h-full w-full items-center justify-center text-sm text-muted-foreground">
              {!projectId
                ? "Please select a project to view review reports."
                : isLoading
                  ? "Loading reports..."
                  : "Select a report from the list on the right to review."}
            </div>
          )}
        </div>

        {/* Right Sidebar: Releases and Reports Panel */}
        {isSidebarOpen && (
          <div className="w-[320px] md:w-[360px] h-full border-l bg-card flex flex-col z-10 shrink-0 shadow-xs">
            {/* Panel Tabs Header */}
            <div className="flex items-center justify-between px-3 py-2 border-b bg-muted/30 shrink-0">
              <div className="flex items-center gap-1 bg-muted/60 p-0.5 rounded-md">
                <button
                  type="button"
                  onClick={() => setActiveTab("releases")}
                  className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-sm transition-all ${
                    activeTab === "releases"
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Package className="size-3.5 text-primary" />
                  <span>Releases</span>
                  <span className="text-[10px] font-semibold px-1 rounded-full bg-muted text-muted-foreground">
                    {releases.length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("reports")}
                  className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-sm transition-all ${
                    activeTab === "reports"
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <FileText className="size-3.5 text-primary" />
                  <span>Reports</span>
                  <span className="text-[10px] font-semibold px-1 rounded-full bg-muted text-muted-foreground">
                    {reports.length}
                  </span>
                </button>
              </div>
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                  //onClick={activeTab === "releases" ? fetchReleases : fetchReports}
                  disabled={(activeTab === "releases" ? isLoadingReleases : isLoading) || !projectId}
                  title={`Refresh ${activeTab}`}
                >
                  <RefreshCw
                    className={`size-3.5 ${
                      (activeTab === "releases" ? isLoadingReleases : isLoading)
                        ? "animate-spin"
                        : ""
                    }`}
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
              {activeTab === "releases" ? (
                isLoadingReleases ? (
                  <div className="p-4 text-center text-xs text-muted-foreground">
                    Loading releases...
                  </div>
                ) : releasesError ? (
                  <div className="p-3 text-xs text-destructive bg-destructive/10 rounded flex items-center gap-2">
                    <AlertCircle className="size-4 shrink-0" />
                    <span>{releasesError}</span>
                  </div>
                ) : !projectId ? (
                  <div className="p-4 text-center text-xs text-muted-foreground">
                    Select a project to see releases.
                  </div>
                ) : releases.length === 0 ? (
                  <div className="p-6 text-center text-xs text-muted-foreground">
                    No safety case releases found for this project.
                  </div>
                ) : (
                  releases.map((release) => {
                    const isSelected = selectedRelease?.id === release.id;
                    const releaseDate =
                      release.created_at || (release as any).created_time;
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

                    return (
                      <button
                        key={release.id}
                        type="button"
                        onClick={() => handleSelectRelease(release)}
                        className={`w-full text-left p-3 rounded-md border transition-all cursor-pointer flex flex-col gap-1.5 ${
                          isSelected
                            ? "border-primary bg-primary/5 shadow-xs"
                            : "border-border hover:bg-muted/50 hover:border-muted-foreground/30"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-semibold text-xs text-foreground line-clamp-1">
                            {release.title || `Release #${release.id}`}
                          </span>
                          {release.version && (
                            <span className="text-[10px] font-mono font-semibold px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300 shrink-0">
                              v{release.version}
                            </span>
                          )}
                        </div>

                        {formattedDate && (
                          <div className="text-[11px] text-muted-foreground flex items-center gap-1">
                            <Calendar className="size-3 shrink-0" />
                            <span>{formattedDate}</span>
                          </div>
                        )}

                        {release.description && (
                          <p className="text-[11px] text-muted-foreground line-clamp-2 leading-relaxed">
                            {release.description}
                          </p>
                        )}
                      </button>
                    );
                  })
                )
              ) : isLoading ? (
                <div className="p-4 text-center text-xs text-muted-foreground">
                  Loading reports...
                </div>
              ) : error ? (
                <div className="p-3 text-xs text-destructive bg-destructive/10 rounded flex items-center gap-2">
                  <AlertCircle className="size-4 shrink-0" />
                  <span>{error}</span>
                </div>
              ) : !projectId ? (
                <div className="p-4 text-center text-xs text-muted-foreground">
                  Select a project to see reports.
                </div>
              ) : reports.length === 0 ? (
                <div className="p-6 text-center text-xs text-muted-foreground">
                  No safety case review reports found.
                </div>
              ) : (
                reports.map((report) => {
                  const isSelected = selectedReport?.id === report.id;

                  return (
                    <button
                      key={report.id}
                      type="button"
                      onClick={() => handleSelectReport(report)}
                      className={`w-full text-left p-3 rounded-md border transition-all cursor-pointer flex flex-col gap-1.5 ${isSelected
                          ? "border-primary bg-primary/5 shadow-xs"
                          : "border-border hover:bg-muted/50 hover:border-muted-foreground/30"
                        }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-semibold text-xs text-foreground line-clamp-1">
                          {report.title}
                        </span>
                        {report.version && (
                          <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-muted text-muted-foreground border shrink-0">
                            v{report.version}
                          </span>
                        )}
                        {(report as any).status && (
                          <span
                            className={`text-[10px] font-semibold px-1.5 py-0.2 rounded border shrink-0 ${report.status_code === "APPROVED"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300"
                                : (report as any).status.toUpperCase() ===
                                  "REJECTED"
                                  ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300"
                                  : "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300"
                              }`}
                          >
                            {report.status_code}
                          </span>
                        )}
                      </div>

                      {report.reviewer_email && (
                        <div className="text-[11px] text-muted-foreground truncate flex items-center gap-1">
                          <User className="size-3 shrink-0" />
                          <span className="truncate">
                            {report.reviewer_email}
                          </span>
                        </div>
                      )}

                      {report.description && (
                        <p className="text-[11px] text-muted-foreground line-clamp-2 leading-relaxed">
                          {report.description}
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
