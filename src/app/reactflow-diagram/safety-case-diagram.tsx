"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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
  ConnectionMode,
} from "reactflow";
import "reactflow/dist/style.css";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faTrash } from "@fortawesome/free-solid-svg-icons";
import { nodeTypes } from "./gsn-node";
import { SafetyCaseModel } from "@/src/types/safety-case-model";
import { SafetyCaseLevelModel } from "@/src/types/safety-case-level-model";
import { GsnElementModel } from "@/src/types/gsn-element-model";
import { getSafetyCaseLevels } from "@/src/services/safety-case-service";
import { getGsnElements } from "@/src/services/gsn-service";
import {
  getSafetyCaseLayouts,
  createSafetyCaseLayout,
  updateSafetyCaseLayout,
  deleteSafetyCaseLayout,
} from "@/src/services/safety-case-layout-service";
import { SafetyCaseLayoutModel } from "@/src/types/safety-case-layout-model";

function getDefaultShape(type: string): string {
  const typeLower = type.toLowerCase();
  if (typeLower.includes("strat")) return "parallelogram";
  if (typeLower.includes("evid")) return "circle";
  if (typeLower.includes("assump") || typeLower.includes("justif")) return "oval";
  if (typeLower.includes("cont")) return "rounded-rectangle";
  return "rectangle";
}

export function isContextualElement(type: string): boolean {
  const typeLower = type.toLowerCase();
  return (
    typeLower.includes("cont") ||
    typeLower.includes("assump") ||
    typeLower.includes("justif")
  );
}

