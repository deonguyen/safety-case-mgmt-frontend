"use client";

import { useCallback, useEffect, useState } from "react";
import ReactFlow, {
  Background,
  Controls,
  MiniMap,
  Panel,
  useNodesState,
  useEdgesState,
  addEdge,
  Connection,
  Edge,
  Node,
  MarkerType,
} from "reactflow";
import "reactflow/dist/style.css";
import { nodeTypes } from "./gsn-node";
import { SafetyCaseModel } from "@/src/types/safety-case-model";
import { SafetyCaseLevelModel } from "@/src/types/safety-case-level-model";
import { GsnElementModel } from "@/src/types/gsn-element-model";
import { getSafetyCaseLevels } from "@/src/services/safety-case-service";
import { getGsnElements } from "@/src/services/gsn-service";

function getDefaultShape(type: string): string {
  const typeLower = type.toLowerCase();
  if (typeLower.includes("strat")) return "parallelogram";
  if (typeLower.includes("evid")) return "circle";
  if (typeLower.includes("cont")) return "rounded";
  return "rectangle";
}

function resolveGsnElement(
  node: SafetyCaseModel,
  elements: GsnElementModel[] = [],
): { type: string; shape: string; typeName: string } {
  if (node.type_id !== null && node.type_id !== undefined) {
    const matched = elements.find(
      (el) => el.id === node.type_id || String(el.id) === String(node.type_id),
    );
    if (matched) {
      const typeLower = (matched.type || "").toLowerCase();
      let resolvedType = "goal";
      if (typeLower.includes("strat")) resolvedType = "strategy";
      else if (typeLower.includes("evid")) resolvedType = "evidence";
      else if (typeLower.includes("cont")) resolvedType = "context";
      else if (typeLower.includes("goal")) resolvedType = "goal";

      return {
        type: resolvedType,
        shape: matched.shape || getDefaultShape(resolvedType),
        typeName: matched.type || resolvedType.charAt(0).toUpperCase() + resolvedType.slice(1),
      };
    }
  }

  const codeUpper = (node.code || "").trim().toUpperCase();
  let fallbackType = "goal";
  if (codeUpper.startsWith("C")) {
    fallbackType = "context";
  } else if (codeUpper.startsWith("SN") || codeUpper.startsWith("E")) {
    fallbackType = "evidence";
  } else if (codeUpper.startsWith("S")) {
    fallbackType = "strategy";
  }

  return {
    type: fallbackType,
    shape: getDefaultShape(fallbackType),
    typeName: fallbackType.charAt(0).toUpperCase() + fallbackType.slice(1),
  };
}

function getPillarKey(levelId?: number | null): string {
  if (levelId === null || levelId === undefined) return "";
  const str = String(levelId).trim().toUpperCase();
  if (str.startsWith("P")) {
    return str;
  }
  return `P${str}`;
}

export const PILLAR_START_X = 50;
export const PILLAR_COLUMN_WIDTH = 270;

export const PILLAR_COLUMNS: Record<string, number> = {
  P1: PILLAR_START_X,
  P2: PILLAR_START_X + PILLAR_COLUMN_WIDTH,
  P3: PILLAR_START_X + PILLAR_COLUMN_WIDTH * 2,
  P4: PILLAR_START_X + PILLAR_COLUMN_WIDTH * 3,
  P5: PILLAR_START_X + PILLAR_COLUMN_WIDTH * 4,
  P6: PILLAR_START_X + PILLAR_COLUMN_WIDTH * 5,
  P7: PILLAR_START_X + PILLAR_COLUMN_WIDTH * 6,
};

