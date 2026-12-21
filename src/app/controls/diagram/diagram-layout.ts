import { Edge, Node, MarkerType } from "reactflow";
import { SafetyCaseModel } from "@/src/types/safety-case-model";
import { SafetyCaseLevelModel } from "@/src/types/safety-case-level-model";
import { GsnElementModel } from "@/src/types/gsn-element-model";
import { SafetyCaseStatusModel } from "@/src/types/safety-case-status-model";
import {
  isContextualElement,
  resolveGsnElement,
  resolveNodeDecorators,
  resolveEdgeAnnotations,
  getPillarKey,
} from "./diagram-resolvers";

export const PILLAR_START_X = 80;
export const PILLAR_COLUMN_WIDTH = 320;

export function parseSavedLayout(rawLayout: any): {
  positions: Record<string, { x: number; y: number }> | null;
  edges: Edge[] | null;
} {
  if (!rawLayout) {
    return { positions: null, edges: null };
  }

  let parsed = rawLayout;
  if (typeof parsed === "string") {
    try {
      parsed = JSON.parse(parsed);
      if (typeof parsed === "string") {
        parsed = JSON.parse(parsed);
      }
    } catch {
      return { positions: null, edges: null };
    }
  }

  if (!parsed || typeof parsed !== "object") {
    return { positions: null, edges: null };
  }

  if (Array.isArray(parsed)) {
    if (
      parsed.length > 0 &&
      parsed[0] &&
      (parsed[0].layout || parsed[0].positions || parsed[0].nodes)
    ) {
      return parseSavedLayout(parsed[0].layout || parsed[0]);
    }

    const extracted: Record<string, { x: number; y: number }> = {};
    parsed.forEach((n: any) => {
      if (n && n.id) {
        const x = typeof n.x === "number" ? n.x : Number(n.x ?? n.position?.x);
        const y = typeof n.y === "number" ? n.y : Number(n.y ?? n.position?.y);
        if (!isNaN(x) && !isNaN(y)) {
          extracted[String(n.id)] = { x, y };
        }
      }
    });
    return {
      positions: Object.keys(extracted).length > 0 ? extracted : null,
      edges: null,
    };
  }

  if (parsed.safetyCaseReleaseLayout) {
    const nested = parseSavedLayout(parsed.safetyCaseReleaseLayout);
    if (nested.positions || nested.edges) return nested;
  }
  if (parsed.safetyCaseReportLayout) {
    const nested = parseSavedLayout(parsed.safetyCaseReportLayout);
    if (nested.positions || nested.edges) return nested;
  }
  if (parsed.safetyCaseLayout) {
    const nested = parseSavedLayout(parsed.safetyCaseLayout);
    if (nested.positions || nested.edges) return nested;
  }
  if (parsed.layout) {
    const nested = parseSavedLayout(parsed.layout);
    if (nested.positions || nested.edges) return nested;
  }

  let edges: Edge[] | null = null;
  if (typeof parsed.edges === "string") {
    try {
      parsed.edges = JSON.parse(parsed.edges);
    } catch {
      parsed.edges = null;
    }
  }
  if (Array.isArray(parsed.edges)) {
    edges = parsed.edges;
  }

  let positions: Record<string, { x: number; y: number }> | null = null;
  const posObj = parsed.positions || parsed.nodes;
  if (posObj && typeof posObj === "object" && !Array.isArray(posObj)) {
    const extracted: Record<string, { x: number; y: number }> = {};
    for (const [key, val] of Object.entries(posObj)) {
      if (val && typeof (val as any).x === "number" && typeof (val as any).y === "number") {
        extracted[key] = { x: (val as any).x, y: (val as any).y };
      } else if (
        val &&
        (val as any).position &&
        typeof (val as any).position.x === "number" &&
        typeof (val as any).position.y === "number"
      ) {
        extracted[key] = { x: (val as any).position.x, y: (val as any).position.y };
      }
    }
    if (Object.keys(extracted).length > 0) {
      positions = extracted;
    }
  } else if (Array.isArray(posObj)) {
    const extracted: Record<string, { x: number; y: number }> = {};
    posObj.forEach((n: any) => {
      if (n && n.id) {
        const x = typeof n.x === "number" ? n.x : Number(n.x ?? n.position?.x);
        const y = typeof n.y === "number" ? n.y : Number(n.y ?? n.position?.y);
        if (!isNaN(x) && !isNaN(y)) {
          extracted[String(n.id)] = { x, y };
        }
      }
    });
    if (Object.keys(extracted).length > 0) {
      positions = extracted;
    }
  } else {
    const extracted: Record<string, { x: number; y: number }> = {};
    for (const [key, val] of Object.entries(parsed)) {
      if (
        key === "edges" ||
        key === "nodes" ||
        key === "positions" ||
        key === "id" ||
        key === "name" ||
        key === "project_id" ||
        key === "safety_case_report_id" ||
        key === "safety_case_release_id"
      ) {
        continue;
      }
      if (val && typeof (val as any).x === "number" && typeof (val as any).y === "number") {
        extracted[key] = { x: (val as any).x, y: (val as any).y };
      }
    }
    if (Object.keys(extracted).length > 0) {
      positions = extracted;
    }
  }

  return { positions, edges };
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

export function mapPillarColumns(
  levels: SafetyCaseLevelModel[] = [],
): Record<string | number, number> {
  const columnMap: Record<string | number, number> = {};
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

export function getSubtreeNodeAndEdgeIds(
  rootId: string,
  edgesList: Edge[],
  maxDepth?: number | null,
): { nodeIds: Set<string>; edgeIds: Set<string> } {
  const nodeIds = new Set<string>([String(rootId)]);
  const edgeIds = new Set<string>();
  const queue: { id: string; depth: number }[] = [{ id: String(rootId), depth: 0 }];

  while (queue.length > 0) {
    const { id: curr, depth } = queue.shift()!;
    if (
      maxDepth !== undefined &&
      maxDepth !== null &&
      maxDepth >= 0 &&
      depth >= maxDepth
    ) {
      continue;
    }
    for (const edge of edgesList) {
      if (String(edge.source) === curr) {
        edgeIds.add(edge.id);
        if (!nodeIds.has(String(edge.target))) {
          nodeIds.add(String(edge.target));
          queue.push({ id: String(edge.target), depth: depth + 1 });
        }
      }
    }
  }

  return { nodeIds, edgeIds };
}

export function layoutSafetyCases(
  nodes: SafetyCaseModel[],
  levels: SafetyCaseLevelModel[] = [],
  elements: GsnElementModel[] = [],
  savedPositions?: Record<string, { x: number; y: number }> | null,
  savedEdges?: Edge[] | null,
  readyStatusIds: Set<number> = new Set(),
  filterReadyOnly: boolean = false,
  defeatedStatusIds: Set<number> = new Set(),
  blockedStatusIds: Set<number> = new Set(),
  verifiedStatusIds: Set<number> = new Set(),
  statuses: SafetyCaseStatusModel[] = [],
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
          const matchA = a.match(/\d+/);
          const matchB = b.match(/\d+/);
          const numA = matchA ? parseInt(matchA[0], 10) : 0;
          const numB = matchB ? parseInt(matchB[0], 10) : 0;
          if (numA !== numB) return numA - numB;
          return a.localeCompare(b, undefined, { numeric: true });
        })
        .map((key, index) => {
          const match = key.match(/\d+/);
          const num = match ? parseInt(match[0], 10) : NaN;
          const pKey = Number.isFinite(num) && num > 0 ? `P${num}` : key.startsWith("P") ? key : `P${key}`;
          const levelId = Number.isFinite(num) && num > 0 ? num : index + 1;
          return {
            id: levelId,
            code: pKey,
            name: Number.isFinite(num) && num > 0 ? `Pillar ${num}` : `Pillar ${key.replace(/^P/i, "")}`,
          } as SafetyCaseLevelModel;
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

  let topGoal = nodes.find((n) => (n.code || "").trim().toUpperCase() === "G0");
  if (!topGoal) {
    topGoal = nodes.find((n) => {
      const isRoot = n.parent_id == null || !nodeById.has(String(n.parent_id));
      const hasNoLevel = n.level_id === null || n.level_id === undefined;
      return isRoot && hasNoLevel && resolveGsnElement(n, elements).type === "goal";
    });
  }

  const hasTopStructure = Boolean(
    topGoal ||
      nodes.some((n) => {
        const c = (n.code || "").trim().toUpperCase();
        return c === "G0" || c === "S0" || c === "C0";
      }),
  );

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
    return codeMatch ? `P${codeMatch[1]}` : null;
  };

  const positionMap = new Map<string, { x: number; y: number }>();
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
      (Boolean(topGoal) && String(node.parent_id) === String(topGoal?.id) && isContextual);
    const isTopStrategy =
      codeUpper === "S0" ||
      (Boolean(topGoal) &&
        String(node.parent_id) === String(topGoal?.id) &&
        elementInfo.type === "strategy" &&
        !effectiveLevelId);

    if (isTopGoal || isTopContext || isTopStrategy) return;

    const d = depthMap.get(String(node.id)) ?? minPillarDepth;
    if (d > maxDepth) maxDepth = d;
    if (!depthGroups.has(d)) depthGroups.set(d, []);
    depthGroups.get(d)!.push(node);
  });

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
    const maxColCount = colCounts.size > 0 ? Math.max(...Array.from(colCounts.values())) : 1;
    currentY += maxColCount * NODE_Y_STEP + ROW_GAP;
  }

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
      (Boolean(topGoal) && String(node.parent_id) === String(topGoal?.id) && isContextual);
    const isTopStrategy =
      codeUpper === "S0" ||
      (Boolean(topGoal) &&
        String(node.parent_id) === String(topGoal?.id) &&
        elementInfo.type === "strategy" &&
        !effectiveLevelId);

    if (isTopGoal) {
      positionMap.set(String(node.id), { x: centerX, y: 40 });
    } else if (isTopContext) {
      const canPlaceLeft = leftContextX >= 40;
      const placeOnLeft = canPlaceLeft && topContextLeftCount <= topContextRightCount;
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

  for (let d = minPillarDepth; d <= maxDepth; d++) {
    const nodesAtDepth = depthGroups.get(d) || [];
    const baseY = rowBaseY.get(d) ?? (hasTopStructure ? 380 : 60);
    const colMapInDepth = new Map<string, SafetyCaseModel[]>();
    nodesAtDepth.forEach((n) => {
      const effLevel = getEffectiveLevelId(n);
      const { colKey } = getNodeColumn(n, effLevel);
      if (!colMapInDepth.has(colKey)) colMapInDepth.set(colKey, []);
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

  if (savedPositions && Object.keys(savedPositions).length > 0) {
    nodes.forEach((n) => {
      const pos =
        savedPositions[String(n.id)] ||
        (n.code ? savedPositions[n.code] : undefined) ||
        (n.code ? savedPositions[n.code.toUpperCase()] : undefined) ||
        (n.code ? savedPositions[n.code.toLowerCase()] : undefined) ||
        ((n as any).safety_case_id ? savedPositions[String((n as any).safety_case_id)] : undefined) ||
        ((n as any).safety_case_report_node_id
          ? savedPositions[String((n as any).safety_case_report_node_id)]
          : undefined) ||
        ((n as any).safety_case_release_node_id
          ? savedPositions[String((n as any).safety_case_release_node_id)]
          : undefined);

      if (pos && typeof pos.x === "number" && !isNaN(pos.x) && typeof pos.y === "number" && !isNaN(pos.y)) {
        positionMap.set(String(n.id), pos);
      }
    });

    Object.entries(savedPositions).forEach(([id, pos]) => {
      if (pos && typeof pos.x === "number" && !isNaN(pos.x) && typeof pos.y === "number" && !isNaN(pos.y)) {
        if (!positionMap.has(id)) {
          positionMap.set(id, pos);
        }
      }
    });
  }

  const flowNodes: Node[] = nodes.map((node) => {
    const defaultY = hasTopStructure ? 380 : 60;
    const pos =
      positionMap.get(String(node.id)) ||
      (node.code ? positionMap.get(node.code) : undefined) ||
      (node.code ? positionMap.get(node.code.toUpperCase()) : undefined) ||
      { x: centerX, y: defaultY };
    const elementInfo = resolveGsnElement(node, elements);
    const effectiveLevelId = getEffectiveLevelId(node);
    const { isUndeveloped, isUninstantiated, isDefeated, isBlocked, isReadyForVerification, isVerified } =
      resolveNodeDecorators(node, readyStatusIds, defeatedStatusIds, blockedStatusIds, verifiedStatusIds);
    const matchedLevel = effectiveLevels.find(
      (lvl) =>
        lvl.id === effectiveLevelId ||
        String(lvl.id) === String(effectiveLevelId) ||
        String(lvl.code).toUpperCase() === String(effectiveLevelId).toUpperCase(),
    );
    const pillarKey = matchedLevel?.code || getPillarKey(effectiveLevelId);
    const isTop =
      (topGoal && node.id === topGoal.id) ||
      (node.code || "").toUpperCase() === "G0";
    const pillarLabel = isTop ? "Top" : matchedLevel?.name || pillarKey || "Top";
    const title = node.name
      ? node.code && !node.name.toUpperCase().startsWith(node.code.toUpperCase())
        ? `${node.code}: ${node.name}`
        : node.name
      : node.code || `SC-${node.id}`;

    const matchedStatus = statuses.find(
      (s) => s.id === node.status_id || Number(s.id) === Number(node.status_id),
    );
    const resolvedStatus =
      matchedStatus?.code ||
      matchedStatus?.name ||
      (node as any).status ||
      node.status_code ||
      (node as any).status_name;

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
        isUndeveloped,
        isUninstantiated,
        isDefeated,
        isBlocked,
        isReadyForVerification,
        isVerified,
        status: resolvedStatus,
        filterReadyOnly,
      },
    };
  });

  const idAliasMap = new Map<string, string>();
  nodes.forEach((n) => {
    const idStr = String(n.id);
    idAliasMap.set(idStr, idStr);
    if ((n as any).safety_case_id != null) {
      idAliasMap.set(String((n as any).safety_case_id), idStr);
    }
    if ((n as any).safety_case_report_node_id != null) {
      idAliasMap.set(String((n as any).safety_case_report_node_id), idStr);
    }
    if ((n as any).safety_case_release_node_id != null) {
      idAliasMap.set(String((n as any).safety_case_release_node_id), idStr);
    }
    if (n.code) {
      idAliasMap.set(n.code, idStr);
      idAliasMap.set(n.code.toUpperCase(), idStr);
      idAliasMap.set(n.code.toLowerCase(), idStr);
    }
  });

  const validNodeIds = new Set(nodes.map((n) => String(n.id)));
  const flowEdges: Edge[] = nodes
    .filter((n) => {
      if (n.parent_id === null || n.parent_id === undefined) return false;
      const resolvedParentId = idAliasMap.get(String(n.parent_id));
      return resolvedParentId !== undefined && validNodeIds.has(resolvedParentId);
    })
    .map((n) => {
      const elementInfo = resolveGsnElement(n, elements);
      const isContext = isContextualElement(elementInfo.type);
      const edgeAnnotations = resolveEdgeAnnotations(n);
      const isEdgeDefeated = edgeAnnotations.isDefeated;
      const sourceId = idAliasMap.get(String(n.parent_id)) ?? String(n.parent_id);
      const targetId = String(n.id);
      const sourcePos = positionMap.get(sourceId);
      const targetPos = positionMap.get(targetId);

      let sourceHandle: string;
      let targetHandle: string;

      if (isContext) {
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
        sourceHandle = "source-bottom";
        targetHandle = "target-top";
      }

      return {
        id: `e-${sourceId}-${targetId}`,
        source: sourceId,
        target: targetId,
        sourceHandle,
        targetHandle,
        type: "gsnEdge",
        style: {
          stroke: isEdgeDefeated ? "#ef4444" : isContext ? "#94a3b8" : "#0284c7",
          strokeWidth: isEdgeDefeated ? 2.5 : 2,
          strokeDasharray: isEdgeDefeated ? "4 3" : isContext ? "5 5" : undefined,
        },
        data: {
          isContext,
          isDefeated: isEdgeDefeated,
          isChoice: edgeAnnotations.isChoice,
          choiceLabel: edgeAnnotations.choiceLabel,
          isOptional: edgeAnnotations.isOptional,
          multiplicity: edgeAnnotations.multiplicity,
          connectorType: "bezier",
        },
        markerEnd: isEdgeDefeated
          ? { type: MarkerType.ArrowClosed, color: "#ef4444", width: 14, height: 14 }
          : isContext
          ? { type: MarkerType.Arrow, color: "#94a3b8", width: 14, height: 14 }
          : { type: MarkerType.ArrowClosed, color: "#0284c7", width: 16, height: 16 },
      };
    });

  let resolvedEdges = flowEdges;
  if (savedEdges && Array.isArray(savedEdges)) {
    const remappedSavedEdges: Edge[] = [];
    savedEdges.forEach((e) => {
      const src = idAliasMap.get(String(e.source)) || String(e.source);
      const tgt = idAliasMap.get(String(e.target)) || String(e.target);
      if (validNodeIds.has(src) && validNodeIds.has(tgt)) {
        remappedSavedEdges.push({
          ...e,
          id: e.id || `e-${src}-${tgt}`,
          source: src,
          target: tgt,
        });
      }
    });

    const savedEndpointSet = new Set(
      remappedSavedEdges.map((e) => `${e.source}->${e.target}`),
    );
    const savedEdgeIdSet = new Set(remappedSavedEdges.map((e) => e.id));

    const newNodesEdges = flowEdges.filter((fe) => {
      const isNewNode = savedPositions
        ? savedPositions[fe.target] === undefined
        : false;
      return (
        isNewNode &&
        !savedEdgeIdSet.has(fe.id) &&
        !savedEndpointSet.has(`${fe.source}->${fe.target}`)
      );
    });

    resolvedEdges = [...remappedSavedEdges, ...newNodesEdges];
  }

  return { flowNodes, flowEdges: resolvedEdges };
}