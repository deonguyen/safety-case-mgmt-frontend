"use client";

import { useEffect, useState, useCallback } from "react";
import { useUserSettingContext } from "@/src/components/context/user-setting-context";
import { SafetyCaseModel } from "@/src/types/safety-case-model";
import { SafetyCaseReportModel } from "@/src/types/safety-case-report-model";
import {
  getSafetyCaseReports,
  updateSafetyCaseReport,
  deleteSafetyCaseReport,
} from "@/src/services/safety-case-report-service";
import {
  getSafetyCaseReportNodes,
  updateSafetyCaseReportNode,
  deleteSafetyCaseReportNode,
} from "@/src/services/safety-case-report-node-service";
import { getSafetyCases } from "@/src/services/safety-case-service";
import { Button } from "@/src/components/ui/button";
import {
  FileText,
  RefreshCw,
  User,
  AlertCircle,
  PanelRightClose,
  PanelRightOpen,
  CheckCircle2,
  XCircle,
  Trash2,
} from "lucide-react";
import { SafetyCaseReportReviewingDiagram } from "./safety-case-report-reviewing-diagram";
import {
  deleteSafetyCaseReportLayout,
  getSafetyCaseReportLayouts,
} from "@/src/services/safety-case-report-layout-service";
import { SafetyCaseReportStatusModel } from "@/src/types/safety-case-report-status-model";
import { getSafetyCaseReportStatuses } from "@/src/services/safety-case-report-status-service";