export function mapPillarColumns(
  levels: SafetyCaseLevelModel[] = [],
): Record<string | number, number> {
  const columnMap: Record<string | number, number> = { ...PILLAR_COLUMNS };

  const sortedLevels = [...levels].sort(
    (a, b) => (Number(a.id) || 0) - (Number(b.id) || 0),
  );

  sortedLevels.forEach((lvl, index) => {
    const codeUpper = (lvl.code || "").trim().toUpperCase();
    const pillarKey = getPillarKey(lvl.id);
    const xPos =
      (codeUpper && PILLAR_COLUMNS[codeUpper] !== undefined)
        ? PILLAR_COLUMNS[codeUpper]
        : PILLAR_COLUMNS[pillarKey] ??
          PILLAR_START_X + index * PILLAR_COLUMN_WIDTH;

    columnMap[lvl.id] = xPos;
    columnMap[String(lvl.id)] = xPos;
    if (lvl.code) {
      columnMap[lvl.code] = xPos;
      columnMap[codeUpper] = xPos;
    }
    if (pillarKey) {
      columnMap[pillarKey] = xPos;
    }
  });

  return columnMap;
}

export function layoutSafetyCases(
  nodes: SafetyCaseModel[],
  levels: SafetyCaseLevelModel[] = [],
  elements: GsnElementModel[] = [],
): {
  flowNodes: Node[];
  flowEdges: Edge[];
} {
  const columnMap = mapPillarColumns(levels);
  const pillarYOffsets: Record<string | number, number> = {
    center: 300,
  };

  levels.forEach((lvl) => {
    pillarYOffsets[lvl.id] = 300;
    pillarYOffsets[String(lvl.id)] = 300;
    if (lvl.code) {
      pillarYOffsets[lvl.code] = 300;
      pillarYOffsets[lvl.code.toUpperCase()] = 300;
    }
    const pillarKey = getPillarKey(lvl.id);
    if (pillarKey) {
      pillarYOffsets[pillarKey] = 300;
    }
  });

  for (let i = 1; i <= 7; i++) {
    if (!pillarYOffsets[`P${i}`]) {
      pillarYOffsets[`P${i}`] = 300;
    }
  }

  const centerX =
    levels.length > 0 ? (columnMap[levels[Math.floor(levels.length / 2)]?.id] ?? 860) : 860;

  const nodeById = new Map<string, SafetyCaseModel>();
  nodes.forEach((n) => nodeById.set(String(n.id), n));

  // Identify top goal: explicit "G0", or first root goal, or first root node
  let topGoal = nodes.find((n) => (n.code || "").trim().toUpperCase() === "G0");
  if (!topGoal) {
    topGoal = nodes.find((n) => {
      const isRoot = n.parent_id == null || !nodeById.has(String(n.parent_id));
      return isRoot && resolveGsnElement(n, elements).type === "goal";
    });
  }
  if (!topGoal) {
    topGoal = nodes.find(
      (n) => n.parent_id == null || !nodeById.has(String(n.parent_id)),
    );
  }

  // Helper to inherit level_id from parent if not set
  const getEffectiveLevelId = (node: SafetyCaseModel): number | string | null | undefined => {
    if (node.level_id !== null && node.level_id !== undefined) {
      return node.level_id;
    }
    let curr = node;
    const visited = new Set<string>();
    while (curr.parent_id !== null && curr.parent_id !== undefined) {
      const pId = String(curr.parent_id);
      if (visited.has(pId)) break;
      visited.add(pId);
      const parent = nodeById.get(pId);
      if (!parent) break;
      if (parent.level_id !== null && parent.level_id !== undefined) {
        return parent.level_id;
      }
      curr = parent;
    }
    return null;
  };

  // Calculate hierarchical nested depth for each node
  const depthMap = new Map<string, number>();
  const calculateDepth = (nodeId: string, visited = new Set<string>()): number => {
    if (depthMap.has(nodeId)) return depthMap.get(nodeId)!;
    if (visited.has(nodeId)) return 0;
    visited.add(nodeId);

    const node = nodeById.get(nodeId);
    if (!node) return 0;

    const codeUpper = (node.code || "").trim().toUpperCase();
    if (node.id === topGoal?.id || codeUpper === "G0" || codeUpper === "C0") {
      depthMap.set(nodeId, 0);
      return 0;
    }
    if (codeUpper === "S0") {
      depthMap.set(nodeId, 1);
      return 1;
    }

    if (
      node.parent_id === null ||
      node.parent_id === undefined ||
      !nodeById.has(String(node.parent_id))
    ) {
      const depth = resolveGsnElement(node, elements).type === "goal" ? 0 : 1;
      depthMap.set(nodeId, depth);
      return depth;
    }

    const parentDepth = calculateDepth(String(node.parent_id), visited);
    const el = resolveGsnElement(node, elements);

    if (String(node.parent_id) === String(topGoal?.id)) {
      if (el.type === "context") {
        depthMap.set(nodeId, 0);
        return 0;
      }
      if (el.type === "strategy") {
        depthMap.set(nodeId, 1);
        return 1;
      }
    }

    const depth = Math.max(parentDepth + 1, 2);
    depthMap.set(nodeId, depth);
    return depth;
  };

  nodes.forEach((n) => calculateDepth(String(n.id)));

  const getPillarY = (key: string | number): number => {
    return pillarYOffsets[key] ?? 300;
  };

  const updatePillarY = (key: string | number, newY: number) => {
    pillarYOffsets[key] = newY;
    pillarYOffsets[String(key)] = newY;
    const matched = levels.find(
      (lvl) =>
        lvl.id === key ||
        String(lvl.id) === String(key) ||
        (lvl.code && lvl.code.toUpperCase() === String(key).toUpperCase()),
    );
    if (matched) {
      pillarYOffsets[matched.id] = newY;
      pillarYOffsets[String(matched.id)] = newY;
      if (matched.code) {
        pillarYOffsets[matched.code] = newY;
        pillarYOffsets[matched.code.toUpperCase()] = newY;
      }
      const pKey = getPillarKey(matched.id);
      if (pKey) {
        pillarYOffsets[pKey] = newY;
      }
    }
  };

  // Sort nodes hierarchically by depth so parents are positioned prior to children
  const sortedNodes = [...nodes].sort((a, b) => {
    const isTopA = a.id === topGoal?.id || (a.code || "").toUpperCase() === "G0";
    const isTopB = b.id === topGoal?.id || (b.code || "").toUpperCase() === "G0";
    if (isTopA && !isTopB) return -1;
    if (!isTopA && isTopB) return 1;

    const isC0A = (a.code || "").toUpperCase() === "C0";
    const isC0B = (b.code || "").toUpperCase() === "C0";
    if (isC0A && !isC0B) return -1;
    if (!isC0A && isC0B) return 1;

    const isS0A = (a.code || "").toUpperCase() === "S0";
    const isS0B = (b.code || "").toUpperCase() === "S0";
    if (isS0A && !isS0B) return -1;
    if (!isS0A && isS0B) return 1;

    const depthA = depthMap.get(String(a.id)) ?? 0;
    const depthB = depthMap.get(String(b.id)) ?? 0;
    if (depthA !== depthB) {
      return depthA - depthB;
    }

    const lvlA = getEffectiveLevelId(a);
    const lvlB = getEffectiveLevelId(b);
    const xA =
      lvlA !== null && lvlA !== undefined && columnMap[lvlA] !== undefined
        ? columnMap[lvlA]
        : centerX;
    const xB =
      lvlB !== null && lvlB !== undefined && columnMap[lvlB] !== undefined
        ? columnMap[lvlB]
        : centerX;
    if (xA !== xB) return xA - xB;

    return String(a.code || a.id).localeCompare(String(b.code || b.id));
  });

  const positionMap = new Map<string, { x: number; y: number }>();

  sortedNodes.forEach((node) => {
    let x = centerX;
    let y = 30;

    const codeUpper = (node.code || "").toUpperCase();
    const elementInfo = resolveGsnElement(node, elements);
    const effectiveLevelId = getEffectiveLevelId(node);

    const matchedLevel = levels.find(
      (lvl) =>
        lvl.id === effectiveLevelId ||
        (effectiveLevelId !== null &&
          effectiveLevelId !== undefined &&
          String(lvl.id) === String(effectiveLevelId)) ||
        (lvl.code &&
          effectiveLevelId !== null &&
          effectiveLevelId !== undefined &&
          String(lvl.code).toUpperCase() === String(effectiveLevelId).toUpperCase()),
    );

    const pillarKey = matchedLevel?.code || getPillarKey(effectiveLevelId);
    const pillarLabel = matchedLevel?.name || matchedLevel?.code || pillarKey || "Top";

    const isTopGoal = node.id === topGoal?.id || codeUpper === "G0";
    const isTopContext =
      codeUpper === "C0" ||
      (Boolean(topGoal) &&
        String(node.parent_id) === String(topGoal?.id) &&
        elementInfo.type === "context" &&
        !effectiveLevelId);
    const isTopStrategy =
      codeUpper === "S0" ||
      (Boolean(topGoal) &&
        String(node.parent_id) === String(topGoal?.id) &&
        elementInfo.type === "strategy" &&
        !effectiveLevelId);

    if (isTopGoal) {
      x = centerX;
      y = 30;
    } else if (isTopContext) {
      x = centerX - 270;
      y = 30;
    } else if (isTopStrategy) {
      x = centerX;
      y = 160;
    } else {
      let offsetKey: string | number = "center";
      if (
        effectiveLevelId !== null &&
        effectiveLevelId !== undefined &&
        columnMap[effectiveLevelId] !== undefined
      ) {
        x = columnMap[effectiveLevelId];
        offsetKey = matchedLevel ? matchedLevel.id : effectiveLevelId;
      } else if (pillarKey && columnMap[pillarKey] !== undefined) {
        x = columnMap[pillarKey];
        offsetKey = pillarKey;
      } else {
        const parentPos = node.parent_id ? positionMap.get(String(node.parent_id)) : undefined;
        x = parentPos ? parentPos.x : centerX;
        offsetKey = "center";
      }

      const depth = depthMap.get(String(node.id)) ?? 2;
      const parentPos = node.parent_id ? positionMap.get(String(node.parent_id)) : undefined;
      const depthMinY = depth >= 2 ? 300 + (depth - 2) * 130 : 30 + depth * 130;
      const parentMinY = parentPos ? parentPos.y + 130 : 300;
      const currentPillarY = getPillarY(offsetKey);

      y = Math.max(depthMinY, parentMinY, currentPillarY);
      updatePillarY(offsetKey, y + 130);
    }

    positionMap.set(String(node.id), { x, y });
  });

  const flowNodes: Node[] = nodes.map((node) => {
    const pos = positionMap.get(String(node.id)) || { x: centerX, y: 300 };
    const elementInfo = resolveGsnElement(node, elements);
    const effectiveLevelId = getEffectiveLevelId(node);
    const matchedLevel = levels.find(
      (lvl) =>
        lvl.id === effectiveLevelId ||
        (effectiveLevelId !== null &&
          effectiveLevelId !== undefined &&
          String(lvl.id) === String(effectiveLevelId)) ||
        (lvl.code &&
          effectiveLevelId !== null &&
          effectiveLevelId !== undefined &&
          String(lvl.code).toUpperCase() === String(effectiveLevelId).toUpperCase()),
    );
    const pillarKey = matchedLevel?.code || getPillarKey(effectiveLevelId);
    const pillarLabel = matchedLevel?.name || matchedLevel?.code || pillarKey || "Top";
    const title = node.name
      ? node.code && !node.name.toUpperCase().startsWith(node.code.toUpperCase())
        ? `${node.code}: ${node.name}`
        : node.name
      : node.code || `SC-${node.id}`;

    return {
      id: String(node.id),
      type: "gsnNode",
      position: pos,
      data: {
        id: node.code || String(node.id),
        pillarId: pillarLabel,
        type: elementInfo.type,
        shape: elementInfo.shape,
        typeName: elementInfo.typeName,
        title,
        description: node.statement || "",
      },
    };
  });

  const validNodeIds = new Set(nodes.map((n) => String(n.id)));

  const flowEdges: Edge[] = nodes
    .filter(
      (n) =>
        n.parent_id !== null &&
        n.parent_id !== undefined &&
        validNodeIds.has(String(n.parent_id)),
    )
    .map((n) => {
      const isContext = resolveGsnElement(n, elements).type === "context";
      const sourceId = String(n.parent_id);
      const targetId = String(n.id);

      return {
        id: `e-${sourceId}-${targetId}`,
        source: sourceId,
        target: targetId,
        type: "smoothstep",
        style: {
          stroke: isContext ? "#94a3b8" : "#0284c7",
          strokeWidth: 2,
          strokeDasharray: isContext ? "5 5" : undefined,
        },
        markerEnd: isContext
          ? undefined
          : {
              type: MarkerType.ArrowClosed,
              color: "#0284c7",
              width: 16,
              height: 16,
            },
      };
    });

  return { flowNodes, flowEdges };
}

