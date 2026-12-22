"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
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
  Layers,
  GitBranch,
} from "lucide-react";
import {
  SafetyCaseDiagramControl,
  parseSavedLayout,
} from "@/src/app/controls/safety-case-diagram-control";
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

function getNodesWithinDepth(
  rootNodeId: string | number,
  allNodes: SafetyCaseReportNodeModel[],
  maxDepth?: number | null,
  layoutEdges?: any[] | null,
): Set<number> {
  if (maxDepth === null || maxDepth === undefined) {
    return new Set(allNodes.map((n) => n.id));
  }

  const childrenMap = new Map<string, Set<string>>();

  const nodeById = new Map<string, SafetyCaseReportNodeModel>();
  const nodeByScId = new Map<string, SafetyCaseReportNodeModel>();
  const nodeByCode = new Map<string, SafetyCaseReportNodeModel>();

  allNodes.forEach((n) => {
    const idStr = String(n.id);
    nodeById.set(idStr, n);
    if ((n as any).safety_case_id != null) {
      nodeByScId.set(String((n as any).safety_case_id), n);
    }
    if (n.code) {
      nodeByCode.set(n.code.trim().toUpperCase(), n);
    }
  });

  allNodes.forEach((n) => {
    if (n.parent_id != null) {
      const rawPId = String(n.parent_id).trim();
      const parent =
        nodeById.get(rawPId) ||
        nodeByScId.get(rawPId) ||
        nodeByCode.get(rawPId.toUpperCase());
      const pIdStr = parent ? String(parent.id) : rawPId;
      const cIdStr = String(n.id);

      if (!childrenMap.has(pIdStr)) childrenMap.set(pIdStr, new Set());
      childrenMap.get(pIdStr)!.add(cIdStr);
    }
  });

  if (layoutEdges && Array.isArray(layoutEdges)) {
    layoutEdges.forEach((e) => {
      if (e?.source && e?.target) {
        const srcStr = String(e.source);
        const tgtStr = String(e.target);
        if (!childrenMap.has(srcStr)) childrenMap.set(srcStr, new Set());
        childrenMap.get(srcStr)!.add(tgtStr);
      }
    });
  }

  const rootStr = String(rootNodeId);
  const matchedRoot =
    nodeById.get(rootStr) ||
    nodeByScId.get(rootStr) ||
    nodeByCode.get(rootStr.toUpperCase());
  const effectiveRootId = matchedRoot ? String(matchedRoot.id) : rootStr;

  const resultIds = new Set<number>();
  const visited = new Set<string>([effectiveRootId]);
  const queue: { id: string; depth: number }[] = [
    { id: effectiveRootId, depth: 0 },
  ];

  while (queue.length > 0) {
    const { id, depth } = queue.shift()!;
    const node = nodeById.get(id);
    if (node) {
      resultIds.add(node.id);
    } else {
      const num = Number(id);
      if (!isNaN(num)) resultIds.add(num);
    }

    if (maxDepth >= 0 && depth >= maxDepth) continue;

    const children = childrenMap.get(id);
    if (children) {
      children.forEach((childId) => {
        if (!visited.has(childId)) {
          visited.add(childId);
          queue.push({ id: childId, depth: depth + 1 });
        }
      });
    }
  }

  return resultIds;
}