function getSubtreeNodeAndEdgeIds(
  rootId: string,
  edgesList: Edge[],
): { nodeIds: Set<string>; edgeIds: Set<string> } {
  const nodeIds = new Set<string>([rootId]);
  const edgeIds = new Set<string>();
  const queue = [rootId];

  while (queue.length > 0) {
    const curr = queue.shift()!;
    for (const edge of edgesList) {
      if (edge.source === curr) {
        edgeIds.add(edge.id);
        if (!nodeIds.has(edge.target)) {
          nodeIds.add(edge.target);
          queue.push(edge.target);
        }
      }
    }
  }

  return { nodeIds, edgeIds };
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
      else if (typeLower.includes("assump")) resolvedType = "assumption";
      else if (typeLower.includes("justif")) resolvedType = "justification";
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
  } else if (codeUpper.startsWith("A")) {
    fallbackType = "assumption";
  } else if (codeUpper.startsWith("J")) {
    fallbackType = "justification";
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

export const PILLAR_START_X = 80;
export const PILLAR_COLUMN_WIDTH = 320;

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
  savedPositions?: Record<string, { x: number; y: number }> | null,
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
      if (isContextualElement(el.type)) {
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

  const NODE_Y_STEP = 180;
  const ROW_GAP = 60;

  // Group non-top nodes by depth
  const depthGroups = new Map<number, SafetyCaseModel[]>();
  const minPillarDepth = hasTopStructure ? 2 : 0;
  let maxDepth = minPillarDepth;

  nodes.forEach((node) => {
    const codeUpper = (node.code || "").trim().toUpperCase();
    const elementInfo = resolveGsnElement(node, elements);
    const effectiveLevelId = getEffectiveLevelId(node);

    const isTopGoal = node.id === topGoal?.id || codeUpper === "G0";
    const isContextual = isContextualElement(elementInfo.type);
    const isTopContext =
      codeUpper === "C0" ||
      codeUpper === "A0" ||
      codeUpper === "J0" ||
      (Boolean(topGoal) &&
        String(node.parent_id) === String(topGoal?.id) &&
        isContextual);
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
  let currentY = hasTopStructure ? 380 : 60;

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

  // Position top goal, context, and strategy with balanced left/right distribution
  let topContextLeftCount = 0;
  let topContextRightCount = 0;
  const leftContextX = centerX - PILLAR_COLUMN_WIDTH;
  const rightContextX = centerX + PILLAR_COLUMN_WIDTH;

  nodes.forEach((node) => {
    const codeUpper = (node.code || "").trim().toUpperCase();
    const elementInfo = resolveGsnElement(node, elements);
    const effectiveLevelId = getEffectiveLevelId(node);

    const isTopGoal = node.id === topGoal?.id || codeUpper === "G0";
    const isContextual = isContextualElement(elementInfo.type);
    const isTopContext =
      codeUpper === "C0" ||
      codeUpper === "A0" ||
      codeUpper === "J0" ||
      (Boolean(topGoal) &&
        String(node.parent_id) === String(topGoal?.id) &&
        isContextual);
    const isTopStrategy =
      codeUpper === "S0" ||
      (Boolean(topGoal) &&
        String(node.parent_id) === String(topGoal?.id) &&
        elementInfo.type === "strategy" &&
        !effectiveLevelId);

    if (isTopGoal) {
      positionMap.set(String(node.id), { x: centerX, y: 40 });
    } else if (isTopContext) {
      // Distribute top contexts symmetrically on left and right of G0/S0
      const canPlaceLeft = leftContextX >= 40;
      const placeOnLeft =
        canPlaceLeft && topContextLeftCount <= topContextRightCount;

      if (placeOnLeft) {
        positionMap.set(String(node.id), {
          x: leftContextX,
          y: 40 + topContextLeftCount * 160,
        });
        topContextLeftCount++;
      } else {
        positionMap.set(String(node.id), {
          x: rightContextX,
          y: 40 + topContextRightCount * 160,
        });
        topContextRightCount++;
      }
    } else if (isTopStrategy) {
      positionMap.set(String(node.id), { x: centerX, y: 200 });
    }
  });

  // Position nested nodes level by level (rows) and pillar by pillar (columns)
  for (let d = minPillarDepth; d <= maxDepth; d++) {
    const nodesAtDepth = depthGroups.get(d) || [];
    const baseY = rowBaseY.get(d) ?? (hasTopStructure ? 380 : 60);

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

  // Apply custom saved positions only if they exist and match current diagram nodes.
  // Otherwise, retain the default algorithmic layout generated above.
  const hasMatchingPositions = Boolean(
    savedPositions &&
      Object.keys(savedPositions).length > 0 &&
      nodes.some((n) => savedPositions[String(n.id)] !== undefined),
  );

  if (hasMatchingPositions && savedPositions) {
    Object.entries(savedPositions).forEach(([id, pos]) => {
      if (
        pos &&
        typeof pos.x === "number" &&
        !isNaN(pos.x) &&
        typeof pos.y === "number" &&
        !isNaN(pos.y)
      ) {
        positionMap.set(id, pos);
      }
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
      const elementInfo = resolveGsnElement(n, elements);
      const isContext = isContextualElement(elementInfo.type);
      const sourceId = String(n.parent_id);
      const targetId = String(n.id);
      const sourcePos = positionMap.get(sourceId);
      const targetPos = positionMap.get(targetId);

      let sourceHandle: string;
      let targetHandle: string;

      if (isContext) {
        // Context, Assumption, Justification: use side connectors
        if (sourcePos && targetPos) {
          if (targetPos.x < sourcePos.x) {
            sourceHandle = "source-left";
            targetHandle = "target-right";
          } else if (targetPos.x > sourcePos.x) {
            sourceHandle = "source-right";
            targetHandle = "target-left";
          } else {
            sourceHandle = "source-right";
            targetHandle = "target-right";
          }
        } else {
          sourceHandle = "source-left";
          targetHandle = "target-right";
        }
      } else {
        // Goal, Strategy, Solution: use bottom/top connectors
        sourceHandle = "source-bottom";
        targetHandle = "target-top";
      }

      return {
        id: `e-${sourceId}-${targetId}`,
        source: sourceId,
        target: targetId,
        sourceHandle,
        targetHandle,
        type: isContext ? "smoothstep" : "bezier",
        style: {
          stroke: isContext ? "#94a3b8" : "#0284c7",
          strokeWidth: 2,
          strokeDasharray: isContext ? "5 5" : undefined,
        },
        markerEnd: isContext
          ? {
              type: MarkerType.Arrow,
              color: "#94a3b8",
              width: 14,
              height: 14,
            }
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
  onNodeContextMenu?: (safetyCase: SafetyCaseModel, event: React.MouseEvent) => void;
  storageKey?: string;
  onSaveLayout?: (layout: Record<string, { x: number; y: number }>) => void;
  onConnect?: (connection: Connection) => void;
  onEdgesDelete?: (edges: Edge[]) => void;
}

export function SafetyCaseDiagram({
  safetyCases,
  levels: propLevels,
  elements: propElements,
  onNodeClick,
  onNodeContextMenu,
  storageKey = "safety_case_diagram_layout",
  onSaveLayout,
  onConnect: onConnectProp,
  onEdgesDelete: onEdgesDeleteProp,
}: SafetyCaseDiagramProps) {
  const [levels, setLevels] = useState<SafetyCaseLevelModel[]>(propLevels || []);
  const [elements, setElements] = useState<GsnElementModel[]>(propElements || []);
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [savedPositions, setSavedPositions] = useState<Record<
    string,
    { x: number; y: number }
  > | null>(null);
  const [layoutRecord, setLayoutRecord] = useState<SafetyCaseLayoutModel | null>(null);
  const [isSavingLayout, setIsSavingLayout] = useState(false);
  const [isLoadingLayout, setIsLoadingLayout] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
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
    if (!edgeMenu) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (edgeMenuRef.current && edgeMenuRef.current.contains(e.target as Node)) {
        return;
      }
      setEdgeMenu(null);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setEdgeMenu(null);
    };

    const timer = setTimeout(() => {
      window.addEventListener("click", handleClickOutside);
      window.addEventListener("contextmenu", handleClickOutside);
    }, 0);

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      clearTimeout(timer);
      window.removeEventListener("click", handleClickOutside);
      window.removeEventListener("contextmenu", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [edgeMenu]);

  // Load saved layout from database
  const loadLayoutFromBackend = useCallback(async (showFeedback = false) => {
    if (!storageKey) return;
    setIsLoadingLayout(true);
    try {
      const res = await getSafetyCaseLayouts(undefined, 50, storageKey);
      const matched = res.safetyCaseLayouts?.find(
        (l) => l.name === storageKey,
      );

      if (matched && matched.layout && typeof matched.layout === "object") {
        const positions = matched.layout as Record<string, { x: number; y: number }>;
        setLayoutRecord(matched);
        setSavedPositions(positions);
        if (showFeedback) {
          setStatusMsg("Layout loaded from database");
          setTimeout(() => setStatusMsg(null), 2500);
        }
        return;
      }
      else
      {
        setSavedPositions(null);
        setLayoutRecord(null);
        if (showFeedback) {
          setStatusMsg("No saved layout found");
          setTimeout(() => setStatusMsg(null), 2500);
        }
      }
    } catch (e) {
      console.error("Failed to load saved layout:", e);
      if (showFeedback) {
        setStatusMsg("Error loading layout");
        setTimeout(() => setStatusMsg(null), 2500);
      }
    } finally {
      setIsLoadingLayout(false);
    }
  }, [storageKey]);

  useEffect(() => {
    loadLayoutFromBackend(false);
  }, [loadLayoutFromBackend]);

  useEffect(() => {
    const { flowNodes, flowEdges } = layoutSafetyCases(
      safetyCases,
      levels,
      elements,
      savedPositions,
    );
    setNodes(flowNodes);
    setEdges(flowEdges);
    setSelectedNodeId(null);
  }, [safetyCases, levels, elements, savedPositions, setNodes, setEdges]);

  useEffect(() => {
    if (!selectedNodeId) {
      setNodes((prevNodes) =>
        prevNodes.map((node) => {
          if (!node.data.isDimmed && !node.data.isHighlighted && !node.data.isRootSelected) {
            return node;
          }
          return {
            ...node,
            data: {
              ...node.data,
              isDimmed: false,
              isHighlighted: false,
              isRootSelected: false,
            },
          };
        }),
      );

      setEdges((prevEdges) =>
        prevEdges.map((edge) => {
          if (edge.style?.opacity === undefined && edge.style?.filter === undefined) {
            return edge;
          }
          const { opacity, filter, ...restStyle } = edge.style || {};
          return {
            ...edge,
            style: restStyle,
          };
        }),
      );
      return;
    }

    setEdges((prevEdges) => {
      const { nodeIds: subtreeNodeIds, edgeIds: subtreeEdgeIds } =
        getSubtreeNodeAndEdgeIds(selectedNodeId, prevEdges);

      setNodes((prevNodes) =>
        prevNodes.map((node) => {
          const isRoot = node.id === selectedNodeId;
          const isChild = subtreeNodeIds.has(node.id) && !isRoot;
          const isDimmed = !subtreeNodeIds.has(node.id);

          return {
            ...node,
            data: {
              ...node.data,
              isRootSelected: isRoot,
              isHighlighted: isChild,
              isDimmed,
            },
          };
        }),
      );

      return prevEdges.map((edge) => {
        const isHighlighted = subtreeEdgeIds.has(edge.id);
        return {
          ...edge,
          style: {
            ...edge.style,
            opacity: isHighlighted ? 1 : 0.15,
            filter: isHighlighted ? undefined : "blur(1px)",
          },
        };
      });
    });
  }, [selectedNodeId]);

  const handleSaveLayout = useCallback(async () => {
    const currentPositions: Record<string, { x: number; y: number }> = {};
    nodes.forEach((n) => {
      currentPositions[n.id] = { ...n.position };
    });

    setIsSavingLayout(true);
    setStatusMsg("Saving layout...");

    try {
      setSavedPositions(currentPositions);
      if (onSaveLayout) {
        onSaveLayout(currentPositions);
      }

      // Check if layout record exists on backend to update or create
      let activeRecord = layoutRecord;
      if (!activeRecord) {
        const checkRes = await getSafetyCaseLayouts(undefined, 20, storageKey);
        activeRecord =
          checkRes.safetyCaseLayouts?.find((l) => l.name === storageKey) || null;
      }

      if (activeRecord && activeRecord.id) {
        const updateRes = await updateSafetyCaseLayout(activeRecord.id, {
          layout: currentPositions,
        });
        if (updateRes.success && updateRes.safetyCaseLayout) {
          setLayoutRecord(updateRes.safetyCaseLayout);
          setStatusMsg("Layout saved to database!");
        } else {
          setStatusMsg(updateRes.error || "Failed to update layout");
        }
      } else {
        const createRes = await createSafetyCaseLayout({
          name: storageKey,
          layout: currentPositions,
        });
        if (createRes.success && createRes.safetyCaseLayout) {
          setLayoutRecord(createRes.safetyCaseLayout);
          setStatusMsg("Layout saved to database!");
        } else {
          setStatusMsg(createRes.error || "Failed to create layout");
        }
      }
    } catch (e) {
      console.error("Failed to save layout to backend:", e);
      setStatusMsg("Failed to save to database");
    } finally {
      setIsSavingLayout(false);
      setTimeout(() => setStatusMsg(null), 2500);
    }
  }, [nodes, storageKey, onSaveLayout, layoutRecord]);

  const handleLoadLayout = useCallback(() => {
    loadLayoutFromBackend(true);
  }, [loadLayoutFromBackend]);

  const handleResetAutoLayout = useCallback(async () => {
    setIsSavingLayout(true);
    setStatusMsg("Resetting layout...");

    try {
      let recordToDelete = layoutRecord;
      if (!recordToDelete && storageKey) {
        const checkRes = await getSafetyCaseLayouts(undefined, 20, storageKey);
        recordToDelete =
          checkRes.safetyCaseLayouts?.find((l) => l.name === storageKey) || null;
      }

      if (recordToDelete && recordToDelete.id) {
        const deleteRes = await deleteSafetyCaseLayout(recordToDelete.id);
        if (!deleteRes.success) {
          console.error("Failed to delete layout on backend:", deleteRes.error);
        }
      }
    } catch (err) {
      console.error("Failed to delete layout on backend:", err);
    } finally {
      setLayoutRecord(null);
      setSavedPositions(null);
      const { flowNodes, flowEdges } = layoutSafetyCases(
        safetyCases,
        levels,
        elements,
        null,
      );
      setNodes(flowNodes);
      setEdges(flowEdges);
      setIsSavingLayout(false);
      setStatusMsg("Auto layout reset");
      setTimeout(() => setStatusMsg(null), 2500);
    }
  }, [
    layoutRecord,
    storageKey,
    safetyCases,
    levels,
    elements,
    setNodes,
    setEdges,
  ]);

  const onConnect = useCallback(
    (params: Connection) => {
      if (!params.source || !params.target || params.source === params.target) {
        return;
      }

      const targetNode = safetyCases.find((sc) => String(sc.id) === params.target);
      const targetElement = targetNode ? resolveGsnElement(targetNode, elements) : null;
      const isContext = targetElement ? isContextualElement(targetElement.type) : false;

      const sourceFlowNode = nodes.find((n) => n.id === params.source);
      const targetFlowNode = nodes.find((n) => n.id === params.target);

      let sourceHandle: string;
      let targetHandle: string;

      if (isContext) {
        if (sourceFlowNode && targetFlowNode) {
          if (targetFlowNode.position.x < sourceFlowNode.position.x) {
            sourceHandle = params.sourceHandle || "source-left";
            targetHandle = params.targetHandle || "target-right";
          } else {
            sourceHandle = params.sourceHandle || "source-right";
            targetHandle = params.targetHandle || "target-left";
          }
        } else {
          sourceHandle = params.sourceHandle || "source-left";
          targetHandle = params.targetHandle || "target-right";
        }
      } else {
        sourceHandle = params.sourceHandle || "source-bottom";
        targetHandle = params.targetHandle || "target-top";
      }

      const newEdge: Edge = {
        ...params,
        id: `e-${params.source}-${params.target}`,
        sourceHandle,
        targetHandle,
        type: isContext ? "smoothstep" : "bezier",
        style: {
          stroke: isContext ? "#94a3b8" : "#0284c7",
          strokeWidth: 2,
          strokeDasharray: isContext ? "5 5" : undefined,
        },
        markerEnd: isContext
          ? { type: MarkerType.Arrow, color: "#94a3b8", width: 14, height: 14 }
          : { type: MarkerType.ArrowClosed, color: "#0284c7", width: 16, height: 16 },
      };

      setEdges((eds) => addEdge(newEdge, eds));
      if (onConnectProp) {
        onConnectProp(params);
      }
      setStatusMsg("Connector created");
      setTimeout(() => setStatusMsg(null), 2500);
    },
    [safetyCases, elements, nodes, onConnectProp, setEdges],
  );

  const isValidConnection = useCallback((connection: Connection) => {
    if (!connection.source || !connection.target) return false;
    return connection.source !== connection.target;
  }, []);

  const handleEdgeClickOrContextMenu = useCallback(
    (event: React.MouseEvent, edge: Edge) => {
      event.preventDefault();
      event.stopPropagation();

      const sourceNode = safetyCases.find((sc) => String(sc.id) === edge.source);
      const targetNode = safetyCases.find((sc) => String(sc.id) === edge.target);

      const sourceTitle = sourceNode
        ? sourceNode.code || sourceNode.name || `Node #${sourceNode.id}`
        : `Node #${edge.source}`;
      const targetTitle = targetNode
        ? targetNode.code || targetNode.name || `Node #${targetNode.id}`
        : `Node #${edge.target}`;

      setEdgeMenu({
        id: edge.id,
        x: event.clientX,
        y: event.clientY,
        sourceTitle,
        targetTitle,
      });
    },
    [safetyCases],
  );

  const handleDeleteEdge = useCallback(
    (edgeId: string) => {
      setEdges((eds) => {
        const edgeToDelete = eds.find((e) => e.id === edgeId);
        if (edgeToDelete && onEdgesDeleteProp) {
          onEdgesDeleteProp([edgeToDelete]);
        }
        return eds.filter((e) => e.id !== edgeId);
      });
      setEdgeMenu(null);
      setStatusMsg("Connector deleted");
      setTimeout(() => setStatusMsg(null), 2500);
    },
    [onEdgesDeleteProp, setEdges],
  );

  const handleEdgesDelete = useCallback(
    (deletedEdges: Edge[]) => {
      if (onEdgesDeleteProp) {
        onEdgesDeleteProp(deletedEdges);
      }
      setStatusMsg("Connector deleted");
      setTimeout(() => setStatusMsg(null), 2500);
    },
    [onEdgesDeleteProp],
  );

  const handleNodeClick = useCallback(
    (event: React.MouseEvent, flowNode: Node) => {
      setSelectedNodeId((prev) => (prev === flowNode.id ? null : flowNode.id));
      const matched = safetyCases.find((sc) => String(sc.id) === flowNode.id);
      if (matched && onNodeClick) {
        onNodeClick(matched);
      }
    },
    [safetyCases, onNodeClick],
  );

  const handleNodeContextMenu = useCallback(
    (event: React.MouseEvent, flowNode: Node) => {
      event.preventDefault();
      setSelectedNodeId(flowNode.id);
      const matched = safetyCases.find((sc) => String(sc.id) === flowNode.id);
      if (matched && onNodeContextMenu) {
        onNodeContextMenu(matched, event);
      }
    },
    [safetyCases, onNodeContextMenu],
  );

  const handlePaneClick = useCallback(() => {
    setSelectedNodeId(null);
  }, []);

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      onNodesChange={onNodesChange}
      onEdgesChange={onEdgesChange}
      onNodeClick={handleNodeClick}
      onNodeContextMenu={handleNodeContextMenu}
      onPaneClick={handlePaneClick}
      onEdgeClick={handleEdgeClickOrContextMenu}
      onEdgeContextMenu={handleEdgeClickOrContextMenu}
      onEdgesDelete={handleEdgesDelete}
      onConnect={onConnect}
      isValidConnection={isValidConnection}
      connectionMode={ConnectionMode.Loose}
      deleteKeyCode={["Backspace", "Delete"]}
      defaultEdgeOptions={{
        type: "bezier",
        interactionWidth: 25,
      }}
      nodeTypes={nodeTypes}
      fitView
      fitViewOptions={{ padding: 0.15 }}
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
        position="top-right"
        className="bg-background/90 backdrop-blur-xs p-1.5 rounded-md border text-xs shadow-xs flex items-center gap-1.5"
      >
        {statusMsg && (
          <span className="text-[11px] text-muted-foreground px-1.5 font-medium animate-pulse">
            {statusMsg}
          </span>
        )}
        {selectedNodeId && (
          <button
            type="button"
            onClick={() => setSelectedNodeId(null)}
            className="px-2 py-1 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 hover:bg-amber-500/20 transition-colors font-medium cursor-pointer"
            title="Clear subtree focus"
          >
            Clear Focus
          </button>
        )}
        <button
          type="button"
          onClick={handleSaveLayout}
          disabled={isSavingLayout || isLoadingLayout}
          className="px-2.5 py-1 rounded bg-primary text-primary-foreground hover:bg-primary/90 transition-colors font-medium cursor-pointer disabled:opacity-50"
          title="Save custom node positions to database"
        >
          {isSavingLayout ? "Saving..." : "Save Layout"}
        </button>
        <button
          type="button"
          onClick={handleLoadLayout}
          disabled={isSavingLayout || isLoadingLayout}
          className="px-2.5 py-1 rounded bg-secondary text-secondary-foreground hover:bg-secondary/80 border transition-colors font-medium cursor-pointer disabled:opacity-50"
          title="Restore saved node positions from database"
        >
          {isLoadingLayout ? "Loading..." : "Load Layout"}
        </button>
        <button
          type="button"
          onClick={handleResetAutoLayout}
          disabled={isSavingLayout || isLoadingLayout}
          className="px-2 py-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted transition-colors font-medium cursor-pointer disabled:opacity-50"
          title="Reset to algorithmic auto-layout"
        >
          Reset Auto
        </button>
      </Panel>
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
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 inline-block" /> Assumption
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-600 inline-block" /> Justification
            </span>
          </>
        )}
      </Panel>
    </ReactFlow>
  );
}