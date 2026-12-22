"use client";

import { Edge, MarkerType } from "reactflow";
import { useEffect, useMemo, useRef, useState } from "react";
import { useUserSettingContext } from "@/src/components/context/user-setting-context";
import { SafetyCaseModel } from "@/src/types/safety-case-model";
import { SafetyCaseReportModel } from "@/src/types/safety-case-report-model";
import { SafetyCaseReportNodeModel } from "@/src/types/safety-case-report-node-model";
import { getSafetyCases, getSafetyCaseLevels } from "@/src/services/safety-case-service";
import { getGsnElements } from "@/src/services/gsn-service";
import {
  createSafetyCaseReport,
  updateSafetyCaseReport,
  getSafetyCaseReports,
} from "@/src/services/safety-case-report-service";
import {
  createSafetyCaseReportNode,
  createSafetyCaseReportNodesBulk,
  updateSafetyCaseReportNode,
  getSafetyCaseReportNodes,
  deleteSafetyCaseReportNode,
} from "@/src/services/safety-case-report-node-service";
import { createSafetyCaseReportLayout } from "@/src/services/safety-case-report-layout-service";
import { getUserByEmail } from "@/src/services/user-service";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { CheckCircle2 } from "lucide-react";
import { faFileLines, faXmark } from "@fortawesome/free-solid-svg-icons";
import { Input } from "@/src/components/ui/input";
import { Button } from "@/src/components/ui/button";
import {
  SafetyCaseDiagramControl,
  layoutSafetyCases,
  parseSavedLayout,
  SafetyCaseDiagramControlRef,
} from "@/src/app/controls/safety-case-diagram-control";
import { SafetyCaseLayoutModel } from "@/src/types/safety-case-layout-model";
import { getSafetyCaseLayoutByUserId } from "@/src/services/safety-case-layout-service";
import { SafetyCaseStatusModel } from "@/src/types/safety-case-status-model";
import { getSafetyCaseStatuses } from "@/src/services/safety-case-status-service";
import {
  getSafetyCaseReportStatusById,
  getSafetyCaseReportStatuses,
} from "@/src/services/safety-case-report-status-service";
import { SafetyCaseReportStatusModel } from "@/src/types/safety-case-report-status-model";
import { SafetyCaseLevelModel } from "@/src/types/safety-case-level-model";
import { GsnElementModel } from "@/src/types/gsn-element-model";

function getNextVersion(
  existingVersions: (string | undefined | null)[],
): string {
  const validVersions = existingVersions
    .filter((v): v is string => Boolean(v && typeof v === "string"))
    .map((v) => v.trim().replace(/^v/i, ""))
    .filter((v) => /^\d+(\.\d+)*$/.test(v));

  if (validVersions.length === 0) {
    return "0.0.1";
  }

  const parsedVersions = validVersions.map((v) => {
    const parts = v.split(".").map((num) => parseInt(num, 10) || 0);
    while (parts.length < 3) parts.push(0);
    return parts;
  });

  parsedVersions.sort((a, b) => {
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      const partA = a[i] ?? 0;
      const partB = b[i] ?? 0;
      if (partA !== partB) return partA - partB;
    }
    return 0;
  });

  const latest = parsedVersions[parsedVersions.length - 1];
  const nextParts = [...latest];
  nextParts[nextParts.length - 1] += 1;
  return nextParts.join(".");
}

function incrementVersion(
  currentVersion?: string | null,
  type: "patch" | "minor" | "major" = "patch",
): string {
  const cleaned = (currentVersion || "0.0.0").trim().replace(/^v/i, "");
  const parts = cleaned.split(".").map((num) => parseInt(num, 10) || 0);
  while (parts.length < 3) parts.push(0);

  if (type === "major") {
    return `${parts[0] + 1}.0.0`;
  }
  if (type === "minor") {
    return `${parts[0]}.${parts[1] + 1}.0`;
  }
  return `${parts[0]}.${parts[1]}.${parts[2] + 1}`;
}

function getSubtreeSafetyCases(
  rootNode: SafetyCaseModel,
  allNodes: SafetyCaseModel[],
  edges?: Edge[] | null,
): SafetyCaseModel[] {
  const childrenMap = new Map<string, Set<string>>();

  allNodes.forEach((sc) => {
    if (sc.parent_id !== null && sc.parent_id !== undefined) {
      const pId = String(sc.parent_id);
      const cId = String(sc.id);
      if (!childrenMap.has(pId)) childrenMap.set(pId, new Set());
      childrenMap.get(pId)!.add(cId);
    }
  });

  if (edges && Array.isArray(edges)) {
    edges.forEach((edge) => {
      const src = String(edge.source);
      const tgt = String(edge.target);
      if (!childrenMap.has(src)) childrenMap.set(src, new Set());
      childrenMap.get(src)!.add(tgt);
    });
  }

  const descendantIds = new Set<string>([String(rootNode.id)]);
  const queue = [String(rootNode.id)];

  while (queue.length > 0) {
    const curr = queue.shift()!;
    const children = childrenMap.get(curr);
    if (children) {
      children.forEach((childId) => {
        if (!descendantIds.has(childId)) {
          descendantIds.add(childId);
          queue.push(childId);
        }
      });
    }
  }

  return allNodes.filter((sc) => descendantIds.has(String(sc.id)));
}