export default function ReviewSafetyCaseReportClientPage() {
  const { projectId, userId, userSetting } = useUserSettingContext();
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
  const [selectedDepth, setSelectedDepth] = useState<number | null>(null);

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

  const currentUserId = userId ?? userSetting?.user_id ?? (userSetting as any)?.id;
  const currentUserEmail = (
    (userSetting as any)?.email ||
    (userSetting as any)?.user_email ||
    (userSetting as any)?.user?.email ||
    ""
  ).trim().toLowerCase();

  const isReviewer = useMemo(() => {
    if (!selectedSafetyCaseReport) return false;

    const reportReviewerId =
      selectedSafetyCaseReport.reviewer_id ??
      (selectedSafetyCaseReport as any).reviewer?.id;

    if (reportReviewerId != null && currentUserId != null) {
      if (String(reportReviewerId) === String(currentUserId)) {
        return true;
      }
    }

    const reportReviewerEmail = (
      selectedSafetyCaseReport.reviewer_email ||
      (selectedSafetyCaseReport as any).reviewer?.email ||
      (typeof (selectedSafetyCaseReport as any).reviewer === "string"
        ? (selectedSafetyCaseReport as any).reviewer
        : "") ||
      ""
    ).trim().toLowerCase();

    if (reportReviewerEmail && currentUserEmail && reportReviewerEmail === currentUserEmail) {
      return true;
    }

    return false;
  }, [selectedSafetyCaseReport, currentUserId, currentUserEmail]);

  useEffect(() => {
    let isMounted = true;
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

        if (!isMounted) return;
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
        if (isMounted) {
          setError("Failed to load safety case reports.");
        }
      } finally {
        setIsLoading(false);
        if (isMounted) {
        }
      }
    };

    fetchData();
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    const fetchData = async () => {
      if (!projectId) {
        setSafetyCaseReports([]);
        setSelectedSafetyCaseReport(null);
        setIsLoading(false);
        return;
      }

      if (!submittedSafetyCaseReportStatus?.id) {
        return;
      }

      setIsLoading(true);

      try {
          const resSafetyCaseReports = await getSafetyCaseReportsByStatusId(
            submittedSafetyCaseReportStatus.id,
            projectId,
          );
          if (!isMounted) return;
          const reports = resSafetyCaseReports.safetyCaseReports || [];
          setSafetyCaseReports(reports);
          if (reports.length > 0) {
            setSelectedSafetyCaseReport((prev) =>
              prev && reports.some((r) => r.id === prev.id) ? prev : reports[0],
            );
          } else {
            setSelectedSafetyCaseReport(null);
          }
      } catch (err) {
        console.error("Failed to load safety case reports:", err);
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    fetchData();
    return () => {
      isMounted = false;
    };
  }, [submittedSafetyCaseReportStatus?.id, projectId]);

  const fetchSafetyCaseReportDiagram = useCallback(
    async (reportToLoad?: SafetyCaseReportModel | null) => {
      const targetReportId = reportToLoad?.id ?? selectedSafetyCaseReport?.id;

      if (!targetReportId || !projectId) {
        setSafetyCaseReportNodes([]);
        setSafetyCaseReportLayout(undefined);
        return;
      }

      setIsLoadingDiagram(true);
      setDiagramError(null);
      try {
        const [resReport, resNodes, resLayout] = await Promise.all([
          getSafetyCaseReportById(targetReportId),
          getSafetyCaseReportNodes(targetReportId, projectId),
          getSafetyCaseReportLayoutBySafetyCaseReportId(
            targetReportId,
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
    [projectId, selectedSafetyCaseReport?.id],
  );

  useEffect(() => {
    if (selectedSafetyCaseReport?.id) {
      fetchSafetyCaseReportDiagram(selectedSafetyCaseReport);
    } else {
      setSafetyCaseReportNodes([]);
      setSafetyCaseReportLayout(undefined);
    }
  }, [selectedSafetyCaseReport?.id, fetchSafetyCaseReportDiagram]);

  const handleSelectReport = (report: SafetyCaseReportModel) => {
    setSelectedNode(null);
    setSelectedDepth(null);
    if (selectedSafetyCaseReport?.id === report.id) {
      fetchSafetyCaseReportDiagram(report);
    } else {
      setSelectedSafetyCaseReport(report);
    }
  };

  const topRootNode = useMemo(() => {
    if (!safetyCaseReportNodes.length) return null;
    const g0 = safetyCaseReportNodes.find(
      (n) => (n.code || "").trim().toUpperCase() === "G0",
    );
    if (g0) return g0 as unknown as SafetyCaseModel;
    const allIds = new Set(safetyCaseReportNodes.map((n) => n.id));
    const rootWithoutParent = safetyCaseReportNodes.find(
      (n) => n.parent_id == null || !allIds.has(n.parent_id),
    );
    return (rootWithoutParent || safetyCaseReportNodes[0]) as unknown as SafetyCaseModel;
  }, [safetyCaseReportNodes]);

  const activeRootNode = useMemo(() => {
    if (selectedNode) return selectedNode;
    if (selectedDepth !== null) return topRootNode;
    return null;
  }, [selectedNode, selectedDepth, topRootNode]);

  const maxTreeDepth = useMemo(() => {
    if (!safetyCaseReportNodes.length) return 3;
    const nodeMap = new Map(safetyCaseReportNodes.map((n) => [String(n.id), n]));
    const depthOf = (id: string, visited = new Set<string>()): number => {
      if (visited.has(id)) return 0;
      visited.add(id);
      const n = nodeMap.get(id);
      if (!n || n.parent_id == null || !nodeMap.has(String(n.parent_id))) return 0;
      return 1 + depthOf(String(n.parent_id), visited);
    };
    let maxD = 1;
    safetyCaseReportNodes.forEach((n) => {
      const d = depthOf(String(n.id));
      if (d > maxD) maxD = d;
    });
    return Math.max(maxD, 1);
  }, [safetyCaseReportNodes]);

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
    if (!safetyCaseReportId || !selectedSafetyCaseReport) return;

    if (status === "APPROVED" && !isReviewer) {
      setActionError("Only the assigned report reviewer can approve this report.");
      setTimeout(() => setActionError(null), 4000);
      return;
    }

    setIsUpdatingStatus(true);
    setActionError(null);
    try {
      if (status === "REJECTED") {
        const payload = {
          ...selectedSafetyCaseReport,
          status_code: "REJECTED",
          status_id: rejectedSafetyCaseReportStatus?.id,
        };
        const res = await updateSafetyCaseReport(
          safetyCaseReportId,
          payload as any,
        );
        if (res.error || !res.success) {
          setActionError(res.error || "Failed to reject report.");
          setTimeout(() => setActionError(null), 4000);
          return;
        }

        const updatedReport =
          res.safetyCaseReport ||
          ({ ...selectedSafetyCaseReport, ...payload } as SafetyCaseReportModel);
        setSelectedSafetyCaseReport(updatedReport);
        setSafetyCaseReports((prev) =>
          prev.map((r) => (r.id === safetyCaseReportId ? updatedReport : r)),
        );
        setSuccessMessage("Safety case report marked as rejected successfully.");
        setTimeout(() => setSuccessMessage(null), 3500);
        return;
      }

      // When approved, set nodes within the selected depth level to "VERIFIED"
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

        const parsedLayout = parseSavedLayout(
          safetyCaseReportLayout?.layout || safetyCaseReportLayout,
        );
        const rootForDepth = activeRootNode || topRootNode;
        const targetNodeIds = rootForDepth
          ? getNodesWithinDepth(
              rootForDepth.id,
              safetyCaseReportNodes,
              selectedDepth,
              parsedLayout?.edges,
            )
          : new Set(safetyCaseReportNodes.map((n) => n.id));

        const isTargetEligibleNode = (n: SafetyCaseReportNodeModel | SafetyCaseModel) => {
          if (!targetNodeIds.has(n.id)) return false;
          if ((n as any).is_defeated || (n as any).is_blocked) return false;
          return true;
        };

        const targetNodes = safetyCaseReportNodes.filter(isTargetEligibleNode);
        const successfulNodeIdSet = new Set<number>();

        if (targetNodes.length > 0) {
          const verifiedPayload: any = {
            status: verifiedStatus?.code || "VERIFIED",
            status_code: verifiedStatus?.code || "VERIFIED",
            is_verified: true,
            is_ready_for_verification: false,
            ready_for_verification: false,
            ...(verifiedStatus?.id ? { status_id: verifiedStatus.id } : {}),
          };

          await Promise.allSettled(
            targetNodes.map(async (n) => {
              try {
                const res = await updateSafetyCaseReportNode(n.id, verifiedPayload);
                if (!res?.error) {
                  successfulNodeIdSet.add(n.id);
                }
              } catch (err) {
                console.warn(`Failed to update report node ${n.id}:`, err);
              }
            }),
          );

          setSafetyCaseReportNodes((prev) =>
            prev.map((n) => (successfulNodeIdSet.has(n.id) ? { ...n, ...verifiedPayload } : n)),
          );

          setSelectedNode((prev) =>
            prev && successfulNodeIdSet.has(prev.id)
              ? ({ ...prev, ...verifiedPayload } as SafetyCaseModel)
              : prev,
          );
        }

        // Synchronize statements and statuses to project safety cases
        if (projectId && safetyCaseReportNodes.length > 0) {
          try {
            const projectSafetyCasesRes = await getSafetyCases(projectId);
            const projectSafetyCases = projectSafetyCasesRes?.safetyCases || [];

            if (projectSafetyCases.length > 0) {
              const safetyCaseUpdates = safetyCaseReportNodes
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

                  if (!matchedSafetyCase) return null;
                  const patch: Partial<SafetyCaseModel> & Record<string, any> = {};

                  if (
                    reportNode.statement !== undefined &&
                    reportNode.statement !== null &&
                    reportNode.statement !== matchedSafetyCase.statement
                  ) {
                    patch.statement = reportNode.statement;
                  }

                  if (successfulNodeIdSet.has(reportNode.id)) {
                    patch.status = verifiedStatus?.code || "VERIFIED";
                    patch.status_code = verifiedStatus?.code || "VERIFIED";
                    patch.is_verified = true;
                    patch.is_ready_for_verification = false;
                    if (verifiedStatus?.id) {
                      patch.status_id = verifiedStatus.id;
                    }
                  }

                  if (Object.keys(patch).length > 0) {
                    return updateSafetyCase(matchedSafetyCase.id, patch);
                  }
                  return null;
                })
                .filter(Boolean);

              if (safetyCaseUpdates.length > 0) {
                await Promise.allSettled(safetyCaseUpdates);
              }
            }
          } catch (syncErr) {
            console.warn("Failed to synchronize statements and statuses to safety cases:", syncErr);
          }
        }

        const isNodeVerified = (n: SafetyCaseReportNodeModel | SafetyCaseModel) => {
          if ((n as any).is_defeated || (n as any).is_blocked) return false;
          const rawStatus = (n as any).status;
          const statusObjCode =
            typeof rawStatus === "object" && rawStatus !== null
              ? (rawStatus.code || rawStatus.name || "")
              : "";
          const statusString = typeof rawStatus === "string" ? rawStatus : "";
          const statusUpper = `${n.status_code || ""} ${(n as any).status_name || ""} ${statusObjCode} ${statusString}`.trim().toUpperCase();

          return (
            Boolean((n as any).is_verified) ||
            Boolean((n as any).verified) ||
            statusUpper === "VERIFIED" ||
            (verifiedStatus?.id != null && n.status_id === verifiedStatus.id)
          );
        };

        const allNodesVerified =
          safetyCaseReportNodes.length > 0 &&
          safetyCaseReportNodes.every(
            (n) => successfulNodeIdSet.has(n.id) || isNodeVerified(n),
          );

        const unverifiedCount = safetyCaseReportNodes.filter(
          (n) => !successfulNodeIdSet.has(n.id) && !isNodeVerified(n),
        ).length;

        const depthText =
          selectedDepth !== null
            ? ` from root down to depth ${selectedDepth}`
            : " across all levels";

        if (allNodesVerified) {
          let approvedStatusId = approvedSafetyCaseReportStatus?.id;
          if (!approvedStatusId) {
            const match = safetyCaseReportStatuses.find(
              (s) => (s.code || "").toUpperCase() === "APPROVED",
            );
            approvedStatusId = match?.id;
          }
          const payload = {
            ...selectedSafetyCaseReport,
            status_code: "APPROVED",
            ...(approvedStatusId ? { status_id: approvedStatusId } : {}),
          };
          const res = await updateSafetyCaseReport(
            safetyCaseReportId,
            payload as any,
          );
          if (res.error || !res.success) {
            setActionError(res.error || "Failed to approve report.");
            setTimeout(() => setActionError(null), 4000);
            return;
          }

          const updatedReport =
            res.safetyCaseReport ||
            ({ ...selectedSafetyCaseReport, ...payload } as SafetyCaseReportModel);
          setSelectedSafetyCaseReport(updatedReport);
          setSafetyCaseReports((prev) =>
            prev.map((r) => (r.id === safetyCaseReportId ? updatedReport : r)),
          );
          setSuccessMessage(
            `Safety case report approved, node statements synchronized, and all ${safetyCaseReportNodes.length} node(s) verified successfully.`,
          );
        } else {
          if (targetNodes.length > 0) {
            setSuccessMessage(
              `Node statements synchronized and ${targetNodes.length} node(s)${depthText} marked as verified. Report status remains ${selectedSafetyCaseReport?.status_code || "SUBMITTED"} because ${unverifiedCount} node(s) are not yet verified.`,
            );
          } else {
            setActionError(
              `Cannot approve report: ${unverifiedCount} node(s) are not verified (e.g. blocked, defeated, or unverified). All nodes must be verified to approve this report.`,
            );
          }
        }
        setTimeout(() => {
          setSuccessMessage(null);
          setActionError(null);
        }, 4000);
      } else {
        setSuccessMessage(`Safety case report marked as ${String(status).toLowerCase()} successfully.`);
        setTimeout(() => setSuccessMessage(null), 3500);
      }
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
        setSafetyCaseReports((prev) => {
          const updated = prev.filter((r) => r.id !== reportId);
          const nextSelected = updated.length > 0 ? updated[0] : null;
          setSelectedSafetyCaseReport(nextSelected);
          if (!nextSelected) {
            setSafetyCaseReportNodes([]);
            setSafetyCaseReportLayout(undefined);
          }
          return updated;
        });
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
              <div className="flex items-center gap-1.5 bg-muted/50 rounded-md px-2.5 h-8 text-xs">
                <Layers className="size-3.5 text-primary shrink-0" />
                <span className="text-muted-foreground font-medium shrink-0">
                  Depth:
                </span>
                <select
                  value={selectedDepth === null ? "all" : selectedDepth}
                  onChange={(e) =>
                    setSelectedDepth(
                      e.target.value === "all" ? null : Number(e.target.value),
                    )
                  }
                  className="bg-transparent font-semibold text-foreground cursor-pointer focus:outline-hidden"
                  title="Select depth level of children to highlight from root node"
                >
                  <option value="all">All Levels</option>
                  <option value="0">Depth 0 (Root Only)</option>
                  {Array.from({ length: Math.max(maxTreeDepth, 3) }, (_, i) => i + 1).map((d) => (
                    <option key={d} value={d}>
                      Depth {d} ({d} Level{d > 1 ? "s" : ""})
                    </option>
                  ))}
                </select>
              </div>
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
                disabled={isUpdatingStatus || !isReviewer}
                title={
                  !isReviewer
                    ? "Only the assigned reviewer can approve this report"
                    : selectedDepth !== null
                      ? `Approve report and mark nodes up to depth ${selectedDepth} as verified`
                      : "Approve this safety case report and verify all eligible nodes"
                }
              >
                <CheckCircle2 className="size-3.5" />
                {selectedDepth !== null
                  ? `Approve (Depth ${selectedDepth})`
                  : "Approve"}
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
                {selectedDepth !== null && activeRootNode && (
                  <div className="absolute top-3 left-1/2 -translate-x-1/2 z-10 pointer-events-auto bg-background/90 backdrop-blur-xs border border-primary/30 text-foreground px-3 py-1 rounded-full shadow-md text-xs flex items-center gap-2">
                    <span className="flex items-center gap-1 text-primary font-medium">
                      <GitBranch className="size-3" />
                      <span>
                        Root: <strong>{activeRootNode.code ? `${activeRootNode.code}: ` : ""}{activeRootNode.name || `Node #${activeRootNode.id}`}</strong>
                      </span>
                    </span>
                    <span className="text-muted-foreground">•</span>
                    <span className="text-muted-foreground">
                      Depth: <strong>{selectedDepth === 0 ? "Root only" : `${selectedDepth} level${selectedDepth > 1 ? "s" : ""}`}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedDepth(null)}
                      className="ml-1 text-[11px] text-muted-foreground hover:text-foreground font-semibold cursor-pointer underline"
                    >
                      Reset
                    </button>
                  </div>
                )}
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
                    highlightDepth={selectedDepth}
                    selectedNodeId={activeRootNode?.id ?? null}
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
            safetyCaseReportId={selectedSafetyCaseReport?.id}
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