export default function SafetyCaseReportReviewingClientPage() {
  const { projectId } = useUserSettingContext();
  const [safetyCaseReports, setSafetyCaseReports] = useState<
    SafetyCaseReportModel[]
  >([]);
  const [selectedReport, setSelectedReport] =
    useState<SafetyCaseReportModel | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [reportSafetyCases, setReportSafetyCases] = useState<SafetyCaseModel[]>(
    [],
  );
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(true);
  const [isLoadingDiagram, setIsLoadingDiagram] = useState<boolean>(false);
  const [diagramError, setDiagramError] = useState<string | null>(null);
  const [selectedNode, setSelectedNode] = useState<SafetyCaseModel | null>(
    null,
  );
  const [isDeletingReport, setIsDeletingReport] = useState<boolean>(false);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState<boolean>(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [safetyCaseReportStatuses, setSafetyCaseReportStatuses] = useState<
    SafetyCaseReportStatusModel[]
  >([]);

  const [submittedSafetyCaseReportStatus, setSubmittedSafetyCaseReportStatus] =
    useState<SafetyCaseReportStatusModel>();

  useEffect(() => {
    const fetchData = async () => {
      try {
        const resSafetyCaseReportStatuses = await getSafetyCaseReportStatuses();
        setSafetyCaseReportStatuses(
          resSafetyCaseReportStatuses.safetyCaseReportStatuses || [],
        );
        setSubmittedSafetyCaseReportStatus(
          resSafetyCaseReportStatuses.safetyCaseReportStatuses?.find(
            (s) => s.code === "SUBMITTED",
          ),
        );
      } catch (err) {
        console.error("Failed to load safety case reports:", err);
      }
    };

    fetchData();
  }, [projectId]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const resSafetyCaseReports = await getSafetyCaseReports(
          submittedSafetyCaseReportStatus?.id,
          projectId,
        );
        setSafetyCaseReports(resSafetyCaseReports.safetyCaseReports || []);
      } catch (err) {
        console.error("Failed to load safety case reports:", err);
      }
    };

    fetchData();
  }, [submittedSafetyCaseReportStatus]);

  // const fetchReports = useCallback(async () => {
  //   if (!projectId) {
  //     setReports([]);
  //     setSelectedReport(null);
  //     setIsLoading(false);
  //     return;
  //   }

  //   setIsLoading(true);
  //   setError(null);
  //   try {
  //     const res = await getSafetyCaseReports(projectId);
  //     if (res.success && res.safetyCaseReports) {
  //       setReports(res.safetyCaseReports);
  //       setSelectedReport((prev) => {
  //         if (!prev) return res.safetyCaseReports?.[0] || null;
  //         return (
  //           res.safetyCaseReports?.find((r) => r.id === prev.id) ||
  //           res.safetyCaseReports?.[0] ||
  //           null
  //         );
  //       });
  //     } else {
  //       setError(res.error || "Failed to load safety case reports.");
  //     }
  //   } catch (err) {
  //     console.error("Failed to load safety case reports:", err);
  //     setError("An unexpected error occurred while loading reports.");
  //   } finally {
  //     setIsLoading(false);
  //   }
  // }, [projectId]);

  // useEffect(() => {
  //   fetchReports();
  // }, [fetchReports]);

  // Fetch report argument nodes whenever a report is selected
  // useEffect(() => {
  //   let isMounted = true;
  //   if (!selectedReport || !projectId) {
  //     setReportSafetyCases([]);
  //     setIsLoadingDiagram(false);
  //     return;
  //   }

  //   async function loadReportNodes() {
  //     setIsLoadingDiagram(true);
  //     setDiagramError(null);
  //     try {
  //       const nodesRes = await getSafetyCaseReportNodes(
  //         selectedReport!.id,
  //         projectId!,
  //       );
  //       if (
  //         nodesRes.success &&
  //         nodesRes.safetyCaseReportNodes &&
  //         nodesRes.safetyCaseReportNodes.length > 0
  //       ) {
  //         if (isMounted) {
  //           setReportSafetyCases(
  //             nodesRes.safetyCaseReportNodes as unknown as SafetyCaseModel[],
  //           );
  //         }
  //       } else {
  //         // Fallback to project safety cases if report-specific node snapshot is not present
  //         const casesRes = await getSafetyCases(undefined, 1000, projectId!);
  //         if (isMounted) {
  //           if (casesRes.safetyCases) {
  //             setReportSafetyCases(casesRes.safetyCases);
  //           } else if (casesRes.error) {
  //             setDiagramError(casesRes.error);
  //           }
  //         }
  //       }
  //     } catch (err) {
  //       console.error("Failed to load report diagram nodes:", err);
  //       if (isMounted) {
  //         setDiagramError(
  //           "Failed to load safety cases for the selected report.",
  //         );
  //       }
  //     } finally {
  //       if (isMounted) {
  //         setIsLoadingDiagram(false);
  //       }
  //     }
  //   }

  //   loadReportNodes();
  //   return () => {
  //     isMounted = false;
  //   };
  // }, [selectedReport?.id, projectId]);

  // const handleUpdateReportStatus = async (status: "APPROVED" | "REJECTED") => {
  //   if (!selectedReport) return;
  //   setIsUpdatingStatus(true);
  //   setActionError(null);
  //   try {
  //     const payload = {
  //       ...selectedReport,
  //       status,
  //     };
  //     const res = await updateSafetyCaseReport(
  //       selectedReport.id,
  //       payload as any,
  //     );

  //     const updatedReport =
  //       res.success && res.safetyCaseReport
  //         ? res.safetyCaseReport
  //         : { ...selectedReport, status };

  //     setSelectedReport(updatedReport);
  //     setReports((prev) =>
  //       prev.map((r) => (r.id === updatedReport.id ? updatedReport : r)),
  //     );
  //     setSuccessMessage(
  //       `Safety case report marked as ${status.toLowerCase()} successfully.`,
  //     );
  //     setTimeout(() => setSuccessMessage(null), 3500);
  //   } catch (err) {
  //     console.error("Failed to update safety case report status:", err);
  //     setActionError(
  //       err instanceof Error ? err.message : "Failed to update report status.",
  //     );
  //     setTimeout(() => setActionError(null), 4000);
  //   } finally {
  //     setIsUpdatingStatus(false);
  //   }
  // };

  // const handleDeleteReport = async (reportId: number) => {
  //   const reportToDelete =
  //     reports.find((r) => r.id === reportId) ||
  //     (selectedReport?.id === reportId ? selectedReport : null);
  //   const confirmed = window.confirm(
  //     `Are you sure you want to delete report "${reportToDelete?.title || `#${reportId}`}"? This action cannot be undone.`,
  //   );
  //   if (!confirmed) return;

  //   setIsDeletingReport(true);
  //   setActionError(null);
  //   try {
  //     // 1. Delete Safety Case Report Layout
  //     const reportLayoutName = `safety_case_report_layout_${reportId}`;
  //     try {
  //       const layoutsRes = await getSafetyCaseReportLayouts(
  //         projectId,
  //         undefined,
  //         100,
  //         reportLayoutName,
  //       );
  //       const layouts = layoutsRes?.safetyCaseLayouts || [];
  //       const matchingLayouts = layouts.filter(
  //         (l) =>
  //           l.name === reportLayoutName ||
  //           Number((l as any).safety_case_report_id) === Number(reportId),
  //       );
  //       await Promise.allSettled(
  //         matchingLayouts.map((l) => deleteSafetyCaseReportLayout(l.id)),
  //       );
  //       if (typeof window !== "undefined") {
  //         window.localStorage.removeItem(reportLayoutName);
  //       }
  //     } catch (layoutErr) {
  //       console.warn("Failed to delete safety case report layout:", layoutErr);
  //     }

  //     // 2. Delete Safety Case Report Nodes
  //     try {
  //       const nodesRes = await getSafetyCaseReportNodes(reportId, projectId);
  //       const reportNodes = nodesRes?.safetyCaseReportNodes || [];
  //       if (reportNodes.length > 0) {
  //         await Promise.allSettled(
  //           reportNodes.map((node) =>
  //             updateSafetyCaseReportNode(node.id, { parent_id: null } as any),
  //           ),
  //         );
  //         await Promise.allSettled(
  //           reportNodes.map((node) => deleteSafetyCaseReportNode(node.id)),
  //         );
  //       }
  //     } catch (nodeErr) {
  //       console.warn("Failed to delete safety case report nodes:", nodeErr);
  //     }

  //     // 3. Delete Safety Case Report
  //     const res = await deleteSafetyCaseReport(reportId);
  //     if (res.success) {
  //       setReports((prev) => {
  //         const updated = prev.filter((r) => r.id !== reportId);
  //         setSelectedReport((current) => {
  //           if (current?.id === reportId) {
  //             return updated[0] || null;
  //           }
  //           return current;
  //         });
  //         return updated;
  //       });
  //       setSuccessMessage("Safety case report deleted successfully.");
  //       setTimeout(() => setSuccessMessage(null), 3500);
  //     } else {
  //       setActionError(res.error || "Failed to delete safety case report.");
  //       setTimeout(() => setActionError(null), 4000);
  //     }
  //   } catch (err) {
  //     console.error("Failed to delete safety case report:", err);
  //     setActionError(
  //       err instanceof Error ? err.message : "Failed to delete report.",
  //     );
  //     setTimeout(() => setActionError(null), 4000);
  //   } finally {
  //     setIsDeletingReport(false);
  //   }
  // };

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
            Review Safety Case Reports
          </h1>
          <p className="text-sm text-muted-foreground">
            Select a review report from the list on the right to inspect its
            content and details.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {selectedReport && (
            <>
              <Button
                size="sm"
                variant="outline"
                className={`h-8 px-2.5 text-xs gap-1.5 border-emerald-600 text-emerald-600 hover:bg-emerald-50 hover:text-emerald-700 dark:hover:bg-emerald-950/40 ${
                  selectedReport.status_code === "APPROVED"
                    ? "bg-emerald-100 text-emerald-800 font-bold border-emerald-500 dark:bg-emerald-900/60 dark:text-emerald-200"
                    : ""
                }`}
                // onClick={() => handleUpdateReportStatus("APPROVED")}
                disabled={isUpdatingStatus}
                title="Approve this safety case report"
              >
                <CheckCircle2 className="size-3.5" />
                Approve
              </Button>
              <Button
                size="sm"
                variant="outline"
                className={`h-8 px-2.5 text-xs gap-1.5 border-rose-600 text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/40 ${
                  selectedReport.status_code === "REJECTED"
                    ? "bg-rose-100 text-rose-800 font-bold border-rose-500 dark:bg-rose-900/60 dark:text-rose-200"
                    : ""
                }`}
                // onClick={() => handleUpdateReportStatus("REJECTED")}
                disabled={isUpdatingStatus}
                title="Reject this safety case report"
              >
                <XCircle className="size-3.5" />
                Reject
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-8 px-2.5 text-xs gap-1.5 border-destructive text-destructive hover:bg-destructive/10 hover:text-destructive"
                // onClick={() => handleDeleteReport(selectedReport.id)}
                disabled={isUpdatingStatus || isDeletingReport}
                title="Delete this safety case report"
              >
                <Trash2 className="size-3.5" />
                {isDeletingReport ? "Deleting..." : "Delete"}
              </Button>
            </>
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
                  <SafetyCaseReportReviewingDiagram
                    safetyCaseReportId={selectedReport.id}
                    projectId={projectId}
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

        {/* Right Sidebar: Report List */}
        {isSidebarOpen && (
          <div className="w-[320px] md:w-[360px] h-full border-l bg-card flex flex-col z-10 shrink-0 shadow-xs">
            <div className="flex items-center justify-between px-4 py-3 border-b bg-muted/30 shrink-0">
              <div className="flex items-center gap-2">
                <FileText className="size-4 text-primary shrink-0" />
                <h3 className="font-semibold text-sm">Reports</h3>
                <span className="text-xs font-medium px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground">
                  {safetyCaseReports.length}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                  // onClick={fetchReports}
                  disabled={isLoading || !projectId}
                  title="Refresh reports"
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
                  title="Hide reports panel"
                >
                  <PanelRightClose className="size-3.5" />
                </Button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2 min-h-0">
              {isLoading ? (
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
              ) : safetyCaseReports.length === 0 ? (
                <div className="p-6 text-center text-xs text-muted-foreground">
                  No safety case review reports found.
                </div>
              ) : (
                safetyCaseReports.map((report) => {
                  const isSelected = selectedReport?.id === report.id;
                  return (
                    <button
                      key={report.id}
                      type="button"
                      onClick={() => setSelectedReport(report)}
                      className={`w-full text-left p-3 rounded-md border transition-all cursor-pointer flex flex-col gap-1.5 ${
                        isSelected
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
                            className={`text-[10px] font-semibold px-1.5 py-0.2 rounded border shrink-0 ${
                              report.status_code === "APPROVED"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300"
                                : report.status_code === "REJECTED"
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