export default function CreateSafetyCaseReportClientPage() {
  const { projectId, userSetting } = useUserSettingContext();
  const [safetyCases, setSafetyCases] = useState<SafetyCaseModel[]>([]);
  const [allReports, setAllReports] = useState<SafetyCaseReportModel[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [existingReport, setExistingReport] =
    useState<SafetyCaseReportModel | null>(null);
  const [selectedNode, setSelectedNode] = useState<SafetyCaseModel | null>(null);
  const [isCreateReportOpen, setIsCreateReportOpen] = useState(false);
  const [filterReadyOnly, setFilterReadyOnly] = useState<boolean>(true);
  const diagramRef = useRef<SafetyCaseDiagramControlRef>(null);
  const [safetyCaseStatuses, setSafetyCaseStatuses] = useState<
    SafetyCaseStatusModel[]
  >([]);
  const [safetyCaseReportStatuses, setSafetyCaseReportStatuses] = useState<
    SafetyCaseReportStatusModel[]
  >([]);
  const [submittedSafetyCaseReportStatus, setSubmittedSafetyCaseReportStatus] =
    useState<SafetyCaseReportStatusModel>();
  const [safetyCaseLayout, setSafetyCaseLayout] =
    useState<SafetyCaseLayoutModel>();
  const [safetyCaseLevels, setSafetyCaseLevels] = useState<SafetyCaseLevelModel[]>([]);
  const [gsnElements, setGsnElements] = useState<GsnElementModel[]>([]);

  // Form state
  const [reportTitle, setReportTitle] = useState("");
  const [reportVersion, setReportVersion] = useState("0.0.1");
  const [reviewerEmail, setReviewerEmail] = useState("");
  const [reviewerId, setReviewerId] = useState<number | null>(null);
  const [isSearchingReviewer, setIsSearchingReviewer] = useState(false);
  const [reviewerStatusMsg, setReviewerStatusMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [reportDescription, setReportDescription] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const selectedSubtreeNodes = useMemo(() => {
    if (!selectedNode) return [];
    return getSubtreeSafetyCases(
      selectedNode,
      safetyCases,
      diagramRef.current?.getCurrentLayout()?.edges,
    );
  }, [selectedNode, safetyCases]);

  useEffect(() => {
    let isMounted = true;

    if (!projectId) {
      setSafetyCases([]);
      setAllReports([]);
      setExistingReport(null);
      setSelectedNode(null);
      setReportTitle("");
      setReportVersion("0.0.1");
      setReviewerEmail("");
      setReportDescription("");
      setIsLoading(false);
      return;
    }

    async function fetchData() {
      setIsLoading(true);
      setError(null);
      try {
        const [
          safetyCasesRes,
          safetyCaseLayoutRes,
          safetyCaseStatusesRes,
          safetyCaseReportStatusesRes,
          safetyCaseReportsRes,
          safetyCaseLevelsRes,
          gsnElementsRes,
        ] = await Promise.all([
          getSafetyCases(projectId),
          getSafetyCaseLayoutByUserId(projectId, userSetting.user_id),
          getSafetyCaseStatuses().catch((err) => {
            console.warn("Failed to fetch safety case statuses:", err);
            return { safetyCaseStatuses: [] };
          }),
          getSafetyCaseReportStatuses().catch((err) => {
            console.warn("Failed to fetch safety case report statuses:", err);
            return { safetyCaseReportStatuses: [] };
          }),
          getSafetyCaseReports(projectId).catch((err) => {
            console.warn("Failed to fetch safety case reports:", err);
            return { safetyCaseReports: [] };
          }),
          getSafetyCaseLevels().catch((err) => {
            console.warn("Failed to fetch safety case levels:", err);
            return { safetyCaseLevels: [] };
          }),
          getGsnElements().catch((err) => {
            console.warn("Failed to fetch GSN elements:", err);
            return { gsnElements: [] };
          }),
        ]);

        if (isMounted) {
          if (safetyCasesRes.safetyCases) {
            setSafetyCases(safetyCasesRes.safetyCases);
          }
          if (safetyCaseLayoutRes.safetyCaseLayout) {
            setSafetyCaseLayout(safetyCaseLayoutRes.safetyCaseLayout);
          }
          if (safetyCaseLevelsRes?.safetyCaseLevels) {
            setSafetyCaseLevels(safetyCaseLevelsRes.safetyCaseLevels);
          }
          if (gsnElementsRes?.gsnElements) {
            setGsnElements(gsnElementsRes.gsnElements);
          }
          if (safetyCaseStatusesRes.safetyCaseStatuses) {
            setSafetyCaseStatuses(safetyCaseStatusesRes.safetyCaseStatuses);
          }
          if (safetyCaseReportStatusesRes.safetyCaseReportStatuses) {
            setSafetyCaseReportStatuses(
              safetyCaseReportStatusesRes.safetyCaseReportStatuses,
            );
            setSubmittedSafetyCaseReportStatus(
              safetyCaseReportStatusesRes.safetyCaseReportStatuses.find(
                (i) => i.code === "SUBMITTED",
              ),
            );
          }
          if (safetyCaseReportsRes?.safetyCaseReports) {
            setAllReports(safetyCaseReportsRes.safetyCaseReports);
            setReportVersion(
              getNextVersion(
                safetyCaseReportsRes.safetyCaseReports.map((r) => r.version),
              ),
            );
          }
        }
      } catch (err) {
        console.error("Failed to load safety cases and reports:", err);
        if (isMounted) {
          setError("Failed to load safety cases for the report diagram.");
        }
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

  const handleOpenCreateReport = () => {
    setExistingReport(null);
    setReportTitle(
      selectedNode
        ? `Safety Case Review - ${selectedNode.code ? `${selectedNode.code}: ` : ""}${selectedNode.name || "Report"}`
        : "",
    );
    const nextVer = getNextVersion(allReports.map((r) => r.version));
    setReportVersion(nextVer);
    setReviewerEmail("");
    setReviewerId(null);
    setReviewerStatusMsg(null);
    setReportDescription("");
    setFormError(null);
    setIsCreateReportOpen(true);
  };

  const handleClosePanel = () => {
    if (isSubmitting) return;
    setIsCreateReportOpen(false);
    setFormError(null);
    setReviewerStatusMsg(null);
    if (existingReport) {
      setReportTitle(existingReport.title || "");
      setReportVersion(existingReport.version || "0.0.1");
      setReviewerEmail(existingReport.reviewer_email || "");
      setReviewerId((existingReport as any).reviewer_id ?? null);
      setReportDescription(existingReport.description || "");
    } else {
      setReviewerId(null);
      setReportVersion(getNextVersion(allReports.map((r) => r.version)));
    }
  };

  const handleReviewerEmailKeyDown = async (
    e: React.KeyboardEvent<HTMLInputElement>,
  ) => {
    if (e.key !== "Enter") return;
    e.preventDefault();

    const email = reviewerEmail.trim();
    if (!email) {
      setReviewerId(null);
      setReviewerStatusMsg({
        type: "error",
        text: "Please enter a valid email address.",
      });
      return;
    }

    setIsSearchingReviewer(true);
    setReviewerStatusMsg(null);
    try {
      const res = await getUserByEmail(email);
      if (res.user?.id) {
        setReviewerId(res.user.id);
        const displayName = [res.user.first_name, res.user.last_name]
          .filter(Boolean)
          .join(" ");
        setReviewerStatusMsg({
          type: "success",
          text: `Found user: ${displayName || email} (ID: ${res.user.id})`,
        });
      } else {
        setReviewerId(null);
        setReviewerStatusMsg({
          type: "error",
          text: res.error || "No user found with this email.",
        });
      }
    } catch (err) {
      setReviewerId(null);
      setReviewerStatusMsg({
        type: "error",
        text: "Error searching for user.",
      });
    } finally {
      setIsSearchingReviewer(false);
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedNode) {
      setFormError("Please select a node from the diagram to create a report for its subtree.");
      return;
    }
    if (!reportTitle.trim()) {
      setFormError("Title is required.");
      return;
    }
    if (!reviewerEmail.trim()) {
      setFormError("Reviewer email is required.");
      return;
    }
    if (!projectId) {
      setFormError("Project ID is required.");
      return;
    }

    const currentEdges = diagramRef.current?.getCurrentLayout()?.edges;
    const targetSafetyCases = getSubtreeSafetyCases(
      selectedNode,
      safetyCases,
      currentEdges,
    );

    if (targetSafetyCases.length === 0) {
      setFormError("No elements found for the selected node subtree.");
      return;
    }

    setIsSubmitting(true);
    setFormError(null);

    let resolvedReviewerId = reviewerId;
    if (!resolvedReviewerId && reviewerEmail.trim()) {
      try {
        const userRes = await getUserByEmail(reviewerEmail.trim());
        if (userRes.user?.id) {
          resolvedReviewerId = userRes.user.id;
          setReviewerId(userRes.user.id);
        }
      } catch {
        // Continue with submission even if optional lookup fallback fails
      }
    }

    if (!submittedSafetyCaseReportStatus) return;

    const reportPayload = {
      title: reportTitle.trim(),
      version: reportVersion.trim() || "0.0.1",
      reviewer_email: reviewerEmail.trim(),
      reviewer_id: resolvedReviewerId ?? undefined,
      description: reportDescription.trim(),
      project_id: projectId,
      reporter_id: userSetting.user_id,
      status_id: submittedSafetyCaseReportStatus.id,
    };

    try {
      // 1. Check existing report: Update if exists, else Create
      let reportId: number;
      let isUpdate = false;
      let savedReport: SafetyCaseReportModel;
      const activeReportId = existingReport?.id;
      if (activeReportId) {
        isUpdate = true;
        const updateRes = await updateSafetyCaseReport(
          activeReportId,
          reportPayload,
        );
        if (!updateRes.success || !updateRes.safetyCaseReport) {
          setFormError(
            updateRes.error || "Failed to update safety case report.",
          );
          setIsSubmitting(false);
          return;
        }
        reportId = updateRes.safetyCaseReport.id;
        savedReport = updateRes.safetyCaseReport;
        setExistingReport(updateRes.safetyCaseReport);
      } else {
        const createRes = await createSafetyCaseReport(reportPayload);
        if (!createRes.success || !createRes.safetyCaseReport) {
          setFormError(
            createRes.error || "Failed to create safety case report.",
          );
          setIsSubmitting(false);
          return;
        }
        reportId = createRes.safetyCaseReport.id;
        savedReport = createRes.safetyCaseReport;
        setExistingReport(createRes.safetyCaseReport);
      }

      // 2. Map safety case hierarchy to safety case report node hierarchy
      const existingNodesRes = await getSafetyCaseReportNodes(
        reportId,
        projectId,
      ).catch(() => null);
      const existingReportNodes = existingNodesRes?.safetyCaseReportNodes || [];

      // Match existing report nodes to current safety cases
      const matchedExistingMap = new Map<string, SafetyCaseReportNodeModel>();
      const usedExistingIds = new Set<number>();

      targetSafetyCases.forEach((sc) => {
        const match = existingReportNodes.find(
          (rn) =>
            !usedExistingIds.has(rn.id) &&
            (String((rn as any).safety_case_id) === String(sc.id) ||
              (rn.code &&
                sc.code &&
                rn.code.trim().toUpperCase() ===
                  sc.code.trim().toUpperCase()) ||
              String(rn.id) === String(sc.id)),
        );
        if (match) {
          matchedExistingMap.set(String(sc.id), match);
          usedExistingIds.add(match.id);
        }
      });

      // Delete report nodes whose safety cases no longer exist (clear parent_id first to prevent FK errors)
      const nodesToDelete = existingReportNodes.filter(
        (rn) => !usedExistingIds.has(rn.id),
      );
      if (nodesToDelete.length > 0) {
        try {
          await Promise.allSettled(
            nodesToDelete.map((n) =>
              updateSafetyCaseReportNode(n.id, { parent_id: null } as any),
            ),
          );
          await Promise.allSettled(
            nodesToDelete.map((n) => deleteSafetyCaseReportNode(n.id)),
          );
        } catch (cleanErr) {
          console.warn("Failed to delete removed report nodes:", cleanErr);
        }
      }

      // Build topological depth map to process parents before children
      const scMap = new Map<string, SafetyCaseModel>(
        targetSafetyCases.map((sc) => [String(sc.id), sc]),
      );
      const getNodeDepth = (
        sc: SafetyCaseModel,
        visited = new Set<string>(),
      ): number => {
        const scKey = String(sc.id);
        if (
          visited.has(scKey) ||
          sc.parent_id == null ||
          !scMap.has(String(sc.parent_id))
        ) {
          return 0;
        }
        visited.add(scKey);
        const parent = scMap.get(String(sc.parent_id));
        return parent ? 1 + getNodeDepth(parent, visited) : 0;
      };

      const depthBuckets = new Map<number, SafetyCaseModel[]>();
      let maxDepth = 0;
      targetSafetyCases.forEach((sc) => {
        const depth = getNodeDepth(sc);
        if (depth > maxDepth) maxDepth = depth;
        if (!depthBuckets.has(depth)) {
          depthBuckets.set(depth, []);
        }
        depthBuckets.get(depth)!.push(sc);
      });

      // Map safetyCase.id (and code) -> safetyCaseReportNode.id
      const scIdToReportNodeId = new Map<string, number>();
      const scCodeToReportNodeId = new Map<string, number>();
      matchedExistingMap.forEach((rn, scId) => {
        scIdToReportNodeId.set(String(scId), rn.id);
        if (rn.code) {
          scCodeToReportNodeId.set(rn.code.trim().toUpperCase(), rn.id);
        }
      });

      // Synchronize nodes level-by-level so parent_id is always resolved
      if (targetSafetyCases.length > 0) {
        for (let depth = 0; depth <= maxDepth; depth++) {
          const nodesAtDepth = depthBuckets.get(depth) || [];
          if (nodesAtDepth.length === 0) continue;

          const toCreate: { sc: SafetyCaseModel; payload: any }[] = [];
          const toUpdate: { existingId: number; sc: SafetyCaseModel; payload: any }[] = [];

          nodesAtDepth.forEach((sc) => {
            const existing = matchedExistingMap.get(String(sc.id));
            const mappedParentId =
              sc.parent_id != null
                ? (scIdToReportNodeId.get(String(sc.parent_id)) ?? null)
                : null;

            const nodePayload: any = {
              safety_case_report_id: reportId,
              project_id: projectId,
              code: sc.code,
              name: sc.name,
              statement: sc.statement,
              version: reportPayload.version,
              type_id: sc.type_id,
              level_id: sc.level_id,
              status_id: sc.status_id,
              parent_id: mappedParentId,
              owner_id: sc.owner_id,
              safety_case_id: sc.id,
            };

            if (existing?.id) {
              toUpdate.push({ existingId: existing.id, sc, payload: nodePayload });
            } else {
              toCreate.push({ sc, payload: nodePayload });
            }
          });

          // Handle updates
          if (toUpdate.length > 0) {
            await Promise.allSettled(
              toUpdate.map(async ({ existingId, sc, payload }) => {
                await updateSafetyCaseReportNode(existingId, payload);
                scIdToReportNodeId.set(String(sc.id), existingId);
                if (sc.code) scCodeToReportNodeId.set(sc.code.trim().toUpperCase(), existingId);
              }),
            );
          }

          // Handle creations (try bulk first, fallback to individual)
          if (toCreate.length > 0) {
            let createdList: SafetyCaseReportNodeModel[] = [];
            try {
              const bulkRes = await createSafetyCaseReportNodesBulk(toCreate.map((item) => item.payload));
              if (bulkRes.success && Array.isArray(bulkRes.safetyCaseReportNodes) && bulkRes.safetyCaseReportNodes.length > 0) {
                createdList = bulkRes.safetyCaseReportNodes;
              }
            } catch (bulkErr) {
              console.warn("Bulk node creation fallback to individual at depth", depth, bulkErr);
            }

            if (createdList.length === 0) {
              const settled = await Promise.allSettled(
                toCreate.map(({ payload }) => createSafetyCaseReportNode(payload)),
              );
              createdList = settled
                .filter((r): r is PromiseFulfilledResult<{ success: boolean; safetyCaseReportNode?: SafetyCaseReportNodeModel }> =>
                  r.status === "fulfilled" && Boolean(r.value?.success && r.value?.safetyCaseReportNode))
                .map((r) => r.value.safetyCaseReportNode!)
                .filter(Boolean);
            }

            createdList.forEach((createdNode, index) => {
              if (!createdNode?.id) return;
              const sc = toCreate[index]?.sc;
              if (sc) {
                scIdToReportNodeId.set(String(sc.id), createdNode.id);
                if (sc.code) scCodeToReportNodeId.set(sc.code.trim().toUpperCase(), createdNode.id);
              }
              if (createdNode.safety_case_id != null) {
                scIdToReportNodeId.set(String(createdNode.safety_case_id), createdNode.id);
              }
            });
          }
        }
      }

      // 3. Save current diagram layout to safety case report layout
      try {
        const reportLayoutName = `safety_case_report_layout_${reportId}`;

        // Get live layout positions and edges from diagram, saved project layout, or auto-layout
        const currentDiagramLayout = diagramRef.current?.getCurrentLayout();
        const parsedSavedLayout = parseSavedLayout(safetyCaseLayout?.layout);
        const autoLayout = layoutSafetyCases(
          targetSafetyCases,
          safetyCaseLevels,
          gsnElements,
          parsedSavedLayout?.positions,
          parsedSavedLayout?.edges,
        );

        const rawPositions: Record<string, { x: number; y: number }> =
          currentDiagramLayout?.positions &&
          Object.keys(currentDiagramLayout.positions).length > 0
            ? currentDiagramLayout.positions
            : parsedSavedLayout?.positions &&
              Object.keys(parsedSavedLayout.positions).length > 0
            ? parsedSavedLayout.positions
            : autoLayout.flowNodes.reduce<
                Record<string, { x: number; y: number }>
              >((acc, fn) => {
                acc[fn.id] = fn.position;
                return acc;
              }, {});

        const rawEdges: any[] =
          currentDiagramLayout?.edges && currentDiagramLayout.edges.length > 0
            ? currentDiagramLayout.edges
            : autoLayout.flowEdges;

        // Build code-to-reportNodeId mapping for code-based edge references
        const scCodeToReportNodeId = new Map<string, number>();
        targetSafetyCases.forEach((sc) => {
          const rnId = scIdToReportNodeId.get(sc.id.toString());
          if (rnId && sc.code) {
            scCodeToReportNodeId.set(sc.code.trim().toUpperCase(), rnId);
          }
        });

        const resolveToReportNodeId = (
          identifier: string | number,
        ): number | undefined => {
          const str = String(identifier).trim();
          const num = Number(str);
          if (!isNaN(num) && scIdToReportNodeId.has(num.toString())) {
            return scIdToReportNodeId.get(num.toString());
          }
          const upper = str.toUpperCase();
          if (scCodeToReportNodeId.has(upper)) {
            return scCodeToReportNodeId.get(upper);
          }
          if (
            !isNaN(num) &&
            Array.from(scIdToReportNodeId.values()).includes(num)
          ) {
            return num;
          }
          return undefined;
        };

        // Map positions to report node IDs (with fallback keys for safety case ID and code)
        const mappedPositions: Record<string, { x: number; y: number }> = {};
        targetSafetyCases.forEach((sc) => {
          const reportNodeId = scIdToReportNodeId.get(sc.id.toString());
          const pos =
            rawPositions[String(sc.id)] ||
            (sc.code ? rawPositions[sc.code] : undefined) ||
            (sc.code ? rawPositions[sc.code.toUpperCase()] : undefined) ||
            (sc.code ? rawPositions[sc.code.toLowerCase()] : undefined) ||
            (reportNodeId ? rawPositions[String(reportNodeId)] : undefined);

          if (pos) {
            if (reportNodeId) {
              mappedPositions[String(reportNodeId)] = pos;
            }
            mappedPositions[String(sc.id)] = pos;
            if (sc.code) {
              mappedPositions[sc.code] = pos;
              mappedPositions[sc.code.trim().toUpperCase()] = pos;
            }
          }
        });

        const flowNodeMap = new Map(autoLayout.flowNodes.map((fn) => [fn.id, fn]));

        const serializedNodes = targetSafetyCases.map((sc) => {
          const reportNodeId = scIdToReportNodeId.get(String(sc.id));
          const nodeId = reportNodeId ? String(reportNodeId) : String(sc.id);
          const pos =
            mappedPositions[nodeId] ||
            mappedPositions[String(sc.id)] ||
            (sc.code ? mappedPositions[sc.code] : undefined) ||
            { x: 0, y: 0 };
          const flowNode = flowNodeMap.get(String(sc.id));

          return {
            id: nodeId,
            type: flowNode?.type || "gsnNode",
            position: pos,
            data: flowNode?.data || {
              id: sc.code || String(sc.id),
              title: sc.name,
              description: sc.statement || "",
              status: sc.status_code,
            },
            width: flowNode?.width,
            height: flowNode?.height,
          };
        });

        // Translate edges to use report node IDs as source and target
        const mappedEdges = rawEdges
          .map((edge) => {
            const sourceReportNodeId = resolveToReportNodeId(edge.source);
            const targetReportNodeId = resolveToReportNodeId(edge.target);

            if (!sourceReportNodeId || !targetReportNodeId) {
              return null;
            }

            const newSource = String(sourceReportNodeId);
            const newTarget = String(targetReportNodeId);

            const isContext = Boolean(edge.data?.isContext);
            const isDefeated = Boolean(edge.data?.isDefeated);
            const connectorType = (edge.data?.connectorType as string) || "bezier";

            const sourcePos = mappedPositions[newSource] || mappedPositions[String(edge.source)];
            const targetPos = mappedPositions[newTarget] || mappedPositions[String(edge.target)];

            let sourceHandle = edge.sourceHandle;
            let targetHandle = edge.targetHandle;
            if (!sourceHandle || !targetHandle) {
              if (isContext) {
                if (sourcePos && targetPos && targetPos.x < sourcePos.x) {
                  sourceHandle = sourceHandle || "source-left";
                  targetHandle = targetHandle || "target-right";
                } else {
                  sourceHandle = sourceHandle || "source-right";
                  targetHandle = targetHandle || "target-left";
                }
              } else {
                sourceHandle = sourceHandle || "source-bottom";
                targetHandle = targetHandle || "target-top";
              }
            }

            const { opacity, filter, ...cleanedStyle } = (edge.style || {}) as any;
            const defaultStyle = {
              stroke: isDefeated ? "#ef4444" : isContext ? "#94a3b8" : "#0284c7",
              strokeWidth: isDefeated ? 2.5 : 2,
              strokeDasharray: isDefeated ? "4 3" : isContext ? "5 5" : undefined,
            };

            const defaultMarkerEnd = isDefeated
              ? { type: MarkerType.ArrowClosed, color: "#ef4444", width: 14, height: 14 }
              : isContext
                ? { type: MarkerType.Arrow, color: "#94a3b8", width: 14, height: 14 }
                : { type: MarkerType.ArrowClosed, color: "#0284c7", width: 16, height: 16 };

            return {
              ...edge,
              id: `e-${newSource}-${newTarget}`,
              source: newSource,
              target: newTarget,
              sourceHandle: sourceHandle || undefined,
              targetHandle: targetHandle || undefined,
              type: edge.type || "gsnEdge",
              style: Object.keys(cleanedStyle).length > 0 ? cleanedStyle : defaultStyle,
              markerEnd: edge.markerEnd || defaultMarkerEnd,
              data: {
                ...edge.data,
                isContext,
                isDefeated,
                isChoice: Boolean(edge.data?.isChoice),
                choiceLabel: edge.data?.choiceLabel,
                isOptional: Boolean(edge.data?.isOptional),
                multiplicity: edge.data?.multiplicity,
                connectorType,
              },
            };
          })
          .filter((edge): edge is NonNullable<typeof edge> => Boolean(edge && edge.source && edge.target));

        const finalEdges =
          mappedEdges.length > 0
            ? mappedEdges
            : targetSafetyCases
                .map((sc) => {
                  const childRelId = scIdToReportNodeId.get(String(sc.id));
                  if (sc.parent_id == null) return null;
                  const parentRelId = scIdToReportNodeId.get(String(sc.parent_id));
                  if (!childRelId || !parentRelId) return null;
                  return {
                    id: `e-${parentRelId}-${childRelId}`,
                    source: String(parentRelId),
                    target: String(childRelId),
                    type: "gsnEdge",
                    style: { stroke: "#0284c7", strokeWidth: 2 },
                    markerEnd: { type: MarkerType.ArrowClosed, color: "#0284c7", width: 16, height: 16 },
                  };
                })
                .filter(Boolean);

        const mappedLayout = {
          ...mappedPositions,
          positions: mappedPositions,
          nodes: mappedPositions,
          serializedNodes,
          edges: finalEdges,
          connectors: finalEdges,
        };

        const layoutPayload = {
          name: reportLayoutName,
          layout: mappedLayout,
          project_id: projectId,
          safety_case_report_id: reportId,
        };

        await createSafetyCaseReportLayout(layoutPayload as any);
      } catch (layoutErr) {
        console.warn(
          "Failed to save layout for safety case report:",
          layoutErr,
        );
      }

      setIsCreateReportOpen(false);
      const updatedReports = isUpdate
        ? allReports.map((r) =>
            r.id === reportId ? savedReport : r,
          )
        : [...allReports, savedReport];
      setAllReports(updatedReports);
      setReportVersion(getNextVersion(updatedReports.map((r) => r.version)));
      setSuccessMessage(
        isUpdate
          ? "Safety case review report updated successfully!"
          : "Safety case review report created successfully!",
      );
      setTimeout(() => setSuccessMessage(null), 4000);
    } catch (err) {
      console.error("Error creating safety case review report:", err);
      setFormError(
        err instanceof Error
          ? err.message
          : "An unexpected error occurred while creating report.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col w-full h-[calc(100vh-5rem)] p-4 gap-3">
      {successMessage && (
        <div className="p-3 text-xs font-semibold text-emerald-800 bg-emerald-100 border border-emerald-300 rounded-md shadow-xs">
          {successMessage}
        </div>
      )}
      <div className="flex items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold tracking-tight">
            Create Safety Case Review Report
          </h1>
          <p className="text-sm text-muted-foreground">
            Review the safety case argument structure below to prepare your
            review report.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant={filterReadyOnly ? "default" : "outline"}
            size="sm"
            onClick={() => setFilterReadyOnly((prev) => !prev)}
            className="h-9 text-xs gap-1.5"
            title={
              filterReadyOnly
                ? "Filtering active: Highlighting only Ready for Verification nodes"
                : "Show all nodes without ready-only highlight"
            }
          >
            <CheckCircle2 className="size-3.5" />
            {filterReadyOnly ? "Ready Only" : "All Nodes"}
          </Button>
          <Button
            onClick={handleOpenCreateReport}
            disabled={isLoading || !projectId}
          >
            Create Review Report
          </Button>
        </div>
      </div>

      <div className="relative w-full flex-1 border rounded-lg overflow-hidden bg-background shadow-xs flex">
        <div className="flex-1 h-full min-w-0 relative">
          {isLoading ? (
            <div className="flex h-full w-full items-center justify-center text-sm text-muted-foreground">
              Loading safety case diagram...
            </div>
          ) : error ? (
            <div className="flex h-full w-full items-center justify-center text-sm text-destructive">
              {error}
            </div>
          ) : !projectId ? (
            <div className="flex h-full w-full items-center justify-center text-sm text-muted-foreground">
              Please select a project to view the safety case diagram.
            </div>
          ) : (
            <SafetyCaseDiagramControl
              ref={diagramRef}
              safetyCases={safetyCases}
              levels={safetyCaseLevels}
              elements={gsnElements}
              statuses={safetyCaseStatuses}
              layout={safetyCaseLayout}
              filterReadyOnly={filterReadyOnly}
              onNodeClick={(sc) =>
                setSelectedNode((prev) => (prev?.id === sc.id ? null : sc))
              }
              onPaneClick={() => setSelectedNode(null)}
            />
          )}
        </div>

        {isCreateReportOpen && (
          <div className="w-[360px] md:w-[400px] h-full border-l bg-card flex flex-col z-20 shrink-0 shadow-lg">
            <div className="flex items-center justify-between px-4 py-2.5 border-b bg-muted/40 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <FontAwesomeIcon
                  icon={faFileLines}
                  className="h-3.5 w-3.5 text-primary shrink-0"
                />
                <h3 className="font-semibold text-xs truncate">
                  {existingReport
                    ? "Update Review Report"
                    : "Create Review Report"}
                </h3>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  handleClosePanel();
                }}
                title="Close panel"
              >
                <FontAwesomeIcon icon={faXmark} className="h-3.5 w-3.5" />
              </Button>
            </div>

            <form
              onSubmit={handleSubmitReport}
              className="flex-1 flex flex-col justify-between overflow-hidden"
            >
              <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-0 text-xs">
                {formError && (
                  <div className="p-2 text-xs font-semibold text-destructive bg-destructive/10 rounded">
                    {formError}
                  </div>
                )}

                {selectedNode ? (
                  <div className="p-2 rounded bg-primary/10 border border-primary/20 text-xs text-primary font-medium flex items-center justify-between">
                    <span className="truncate">
                      Root: <strong>{selectedNode.code ? `${selectedNode.code}: ` : ""}{selectedNode.name}</strong>
                    </span>
                    <span className="text-[10px] text-muted-foreground shrink-0 ml-2">
                      ({selectedSubtreeNodes.length} node{selectedSubtreeNodes.length !== 1 ? "s" : ""})
                    </span>
                  </div>
                ) : (
                  <div className="p-2 rounded bg-amber-500/10 border border-amber-500/20 text-xs text-amber-600 dark:text-amber-400">
                    Please select a node from the diagram to include it and all its children in this report.
                  </div>
                )}

                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">
                    Title <span className="text-destructive">*</span>
                  </label>
                  <Input
                    value={reportTitle}
                    onChange={(e) => setReportTitle(e.target.value)}
                    placeholder="e.g. Safety Case Review Report"
                    className="h-[34px] text-xs"
                    disabled={isSubmitting}
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">
                      Version
                    </label>
                    {/* <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setReportVersion((v) => incrementVersion(v, "patch"))
                        }
                        className="text-[9px] font-mono px-1 py-0.5 rounded border bg-muted/40 hover:bg-muted text-muted-foreground hover:text-foreground cursor-pointer"
                        title="Increment Patch (+0.0.1)"
                      >
                        +0.0.1
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setReportVersion((v) => incrementVersion(v, "minor"))
                        }
                        className="text-[9px] font-mono px-1 py-0.5 rounded border bg-muted/40 hover:bg-muted text-muted-foreground hover:text-foreground cursor-pointer"
                        title="Increment Minor (+0.1.0)"
                      >
                        +0.1.0
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setReportVersion((v) => incrementVersion(v, "major"))
                        }
                        className="text-[9px] font-mono px-1 py-0.5 rounded border bg-muted/40 hover:bg-muted text-muted-foreground hover:text-foreground cursor-pointer"
                        title="Increment Major (+1.0.0)"
                      >
                        +1.0.0
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setReportVersion(
                            getNextVersion(allReports.map((r) => r.version)),
                          )
                        }
                        className="text-[9px] font-sans px-1.5 py-0.5 rounded border bg-primary/10 hover:bg-primary/20 text-primary font-semibold cursor-pointer"
                        title="Reset to Next Auto Version"
                      >
                        Auto
                      </button>
                    </div> */}
                  </div>
                  <Input
                    value={reportVersion}
                    onChange={(e) => setReportVersion(e.target.value)}
                    placeholder="e.g. 0.0.1"
                    className="h-[34px] text-xs font-mono"
                    disabled={isSubmitting}
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center justify-between">
                    <span>
                      Reviewer Email <span className="text-destructive">*</span>
                    </span>
                    <span className="text-[9px] font-normal lowercase text-muted-foreground">
                      (press Enter to search)
                    </span>
                  </label>
                  <Input
                    type="email"
                    value={reviewerEmail}
                    onChange={(e) => {
                      setReviewerEmail(e.target.value);
                      if (reviewerStatusMsg) setReviewerStatusMsg(null);
                    }}
                    onKeyDown={handleReviewerEmailKeyDown}
                    placeholder="reviewer@example.com"
                    className="h-[34px] text-xs"
                    disabled={isSubmitting || isSearchingReviewer}
                  />
                  {isSearchingReviewer && (
                    <p className="text-[10px] text-muted-foreground">
                      Searching user by email...
                    </p>
                  )}
                  {reviewerStatusMsg && (
                    <p
                      className={`text-[10px] ${
                        reviewerStatusMsg.type === "success"
                          ? "text-emerald-600 dark:text-emerald-400 font-medium"
                          : "text-destructive"
                      }`}
                    >
                      {reviewerStatusMsg.text}
                    </p>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">
                    Description
                  </label>
                  <textarea
                    value={reportDescription}
                    onChange={(e) => setReportDescription(e.target.value)}
                    placeholder="Enter review report description..."
                    rows={4}
                    className="flex w-full rounded-md border border-input bg-background p-2.5 text-xs ring-offset-background placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 leading-relaxed resize-none"
                    disabled={isSubmitting}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 p-3 border-t bg-muted/20 shrink-0">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleClosePanel}
                  disabled={isSubmitting}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={isSubmitting}>
                  {isSubmitting
                    ? existingReport
                      ? "Updating..."
                      : "Creating..."
                    : existingReport
                      ? "Update"
                      : "Submit"}
                </Button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
