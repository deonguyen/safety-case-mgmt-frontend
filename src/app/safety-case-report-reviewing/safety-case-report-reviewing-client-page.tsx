"use client";

import { useEffect, useState, useCallback } from "react";
import { useUserSettingContext } from "@/src/components/context/user-setting-context";
import { SafetyCaseReportModel } from "@/src/types/safety-case-report-model";
import {
  getSafetyCaseReports,
  getSafetyCaseReportById,
} from "@/src/services/safety-case-report-service";
import {
  getSafetyCaseReportNodes,
} from "@/src/services/safety-case-report-node-service";
import { Button } from "@/src/components/ui/button";
import {
  AlertCircle,
  PanelRightClose,
  PanelRightOpen,
  CheckCircle2,
  XCircle,
  Trash2,
} from "lucide-react";
import { SafetyCaseReportReviewingDiagram } from "./safety-case-report-reviewing-diagram";
import { SafetyCaseReportsListPanel } from "./safety-case-reports-list-panel";
import {
  getSafetyCaseReportLayoutBySafetyCaseReportId,
} from "@/src/services/safety-case-report-layout-service";
import { SafetyCaseReportStatusModel } from "@/src/types/safety-case-report-status-model";
import { getSafetyCaseReportStatuses } from "@/src/services/safety-case-report-status-service";
import { SafetyCaseReportNodeModel } from "@/src/types/safety-case-report-node-model";
import { SafetyCaseReportLayoutModel } from "@/src/types/safety-case-report-layout-model";

export default function SafetyCaseReportReviewingClientPage() {
  const { projectId } = useUserSettingContext();
  const [safetyCaseReports, setSafetyCaseReports] = useState<
    SafetyCaseReportModel[]
  >([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(true);
  const [isLoadingDiagram, setIsLoadingDiagram] = useState<boolean>(false);
  const [diagramError, setDiagramError] = useState<string | null>(null);
  const [selectedSafetyCaseReport, setSelectedSafetyCaseReport] =
    useState<SafetyCaseReportModel | null>(null);

  const [isDeletingReport, setIsDeletingReport] = useState<boolean>(false);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState<boolean>(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [safetyCaseReportStatuses, setSafetyCaseReportStatuses] = useState<
    SafetyCaseReportStatusModel[]
  >([]);
  const [safetyCaseReportNodes, setSafetyCaseReportNodes] = useState<
    SafetyCaseReportNodeModel[]
  >([]);
  const [safetyCaseReportLayout, setSafetyCaseReportLayout] = useState<SafetyCaseReportLayoutModel>();
  const [submittedSafetyCaseReportStatus, setSubmittedSafetyCaseReportStatus] =
    useState<SafetyCaseReportStatusModel>();

  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);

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
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, [projectId]);

  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);

      try {
        const resSafetyCaseReports = await getSafetyCaseReports(
          submittedSafetyCaseReportStatus?.id,
          projectId,
        );
        setSafetyCaseReports(resSafetyCaseReports.safetyCaseReports || []);
        if (!selectedSafetyCaseReport && resSafetyCaseReports.safetyCaseReports?.length) {
          const firstReport = resSafetyCaseReports.safetyCaseReports[0];
          setSelectedSafetyCaseReport(firstReport);
        }
      } catch (err) {
        console.error("Failed to load safety case reports:", err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, [submittedSafetyCaseReportStatus?.id, projectId]);

  const fetchSafetyCaseReportDiagram = useCallback(async () => {
    setIsLoading(true);
    try {
      if (selectedSafetyCaseReport !== null) {
        const resSafetyCaseReport = await getSafetyCaseReportById(
          selectedSafetyCaseReport?.id,
        );
        if (
          resSafetyCaseReport.success &&
          resSafetyCaseReport.safetyCaseReport
        ) {
          // Load nodes
          const resSafetyCaseReportNodes = await getSafetyCaseReportNodes(
            resSafetyCaseReport.safetyCaseReport.id,
            projectId!,
          );
          if (
            resSafetyCaseReportNodes.success &&
            resSafetyCaseReportNodes.safetyCaseReportNodes
          ) {
            setSafetyCaseReportNodes(
              resSafetyCaseReportNodes.safetyCaseReportNodes,
            );
          } else {
            setError(
              resSafetyCaseReportNodes.error ||
                "Failed to load safety case report nodes.",
            );
          }

          // Load layout
          const resSafetyCaseReportLayout = await getSafetyCaseReportLayoutBySafetyCaseReportId(
            selectedSafetyCaseReport.id,
            projectId!,
          );
          if (
            resSafetyCaseReportLayout.success &&
            resSafetyCaseReportLayout.safetyCaseLayout
          ) {
            const layout = resSafetyCaseReportLayout.safetyCaseLayout;
            if (layout) {
              setSafetyCaseReportLayout(layout);
            }
          } else {
            setError(
              resSafetyCaseReportLayout.error ||
                "Failed to load safety case report layout.",
            );
          }
        } else {
          setError(
            resSafetyCaseReport.error || "Failed to load safety case reports.",
          );
        }
      }
    } catch (err) {
      console.error("Failed to load safety case reports:", err);
    } finally {
      setIsLoading(false);
    }
  }, [submittedSafetyCaseReportStatus?.id, projectId]);

  useEffect(() => {
    fetchSafetyCaseReportDiagram();
  }, [selectedSafetyCaseReport]);

  const handleSelectReport = (report: SafetyCaseReportModel) => {
    setSelectedSafetyCaseReport(report);
    fetchSafetyCaseReportDiagram();
  };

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
          {selectedSafetyCaseReport && (
            <>
              <Button
                size="sm"
                variant="outline"
                className={`h-8 px-2.5 text-xs gap-1.5 border-emerald-600 text-emerald-600 hover:bg-emerald-50 hover:text-emerald-700 dark:hover:bg-emerald-950/40 ${
                  selectedSafetyCaseReport.status_code === "APPROVED"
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
                  selectedSafetyCaseReport.status_code === "REJECTED"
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
          {selectedSafetyCaseReport ? (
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
                ) : safetyCaseReportNodes.length === 0 ? (
                  <div className="flex h-full w-full items-center justify-center text-sm text-muted-foreground">
                    No safety case elements found for this report.
                  </div>
                ) : (
                  <SafetyCaseReportReviewingDiagram
                    key={`report-diagram-${selectedSafetyCaseReport.id}`}
                    safetyCaseReportId={selectedSafetyCaseReport.id}
                    projectId={projectId}
                    safetyCaseReportNodes={safetyCaseReportNodes}
                    safetyCaseReportLayout={safetyCaseReportLayout}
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
          <SafetyCaseReportsListPanel
            safetyCaseReports={safetyCaseReports}
            selectedReport={selectedSafetyCaseReport}
            onSelectReport={handleSelectReport}
            onClose={() => setIsSidebarOpen(false)}
            onRefresh={() => fetchSafetyCaseReportDiagram(selectedSafetyCaseReport)}
            isLoading={isLoading}
            error={error}
            projectId={projectId}
          />
        )}
      </div>
    </div>
  );
}