interface SafetyCaseDiagramProps {
  safetyCases: SafetyCaseModel[];
  levels?: SafetyCaseLevelModel[];
  elements?: GsnElementModel[];
  onNodeClick?: (safetyCase: SafetyCaseModel) => void;
}

export function SafetyCaseDiagram({
  safetyCases,
  levels: propLevels,
  elements: propElements,
  onNodeClick,
}: SafetyCaseDiagramProps) {
  const [levels, setLevels] = useState<SafetyCaseLevelModel[]>(propLevels || []);
  const [elements, setElements] = useState<GsnElementModel[]>(propElements || []);
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);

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
      .catch((err) => {
        console.error("Failed to fetch safety case levels:", err);
      });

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
      .catch((err) => {
        console.error("Failed to fetch GSN elements:", err);
      });

    return () => {
      isMounted = false;
    };
  }, [propElements]);

  useEffect(() => {
    const { flowNodes, flowEdges } = layoutSafetyCases(safetyCases, levels, elements);
    setNodes(flowNodes);
    setEdges(flowEdges);
  }, [safetyCases, levels, elements, setNodes, setEdges]);

  const onConnect = useCallback(
    (params: Connection) => setEdges((eds) => addEdge(params, eds)),
    [setEdges],
  );

  const handleNodeClick = useCallback(
    (_: React.MouseEvent, flowNode: Node) => {
      const matched = safetyCases.find((sc) => String(sc.id) === flowNode.id);
      if (matched && onNodeClick) {
        onNodeClick(matched);
      }
    },
    [safetyCases, onNodeClick],
  );

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      onNodesChange={onNodesChange}
      onEdgesChange={onEdgesChange}
      onNodeClick={handleNodeClick}
      onConnect={onConnect}
      nodeTypes={nodeTypes}
      fitView
      attributionPosition="bottom-left"
      className="bg-muted/10"
    >
      <Background gap={20} size={1} />
      <Controls />
      <MiniMap
        nodeStrokeColor="#0284c7"
        nodeColor="#e0f2fe"
        maskColor="rgba(0, 0, 0, 0.05)"
        className="border rounded-md shadow-xs"
      />
      <Panel
        position="top-left"
        className="bg-background/90 backdrop-blur-xs p-2 rounded-md border text-xs text-muted-foreground flex items-center gap-4 shadow-xs"
      >
        {elements.length > 0 ? (
          elements.map((el) => {
            const typeLower = el.type.toLowerCase();
            const badgeClass = typeLower.includes("goal")
              ? "bg-sky-500 rounded-xs"
              : typeLower.includes("strat")
              ? "bg-amber-500 skew-x-[-8deg] rounded-xs"
              : typeLower.includes("evid")
              ? "bg-emerald-500 rounded-full"
              : "bg-slate-400 rounded-full";
            return (
              <span key={el.id} className="flex items-center gap-1.5 capitalize">
                <span className={`w-2.5 h-2.5 inline-block ${badgeClass}`} />
                {el.type} {el.shape ? `(${el.shape})` : ""}
              </span>
            );
          })
        ) : (
          <>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-sky-500 inline-block" /> Goal
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-amber-500 skew-x-[-8deg] inline-block" /> Strategy
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" /> Evidence
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-400 inline-block" /> Context
            </span>
          </>
        )}
      </Panel>
    </ReactFlow>
  );
}