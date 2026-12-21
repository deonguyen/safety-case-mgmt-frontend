"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { MarkerType } from "reactflow";
import { useUserSettingContext } from "@/src/components/context/user-setting-context";
import { SafetyCaseModel } from "@/src/types/safety-case-model";
import { SafetyCaseReportModel } from "@/src/types/safety-case-report-model";
import {
  getSafetyCaseReports,
  getSafetyCaseReportById,
  updateSafetyCaseReport,
  getSafetyCaseReportsByStatusId,
} from "@/src/services/safety-case-report-service";
import {
  getSafetyCaseReportNodes,
} from "@/src/services/safety-case-report-node-service";
import {
  createSafetyCaseRelease,
  getSafetyCaseReleases,
} from "@/src/services/safety-case-release-service";
import { getSafetyCaseLevels } from "@/src/services/safety-case-service";
import { getGsnElements } from "@/src/services/gsn-service";
import { SafetyCaseReleaseModel } from "@/src/types/safety-case-release-model";
import {
  createSafetyCaseReleaseNodesBulk,
  createSafetyCaseReleaseNode,
  updateSafetyCaseReleaseNode,
} from "@/src/services/safety-case-release-node-service";
import {
  getSafetyCaseReportLayoutBySafetyCaseReportId,
} from "@/src/services/safety-case-report-layout-service";
import { createSafetyCaseReleaseLayout } from "@/src/services/safety-case-release-layout-service";
import { Button } from "@/src/components/ui/button";
import {
  FileText,
  RefreshCw,
  User,
  UserCheck,
  AlertCircle,
  PanelRightClose,
  PanelRightOpen,
  CheckCircle2,
  Package,
  Calendar,
  ShieldCheck,
} from "lucide-react";
import {
  SafetyCaseDiagramControl,
  layoutSafetyCases,
  parseSavedLayout,
  SafetyCaseDiagramControlRef,
} from "@/src/app/controls/safety-case-diagram-control";
import { SafetyCaseReportStatusModel } from "@/src/types/safety-case-report-status-model";
import { getSafetyCaseReportStatuses } from "@/src/services/safety-case-report-status-service";
import { SafetyCaseReportLayoutModel } from "@/src/types/safety-case-report-layout-model";
import { SafetyCaseReportNodeModel } from "@/src/types/safety-case-report-node-model";
import { SafetyCaseReleaseLayoutModel } from "@/src/types/safety-case-release-layout-model";
import { SafetyCaseReleaseNodeModel } from "@/src/types/safety-case-release-node-model";
import { SafetyCaseLevelModel } from "@/src/types/safety-case-level-model";
import { GsnElementModel } from "@/src/types/gsn-element-model";

