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
  if (typeLower.includes("cont")) return "rounded-rectangle";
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

export function extractLevelOrder(lvl?: SafetyCaseLevelModel | null): number {
  if (!lvl) return 0;

  const code = (lvl.code || "").trim();
  const matchCode = code.match(/\d+/);
  if (matchCode) return parseInt(matchCode[0], 10);

  const name = (lvl.name || "").trim();
  const matchName = name.match(/\d+/);
  if (matchName) return parseInt(matchName[0], 10);

  const idNum = Number(lvl.id);
  return Number.isFinite(idNum) ? idNum : 0;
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
  P8: PILLAR_START_X + PILLAR_COLUMN_WIDTH * 7,
  "1": PILLAR_START_X,
  "2": PILLAR_START_X + PILLAR_COLUMN_WIDTH,
  "3": PILLAR_START_X + PILLAR_COLUMN_WIDTH * 2,
  "4": PILLAR_START_X + PILLAR_COLUMN_WIDTH * 3,
  "5": PILLAR_START_X + PILLAR_COLUMN_WIDTH * 4,
  "6": PILLAR_START_X + PILLAR_COLUMN_WIDTH * 5,
  "7": PILLAR_START_X + PILLAR_COLUMN_WIDTH * 6,
  "8": PILLAR_START_X + PILLAR_COLUMN_WIDTH * 7,
};

