"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import ReactFlow, {
  Background,
  Controls,
  Panel,
  useNodesState,
  useEdgesState,
  Connection,
  Edge,
  Node,
  ConnectionMode,
} from "reactflow";
import "reactflow/dist/style.css";
import { nodeTypes } from "@/src/app/controls/diagram/gsn-node-control";
import { SafetyCaseModel } from "@/src/types/safety-case-model";
import { SafetyCaseLevelModel } from "@/src/types/safety-case-level-model";
import { GsnElementModel } from "@/src/types/gsn-element-model";
import { SafetyCaseReportNodeModel } from "@/src/types/safety-case-report-node-model";
import { SafetyCaseReleaseNodeModel } from "@/src/types/safety-case-release-node-model";
import { SafetyCaseStatusModel } from "@/src/types/safety-case-status-model";
import { SafetyCaseLayoutModel } from "@/src/types/safety-case-layout-model";
import { SafetyCaseReportLayoutModel } from "@/src/types/safety-case-report-layout-model";
import { SafetyCaseReleaseLayoutModel } from "@/src/types/safety-case-release-layout-model";
import { getSafetyCaseLevels } from "@/src/services/safety-case-service";
import { getGsnElements } from "@/src/services/gsn-service";
import { getSafetyCaseStatuses } from "@/src/services/safety-case-status-service";
import {
  createSafetyCaseLayout,
  updateSafetyCaseLayout,
  deleteSafetyCaseLayout,
  getSafetyCaseLayoutByUserId,
  getSafetyCaseLayouts,
} from "@/src/services/safety-case-layout-service";
import { useUserSettingContext } from "@/src/components/context/user-setting-context";
import {
  parseSavedLayout,
  layoutSafetyCases,
  getSubtreeNodeAndEdgeIds,
  mapPillarColumns,
  extractLevelOrder,
  PILLAR_START_X,
  PILLAR_COLUMN_WIDTH,
} from "./diagram/diagram-layout";
import {
  getDefaultShape,
  isContextualElement,
  resolveNodeDecorators,
  resolveEdgeAnnotations,
  resolveStatusConfig,
  resolveGsnElement,
} from "./diagram/diagram-resolvers";
import { DecoratedGsnNode } from "./diagram/gsn-decorated-node";
import { GsnDecoratedEdge } from "./diagram/gsn-decorated-edge";
import { DiagramLegendPanel } from "./diagram/diagram-legend-panel";
import { StatusConfig } from "./diagram/diagram-types";

const customNodeTypes = {
  ...nodeTypes,
  gsnNode: DecoratedGsnNode,
};

const customEdgeTypes = {
  gsnEdge: GsnDecoratedEdge,
};

export {
  getDefaultShape,
  parseSavedLayout,
  isContextualElement,
  resolveNodeDecorators,
  resolveEdgeAnnotations,
  resolveStatusConfig,
  resolveGsnElement,
  extractLevelOrder,
  PILLAR_START_X,
  PILLAR_COLUMN_WIDTH,
  mapPillarColumns,
  layoutSafetyCases,
  type StatusConfig,
};

export interface SafetyCaseDiagramControlProps {
  safetyCases?:
    | SafetyCaseModel[]
    | SafetyCaseReportNodeModel[]
    | SafetyCaseReleaseNodeModel[]
    | (SafetyCaseModel | SafetyCaseReportNodeModel | SafetyCaseReleaseNodeModel)[]
    | any[];
  levels?: SafetyCaseLevelModel[];
  elements?: GsnElementModel[];
  statuses?: SafetyCaseStatusModel[];
  layout?:
    | SafetyCaseLayoutModel
    | SafetyCaseReportLayoutModel
    | SafetyCaseReleaseLayoutModel
    | Record<string, any>
    | string
    | null;
  projectId?: number;
  readOnly?: boolean;
  filterReadyOnly?: boolean;
  highlightDepth?: number | null;
  selectedNodeId?: string | number | null;
  onNodeClick?: (safetyCase: SafetyCaseModel) => void;
  onNodeContextMenu?: (safetyCase: SafetyCaseModel, event: React.MouseEvent) => void;
  onPaneClick?: () => void;
  onSaveLayout?: (
    positions: Record<string, { x: number; y: number }>,
    edges?: Edge[],
  ) => void;
  onConnect?: (connection: Connection) => void;
  onEdgesDelete?: (edges: Edge[]) => void;
}