export default function CreateSafetyCaseReleaseClientPage() {
  const { projectId, userId } = useUserSettingContext();
  const diagramRef = useRef<SafetyCaseDiagramControlRef>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(true);
  const [isLoadingDiagram, setIsLoadingDiagram] = useState<boolean>(false);
  const [diagramError, setDiagramError] = useState<string | null>(null);
  const [isCreatingRelease, setIsCreatingRelease] = useState<boolean>(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [safetyCaseReportStatuses, setSafetyCaseReportStatuses] = useState<
    SafetyCaseReportStatusModel[]
  >([]);
  const [approvedSafetyCaseReportStatus, setApprovedSafetyCaseReportStatus] =
    useState<SafetyCaseReportStatusModel>();
  const [releasedSafetyCaseReportStatus, setReleasedSafetyCaseReportStatus] =
    useState<SafetyCaseReportStatusModel>();

  const [safetyCaseReports, setSafetyCaseReports] = useState<SafetyCaseReportModel[]>([]);
  const [selectedSafetyCaseReports, setSelectedSafetyCaseReports] = useState<SafetyCaseReportModel[]>([]);
  const [safetyCaseReportNodes, setSafetyCaseReportNodes] = useState<SafetyCaseReportNodeModel[]>([]);
  const [safetyCaseReportLayout, setSafetyCaseReportLayout] = useState<SafetyCaseReportLayoutModel>();
  const [safetyCaseLevels, setSafetyCaseLevels] = useState<SafetyCaseLevelModel[]>([]);
  const [gsnElements, setGsnElements] = useState<GsnElementModel[]>([]);

  const fetchReportsDiagram = useCallback(
    async (reportsToLoad: SafetyCaseReportModel[]) => {
      if (!reportsToLoad.length || !projectId) {
        setSafetyCaseReportNodes([]);
        setSafetyCaseReportLayout(undefined);
        setIsLoadingDiagram(false);
        return;
      }

      setIsLoadingDiagram(true);
      setDiagramError(null);

      try {
        const results = await Promise.all(
          reportsToLoad.map(async (rep) => {
            const [resNodes, resLayout] = await Promise.all([
              getSafetyCaseReportNodes(rep.id, projectId).catch(() => null),
              getSafetyCaseReportLayoutBySafetyCaseReportId(
                rep.id,
                projectId,
              ).catch(() => null),
            ]);
            return {
              rep,
              nodes: resNodes?.safetyCaseReportNodes || [],
              layout: resLayout?.safetyCaseReportLayout || null,
            };
          }),
        );

        // Collect all raw nodes to resolve cross-report parent_id references
        const rawNodeById = new Map<string, SafetyCaseReportNodeModel>();
        results.forEach(({ nodes }) => {
          nodes.forEach((n) => {
            rawNodeById.set(String(n.id), n);
          });
        });

        const getCanonicalKey = (node: SafetyCaseReportNodeModel) =>
          node.safety_case_id != null
            ? `sc-${node.safety_case_id}`
            : node.code
              ? `code-${node.code.trim().toUpperCase()}`
              : `rn-${node.id}`;

        const canonicalByKey = new Map<string, SafetyCaseReportNodeModel>();
        const combinedNodes: SafetyCaseReportNodeModel[] = [];

        results.forEach(({ rep, nodes }) => {
          nodes.forEach((node) => {
            const key = getCanonicalKey(node);
            if (!canonicalByKey.has(key)) {
              const clone = {
                ...node,
                safety_case_report_id: node.safety_case_report_id || rep?.id,
              };
              canonicalByKey.set(key, clone);
              combinedNodes.push(clone);
            }
          });
        });

        // Remap parent_id for each node in combinedNodes to point to deduplicated canonical parent IDs
        combinedNodes.forEach((node) => {
          if (node.parent_id != null) {
            const rawParent = rawNodeById.get(String(node.parent_id));
            if (rawParent) {
              const canonicalParent = canonicalByKey.get(getCanonicalKey(rawParent));
              if (canonicalParent && String(canonicalParent.id) !== String(node.id)) {
                node.parent_id = canonicalParent.id;
              }
            } else {
              const parentByKey =
                canonicalByKey.get(`sc-${node.parent_id}`) ||
                canonicalByKey.get(`code-${String(node.parent_id).trim().toUpperCase()}`);
              if (parentByKey && String(parentByKey.id) !== String(node.id)) {
                node.parent_id = parentByKey.id;
              }
            }
          }
        });

        setSafetyCaseReportNodes(combinedNodes);

        // Combine layout positions and edges from selected reports
        const combinedPositions: Record<string, { x: number; y: number }> = {};
        const combinedEdges: any[] = [];
        const seenEdgeKeys = new Set<string>();
        results.forEach(({ layout }) => {
          if (layout) {
            const rawLayout = (layout as any).layout || layout;
            const parsed = parseSavedLayout(rawLayout);
            if (parsed.positions) {
              Object.assign(combinedPositions, parsed.positions);
            }
            if (parsed.edges && Array.isArray(parsed.edges)) {
              parsed.edges.forEach((edge: any) => {
                const edgeKey = `${edge.source}->${edge.target}`;
                if (!seenEdgeKeys.has(edgeKey)) {
                  seenEdgeKeys.add(edgeKey);
                  combinedEdges.push(edge);
                }
              });
            }
          }
        });

        if (Object.keys(combinedPositions).length > 0 || combinedEdges.length > 0) {
          setSafetyCaseReportLayout({
            layout: {
              positions: combinedPositions,
              edges: combinedEdges,
            },
          } as any);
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
    [projectId],
  );

  useEffect(() => {
    let isMounted = true;

    async function fetchMetadata() {
      try {
        const [levelsRes, elementsRes] = await Promise.all([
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
          if (levelsRes?.safetyCaseLevels) {
            setSafetyCaseLevels(levelsRes.safetyCaseLevels);
          }
          if (elementsRes?.gsnElements) {
            setGsnElements(elementsRes.gsnElements);
          }
        }
      } catch (err) {
        console.warn("Failed to load metadata for release diagram:", err);
      }
    }

    fetchMetadata();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    async function fetchData() {
      if (!projectId) {
        return;
      }

      if (!approvedSafetyCaseReportStatus?.id) {
        return;
      }

      try {
        const safetyCaseReportsRes = await getSafetyCaseReportsByStatusId(
          approvedSafetyCaseReportStatus?.id,
          projectId,
        );
        if (
          isMounted &&
          safetyCaseReportsRes.success &&
          safetyCaseReportsRes.safetyCaseReports
        ) {
          const reports = safetyCaseReportsRes.safetyCaseReports;
          setSafetyCaseReports(reports);
          if (reports.length > 0) {
            setSelectedSafetyCaseReports([reports[0]]);
            fetchReportsDiagram([reports[0]]);
          } else {
            setSelectedSafetyCaseReports([]);
            setSafetyCaseReportNodes([]);
            setSafetyCaseReportLayout(undefined);
          }
        } else if (safetyCaseReportsRes.error) {
          setError(safetyCaseReportsRes.error);
        }
      } catch (err) {
        console.error("Failed to load safety case report statuses:", err);
      }
    }

    fetchData();

    return () => {
      isMounted = false;
    };
  }, [projectId, approvedSafetyCaseReportStatus?.id, fetchReportsDiagram]);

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
          setReleasedSafetyCaseReportStatus(
            res.safetyCaseReportStatuses.find(
              (status) => status.code === "RELEASED",
            ),
          );
        } else if (res.error) {
          setError(res.error);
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

  const handleToggleReport = useCallback(
    (report: SafetyCaseReportModel) => {
      setSelectedSafetyCaseReports((prev) => {
        const exists = prev.some((r) => r.id === report.id);
        const next = exists
          ? prev.filter((r) => r.id !== report.id)
          : [...prev, report];
        fetchReportsDiagram(next);
        return next;
      });
    },
    [fetchReportsDiagram],
  );

  const handleToggleSelectAll = useCallback(() => {
    setSelectedSafetyCaseReports((prev) => {
      const next =
        prev.length === safetyCaseReports.length ? [] : [...safetyCaseReports];
      fetchReportsDiagram(next);
      return next;
    });
  }, [safetyCaseReports, fetchReportsDiagram]);

  const handleCreateRelease = async () => {
    if (selectedSafetyCaseReports.length === 0 || !projectId) return;

    setIsCreatingRelease(true);
    setActionError(null);
    setSuccessMessage(null);

    try {
      let releaseStatusId: number | undefined;
      try {
        const reportStatusesRes = await getSafetyCaseReportStatuses();
        if (reportStatusesRes?.safetyCaseReportStatuses) {
          const releasedRelStatus = reportStatusesRes.safetyCaseReportStatuses.find(
            (s) => (s.code || "").toUpperCase() === "RELEASED",
          );
          if (releasedRelStatus?.id) {
            releaseStatusId = releasedRelStatus.id;
          }
        }
      } catch (statusErr) {
        console.warn("Failed to fetch release statuses:", statusErr);
      }

      const reportTitles = selectedSafetyCaseReports
        .map((r) => r.title || `#${r.id}`)
        .join(", ");
      const releaseTitle =
        selectedSafetyCaseReports.length === 1
          ? selectedSafetyCaseReports[0].title || `Release - ${selectedSafetyCaseReports[0].title}`
          : `Release: ${reportTitles}`;
      const releaseDescription =
        selectedSafetyCaseReports.length === 1
          ? selectedSafetyCaseReports[0].description || ""
          : selectedSafetyCaseReports
              .map((r) => `[${r.title || `#${r.id}`}]: ${r.description || ""}`)
              .filter((d) => d.trim().length > 0)
              .join("\n\n");
      const releaseVersion = selectedSafetyCaseReports[0]?.version || "0.0.1";

      const releasePayload = {
        description: releaseDescription,
        project_id: projectId,
        safety_case_report_id: selectedSafetyCaseReports[0].id,
        title: releaseTitle,
        version: releaseVersion,
        ...(releaseStatusId ? { status_id: releaseStatusId } : {}),
      };

      const res = await createSafetyCaseRelease(releasePayload as any);
      if (!res.success || !res.safetyCaseRelease) {
        setActionError(res.error || "Failed to create safety case release.");
        return;
      }

      const releaseId = res.safetyCaseRelease.id;

      // Ensure we have nodes from all selected reports (fallback to direct fetch if state is empty)
      let nodesToRelease = safetyCaseReportNodes;
      if (!nodesToRelease || nodesToRelease.length === 0) {
        try {
          const directResults = await Promise.all(
            selectedSafetyCaseReports.map(async (rep) => {
              const resNodes = await getSafetyCaseReportNodes(rep.id, projectId).catch(() => null);
              return { rep, nodes: resNodes?.safetyCaseReportNodes || [] };
            }),
          );
          const canonicalMap = new Map<string, SafetyCaseReportNodeModel>();
          const fallbackCombined: SafetyCaseReportNodeModel[] = [];
          directResults.forEach(({ rep, nodes }) => {
            nodes.forEach((n) => {
              const key =
                n.safety_case_id != null
                  ? `sc-${n.safety_case_id}`
                  : n.code
                    ? `code-${n.code.trim().toUpperCase()}`
                    : `rn-${n.id}`;
              if (!canonicalMap.has(key)) {
                const clone = {
                  ...n,
                  safety_case_report_id: n.safety_case_report_id || rep.id,
                };
                canonicalMap.set(key, clone);
                fallbackCombined.push(clone);
              }
            });
          });
          nodesToRelease = fallbackCombined;
        } catch (fetchErr) {
          console.warn("Failed to fetch report nodes directly for release:", fetchErr);
        }
      }

      if (nodesToRelease.length > 0) {
        // 1. Build lookup tables to find parent report nodes by report node ID or safety case ID
        const reportNodeById = new Map<string, SafetyCaseReportNodeModel>();
        const reportNodeBySafetyCaseId =
          new Map<string, SafetyCaseReportNodeModel>();
        const reportNodeByCode = new Map<string, SafetyCaseReportNodeModel>();

        nodesToRelease.forEach((node) => {
          reportNodeById.set(String(node.id), node);
          if (node.safety_case_id != null) {
            reportNodeBySafetyCaseId.set(String(node.safety_case_id), node);
          }
          if (node.code) {
            reportNodeByCode.set(node.code.trim().toUpperCase(), node);
          }
        });

        const findParentReportNode = (
          node: SafetyCaseReportNodeModel,
        ): SafetyCaseReportNodeModel | null => {
          if (node.parent_id == null) return null;
          const pId = String(node.parent_id).trim();
          const parent =
            reportNodeById.get(pId) ||
            reportNodeBySafetyCaseId.get(pId) ||
            reportNodeByCode.get(pId.toUpperCase());
          if (parent && String(parent.id) === String(node.id)) return null;
          return parent || null;
        };

        // 2. Prepare payloads and bulk create all safety case release nodes in a single request
        const nodePayloads = nodesToRelease.map((node) => ({
          code: node.code,
          level_id: node.level_id,
          name: node.name,
          owner_id: node.owner_id,
          parent_id: null,
          project_id: projectId,
          safety_case_id: node.safety_case_id,
          safety_case_release_id: releaseId,
          safety_case_report_id: node.safety_case_report_id || selectedSafetyCaseReports[0]?.id,
          safety_case_report_node_id: node.id,
          statement: node.statement,
          status_id: node.status_id,
          type_id: node.type_id,
          version: releasePayload.version,
        }));

        let createdNodes: SafetyCaseReleaseNodeModel[] = [];

        try {
          const bulkRes: any = await createSafetyCaseReleaseNodesBulk(nodePayloads);
          const bulkList =
            bulkRes?.safetyCaseReleaseNodes ||
            bulkRes?.nodes ||
            bulkRes?.results ||
            (Array.isArray(bulkRes) ? bulkRes : []);
          if (
            bulkRes?.success &&
            Array.isArray(bulkList) &&
            bulkList.length > 0
          ) {
            createdNodes = bulkList;
          }
        } catch (bulkErr) {
          console.warn("Bulk release node creation failed, falling back to individual creation:", bulkErr);
        }

        if (createdNodes.length === 0) {
          const settled = await Promise.allSettled(
            nodePayloads.map((payload) => createSafetyCaseReleaseNode(payload as any)),
          );
          createdNodes = settled
            .filter((r): r is PromiseFulfilledResult<any> =>
              r.status === "fulfilled" &&
              Boolean(
                r.value?.success &&
                  (r.value?.safetyCaseReleaseNode ||
                    r.value?.node ||
                    r.value?.safetyCaseNode ||
                    r.value?.data),
              ),
            )
            .map(
              (r) =>
                r.value.safetyCaseReleaseNode ||
                r.value.node ||
                r.value.safetyCaseNode ||
                r.value.data,
            )
            .filter(Boolean);
        }

        // 3. Map created release node IDs back to original report node & safety case IDs
        const releaseNodeIdByReportNodeId = new Map<string, number>();
        const releaseNodeIdBySafetyCaseId = new Map<string, number>();
        const releaseNodeIdByCode = new Map<string, number>();

        createdNodes.forEach((createdNode, index) => {
          if (!createdNode?.id) return;
          const releaseNodeId = createdNode.id;

          if (createdNode.safety_case_report_node_id != null) {
            releaseNodeIdByReportNodeId.set(String(createdNode.safety_case_report_node_id), releaseNodeId);
          }
          if (createdNode.safety_case_id != null) {
            releaseNodeIdBySafetyCaseId.set(String(createdNode.safety_case_id), releaseNodeId);
          }
          if (createdNode.code) {
            releaseNodeIdByCode.set(createdNode.code.trim().toUpperCase(), releaseNodeId);
          }

          const sourceNode = nodesToRelease[index];
          if (sourceNode) {
            releaseNodeIdByReportNodeId.set(String(sourceNode.id), releaseNodeId);
            if (sourceNode.safety_case_id != null) {
              releaseNodeIdBySafetyCaseId.set(String(sourceNode.safety_case_id), releaseNodeId);
            }
            if (sourceNode.code) {
              releaseNodeIdByCode.set(sourceNode.code.trim().toUpperCase(), releaseNodeId);
            }
          }
        });

        // 4. Update parent_id references for release nodes that have parents
        const parentUpdatePromises = nodesToRelease
          .map((rn) => {
            if (rn.parent_id == null) return null;
            const releaseNodeId = releaseNodeIdByReportNodeId.get(String(rn.id));
            const parentReportNode = findParentReportNode(rn);
            if (!releaseNodeId || !parentReportNode) return null;

            const parentReleaseId =
              releaseNodeIdByReportNodeId.get(String(parentReportNode.id)) ??
              (parentReportNode.safety_case_id != null
                ? releaseNodeIdBySafetyCaseId.get(String(parentReportNode.safety_case_id))
                : undefined) ??
              (parentReportNode.code
                ? releaseNodeIdByCode.get(parentReportNode.code.trim().toUpperCase())
                : undefined);

            if (parentReleaseId != null) {
              return updateSafetyCaseReleaseNode(releaseNodeId, { parent_id: parentReleaseId });
            }
            return null;
          })
          .filter((p): p is Promise<any> => Boolean(p));

        if (parentUpdatePromises.length > 0) {
          await Promise.allSettled(parentUpdatePromises);
        }

        // 5. Serialize all diagram nodes, edges, and connectors for later render
        try {
          const currentDiagramLayout = diagramRef.current?.getCurrentLayout();
          const parsedReportLayout = parseSavedLayout(
            safetyCaseReportLayout?.layout || safetyCaseReportLayout,
          );
          const autoLayout = layoutSafetyCases(
            nodesToRelease as any,
            safetyCaseLevels,
            gsnElements,
            parsedReportLayout?.positions,
            parsedReportLayout?.edges,
          );

          const rawPositions: Record<string, { x: number; y: number }> =
            currentDiagramLayout?.positions &&
            Object.keys(currentDiagramLayout.positions).length > 0
              ? currentDiagramLayout.positions
              : parsedReportLayout?.positions &&
                Object.keys(parsedReportLayout.positions).length > 0
              ? parsedReportLayout.positions
              : autoLayout.flowNodes.reduce<Record<string, { x: number; y: number }>>(
                  (acc, fn) => {
                    acc[fn.id] = fn.position;
                    return acc;
                  },
                  {},
                );

          const rawEdges: any[] =
            currentDiagramLayout?.edges && currentDiagramLayout.edges.length > 0
              ? currentDiagramLayout.edges
              : parsedReportLayout?.edges && parsedReportLayout.edges.length > 0
              ? parsedReportLayout.edges
              : autoLayout.flowEdges;

          const rnCodeToReleaseNodeId = new Map<string, number>();
          nodesToRelease.forEach((rn) => {
            const relId =
              releaseNodeIdByReportNodeId.get(String(rn.id)) ??
              (rn.safety_case_id != null ? releaseNodeIdBySafetyCaseId.get(String(rn.safety_case_id)) : undefined);
            if (relId && rn.code) {
              rnCodeToReleaseNodeId.set(rn.code.trim().toUpperCase(), relId);
            }
          });

          const resolveToReleaseNodeId = (
            identifier: string | number,
          ): number | undefined => {
            const str = String(identifier).trim();
            const cleanStr = str.replace(/^(node|gsn)-/i, "");
            if (releaseNodeIdByReportNodeId.has(str)) {
              return releaseNodeIdByReportNodeId.get(str);
            }
            if (releaseNodeIdByReportNodeId.has(cleanStr)) {
              return releaseNodeIdByReportNodeId.get(cleanStr);
            }
            if (releaseNodeIdBySafetyCaseId.has(str)) {
              return releaseNodeIdBySafetyCaseId.get(str);
            }
            if (releaseNodeIdBySafetyCaseId.has(cleanStr)) {
              return releaseNodeIdBySafetyCaseId.get(cleanStr);
            }
            const num = Number(str);
            if (!isNaN(num)) {
              if (releaseNodeIdByReportNodeId.has(String(num))) {
                return releaseNodeIdByReportNodeId.get(String(num));
              }
              if (releaseNodeIdBySafetyCaseId.has(String(num))) {
                return releaseNodeIdBySafetyCaseId.get(String(num));
              }
              if (Array.from(releaseNodeIdByReportNodeId.values()).includes(num)) {
                return num;
              }
            }
            const upper = str.toUpperCase();
            if (rnCodeToReleaseNodeId.has(upper)) {
              return rnCodeToReleaseNodeId.get(upper);
            }
            if (releaseNodeIdByCode.has(upper)) {
              return releaseNodeIdByCode.get(upper);
            }
            return undefined;
          };

          const mappedPositions: Record<string, { x: number; y: number }> = {};
          const flowNodeMap = new Map(autoLayout.flowNodes.map((fn) => [fn.id, fn]));

          nodesToRelease.forEach((rn) => {
            const relNodeId =
              releaseNodeIdByReportNodeId.get(String(rn.id)) ??
              (rn.safety_case_id != null ? releaseNodeIdBySafetyCaseId.get(String(rn.safety_case_id)) : undefined) ??
              (rn.code ? releaseNodeIdByCode.get(rn.code.trim().toUpperCase()) : undefined);
            const flowNode =
              flowNodeMap.get(String(rn.id)) ||
              (rn.safety_case_id != null ? flowNodeMap.get(String(rn.safety_case_id)) : undefined);
            const fallbackPos = flowNode?.position || { x: 0, y: 0 };

            const pos =
              rawPositions[String(rn.id)] ||
              (rn.safety_case_id != null ? rawPositions[String(rn.safety_case_id)] : undefined) ||
              (rn.code ? rawPositions[rn.code] : undefined) ||
              (rn.code ? rawPositions[rn.code.toUpperCase()] : undefined) ||
              (rn.code ? rawPositions[rn.code.toLowerCase()] : undefined) ||
              (relNodeId ? rawPositions[String(relNodeId)] : undefined) ||
              fallbackPos;

            if (pos) {
              if (relNodeId) {
                mappedPositions[String(relNodeId)] = pos;
              }
              mappedPositions[String(rn.id)] = pos;
              if (rn.safety_case_id != null) {
                mappedPositions[String(rn.safety_case_id)] = pos;
              }
              if (rn.code) {
                mappedPositions[rn.code] = pos;
                mappedPositions[rn.code.trim().toUpperCase()] = pos;
              }
            }
          });

          const serializedNodes = nodesToRelease.map((rn) => {
            const relNodeId =
              releaseNodeIdByReportNodeId.get(String(rn.id)) ??
              (rn.safety_case_id != null ? releaseNodeIdBySafetyCaseId.get(String(rn.safety_case_id)) : undefined) ??
              (rn.code ? releaseNodeIdByCode.get(rn.code.trim().toUpperCase()) : undefined);
            const nodeId = relNodeId ? String(relNodeId) : String(rn.id);
            const pos =
              mappedPositions[nodeId] ||
              mappedPositions[String(rn.id)] ||
              (rn.code ? mappedPositions[rn.code] : undefined) ||
              { x: 0, y: 0 };
            const flowNode = flowNodeMap.get(String(rn.id)) || flowNodeMap.get(String(rn.safety_case_id));

            return {
              id: nodeId,
              type: flowNode?.type || "gsnNode",
              position: pos,
              data: flowNode?.data || {
                id: rn.code || String(rn.id),
                title: rn.name,
                description: rn.statement || "",
                status: (rn as any).status || (rn as any).status_code,
              },
              width: flowNode?.width,
              height: flowNode?.height,
            };
          });

          const mappedEdges = rawEdges
            .map((edge) => {
              const sourceRelId = resolveToReleaseNodeId(edge.source);
              const targetRelId = resolveToReleaseNodeId(edge.target);

            if (!sourceRelId || !targetRelId) {
              return null;
            }

              const newSource = sourceRelId ? String(sourceRelId) : String(edge.source);
              const newTarget = targetRelId ? String(targetRelId) : String(edge.target);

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

          // Fallback: If no valid edges were mapped from raw layout, construct hierarchy from release node parents
          const finalEdges =
            mappedEdges.length > 0
              ? mappedEdges
              : nodesToRelease
                  .map((rn) => {
                    const childRelId = releaseNodeIdByReportNodeId.get(String(rn.id));
                    const parentNode = findParentReportNode(rn);
                    const parentRelId = parentNode
                      ? releaseNodeIdByReportNodeId.get(String(parentNode.id))
                      : null;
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
            name: `safety_case_release_layout_${releaseId}`,
            layout: mappedLayout,
            project_id: projectId,
            safety_case_release_id: releaseId,
            user_id: userId,
          };

          const layoutRes = await createSafetyCaseReleaseLayout(layoutPayload as any);
          if (!layoutRes.success) {
            console.warn("Failed to create safety case release layout:", layoutRes.error);
          } else if (typeof window !== "undefined") {
            localStorage.setItem(
              `safety_case_release_layout_${releaseId}`,
              JSON.stringify(mappedLayout),
            );
          }
        } catch (layoutErr) {
          console.warn("Failed to save layout for safety case release:", layoutErr);
        }
      }

      // Update all selected safety case reports to RELEASED in database
      let targetReportStatusId = releasedSafetyCaseReportStatus?.id;
      if (!targetReportStatusId) {
        try {
          const statusesRes = await getSafetyCaseReportStatuses();
          const match = statusesRes?.safetyCaseReportStatuses?.find(
            (s) => (s.code || "").toUpperCase() === "RELEASED",
          );
          if (match?.id) {
            targetReportStatusId = match.id;
          }
        } catch (statusErr) {
          console.warn("Failed to fetch report statuses fallback:", statusErr);
        }
      }

      if (targetReportStatusId) {
        await Promise.allSettled(
          selectedSafetyCaseReports.map(async (rep) => {
            const updateReportPayload: Partial<SafetyCaseReportModel> = {
              ...rep,
              status_id: targetReportStatusId,
              status_code: "RELEASED",
            };
            try {
              if (typeof updateSafetyCaseReport === "function") {
                if (updateSafetyCaseReport.length === 1) {
                  await (updateSafetyCaseReport as any)(updateReportPayload);
                } else {
                  await (updateSafetyCaseReport as any)(
                    rep.id,
                    updateReportPayload,
                    projectId,
                  );
                }
              }
            } catch (updateErr) {
              console.warn(`Failed to update report ${rep.id} status:`, updateErr);
            }
          }),
        );
      }

      // Remove released reports from right panel list and update selection
      const releasedReportIds = new Set(selectedSafetyCaseReports.map((r) => r.id));
      const remainingReports = safetyCaseReports.filter(
        (r) => !releasedReportIds.has(r.id),
      );
      setSafetyCaseReports(remainingReports);

      if (remainingReports.length > 0) {
        const nextReports = [remainingReports[0]];
        setSelectedSafetyCaseReports(nextReports);
        fetchReportsDiagram(nextReports);
      } else {
        setSelectedSafetyCaseReports([]);
        setSafetyCaseReportNodes([]);
        setSafetyCaseReportLayout(undefined);
      }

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
          {selectedSafetyCaseReports.length > 0 && (
            <Button
              size="sm"
              className="gap-1.5 text-xs h-8 bg-emerald-600 hover:bg-emerald-700 text-white"
              onClick={handleCreateRelease}
              disabled={isCreatingRelease || isLoadingDiagram}
              title="Create release from selected approved safety case report(s)"
            >
              <ShieldCheck className="size-3.5" />
              {isCreatingRelease
                ? "Releasing..."
                : selectedSafetyCaseReports.length > 1
                  ? `Create Release (${selectedSafetyCaseReports.length} Reports)`
                  : "Create Release"}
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
          {selectedSafetyCaseReports.length > 0 ? (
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
                    No safety case elements found for the selected report(s).
                  </div>
                ) : (
                  <SafetyCaseDiagramControl
                    ref={diagramRef}
                    key={`report-diagram-${selectedSafetyCaseReports.map((r) => r.id).join("-")}`}
                    safetyCases={safetyCaseReportNodes}
                    levels={safetyCaseLevels}
                    elements={gsnElements}
                    layout={safetyCaseReportLayout}
                    projectId={projectId}
                    readOnly={true}
                  // onNodeClick={(node) =>
                  //   setSelectedSafetyCaseReportNode((prev) => (prev?.id === node.id ? null : node))
                  // }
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
                  : "Select one or more reports from the list on the right to preview and create a release."}
            </div>
          )}
        </div>

        {/* Right Sidebar: Reports Panel */}
        {isSidebarOpen && (
          <div className="w-[320px] md:w-[360px] h-full border-l bg-card flex flex-col z-10 shrink-0 shadow-xs">
            {/* Panel Header */}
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
                  onClick={() => {
                    if (selectedSafetyCaseReports.length > 0) {
                      fetchReportsDiagram(selectedSafetyCaseReports);
                    }
                  }}
                  disabled={isLoading || !projectId}
                  title="Refresh selected reports diagram"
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

            {/* Multi-select Header Actions */}
            {safetyCaseReports.length > 0 && (
              <div className="flex items-center justify-between px-4 py-2 border-b bg-muted/20 text-xs text-muted-foreground shrink-0">
                <span>
                  {selectedSafetyCaseReports.length} of {safetyCaseReports.length} selected
                </span>
                <button
                  type="button"
                  onClick={handleToggleSelectAll}
                  className="text-xs font-medium text-primary hover:underline cursor-pointer"
                >
                  {selectedSafetyCaseReports.length === safetyCaseReports.length
                    ? "Deselect All"
                    : "Select All"}
                </button>
              </div>
            )}

            {/* Panel Content */}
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
                  const isSelected = selectedSafetyCaseReports.some(
                    (r) => r.id === report.id,
                  );
                  const rawStatus = (report as any).status;
                  const statusCode =
                    report.status_code ||
                    (typeof rawStatus === "string"
                      ? rawStatus
                      : rawStatus?.code || rawStatus?.name || "");
                  const statusUpper = statusCode.toUpperCase();

                  const reporter =
                    (report as any).reporter_name ||
                    (report as any).reporter?.name ||
                    ([
                      (report as any).reporter?.first_name,
                      (report as any).reporter?.last_name,
                    ]
                      .filter(Boolean)
                      .join(" ") ||
                      null) ||
                    (report as any).created_by_name ||
                    (typeof (report as any).reporter === "string" ? (report as any).reporter : "") ||
                    (report as any).reporter_email ||
                    (report as any).reporter?.email ||
                    (report as any).created_by_email;

                  const reviewer =
                    (report as any).reviewer_name ||
                    (report as any).reviewer?.name ||
                    ([
                      (report as any).reviewer?.first_name,
                      (report as any).reviewer?.last_name,
                    ]
                      .filter(Boolean)
                      .join(" ") ||
                      null) ||
                    (typeof (report as any).reviewer === "string" ? (report as any).reviewer : "") ||
                    report.reviewer_email ||
                    (report as any).reviewer?.email;

                  const approver =
                    (report as any).approver_name ||
                    (report as any).approver?.name ||
                    (report as any).approved_by_name ||
                    ([
                      (report as any).approver?.first_name || (report as any).approved_by?.first_name,
                      (report as any).approver?.last_name || (report as any).approved_by?.last_name,
                    ]
                      .filter(Boolean)
                      .join(" ") ||
                      null) ||
                    (typeof (report as any).approver === "string" ? (report as any).approver : "") ||
                    (typeof (report as any).approved_by === "string" ? (report as any).approved_by : "") ||
                    (report as any).approver_email ||
                    (report as any).approver?.email ||
                    (report as any).approved_by_email;

                  const reportDate =
                    report.created_at || (report as any).created_time || report.updated_at;
                  let formattedDate = "";
                  if (reportDate) {
                    try {
                      const d = new Date(reportDate);
                      if (!isNaN(d.getTime())) {
                        formattedDate = d.toLocaleDateString(undefined, {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        });
                      }
                    } catch {
                      formattedDate = String(reportDate);
                    }
                  }

                  return (
                    <button
                      key={report.id}
                      type="button"
                      onClick={() => handleToggleReport(report)}
                      className={`w-full text-left p-3 rounded-md border transition-all cursor-pointer flex flex-col gap-1.5 ${isSelected
                        ? "border-primary bg-primary/5 shadow-xs ring-1 ring-primary/20"
                        : "border-border hover:bg-muted/50 hover:border-muted-foreground/30"
                        }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            readOnly
                            className="rounded border-input text-primary focus:ring-primary size-3.5 pointer-events-none shrink-0"
                          />
                          <span className="font-semibold text-xs text-foreground line-clamp-1">
                            {report.title || `Report #${report.id}`}
                          </span>
                        </div>
                        {report.version && (
                          <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-muted text-muted-foreground border shrink-0">
                            v{report.version}
                          </span>
                        )}
                        {statusUpper && (
                          <span
                            className={`text-[10px] font-semibold px-1.5 py-0.2 rounded border shrink-0 ${statusUpper === "APPROVED"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300"
                              : statusUpper === "REJECTED"
                                ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300"
                                : "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300"
                              }`}
                          >
                            {statusUpper}
                          </span>
                        )}
                      </div>

                      {formattedDate && (
                        <div className="text-[11px] text-muted-foreground flex items-center gap-1">
                          <Calendar className="size-3 shrink-0" />
                          <span>{formattedDate}</span>
                        </div>
                      )}

                      {(reporter || reviewer || approver) && (
                        <div className="flex flex-col gap-1 text-[11px] text-muted-foreground">
                          {reporter && (
                            <div className="truncate flex items-center gap-1" title={`Reporter: ${reporter}`}>
                              <User className="size-3 shrink-0" />
                              <span className="truncate">
                                <span className="font-medium text-foreground/80">Reporter:</span> {reporter}
                              </span>
                            </div>
                          )}
                          {reviewer && (
                            <div className="truncate flex items-center gap-1" title={`Reviewer: ${reviewer}`}>
                              <UserCheck className="size-3 shrink-0" />
                              <span className="truncate">
                                <span className="font-medium text-foreground/80">Reviewer:</span> {reviewer}
                              </span>
                            </div>
                          )}
                          {approver && (
                            <div className="truncate flex items-center gap-1" title={`Approver: ${approver}`}>
                              <ShieldCheck className="size-3 shrink-0" />
                              <span className="truncate">
                                <span className="font-medium text-foreground/80">Approver:</span> {approver}
                              </span>
                            </div>
                          )}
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
