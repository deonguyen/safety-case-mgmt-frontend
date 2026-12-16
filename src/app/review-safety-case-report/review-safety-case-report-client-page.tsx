"use client";

import { useEffect, useState, useCallback } from "react";
import { useUserSettingContext } from "@/src/components/context/user-setting-context";
import { SafetyCaseModel } from "@/src/types/safety-case-model";
import { SafetyCaseReportModel } from "@/src/types/safety-case-report-model";
import {
  getSafetyCaseReports,
  getSafetyCaseReportById,
  deleteSafetyCaseReport,
  updateSafetyCaseReport,
  getSafetyCaseReportsByStatusId,
} from "@/src/services/safety-case-report-service";
import {
  deleteSafetyCaseReportNode,
  getSafetyCaseReportNodes,
  updateSafetyCaseReportNode,
} from "@/src/services/safety-case-report-node-service";
import {
  getSafetyCases,
  updateSafetyCase,
} from "@/src/services/safety-case-service";
import { Button } from "@/src/components/ui/button";
import {
  AlertCircle,
  PanelRightClose,
  PanelRightOpen,
  CheckCircle2,
  XCircle,
  Trash2,
} from "lucide-react";
import { SafetyCaseDiagramControl } from "@/src/app/controls/safety-case-diagram-control";
import { SafetyCaseReportNodeDetailsPanel } from "./safety-case-report-node-details-panel";
import { SafetyCaseReportsListPanel } from "./safety-case-reports-list-panel";
import {
  deleteSafetyCaseReportLayout,
  getSafetyCaseReportLayoutBySafetyCaseReportId,
} from "@/src/services/safety-case-report-layout-service";
import { SafetyCaseReportStatusModel } from "@/src/types/safety-case-report-status-model";
import { getSafetyCaseReportStatuses } from "@/src/services/safety-case-report-status-service";
import { SafetyCaseReportNodeModel } from "@/src/types/safety-case-report-node-model";
import { SafetyCaseStatusModel } from "@/src/types/safety-case-status-model";
import { getSafetyCaseStatuses } from "@/src/services/safety-case-status-service";
import { SafetyCaseReportLayoutModel } from "@/src/types/safety-case-report-layout-model";