export interface SafetyCaseDiagramControlRef {
  saveLayout: () => Promise<void>;
  loadLayout: () => void;
  resetAutoLayout: () => Promise<void>;
  getCurrentLayout: () => {
    positions: Record<string, { x: number; y: number }>;
    edges: Edge[];
  };
}

export const SafetyCaseDiagramControl = forwardRef<SafetyCaseDiagramControlRef, SafetyCaseDiagramControlProps>(
  function SafetyCaseDiagram(
    {
      safetyCases: propSafetyCases = [],
      levels: propLevels,
      elements: propElements,
      statuses: propStatuses,
      layout: propLayout,
      projectId: propProjectId,
      readOnly = false,
      filterReadyOnly = false,
      highlightDepth,
      selectedNodeId: propSelectedNodeId,
      onNodeClick,
      onNodeContextMenu,
      onPaneClick,
      onSaveLayout,
      onConnect: onConnectProp,
      onEdgesDelete: onEdgesDeleteProp,
    },
    ref,
  ) {
    const { projectId: contextProjectId, userId } = useUserSettingContext();
    const effectiveProjectId = propProjectId ?? contextProjectId;

    const [levels, setLevels] = useState<SafetyCaseLevelModel[]>(propLevels || []);
    const [elements, setElements] = useState<GsnElementModel[]>(propElements || []);
    const [statuses, setStatuses] = useState<SafetyCaseStatusModel[]>(propStatuses || []);

    const [nodes, setNodes, onNodesChange] = useNodesState([]);
    const [edges, setEdges, onEdgesChange] = useEdgesState([]);
    const [savedPositions, setSavedPositions] = useState<Record<string, { x: number; y: number }> | null>(null);
    const [savedEdges, setSavedEdges] = useState<Edge[] | null>(null);
    const [layoutRecord, setLayoutRecord] = useState<SafetyCaseLayoutModel | null>(null);
    const layoutRecordRef = useRef<SafetyCaseLayoutModel | null>(null);
    const isSavingRef = useRef(false);
    const [selectedNodeId, setSelectedNodeId] = useState<string | null>(
      propSelectedNodeId !== undefined && propSelectedNodeId !== null
        ? String(propSelectedNodeId)
        : null,
    );
    const [statusMsg, setStatusMsg] = useState<string | null>(null);

    useEffect(() => {
      if (propSelectedNodeId !== undefined) {
        setSelectedNodeId(propSelectedNodeId != null ? String(propSelectedNodeId) : null);
      }
    }, [propSelectedNodeId]);

    const edgeMenuRef = useRef<HTMLDivElement>(null);
    const [edgeMenu, setEdgeMenu] = useState<{
      id: string;
      x: number;
      y: number;
      sourceTitle: string;
      targetTitle: string;
    } | null>(null);

    useEffect(() => {
      if (propLevels && propLevels.length > 0) {
        setLevels(propLevels);
        return;
      }
      let isMounted = true;
      getSafetyCaseLevels()
        .then((res) => {
          if (isMounted && res.safetyCaseLevels && res.safetyCaseLevels.length > 0) {
            setLevels(res.safetyCaseLevels);
          }
        })
        .catch((err) => console.error("Failed to load levels:", err));
      return () => {
        isMounted = false;
      };
    }, [propLevels]);

    useEffect(() => {
      if (propElements && propElements.length > 0) {
        setElements(propElements);
        return;
      }
      let isMounted = true;
      getGsnElements()
        .then((res) => {
          if (isMounted && res.gsnElements && res.gsnElements.length > 0) {
            setElements(res.gsnElements);
          }
        })
        .catch((err) => console.error("Failed to load elements:", err));
      return () => {
        isMounted = false;
      };
    }, [propElements]);

    useEffect(() => {
      if (propStatuses && propStatuses.length > 0) {
        setStatuses(propStatuses);
        return;
      }
      let isMounted = true;
      getSafetyCaseStatuses()
        .then((res) => {
          if (isMounted && res.safetyCaseStatuses) {
            setStatuses(res.safetyCaseStatuses);
          }
        })
        .catch((err) => console.error("Failed to load statuses:", err));
      return () => {
        isMounted = false;
      };
    }, [propStatuses]);

    const { readyStatusIds, defeatedStatusIds, blockedStatusIds, verifiedStatusIds } = useMemo(() => {
      const ready = new Set<number>();
      const defeated = new Set<number>();
      const blocked = new Set<number>();
      const verified = new Set<number>();
      statuses.forEach((s) => {
        const code = (s.code || "").toUpperCase();
        const name = (s.name || "").toUpperCase();
        const id = Number(s.id);
        if (code.includes("READY") || name.includes("READY")) {
          ready.add(id);
        }
        if (code.includes("DEFEAT") || name.includes("DEFEAT")) {
          defeated.add(id);
        }
        if (code.includes("BLOCK") || name.includes("BLOCK")) {
          blocked.add(id);
        }
        if (
          code === "VERIFIED" ||
          name === "VERIFIED" ||
          ((code.includes("VERIF") || name.includes("VERIF")) &&
            !code.includes("READY") &&
            !name.includes("READY"))
        ) {
          verified.add(id);
        }
      });
      return {
        readyStatusIds: ready,
        defeatedStatusIds: defeated,
        blockedStatusIds: blocked,
        verifiedStatusIds: verified,
      };
    }, [statuses]);

    const loadLayoutFromInput = useCallback(
      (showFeedback = false) => {
        if (!propLayout) {
          setSavedPositions(null);
          setSavedEdges(null);
          setLayoutRecord(null);
          layoutRecordRef.current = null;
          return;
        }

        let rawData: any = propLayout;
        if (typeof rawData === "string") {
          try {
            rawData = JSON.parse(rawData);
            if (typeof rawData === "string") {
              rawData = JSON.parse(rawData);
            }
          } catch {
            // Allow parseSavedLayout to handle or reject invalid JSON string
          }
        }

        if (
          typeof rawData === "object" &&
          rawData !== null &&
          "layout" in rawData &&
          rawData.layout
        ) {
          rawData = rawData.layout;
        }

        const { positions, edges: loadedEdges } = parseSavedLayout(rawData);
        if (positions && Object.keys(positions).length > 0) {
          if (typeof propLayout === "object" && propLayout !== null && "id" in propLayout) {
            setLayoutRecord(propLayout as SafetyCaseLayoutModel);
            layoutRecordRef.current = propLayout as SafetyCaseLayoutModel;
          }
          setSavedPositions(positions);
          setSavedEdges(loadedEdges);
          if (showFeedback) {
            setStatusMsg("Layout loaded from JSON input");
            setTimeout(() => setStatusMsg(null), 2500);
          }
        } else {
          setSavedPositions(null);
          setSavedEdges(null);
          setLayoutRecord(null);
          layoutRecordRef.current = null;
          if (showFeedback) {
            setStatusMsg("No valid layout positions found in JSON input");
            setTimeout(() => setStatusMsg(null), 2500);
          }
        }
      },
      [propLayout],
    );

    useEffect(() => {
      loadLayoutFromInput(false);
    }, [loadLayoutFromInput]);

    const normalizedSafetyCases = useMemo(() => {
      return propSafetyCases.map((n: any) => ({
        ...n,
        id: n.id,
        project_id: n.project_id,
        code: n.code,
        name: n.name,
        statement: n.statement,
        type_id: n.type_id,
        level_id: n.level_id,
        status_id: n.status_id,
        parent_id: n.parent_id,
        owner_id: n.owner_id,
        status: n.status || n.status_code,
        status_code: n.status_code || n.status,
        is_defeated: n.is_defeated || n.defeated,
        is_blocked: n.is_blocked || n.blocked,
        is_ready_for_verification: n.is_ready_for_verification || n.ready_for_verification,
        is_verified: n.is_verified || n.verified,
      } as SafetyCaseModel));
    }, [propSafetyCases]);

    useEffect(() => {
      const { flowNodes, flowEdges } = layoutSafetyCases(
        normalizedSafetyCases,
        levels,
        elements,
        savedPositions,
        savedEdges,
        readyStatusIds,
        filterReadyOnly,
        defeatedStatusIds,
        blockedStatusIds,
        verifiedStatusIds,
        statuses,
      );
      setNodes(flowNodes);
      setEdges(flowEdges);
      setSelectedNodeId(
        propSelectedNodeId !== undefined && propSelectedNodeId !== null
          ? String(propSelectedNodeId)
          : null,
      );
    }, [
      normalizedSafetyCases,
      levels,
      elements,
      savedPositions,
      savedEdges,
      readyStatusIds,
      filterReadyOnly,
      defeatedStatusIds,
      blockedStatusIds,
      verifiedStatusIds,
      statuses,
      propSelectedNodeId,
      setNodes,
      setEdges,
    ]);

    useImperativeHandle(
      ref,
      () => ({
        saveLayout: async () => {
          if (isSavingRef.current) return;
          isSavingRef.current = true;
          try {
          const currentPositions: Record<string, { x: number; y: number }> = {};
          nodes.forEach((n) => {
            if (n?.position) currentPositions[n.id] = { ...n.position };
          });
          const currentEdges: Edge[] = edges.map((e) => ({
            id: e.id,
            source: String(e.source),
            target: String(e.target),
            type: e.type || "gsnEdge",
            sourceHandle: e.sourceHandle || undefined,
            targetHandle: e.targetHandle || undefined,
            data: e.data,
          }));

          setSavedPositions(currentPositions);
          setSavedEdges(currentEdges);
          onSaveLayout?.(currentPositions, currentEdges);

          if (effectiveProjectId) {
            const layoutPayload = {
              layout: { positions: currentPositions, edges: currentEdges, nodes: currentPositions },
              project_id: effectiveProjectId,
            };

            let activeRecord = layoutRecordRef.current || layoutRecord;
            if (!activeRecord?.id && effectiveProjectId) {
              try {
                if (userId) {
                  const existing = await getSafetyCaseLayoutByUserId(effectiveProjectId, userId);
                  if (existing?.safetyCaseLayout?.id) {
                    activeRecord = existing.safetyCaseLayout;
                  }
                }
                if (!activeRecord?.id) {
                  const allLayouts = await getSafetyCaseLayouts(effectiveProjectId);
                  const userLayout =
                    allLayouts?.safetyCaseLayouts?.find(
                      (l) =>
                        String((l as any).user_id) === String(userId) ||
                        String((l as any).owner_id) === String(userId) ||
                        String((l as any).user) === String(userId),
                    ) || allLayouts?.safetyCaseLayouts?.[0];
                  if (userLayout?.id) {
                    activeRecord = userLayout;
                  }
                }
                if (activeRecord?.id) {
                  layoutRecordRef.current = activeRecord;
                  setLayoutRecord(activeRecord);
                }
              } catch (err) {
                console.warn("Failed to check existing layout before saving:", err);
              }
            }

            if (activeRecord?.id) {
              const updateRes = await updateSafetyCaseLayout(activeRecord.id, layoutPayload as any);
              if (updateRes.safetyCaseLayout) {
                layoutRecordRef.current = updateRes.safetyCaseLayout;
                setLayoutRecord(updateRes.safetyCaseLayout);
              }
            } else {
              const res = await createSafetyCaseLayout(layoutPayload as any);
              if (res.safetyCaseLayout) {
                layoutRecordRef.current = res.safetyCaseLayout;
                setLayoutRecord(res.safetyCaseLayout);
              }
            }
          }
          } finally {
            isSavingRef.current = false;
          }
        },
        loadLayout: () => loadLayoutFromInput(true),
        resetAutoLayout: async () => {
          const recordToDelete = layoutRecordRef.current || layoutRecord;
          if (recordToDelete?.id) {
            await deleteSafetyCaseLayout(recordToDelete.id).catch(() => null);
          }
          setLayoutRecord(null);
          layoutRecordRef.current = null;
          setSavedPositions(null);
          setSavedEdges(null);
        },
        getCurrentLayout: () => {
          const currentPositions: Record<string, { x: number; y: number }> = {};
          nodes.forEach((n) => {
            if (n?.position) currentPositions[n.id] = { ...n.position };
          });
          return { positions: currentPositions, edges };
        },
      }),
      [nodes, edges, effectiveProjectId, userId, layoutRecord, onSaveLayout, loadLayoutFromInput],
    );

    const handleNodeClick = useCallback(
      (event: React.MouseEvent, flowNode: Node) => {
        setSelectedNodeId((prev) => (prev === flowNode.id ? null : flowNode.id));
        const matched = normalizedSafetyCases.find((sc) => String(sc.id) === flowNode.id);
        if (matched && onNodeClick) {
          onNodeClick(matched);
        }
      },
      [normalizedSafetyCases, onNodeClick],
    );

    const handleNodeContextMenu = useCallback(
      (event: React.MouseEvent, flowNode: Node) => {
        if (readOnly) return;
        event.preventDefault();
        setSelectedNodeId(flowNode.id);
        const matched = normalizedSafetyCases.find((sc) => String(sc.id) === flowNode.id);
        if (matched && onNodeContextMenu) {
          onNodeContextMenu(matched, event);
        }
      },
      [normalizedSafetyCases, onNodeContextMenu, readOnly],
    );

    const handlePaneClick = useCallback(() => {
      setSelectedNodeId(null);
      onPaneClick?.();
    }, [onPaneClick]);

    useEffect(() => {
      if (!selectedNodeId) {
        setNodes((prevNodes) =>
          prevNodes.map((node) => ({
            ...node,
            data: { ...node.data, isDimmed: false, isHighlighted: false, isRootSelected: false },
          })),
        );
        setEdges((prevEdges) =>
          prevEdges.map((edge) => {
            const { opacity, filter, ...restStyle } = edge.style || {};
            return { ...edge, style: restStyle };
          }),
        );
        return;
      }

      setEdges((prevEdges) => {
        const { nodeIds: subtreeNodeIds, edgeIds: subtreeEdgeIds } =
          getSubtreeNodeAndEdgeIds(selectedNodeId, prevEdges, highlightDepth);

        setNodes((prevNodes) =>
          prevNodes.map((node) => ({
            ...node,
            data: {
              ...node.data,
              isRootSelected: node.id === selectedNodeId,
              isHighlighted: subtreeNodeIds.has(node.id) && node.id !== selectedNodeId,
              isDimmed: !subtreeNodeIds.has(node.id),
            },
          })),
        );

        return prevEdges.map((edge) => ({
          ...edge,
          style: {
            ...edge.style,
            opacity: subtreeEdgeIds.has(edge.id) ? 1 : 0.15,
            filter: subtreeEdgeIds.has(edge.id) ? undefined : "blur(1px)",
          },
        }));
      });
    }, [selectedNodeId, highlightDepth, setNodes, setEdges]);

    return (
      <div className="w-full h-full relative">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onNodeClick={handleNodeClick}
          onNodeContextMenu={handleNodeContextMenu}
          onPaneClick={handlePaneClick}
          onConnect={!readOnly ? onConnectProp : undefined}
          onEdgesDelete={!readOnly ? onEdgesDeleteProp : undefined}
          connectionMode={ConnectionMode.Loose}
          deleteKeyCode={readOnly ? [] : ["Backspace", "Delete"]}
          defaultEdgeOptions={{ type: "gsnEdge", interactionWidth: 25 }}
          nodeTypes={customNodeTypes}
          edgeTypes={customEdgeTypes}
          fitView
          fitViewOptions={{ padding: 0.15 }}
          attributionPosition="bottom-left"
          className="bg-muted/10"
        >
          <Background gap={20} size={1} />
          <Controls />
          <DiagramLegendPanel elements={elements} />
          {statusMsg && (
            <Panel
              position="bottom-center"
              className="bg-foreground text-background text-xs px-3 py-1.5 rounded-md shadow-md select-none"
            >
              {statusMsg}
            </Panel>
          )}
        </ReactFlow>
      </div>
    );
  },
);

export {
  SafetyCaseDiagramControl as SafetyCaseDiagram,
  type SafetyCaseDiagramControlProps as SafetyCaseDiagramProps,
  type SafetyCaseDiagramControlRef as SafetyCaseDiagramRef,
};

export default SafetyCaseDiagramControl;