export function mapPillarColumns(
  levels: SafetyCaseLevelModel[] = [],
): Record<string | number, number> {
  const columnMap: Record<string | number, number> = { ...PILLAR_COLUMNS };

  const sortedLevels = [...levels].sort(
    (a, b) => extractLevelOrder(a) - extractLevelOrder(b),
  );

  sortedLevels.forEach((lvl, index) => {
    const codeUpper = (lvl.code || "").trim().toUpperCase();
    const order = extractLevelOrder(lvl);
    const xPos = PILLAR_START_X + index * PILLAR_COLUMN_WIDTH;

    columnMap[lvl.id] = xPos;
    columnMap[String(lvl.id)] = xPos;
    if (lvl.code) {
      columnMap[lvl.code] = xPos;
      columnMap[codeUpper] = xPos;
    }
    if (order > 0) {
      columnMap[order] = xPos;
      columnMap[String(order)] = xPos;
      columnMap[`P${order}`] = xPos;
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
  let effectiveLevels = levels;
  if (effectiveLevels.length === 0 && nodes.length > 0) {
    const discovered = new Set<string>();
    nodes.forEach((n) => {
      const codeUpper = (n.code || "").trim().toUpperCase();
      if (codeUpper === "G0" || codeUpper === "S0" || codeUpper === "C0") return;
      if (n.level_id !== null && n.level_id !== undefined) {
        const num = parseInt(String(n.level_id).replace(/\D/g, ""), 10);
        discovered.add(Number.isFinite(num) && num > 0 ? `P${num}` : String(n.level_id));
      } else {
        const match = (n.code || "").match(/^[A-Za-z]+(\d+)/);
        if (match && match[1] !== "0") {
          discovered.add(`P${match[1]}`);
        }
      }
    });

    if (discovered.size > 0) {
      effectiveLevels = Array.from(discovered)
        .sort((a, b) => {
          const numA = parseInt(a.replace(/\D/g, ""), 10) || 0;
          const numB = parseInt(b.replace(/\D/g, ""), 10) || 0;
          return numA - numB;
        })
        .map((key) => {
          const num = parseInt(key.replace(/\D/g, ""), 10);
          const pKey = Number.isFinite(num) && num > 0 ? `P${num}` : key.startsWith("P") ? key : `P${key}`;
          const levelId = Number.isFinite(num) && num > 0 ? num : key;
          return {
            id: levelId,
            code: pKey,
            name: Number.isFinite(num) && num > 0 ? `Pillar ${num}` : `Pillar ${key}`,
          };
        });
    }
  }

  const columnMap = mapPillarColumns(effectiveLevels);
  const sortedLevels = [...effectiveLevels].sort(
    (a, b) => extractLevelOrder(a) - extractLevelOrder(b),
  );
  const totalColumns = sortedLevels.length > 0 ? sortedLevels.length : 7;
  const middleColIndex = (totalColumns - 1) / 2;
  const centerX = PILLAR_START_X + middleColIndex * PILLAR_COLUMN_WIDTH;

  const nodeById = new Map<string, SafetyCaseModel>();
  nodes.forEach((n) => nodeById.set(String(n.id), n));

  // Identify top goal: explicit "G0", or first root goal without a level_id
  let topGoal = nodes.find((n) => (n.code || "").trim().toUpperCase() === "G0");
  if (!topGoal) {
    topGoal = nodes.find((n) => {
      const isRoot = n.parent_id == null || !nodeById.has(String(n.parent_id));
      const hasNoLevel = n.level_id === null || n.level_id === undefined;
      return isRoot && hasNoLevel && resolveGsnElement(n, elements).type === "goal";
    });
  }
  if (!topGoal) {
    topGoal = nodes.find((n) => {
      const isRoot = n.parent_id == null || !nodeById.has(String(n.parent_id));
      const hasNoLevel = n.level_id === null || n.level_id === undefined;
      return isRoot && hasNoLevel;
    });
  }

  const hasTopStructure = Boolean(
    topGoal ||
      nodes.some((n) => {
        const c = (n.code || "").trim().toUpperCase();
        return c === "G0" || c === "S0" || c === "C0";
      }),
  );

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
    const codeMatch = (node.code || "").match(/^[A-Za-z]+(\d+)/);
    if (codeMatch) {
      return `P${codeMatch[1]}`;
    }
    return null;
  };

  // Calculate hierarchical nested depth for each node
  const depthMap = new Map<string, number>();
  const calculateDepth = (nodeId: string, visited = new Set<string>()): number => {
    if (depthMap.has(nodeId)) return depthMap.get(nodeId)!;
    if (visited.has(nodeId)) return hasTopStructure ? 2 : 0;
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
      const defaultRootDepth = hasTopStructure ? 2 : 0;
      depthMap.set(nodeId, defaultRootDepth);
      return defaultRootDepth;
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

    if (hasTopStructure && parentDepth <= 1) {
      depthMap.set(nodeId, 2);
      return 2;
    }

    const depth = parentDepth + 1;
    depthMap.set(nodeId, depth);
    return depth;
  };

  nodes.forEach((n) => calculateDepth(String(n.id)));

  const positionMap = new Map<string, { x: number; y: number }>();

  const getNodeColumn = (
    node: SafetyCaseModel,
    effectiveLevelId: number | string | null | undefined,
  ): { x: number; colKey: string } => {
    let x: number | undefined;

    if (effectiveLevelId !== null && effectiveLevelId !== undefined) {
      if (columnMap[effectiveLevelId] !== undefined) {
        x = columnMap[effectiveLevelId];
      } else {
        const pKey = getPillarKey(effectiveLevelId);
        if (pKey && columnMap[pKey] !== undefined) {
          x = columnMap[pKey];
        }
      }
    }

    if (x === undefined) {
      const codeMatch = (node.code || "").match(/^[A-Za-z]+(\d+)/);
      if (codeMatch) {
        const pKey = `P${codeMatch[1]}`;
        if (columnMap[pKey] !== undefined) {
          x = columnMap[pKey];
        } else if (columnMap[codeMatch[1]] !== undefined) {
          x = columnMap[codeMatch[1]];
        }
      }
    }

    if (x === undefined) {
      const parentPos = node.parent_id ? positionMap.get(String(node.parent_id)) : undefined;
      x = parentPos ? parentPos.x : centerX;
    }

    return { x, colKey: String(x) };
  };

  const NODE_Y_STEP = 150;
  const ROW_GAP = 30;

  // Group non-top nodes by depth
  const depthGroups = new Map<number, SafetyCaseModel[]>();
  const minPillarDepth = hasTopStructure ? 2 : 0;
  let maxDepth = minPillarDepth;

  nodes.forEach((node) => {
    const codeUpper = (node.code || "").trim().toUpperCase();
    const elementInfo = resolveGsnElement(node, elements);
    const effectiveLevelId = getEffectiveLevelId(node);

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

    if (isTopGoal || isTopContext || isTopStrategy) {
      return;
    }

    const d = depthMap.get(String(node.id)) ?? minPillarDepth;
    if (d > maxDepth) maxDepth = d;
    if (!depthGroups.has(d)) {
      depthGroups.set(d, []);
    }
    depthGroups.get(d)!.push(node);
  });

  // Calculate base Y for each row (nested depth)
  const rowBaseY = new Map<number, number>();
  let currentY = hasTopStructure ? 300 : 50;

  for (let d = minPillarDepth; d <= maxDepth; d++) {
    rowBaseY.set(d, currentY);
    const nodesAtDepth = depthGroups.get(d) || [];

    const colCounts = new Map<string, number>();
    nodesAtDepth.forEach((n) => {
      const effLevel = getEffectiveLevelId(n);
      const { colKey } = getNodeColumn(n, effLevel);
      colCounts.set(colKey, (colCounts.get(colKey) || 0) + 1);
    });

    const maxColCount =
      colCounts.size > 0 ? Math.max(...Array.from(colCounts.values())) : 1;
    currentY += maxColCount * NODE_Y_STEP + ROW_GAP;
  }

  // Position top goal, context, and strategy
  nodes.forEach((node) => {
    const codeUpper = (node.code || "").trim().toUpperCase();
    const elementInfo = resolveGsnElement(node, elements);
    const effectiveLevelId = getEffectiveLevelId(node);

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
      positionMap.set(String(node.id), { x: centerX, y: 30 });
    } else if (isTopContext) {
      positionMap.set(String(node.id), { x: centerX - PILLAR_COLUMN_WIDTH, y: 30 });
    } else if (isTopStrategy) {
      positionMap.set(String(node.id), { x: centerX, y: 160 });
    }
  });

  // Position nested nodes level by level (rows) and pillar by pillar (columns)
  for (let d = minPillarDepth; d <= maxDepth; d++) {
    const nodesAtDepth = depthGroups.get(d) || [];
    const baseY = rowBaseY.get(d) ?? (hasTopStructure ? 300 : 50);

    const colMapInDepth = new Map<string, SafetyCaseModel[]>();
    nodesAtDepth.forEach((n) => {
      const effLevel = getEffectiveLevelId(n);
      const { colKey } = getNodeColumn(n, effLevel);
      if (!colMapInDepth.has(colKey)) {
        colMapInDepth.set(colKey, []);
      }
      colMapInDepth.get(colKey)!.push(n);
    });

    colMapInDepth.forEach((colNodes) => {
      colNodes.sort((a, b) => {
        const parentPosA = a.parent_id ? positionMap.get(String(a.parent_id)) : undefined;
        const parentPosB = b.parent_id ? positionMap.get(String(b.parent_id)) : undefined;

        if (parentPosA && parentPosB) {
          if (parentPosA.y !== parentPosB.y) return parentPosA.y - parentPosB.y;
          if (parentPosA.x !== parentPosB.x) return parentPosA.x - parentPosB.x;
        } else if (parentPosA && !parentPosB) {
          return -1;
        } else if (!parentPosA && parentPosB) {
          return 1;
        }

        return String(a.code || a.id).localeCompare(String(b.code || b.id), undefined, {
          numeric: true,
        });
      });

      colNodes.forEach((node, indexInCol) => {
        const effLevel = getEffectiveLevelId(node);
        const { x } = getNodeColumn(node, effLevel);
        const y = baseY + indexInCol * NODE_Y_STEP;
        positionMap.set(String(node.id), { x, y });
      });
    });
  }

  const flowNodes: Node[] = nodes.map((node) => {
    const pos = positionMap.get(String(node.id)) || { x: centerX, y: 300 };
    const elementInfo = resolveGsnElement(node, elements);
    const effectiveLevelId = getEffectiveLevelId(node);
    const matchedLevel = effectiveLevels.find(
      (lvl) =>
        lvl.id === effectiveLevelId ||
        (effectiveLevelId !== null &&
          effectiveLevelId !== undefined &&
          String(lvl.id) === String(effectiveLevelId)) ||
        (lvl.code &&
          effectiveLevelId !== null &&
          effectiveLevelId !== undefined &&
          String(lvl.code).toUpperCase() === String(effectiveLevelId).toUpperCase()) ||
        (effectiveLevelId !== null &&
          effectiveLevelId !== undefined &&
          extractLevelOrder(lvl) === parseInt(String(effectiveLevelId).replace(/\D/g, ""), 10)),
    );
    const pillarKey = matchedLevel?.code || getPillarKey(effectiveLevelId);
    const isTop =
      (topGoal && node.id === topGoal.id) ||
      (node.code || "").toUpperCase() === "G0" ||
      (node.code || "").toUpperCase() === "S0" ||
      (node.code || "").toUpperCase() === "C0";
    const pillarLabel = isTop ? "Top" : matchedLevel?.name || matchedLevel?.code || pillarKey || "Top";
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
        // type: "smoothstep",
        type: "bezier",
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
    (params: Connection) =>
      setEdges((eds) => addEdge({ ...params, type: "bezier" }, eds)),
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
      defaultEdgeOptions={{ type: "bezier" }}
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
              <span key={el.id} className="flex items-center gap-1.5">
                <span className={`w-2.5 h-2.5 inline-block ${badgeClass}`} />
                {el.type} {el.shape ? `(${el.shape})` : ""}
              </span>
            );
          })
        ) : (
          <>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-none bg-sky-500 inline-block" /> Goal
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-none bg-amber-500 skew-x-[-8deg] inline-block" /> Strategy
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" /> Evidence
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-slate-400 inline-block" /> Context
            </span>
          </>
        )}
      </Panel>
    </ReactFlow>
  );
}