export default function ReviewSafetyCaseReportClientPage() {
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
  const [selectedNode, setSelectedNode] = useState<SafetyCaseModel | null>(null);

  const [isDeletingReport, setIsDeletingReport] = useState<boolean>(false);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState<boolean>(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [safetyCaseReportStatuses, setSafetyCaseReportStatuses] = useState<
    SafetyCaseReportStatusModel[]
  >([]);
  const [nodeStatuses, setNodeStatuses] = useState<SafetyCaseStatusModel[]>([]);
  const [safetyCaseReportNodes, setSafetyCaseReportNodes] = useState<
    SafetyCaseReportNodeModel[]
  >([]);
  const [safetyCaseReportLayout, setSafetyCaseReportLayout] =
    useState<SafetyCaseReportLayoutModel>();
  const [submittedSafetyCaseReportStatus, setSubmittedSafetyCaseReportStatus] =
    useState<SafetyCaseReportStatusModel>();
  const [approvedSafetyCaseReportStatus, setApprovedSafetyCaseReportStatus] =
    useState<SafetyCaseReportStatusModel>();
  const [rejectedSafetyCaseReportStatus, setRejectedSafetyCaseReportStatus] =
    useState<SafetyCaseReportStatusModel>();

  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);

      try {
        const [resSafetyCaseReportStatuses, resNodeStatuses] =
          await Promise.all([
            getSafetyCaseReportStatuses(),
            getSafetyCaseStatuses().catch((err) => {
              console.warn("Failed to load node statuses:", err);
              return { safetyCaseStatuses: [] };
            }),
          ]);

        setSafetyCaseReportStatuses(
          resSafetyCaseReportStatuses.safetyCaseReportStatuses || [],
        );
        setSubmittedSafetyCaseReportStatus(
          resSafetyCaseReportStatuses.safetyCaseReportStatuses?.find(
            (s) => s.code === "SUBMITTED",
          ),
        );
        setApprovedSafetyCaseReportStatus(
          resSafetyCaseReportStatuses.safetyCaseReportStatuses?.find(
            (s) => s.code === "APPROVED",
          ),
        );
        setRejectedSafetyCaseReportStatus(
          resSafetyCaseReportStatuses.safetyCaseReportStatuses?.find(
            (s) => s.code === "REJECTED",
          ),
        );
        if (resNodeStatuses.safetyCaseStatuses) {
          setNodeStatuses(resNodeStatuses.safetyCaseStatuses);
        }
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
        if (submittedSafetyCaseReportStatus?.id) {
          const resSafetyCaseReports = await getSafetyCaseReportsByStatusId(
            submittedSafetyCaseReportStatus?.id,
            projectId,
          );
          setSafetyCaseReports(resSafetyCaseReports.safetyCaseReports || []);
          if (
            !selectedSafetyCaseReport &&
            resSafetyCaseReports.safetyCaseReports?.length
          ) {
            const firstReport = resSafetyCaseReports.safetyCaseReports[0];
            setSelectedSafetyCaseReport(firstReport);
            fetchSafetyCaseReportDiagram(firstReport);
          }
        }
      } catch (err) {
        console.error("Failed to load safety case reports:", err);
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, [submittedSafetyCaseReportStatus?.id, projectId]);

  const fetchSafetyCaseReportDiagram = useCallback(
    async (reportToLoad?: SafetyCaseReportModel | null) => {
      const activeReport =
        reportToLoad !== undefined ? reportToLoad : selectedSafetyCaseReport;

      if (!activeReport || !projectId) {
        setSafetyCaseReportNodes([]);
        setSafetyCaseReportLayout(undefined);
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
          setSelectedSafetyCaseReport(resReport.safetyCaseReport);
        }

        if (resNodes.success && resNodes.safetyCaseReportNodes) {
          setSafetyCaseReportNodes(resNodes.safetyCaseReportNodes);
        } else if (resNodes.error) {
          setDiagramError(resNodes.error);
        } else {
          setSafetyCaseReportNodes([]);
        }

        if (resLayout.success && resLayout.safetyCaseReportLayout) {
          setSafetyCaseReportLayout(resLayout.safetyCaseReportLayout);
        } else {
          setSafetyCaseReportLayout(undefined);
        }
      } catch (err) {
        console.error("Failed to load safety case report diagram data:", err);
        setDiagramError("Failed to load safety case report diagram data.");
      } finally {
        setIsLoadingDiagram(false);
      }
    },
    [projectId, selectedSafetyCaseReport],
  );

  useEffect(() => {
    if (selectedSafetyCaseReport?.id) {
      fetchSafetyCaseReportDiagram(selectedSafetyCaseReport);
    }
  }, [selectedSafetyCaseReport?.id]);

  const handleSelectReport = (report: SafetyCaseReportModel) => {
    setSelectedSafetyCaseReport(report);
    setSelectedNode(null);
    fetchSafetyCaseReportDiagram(report);
  };

  const handleNodeUpdate = useCallback(
    (updatedNode: SafetyCaseModel | SafetyCaseReportNodeModel) => {
      setSelectedNode((prev) =>
        prev && prev.id === updatedNode.id
          ? ({ ...prev, ...updatedNode } as SafetyCaseModel)
          : prev,
      );
      setSafetyCaseReportNodes((prev) =>
        prev.map((n) =>
          n.id === updatedNode.id ? ({ ...n, ...updatedNode } as SafetyCaseReportNodeModel) : n,
        ),
      );
    },
    [],
  );

  const handleUpdateReportStatus = async (
    safetyCaseReportId: number,
    status: "APPROVED" | "REJECTED",
  ) => {
    if (!safetyCaseReportId) return;
    setIsUpdatingStatus(true);
    setActionError(null);
    try {
      const payload = {
        ...selectedSafetyCaseReport,
        status_code: status,
        status_id:
          status === "REJECTED"
            ? rejectedSafetyCaseReportStatus?.id
            : approvedSafetyCaseReportStatus?.id,
      };
      const res = await updateSafetyCaseReport(
        safetyCaseReportId,
        payload as any,
      );
      const updatedReport = res.safetyCaseReport || ({ ...selectedSafetyCaseReport, ...payload } as SafetyCaseReportModel);
      setSelectedSafetyCaseReport(updatedReport);
      setSafetyCaseReports((prev) =>
        prev.map((r) => (r.id === safetyCaseReportId ? updatedReport : r)),
      );

      // When approved, set all "Ready for Verification" nodes to "VERIFIED"
      if (status === "APPROVED") {
        const verifiedStatus = nodeStatuses.find((s) => {
          const code = (s.code || "").toUpperCase();
          const name = (s.name || "").toUpperCase();
          return (
            code === "VERIFIED" ||
            name === "VERIFIED" ||
            (code.includes("VERIF") && !code.includes("READY")) ||
            (name.includes("VERIF") && !name.includes("READY"))
          );
        });

        const isReadyNode = (n: SafetyCaseReportNodeModel | SafetyCaseModel) => {
          if ((n as any).is_defeated || (n as any).is_blocked) return false;
          const rawStatus = (n as any).status;
          const statusObjCode =
            typeof rawStatus === "object" && rawStatus !== null
              ? (rawStatus.code || rawStatus.name || "")
              : "";
          const statusString = typeof rawStatus === "string" ? rawStatus : "";
          const statusUpper = `${n.status_code || ""} ${(n as any).status_name || ""} ${statusObjCode} ${statusString}`.trim().toUpperCase();

          const hasReadyId =
            n.status_id != null &&
            nodeStatuses.some((s) => {
              if (s.id !== n.status_id) return false;
              const code = (s.code || "").toUpperCase();
              const name = (s.name || "").toUpperCase();
              return (
                code === "READY_FOR_VERIFICATION" ||
                name === "READY_FOR_VERIFICATION" ||
                name === "READY FOR VERIFICATION" ||
                (code.includes("READY") && code.includes("VERIF")) ||
                (name.includes("READY") && name.includes("VERIF")) ||
                code.includes("READY") ||
                name.includes("READY")
              );
            });

          return (
            Boolean((n as any).is_ready_for_verification) ||
            Boolean((n as any).ready_for_verification) ||
            statusUpper === "READY_FOR_VERIFICATION" ||
            statusUpper === "READY FOR VERIFICATION" ||
            (statusUpper.includes("READY") && statusUpper.includes("VERIF")) ||
            hasReadyId
          );
        };

        const readyNodes = safetyCaseReportNodes.filter(isReadyNode);
        if (readyNodes.length > 0) {
          const verifiedPayload: any = {
            status: verifiedStatus?.code || "VERIFIED",
            status_code: verifiedStatus?.code || "VERIFIED",
            is_ready_for_verification: false,
            ready_for_verification: false,
            ...(verifiedStatus?.id ? { status_id: verifiedStatus.id } : {}),
          };

          await Promise.allSettled(
            readyNodes.map((n) => updateSafetyCaseReportNode(n.id, verifiedPayload)),
          );

          setSafetyCaseReportNodes((prev) =>
            prev.map((n) => (isReadyNode(n) ? { ...n, ...verifiedPayload } : n)),
          );

          setSelectedNode((prev) =>
            prev && isReadyNode(prev) ? ({ ...prev, ...verifiedPayload } as SafetyCaseModel) : prev,
          );
        }

        // Synchronize updated statements from report nodes to project safety cases by level / id mapping
        if (projectId && safetyCaseReportNodes.length > 0) {
          try {
            const projectSafetyCasesRes = await getSafetyCases(projectId);
            const projectSafetyCases = projectSafetyCasesRes?.safetyCases || [];

            if (projectSafetyCases.length > 0) {
              const statementUpdates = safetyCaseReportNodes
                .map((reportNode) => {
                  const safetyCaseId = (reportNode as any).safety_case_id;
                  const matchedSafetyCase =
                    (safetyCaseId
                      ? projectSafetyCases.find((sc) => sc.id === safetyCaseId)
                      : null) ||
                    (reportNode.code && reportNode.level_id != null
                      ? projectSafetyCases.find(
                          (sc) =>
                            sc.code &&
                            sc.code.trim().toUpperCase() ===
                              reportNode.code.trim().toUpperCase() &&
                            sc.level_id === reportNode.level_id,
                        )
                      : null) ||
                    (reportNode.code
                      ? projectSafetyCases.find(
                          (sc) =>
                            sc.code &&
                            sc.code.trim().toUpperCase() ===
                              reportNode.code.trim().toUpperCase(),
                        )
                      : null);

                  if (
                    matchedSafetyCase &&
                    reportNode.statement !== undefined &&
                    reportNode.statement !== null &&
                    reportNode.statement !== matchedSafetyCase.statement
                  ) {
                    return updateSafetyCase(matchedSafetyCase.id, {
                      statement: reportNode.statement,
                    });
                  }
                  return null;
                })
                .filter(Boolean);

              if (statementUpdates.length > 0) {
                await Promise.allSettled(statementUpdates);
              }
            }
          } catch (syncErr) {
            console.warn("Failed to synchronize statements to safety cases:", syncErr);
          }
        }

        setSuccessMessage(
          `Safety case report approved, node statements synchronized, and ${readyNodes.length} ready node(s) marked as verified successfully.`,
        );
      } else {
        setSuccessMessage(`Safety case report marked as ${status.toLowerCase()} successfully.`);
      }
      setTimeout(() => setSuccessMessage(null), 3500);
    } catch (err) {
      console.error("Failed to update safety case report status:", err);
      setActionError(
        err instanceof Error ? err.message : "Failed to update report status.",
      );
      setTimeout(() => setActionError(null), 4000);
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleDeleteReport = async (reportId: number) => {
    if (!selectedSafetyCaseReport) return;

    const confirmed = window.confirm(
      `Are you sure you want to delete report "${selectedSafetyCaseReport?.title || `#${reportId}`}"? This action cannot be undone.`,
    );
    if (!confirmed) return;

    setIsDeletingReport(true);
    setActionError(null);
    try {
      // 1. Delete Safety Case Report Layout
      try {
        const layoutRes = await getSafetyCaseReportLayoutBySafetyCaseReportId(
          selectedSafetyCaseReport.id,
          projectId,
        );
        const layout = layoutRes?.safetyCaseReportLayout || null;
        if (layout) {
          deleteSafetyCaseReportLayout(layout.id);
        }
      } catch (layoutErr) {
        console.warn("Failed to delete safety case report layout:", layoutErr);
      }

      // 2. Delete Safety Case Report Nodes
      try {
        const nodesRes = await getSafetyCaseReportNodes(reportId, projectId);
        const reportNodes = nodesRes?.safetyCaseReportNodes || [];
        if (reportNodes.length > 0) {
          await Promise.allSettled(
            reportNodes.map((node) => deleteSafetyCaseReportNode(node.id)),
          );
        }
      } catch (nodeErr) {
        console.warn("Failed to delete safety case report nodes:", nodeErr);
      }

      // 3. Delete Safety Case Report
      const res = await deleteSafetyCaseReport(reportId);
      if (res.success) {
        setSelectedNode(null);
        // setSafetyCaseReports((prev) => {
        //   const updated = prev.filter((r) => r.id !== reportId);
        //   setSafetyCaseReports((current) => {
        //     if (current?.id === reportId) {
        //       return updated[0] || null;
        //     }
        //     return current;
        //   });
        //   return updated;
        // });
        setSuccessMessage("Safety case report deleted successfully.");
        setTimeout(() => setSuccessMessage(null), 3500);
      } else {
        setActionError(res.error || "Failed to delete safety case report.");
        setTimeout(() => setActionError(null), 4000);
      }
    } catch (err) {
      console.error("Failed to delete safety case report:", err);
      setActionError(
        err instanceof Error ? err.message : "Failed to delete report.",
      );
      setTimeout(() => setActionError(null), 4000);
    } finally {
      setIsDeletingReport(false);
    }
  };

  return (
    <div className="flex flex-col w-full h-[calc(100vh-5rem)] p-4 gap-3">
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
                onClick={() =>
                  handleUpdateReportStatus(
                    selectedSafetyCaseReport.id,
                    "APPROVED",
                  )
                }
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
                onClick={() =>
                  handleUpdateReportStatus(
                    selectedSafetyCaseReport.id,
                    "REJECTED",
                  )
                }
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
                onClick={() => handleDeleteReport(selectedSafetyCaseReport.id)}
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
            onClick={() => {
              setIsSidebarOpen((prev) => {
                if (prev) {
                  setSelectedNode(null);
                }
                return !prev;
              });
            }}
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

      <div className="relative w-full flex-1 border rounded-lg overflow-hidden bg-background shadow-xs flex">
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
                  <SafetyCaseDiagramControl
                    key={`report-diagram-${selectedSafetyCaseReport.id}`}
                    safetyCases={safetyCaseReportNodes}
                    layout={safetyCaseReportLayout}
                    projectId={projectId}
                    readOnly={true}
                    onNodeClick={(node) =>
                      setSelectedNode((prev) => (prev?.id === node.id ? null : node))
                    }
                    onPaneClick={() => setSelectedNode(null)}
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

        {/* Right Sidebar: Node Information Details */}
        {selectedNode && (
          <SafetyCaseReportNodeDetailsPanel
            node={selectedNode}
            allNodes={safetyCaseReportNodes}
            projectId={projectId}
            onClose={() => setSelectedNode(null)}
            onNodeUpdate={handleNodeUpdate}
          />
        )}

        {/* Right Sidebar: Report List */}
        {isSidebarOpen && (
          <SafetyCaseReportsListPanel
            safetyCaseReports={safetyCaseReports}
            selectedReport={selectedSafetyCaseReport}
            onSelectReport={handleSelectReport}
            onClose={() => {
              setIsSidebarOpen(false);
              setSelectedNode(null);
            }}
            onRefresh={() =>
              fetchSafetyCaseReportDiagram(selectedSafetyCaseReport)
            }
            isLoading={isLoading}
            error={error}
            projectId={projectId}
          />
        )}
      </div>
    </div>
  );
}
