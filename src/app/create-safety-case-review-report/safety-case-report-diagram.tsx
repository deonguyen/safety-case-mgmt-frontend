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
  addEdge,
  Connection,
  Edge,
  Node,
  MarkerType,
  ConnectionMode,
  BaseEdge,
  EdgeLabelRenderer,
  EdgeProps,
  getBezierPath,
  getSmoothStepPath,
  getStraightPath,
} from "reactflow";
import "reactflow/dist/style.css";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faTrash } from "@fortawesome/free-solid-svg-icons";
import { nodeTypes } from "./gsn-node";
import { SafetyCaseModel } from "@/src/types/safety-case-model";
import { SafetyCaseLevelModel } from "@/src/types/safety-case-level-model";
import { GsnElementModel } from "@/src/types/gsn-element-model";
import { getSafetyCaseLevels } from "@/src/services/safety-case-service";
import { useUserSettingContext } from "@/src/components/context/user-setting-context";
import { getGsnElements } from "@/src/services/gsn-service";
import { getSafetyCaseStatuses } from "@/src/services/safety-case-status-service";
import { SafetyCaseStatusModel } from "@/src/types/safety-case-status-model";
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
    const extracted: Record<string, { x: number; y: number }> = {};
    parsed.forEach((n: any) => {
      if (
        n &&
        n.id &&
        n.position &&
        typeof n.position.x === "number" &&
        typeof n.position.y === "number"
      ) {
        extracted[String(n.id)] = { x: n.position.x, y: n.position.y };
      }
    });
    return {
      positions: Object.keys(extracted).length > 0 ? extracted : null,
      edges: null,
    };
  }

  if (parsed.layout && typeof parsed.layout === "object") {
    const nested = parseSavedLayout(parsed.layout);
    if (nested.positions || nested.edges) {
      return nested;
    }
  }

  let edges: Edge[] | null = null;
  if (Array.isArray(parsed.edges)) {
    edges = parsed.edges;
  }

  let positions: Record<string, { x: number; y: number }> | null = null;
  if (parsed.positions && typeof parsed.positions === "object" && !Array.isArray(parsed.positions)) {
    positions = parsed.positions;
  } else if (parsed.nodes && typeof parsed.nodes === "object" && !Array.isArray(parsed.nodes)) {
    positions = parsed.nodes;
  } else if (Array.isArray(parsed.nodes)) {
    const extracted: Record<string, { x: number; y: number }> = {};
    parsed.nodes.forEach((n: any) => {
      if (
        n &&
        n.id &&
        n.position &&
        typeof n.position.x === "number" &&
        typeof n.position.y === "number"
      ) {
        extracted[String(n.id)] = { x: n.position.x, y: n.position.y };
      }
    });
    if (Object.keys(extracted).length > 0) {
      positions = extracted;
    }
  } else {
    const extracted: Record<string, { x: number; y: number }> = {};
    for (const [key, val] of Object.entries(parsed)) {
      if (key === "edges" || key === "nodes" || key === "positions") continue;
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

export function isContextualElement(type: string): boolean {
  const typeLower = type.toLowerCase();
  return (
    typeLower.includes("cont") ||
    typeLower.includes("assump") ||
    typeLower.includes("justif")
  );
}

export function resolveNodeDecorators(
  node: SafetyCaseModel,
  readyStatusIds: Set<number> = new Set(),
): {
  isUndeveloped: boolean;
  isUninstantiated: boolean;
  isDefeated: boolean;
  isReadyForVerification: boolean;
} {
  const name = node.name || "";
  const statement = node.statement || "";
  const combinedText = `${name} ${statement}`;
  const statusUpper = `${node.status_code || ""} ${(node as any).status_name || ""} ${(node as any).status || ""}`.trim().toUpperCase();

  const isDefeated =
    Boolean((node as any).is_defeated) ||
    Boolean((node as any).defeated) ||
    statusUpper === "DEFEATED" ||
    /\[defeated\]/i.test(combinedText);

  const isUndeveloped =
    Boolean((node as any).is_undeveloped) ||
    Boolean((node as any).undeveloped) ||
    statusUpper === "UNDEVELOPED" ||
    /\[undeveloped\]/i.test(combinedText);

  // Detect abstract placeholders such as {...} (e.g. {hazard_rate}, {sensor_id}) or explicit tag/flag
  const hasPlaceholders = /\{[^{}]+\}/.test(combinedText);
  const isUninstantiated =
    Boolean((node as any).is_uninstantiated) ||
    Boolean((node as any).uninstantiated) ||
    statusUpper === "UNINSTANTIATED" ||
    /\[uninstantiated\]/i.test(combinedText) ||
    hasPlaceholders;

  const isReadyForVerification =
    (node.status_id !== undefined && node.status_id !== null && readyStatusIds.has(Number(node.status_id))) ||
    Boolean((node as any).is_ready_for_verification) ||
    Boolean((node as any).ready_for_verification) ||
    statusUpper === "READY_FOR_VERIFICATION" ||
    statusUpper === "READY FOR VERIFICATION" ||
    (statusUpper.includes("READY") && statusUpper.includes("VERIF")) ||
    /\[(?:ready-for-verification|ready_for_verification|ready-verification)\]/i.test(combinedText);

  return {
    isUndeveloped,
    isUninstantiated,
    isDefeated,
    isReadyForVerification,
  };
}

export function resolveEdgeAnnotations(targetNode: SafetyCaseModel): {
  isChoice: boolean;
  choiceLabel?: string;
  isOptional: boolean;
  multiplicity?: string;
  isDefeated: boolean;
} {
  const combinedText = `${targetNode.name || ""} ${targetNode.statement || ""}`;

  const choiceMatch = combinedText.match(/\[choice(?::\s*([^\]]+))?\]/i);
  const isChoice =
    Boolean((targetNode as any).is_choice) ||
    Boolean((targetNode as any).choice) ||
    (targetNode as any).branch_type === "choice" ||
    Boolean(choiceMatch);
  const choiceLabel =
    choiceMatch?.[1]?.trim() ||
    (typeof (targetNode as any).choice === "string" ? (targetNode as any).choice : undefined) ||
    (targetNode as any).cardinality ||
    undefined;

  const isOptional =
    Boolean((targetNode as any).is_optional) ||
    Boolean((targetNode as any).optional) ||
    /\[optional\]/i.test(combinedText);

  const multMatch = combinedText.match(/\[(?:mult|multiplicity):\s*([0-9\.\*a-zA-Z]+)\]/i);
  const multiplicity =
    multMatch?.[1]?.trim() ||
    (targetNode as any).multiplicity ||
    undefined;

  const isDefeated =
    Boolean((targetNode as any).is_edge_defeated) ||
    Boolean((targetNode as any).relation_defeated) ||
    /\[(?:defeated-edge|edge-defeated|defeated-rel)\]/i.test(combinedText);

  return {
    isChoice,
    choiceLabel,
    isOptional,
    multiplicity,
    isDefeated,
  };
}

const OriginalGsnNode = nodeTypes.gsnNode;

function DecoratedGsnNode(props: any) {
  const { data } = props;
  const isUndeveloped = Boolean(data?.isUndeveloped);
  const isUninstantiated = Boolean(data?.isUninstantiated);
  const isDefeated = Boolean(data?.isDefeated);
  const isReadyForVerification = Boolean(data?.isReadyForVerification);

  return (
    <div
      className={`relative group ${
        isReadyForVerification && !data?.isDimmed
          ? "ring-2 ring-emerald-500 ring-offset-2 ring-offset-background rounded-md shadow-emerald-500/30 shadow-lg scale-[1.02] z-10"
          : ""
      }`}
    >
      <OriginalGsnNode {...props} />

      {/* Ready for Verification Badge */}
      {isReadyForVerification && (
        <div
          className={`absolute -top-3 right-1 z-30 pointer-events-none select-none transition-opacity duration-200 ${
            data?.isDimmed ? "opacity-25" : "opacity-100"
          }`}
        >
          <span className="flex items-center gap-1 bg-emerald-600 text-white text-[9px] font-bold px-2 py-0.5 rounded-full shadow-md uppercase tracking-wider border border-emerald-300">
            <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
            Ready for Verification
          </span>
        </div>
      )}

      {/* Defeated (v3 addition): Cross ('X') overlaid on the element */}
      {isDefeated && (
        <div
          className={`absolute inset-0 pointer-events-none z-30 flex items-center justify-center overflow-hidden ${
            data?.isDimmed ? "opacity-25" : "opacity-100"
          }`}
          title="Defeated: Dialectic challenge successfully refuted"
        >
          <svg className="w-full h-full p-1.5" viewBox="0 0 100 100" preserveAspectRatio="none">
            <line x1="2" y1="2" x2="98" y2="98" stroke="#ef4444" strokeWidth="3.5" strokeLinecap="round" />
            <line x1="98" y1="2" x2="2" y2="98" stroke="#ef4444" strokeWidth="3.5" strokeLinecap="round" />
          </svg>
        </div>
      )}

      {/* Bottom Centered Decorators: Undeveloped, Uninstantiated, or Combined */}
      {(isUndeveloped || isUninstantiated) && (
        <div className={`absolute left-1/2 -bottom-4.5 -translate-x-1/2 z-20 flex items-center justify-center pointer-events-none drop-shadow-xs ${
          data?.isDimmed ? "opacity-25 blur-[1px]" : "opacity-100"
        }`}>
          {isUndeveloped && isUninstantiated ? (
            /* Combined Diamond & Triangle */
            <svg width="24" height="22" viewBox="0 0 24 22" title="Undeveloped & Uninstantiated">
              <polygon
                points="12,1 23,11 12,21 1,11"
                fill="var(--background, #ffffff)"
                stroke="currentColor"
                strokeWidth="1.8"
                className="text-foreground"
              />
              <polygon
                points="12,5 18,17 6,17"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                className="text-foreground"
              />
            </svg>
          ) : isUndeveloped ? (
            /* Hollow Diamond */
            <svg width="18" height="18" viewBox="0 0 18 18" title="Undeveloped: Argument branch is intentionally incomplete">
              <polygon
                points="9,1 17,9 9,17 1,9"
                fill="var(--background, #ffffff)"
                stroke="currentColor"
                strokeWidth="2"
                className="text-foreground"
              />
            </svg>
          ) : (
            /* Hollow Triangle */
            <svg width="18" height="16" viewBox="0 0 18 16" title="Uninstantiated: Contains abstract placeholders {...}">
              <polygon
                points="9,1 17,15 1,15"
                fill="var(--background, #ffffff)"
                stroke="currentColor"
                strokeWidth="2"
                className="text-foreground"
              />
            </svg>
          )}
        </div>
      )}
    </div>
  );
}

function GsnDecoratedEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  style = {},
  markerEnd,
  data,
}: EdgeProps) {
  const isContext = Boolean(data?.isContext);
  const isDefeated = Boolean(data?.isDefeated);
  const isChoice = Boolean(data?.isChoice);
  const choiceLabel = data?.choiceLabel as string | undefined;
  const isOptional = Boolean(data?.isOptional);
  const multiplicity = data?.multiplicity as string | undefined;
  const connectorType = (data?.connectorType as string) || "bezier";

  const edgeParams = { sourceX, sourceY, sourcePosition, targetX, targetY, targetPosition };
  let edgePath = "";
  let labelX = 0;
  let labelY = 0;

  switch (connectorType) {
    case "straight":
      [edgePath, labelX, labelY] = getStraightPath(edgeParams);
      break;
    case "smoothstep":
      [edgePath, labelX, labelY] = getSmoothStepPath(edgeParams);
      break;
    case "bezier":
    default:
      [edgePath, labelX, labelY] = getBezierPath(edgeParams);
      break;
  }

  const hasAnnotations = isDefeated || isChoice || isOptional || Boolean(multiplicity);

  return (
    <>
      <BaseEdge path={edgePath} markerEnd={markerEnd} style={style} />
      {hasAnnotations && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: "absolute",
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
              pointerEvents: "all",
            }}
            className="nodrag nopan flex items-center gap-1.5 select-none"
          >
            {/* Defeated Relationship Cross */}
            {isDefeated && (
              <div
                className="flex items-center justify-center w-5 h-5 rounded-full bg-destructive/10 border border-destructive text-destructive font-black text-xs shadow-xs"
                title="Defeated Relationship: Dialectic challenge refuted this link"
              >
                ✕
              </div>
            )}

            {/* Choice: Solid filled diamond on SupportedBy branch */}
            {isChoice && (
              <div
                className="flex items-center gap-1 bg-background/95 px-1.5 py-0.5 rounded border border-border shadow-xs"
                title={`Choice Branch${choiceLabel ? `: ${choiceLabel}` : ""}`}
              >
                <svg width="12" height="12" viewBox="0 0 12 12" className="shrink-0">
                  <polygon points="6,1 11,6 6,11 1,6" fill="currentColor" className="text-foreground" />
                </svg>
                {choiceLabel && (
                  <span className="text-[10px] font-semibold text-primary">
                    {choiceLabel}
                  </span>
                )}
              </div>
            )}

            {/* Optionality: Solid Circle */}
            {isOptional && !isChoice && (
              <div
                className="w-2.5 h-2.5 rounded-full bg-foreground border border-background shadow-xs shrink-0"
                title="Optional Relationship (0..1)"
              />
            )}

            {/* Multiplicity: Range Annotation (e.g. 0..*, 1..n) */}
            {multiplicity && (
              <span
                className="text-[10px] font-mono font-bold bg-background/95 text-foreground px-1.5 py-0.5 rounded border border-border shadow-xs"
                title={`Multiplicity: ${multiplicity}`}
              >
                {multiplicity}
              </span>
            )}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}

const customNodeTypes = {
  ...nodeTypes,
  gsnNode: DecoratedGsnNode,
};

const customEdgeTypes = {
  gsnEdge: GsnDecoratedEdge,
};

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

function getPillarKey(levelId?: number | string | null): string {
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
  savedEdges?: Edge[] | null,
  readyStatusIds?: Set<number>,
  filterReadyOnly: boolean = true,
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
        .map((key, index) => {
          const num = parseInt(key.replace(/\D/g, ""), 10);
          const pKey = Number.isFinite(num) && num > 0 ? `P${num}` : key.startsWith("P") ? key : `P${key}`;
          const levelId = Number.isFinite(num) && num > 0 ? num : index + 1;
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
      nodes.some(
        (n) =>
          savedPositions[String(n.id)] !== undefined ||
          (n.code && savedPositions[n.code] !== undefined),
      ),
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
        const matchedByCode = nodes.find((n) => n.code === id);
        if (matchedByCode) {
          positionMap.set(String(matchedByCode.id), pos);
        }
      }
    });
  }

  const hasReadyNodes =
    filterReadyOnly &&
    nodes.some(
      (n) => resolveNodeDecorators(n, readyStatusIds).isReadyForVerification,
    );

  const flowNodes: Node[] = nodes.map((node) => {
    const pos = positionMap.get(String(node.id)) || { x: centerX, y: 300 };
    const elementInfo = resolveGsnElement(node, elements);
    const effectiveLevelId = getEffectiveLevelId(node);
    const { isUndeveloped, isUninstantiated, isDefeated, isReadyForVerification } = resolveNodeDecorators(node, readyStatusIds);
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

    const isDimmed = hasReadyNodes ? !isReadyForVerification : false;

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
        isReadyForVerification,
        isDimmed,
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
      const edgeAnnotations = resolveEdgeAnnotations(n);
      const isEdgeDefeated = edgeAnnotations.isDefeated;
      const isChoice = !isContext && edgeAnnotations.isChoice;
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

      const sourceNode = nodeById.get(sourceId);
      const isSourceReady = sourceNode
        ? resolveNodeDecorators(sourceNode, readyStatusIds).isReadyForVerification
        : false;
      const isTargetReady = resolveNodeDecorators(n, readyStatusIds).isReadyForVerification;
      const isConnectedToReady = isSourceReady || isTargetReady;
      const edgeDimmed = hasReadyNodes && !isConnectedToReady;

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
          opacity: edgeDimmed ? 0.15 : 1,
          filter: edgeDimmed ? "blur(1px)" : undefined,
        },
        data: {
          isContext,
          isDefeated: isEdgeDefeated,
          isChoice,
          choiceLabel: edgeAnnotations.choiceLabel,
          isOptional: edgeAnnotations.isOptional,
          multiplicity: edgeAnnotations.multiplicity,
          connectorType: "bezier",
        },
        markerEnd: isEdgeDefeated
          ? { type: MarkerType.ArrowClosed, color: "#ef4444", width: 14, height: 14 }
          : isContext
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

  let resolvedEdges = flowEdges;

  if (savedEdges && Array.isArray(savedEdges)) {
    const validSavedEdges = savedEdges.filter(
      (e) => validNodeIds.has(String(e.source)) && validNodeIds.has(String(e.target)),
    ).map((e) => {
      if (!hasReadyNodes) return e;
      const sourceNode = nodeById.get(String(e.source));
      const targetNode = nodeById.get(String(e.target));
      const isSourceReady = sourceNode
        ? resolveNodeDecorators(sourceNode, readyStatusIds).isReadyForVerification
        : false;
      const isTargetReady = targetNode
        ? resolveNodeDecorators(targetNode, readyStatusIds).isReadyForVerification
        : false;
      const isConnectedToReady = isSourceReady || isTargetReady;
      return {
        ...e,
        style: {
          ...e.style,
          opacity: isConnectedToReady ? 1 : 0.15,
          filter: isConnectedToReady ? undefined : "blur(1px)",
        },
      };
    });

    const savedEndpointSet = new Set(
      validSavedEdges.map((e) => `${e.source}->${e.target}`),
    );
    const savedEdgeIdSet = new Set(validSavedEdges.map((e) => e.id));

    const newNodesEdges = flowEdges.filter((fe) => {
      const isNewNode = savedPositions ? savedPositions[fe.target] === undefined : false;
      return (
        isNewNode &&
        !savedEdgeIdSet.has(fe.id) &&
        !savedEndpointSet.has(`${fe.source}->${fe.target}`)
      );
    });

    resolvedEdges = [...validSavedEdges, ...newNodesEdges];
  }

  return { flowNodes, flowEdges: resolvedEdges };
}

interface SafetyCaseDiagramProps {
  safetyCases: SafetyCaseModel[];
  levels?: SafetyCaseLevelModel[];
  elements?: GsnElementModel[];
  onNodeClick?: (safetyCase: SafetyCaseModel) => void;
  onNodeContextMenu?: (safetyCase: SafetyCaseModel, event: React.MouseEvent) => void;
  storageKey?: string;
  projectId: number;
  onSaveLayout?: (
    positions: Record<string, { x: number; y: number }>,
    edges?: Edge[],
  ) => void;
  onConnect?: (connection: Connection) => void;
  onEdgesDelete?: (edges: Edge[]) => void;
}

export interface SafetyCaseDiagramRef {
  saveLayout: () => Promise<void>;
  loadLayout: () => void;
  resetAutoLayout: () => Promise<void>;
}

export const SafetyCaseDiagram = forwardRef<
  SafetyCaseDiagramRef,
  SafetyCaseDiagramProps
>(function SafetyCaseDiagram(
  {
    safetyCases,
    levels: propLevels,
    elements: propElements,
    onNodeClick,
    onNodeContextMenu,
    storageKey = "safety_case_diagram_layout",
    projectId: propProjectId,
    onSaveLayout,
    onConnect: onConnectProp,
    onEdgesDelete: onEdgesDeleteProp,
  },
  ref,
) {
  const { projectId: contextProjectId } = useUserSettingContext();
  const effectiveProjectId = propProjectId ?? contextProjectId;
  const [levels, setLevels] = useState<SafetyCaseLevelModel[]>(propLevels || []);
  const [elements, setElements] = useState<GsnElementModel[]>(propElements || []);
  const [statuses, setStatuses] = useState<SafetyCaseStatusModel[]>([]);
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [savedPositions, setSavedPositions] = useState<Record<
    string,
    { x: number; y: number }
  > | null>(null);
  const [savedEdges, setSavedEdges] = useState<Edge[] | null>(null);
  const [layoutRecord, setLayoutRecord] = useState<SafetyCaseLayoutModel | null>(null);
  const [isSavingLayout, setIsSavingLayout] = useState(false);
  const [isLoadingLayout, setIsLoadingLayout] = useState(false);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [filterReadyOnly, setFilterReadyOnly] = useState<boolean>(true);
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
    let isMounted = true;
    getSafetyCaseStatuses()
      .then((res) => {
        if (isMounted && res.safetyCaseStatuses) {
          setStatuses(res.safetyCaseStatuses);
        }
      })
      .catch((err) => {
        console.error("Failed to fetch safety case statuses:", err);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const readyStatusIds = useMemo(() => {
    const ids = new Set<number>();
    statuses.forEach((s) => {
      const code = (s.code || "").toUpperCase();
      const name = (s.name || "").toUpperCase();
      if (
        code === "READY_FOR_VERIFICATION" ||
        name === "READY_FOR_VERIFICATION" ||
        name === "READY FOR VERIFICATION" ||
        (code.includes("READY") && code.includes("VERIF")) ||
        (name.includes("READY") && name.includes("VERIF"))
      ) {
        ids.add(Number(s.id));
      }
    });
    return ids;
  }, [statuses]);

  useEffect(() => {
    if (!edgeMenu) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (edgeMenuRef.current && edgeMenuRef.current.contains(e.target as globalThis.Node)) {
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
    if (!effectiveProjectId) return;
    setIsLoadingLayout(true);
    try {
      const res = await getSafetyCaseLayouts(
        effectiveProjectId,
        undefined,
        100,
        undefined,
      );
      const layouts = res.safetyCaseLayouts || [];

      // Match by exact storageKey or fall back to standard safety case diagram layouts for this project
      const matched =
        (storageKey
          ? layouts.find(
              (l) =>
                l.name === storageKey &&
                (effectiveProjectId !== undefined
                  ? (l as any).project_id === effectiveProjectId ||
                    Number((l as any).project_id) === effectiveProjectId
                  : true),
            ) || layouts.find((l) => l.name === storageKey)
          : null) ||
        layouts.find(
          (l) =>
            l.name === "safety_case_diagram_layout" &&
            (effectiveProjectId !== undefined
              ? (l as any).project_id === effectiveProjectId ||
                Number((l as any).project_id) === effectiveProjectId
              : true),
        ) ||
        layouts.find((l) => l.name === "safety_case_diagram_layout") ||
        layouts.find(
          (l) => l.name === `safety_case_diagram_layout_${effectiveProjectId}`,
        ) ||
        layouts.find(
          (l) =>
            (l as any).project_id === effectiveProjectId ||
            Number((l as any).project_id) === effectiveProjectId,
        ) ||
        layouts[0] ||
        null;

      if (matched && matched.layout) {
        const { positions, edges: loadedEdges } = parseSavedLayout(matched.layout);
        if (positions && Object.keys(positions).length > 0) {
          setLayoutRecord(matched);
          setSavedPositions(positions);
          setSavedEdges(loadedEdges);
          if (showFeedback) {
            setStatusMsg("Layout loaded from database");
            setTimeout(() => setStatusMsg(null), 2500);
          }
          return;
        }
      }

      // Check localStorage fallback if backend layout record is not present
      if (typeof window !== "undefined" && window.localStorage) {
        const localKeys = [
          storageKey,
          "safety_case_diagram_layout",
          `safety_case_diagram_layout_${effectiveProjectId}`,
        ].filter(Boolean) as string[];

        for (const key of localKeys) {
          const localData = window.localStorage.getItem(key);
          if (localData) {
            const { positions, edges: loadedEdges } = parseSavedLayout(localData);
            if (positions && Object.keys(positions).length > 0) {
              setSavedPositions(positions);
              setSavedEdges(loadedEdges);
              if (showFeedback) {
                setStatusMsg("Layout loaded from local cache");
                setTimeout(() => setStatusMsg(null), 2500);
              }
              return;
            }
          }
        }
      }

      setSavedPositions(null);
      setSavedEdges(null);
      setLayoutRecord(null);
      if (showFeedback) {
        setStatusMsg("No saved layout found");
        setTimeout(() => setStatusMsg(null), 2500);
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
  }, [storageKey, effectiveProjectId]);

  useEffect(() => {
    loadLayoutFromBackend(false);
  }, [loadLayoutFromBackend]);

  useEffect(() => {
    const { flowNodes, flowEdges } = layoutSafetyCases(
      safetyCases,
      levels,
      elements,
      savedPositions,
      savedEdges,
      readyStatusIds,
      filterReadyOnly,
    );
    setNodes(flowNodes);
    setEdges(flowEdges);
    setSelectedNodeId(null);
  }, [safetyCases, levels, elements, savedPositions, savedEdges, readyStatusIds, filterReadyOnly, setNodes, setEdges]);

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
  }, [selectedNodeId, filterReadyOnly]);

  const handleSaveLayout = useCallback(async () => {
    const currentPositions: Record<string, { x: number; y: number }> = {};
    nodes.forEach((n) => {
      currentPositions[n.id] = { ...n.position };
    });

    const currentEdges: Edge[] = edges.map((e) => {
      const { opacity, filter, ...cleanedStyle } = (e.style || {}) as any;
      return {
        id: e.id,
        source: String(e.source),
        target: String(e.target),
        sourceHandle: e.sourceHandle || undefined,
        targetHandle: e.targetHandle || undefined,
        type: e.type || "gsnEdge",
        style: Object.keys(cleanedStyle).length > 0 ? cleanedStyle : undefined,
        markerEnd: e.markerEnd,
        data: {
          isContext: Boolean(e.data?.isContext),
          isDefeated: Boolean(e.data?.isDefeated),
          isChoice: Boolean(e.data?.isChoice),
          choiceLabel: e.data?.choiceLabel,
          isOptional: Boolean(e.data?.isOptional),
          multiplicity: e.data?.multiplicity,
          connectorType: e.data?.connectorType || "bezier",
        },
      };
    });

    if (!effectiveProjectId) {
      setStatusMsg("Project ID is required to save layout");
      return;
    }

    setIsSavingLayout(true);
    setStatusMsg("Saving layout...");

    const layoutDataToSave = {
      ...currentPositions,
      positions: currentPositions,
      nodes: currentPositions,
      edges: currentEdges,
    };

    try {
      setSavedPositions(currentPositions);
      setSavedEdges(currentEdges);
      if (onSaveLayout) {
        onSaveLayout(currentPositions, currentEdges);
      }

      // Check if layout record exists on backend to update or create
      let activeRecord = layoutRecord;
      if (!activeRecord) {
        const checkRes = await getSafetyCaseLayouts(
          effectiveProjectId,
          undefined,
          undefined,
          null,
        );
        activeRecord =
          checkRes.safetyCaseLayouts?.find(
            (l) =>
              l.name === storageKey &&
              (effectiveProjectId !== undefined
                ? (l as any).project_id === effectiveProjectId ||
                  Number((l as any).project_id) === effectiveProjectId
                : true),
          ) ||
          checkRes.safetyCaseLayouts?.find((l) => l.name === storageKey) ||
          null;
      }

      if (activeRecord && activeRecord.id) {
        const updateRes = await updateSafetyCaseLayout(activeRecord.id, {
          layout: layoutDataToSave as any,
          project_id: effectiveProjectId,
        } as any);
        if (updateRes.success && updateRes.safetyCaseLayout) {
          setLayoutRecord(updateRes.safetyCaseLayout);
          setStatusMsg("Layout saved to database!");
        } else {
          setStatusMsg(updateRes.error || "Failed to update layout");
        }
      } else {
        const createRes = await createSafetyCaseLayout({
          name: storageKey,
          layout: layoutDataToSave as any,
          project_id: effectiveProjectId,
        } as any);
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
  }, [nodes, edges, storageKey, onSaveLayout, layoutRecord, effectiveProjectId]);

  const handleLoadLayout = useCallback(() => {
    loadLayoutFromBackend(true);
  }, [loadLayoutFromBackend]);

  const handleResetAutoLayout = useCallback(async () => {
    if (!effectiveProjectId) return;

    setIsSavingLayout(true);
    setStatusMsg("Resetting layout...");

    try {
      let recordToDelete = layoutRecord;
      if (!recordToDelete && storageKey) {
        const checkRes = await getSafetyCaseLayouts(
          effectiveProjectId,
          undefined,
          undefined,
          null,
        );
        recordToDelete =
          checkRes.safetyCaseLayouts?.find(
            (l) =>
              l.name === storageKey &&
              (effectiveProjectId !== undefined
                ? (l as any).project_id === effectiveProjectId ||
                  Number((l as any).project_id) === effectiveProjectId
                : true),
          ) ||
          checkRes.safetyCaseLayouts?.find((l) => l.name === storageKey) ||
          null;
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
      setSavedEdges(null);
      const { flowNodes, flowEdges } = layoutSafetyCases(
        safetyCases,
        levels,
        elements,
        null,
        null,
        readyStatusIds,
        filterReadyOnly,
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
    effectiveProjectId,
    safetyCases,
    levels,
    elements,
    readyStatusIds,
    filterReadyOnly,
    setNodes,
    setEdges,
  ]);

  useImperativeHandle(
    ref,
    () => ({
      saveLayout: handleSaveLayout,
      loadLayout: handleLoadLayout,
      resetAutoLayout: handleResetAutoLayout,
    }),
    [handleSaveLayout, handleLoadLayout, handleResetAutoLayout],
  );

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
        source: params.source,
        target: params.target,
        sourceHandle,
        targetHandle,
        type: "gsnEdge",
        style: {
          stroke: isContext ? "#94a3b8" : "#0284c7",
          strokeWidth: 2,
          strokeDasharray: isContext ? "5 5" : undefined,
        },
        data: {
          isContext,
          isDefeated: false,
          isChoice: false,
          isOptional: false,
          connectorType: "bezier",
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

  const handleChangeConnectorRouting = useCallback(
    (edgeId: string, routingType: "bezier" | "smoothstep" | "straight") => {
      setEdges((eds) =>
        eds.map((e) => {
          if (e.id !== edgeId) return e;
          return {
            ...e,
            data: {
              ...e.data,
              connectorType: routingType,
            },
          };
        }),
      );
      setStatusMsg(`Connector path set to ${routingType}`);
      setTimeout(() => setStatusMsg(null), 2000);
      setEdgeMenu(null);
    },
    [setEdges],
  );

  const handleChangeRelationshipType = useCallback(
    (edgeId: string, relationshipType: "supportedBy" | "inContextOf") => {
      setEdges((eds) =>
        eds.map((e) => {
          if (e.id !== edgeId) return e;
          const isContext = relationshipType === "inContextOf";
          const isDefeated = Boolean(e.data?.isDefeated);
          const sourceNode = nodes.find((n) => n.id === e.source);
          const targetNode = nodes.find((n) => n.id === e.target);

          let sourceHandle = e.sourceHandle;
          let targetHandle = e.targetHandle;

          if (isContext) {
            if (sourceNode && targetNode && targetNode.position.x < sourceNode.position.x) {
              sourceHandle = "source-left";
              targetHandle = "target-right";
            } else {
              sourceHandle = "source-right";
              targetHandle = "target-left";
            }
          } else {
            sourceHandle = "source-bottom";
            targetHandle = "target-top";
          }

          return {
            ...e,
            sourceHandle,
            targetHandle,
            style: {
              ...e.style,
              stroke: isDefeated ? "#ef4444" : isContext ? "#94a3b8" : "#0284c7",
              strokeWidth: isDefeated ? 2.5 : 2,
              strokeDasharray: isDefeated ? "4 3" : isContext ? "5 5" : undefined,
            },
            markerEnd: isDefeated
              ? { type: MarkerType.ArrowClosed, color: "#ef4444", width: 14, height: 14 }
              : isContext
              ? { type: MarkerType.Arrow, color: "#94a3b8", width: 14, height: 14 }
              : { type: MarkerType.ArrowClosed, color: "#0284c7", width: 16, height: 16 },
            data: {
              ...e.data,
              isContext,
              choiceLabel: isContext ? undefined : e.data?.choiceLabel,
            },
          };
        }),
      );
      setStatusMsg(`Relationship set to ${relationshipType === "supportedBy" ? "SupportedBy" : "InContextOf"}`);
      setTimeout(() => setStatusMsg(null), 2000);
      setEdgeMenu(null);
    },
    [nodes, setEdges],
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

  const currentEdge = edgeMenu ? edges.find((e) => e.id === edgeMenu.id) : null;
  const currentRouting =
    (currentEdge?.data?.connectorType as string) || "bezier";
  const currentRelationship = currentEdge?.data?.isContext ? "inContextOf" : "supportedBy";

  const edgeMenuTop = Math.max(
    10,
    Math.min(
      edgeMenu?.y ?? 0,
      (typeof window !== "undefined" ? window.innerHeight : 800) - 340,
    ),
  );
  const edgeMenuLeft = Math.max(
    10,
    Math.min(
      edgeMenu?.x ?? 0,
      (typeof window !== "undefined" ? window.innerWidth : 1200) - 240,
    ),
  );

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
        type: "gsnEdge",
        interactionWidth: 25,
      }}
      nodeTypes={customNodeTypes}
      edgeTypes={customEdgeTypes}
      fitView
      fitViewOptions={{ padding: 0.15 }}
      attributionPosition="bottom-left"
      className="bg-muted/10"
    >
      <Background gap={20} size={1} />
      <Controls />
      <Panel
        position="top-left"
        className="bg-background/90 backdrop-blur-xs p-2 rounded-md border text-xs text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-1.5 shadow-xs max-w-4xl"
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
        <span className="h-3 w-px bg-border inline-block" />
        <span className="flex items-center gap-1" title="Branch is incomplete">
          <svg width="10" height="10" viewBox="0 0 18 18"><polygon points="9,1 17,9 9,17 1,9" fill="none" stroke="currentColor" strokeWidth="2.5" /></svg> Undeveloped
        </span>
        <span className="flex items-center gap-1" title="Contains abstract placeholders {...}">
          <svg width="10" height="9" viewBox="0 0 18 16"><polygon points="9,1 17,15 1,15" fill="none" stroke="currentColor" strokeWidth="2.5" /></svg> Uninstantiated
        </span>
        <span className="flex items-center gap-1" title="Dialectic challenge refuted">
          <span className="text-red-500 font-black text-xs leading-none">✕</span> Defeated
        </span>
        <span className="flex items-center gap-1" title="Choice branch selection">
          <svg width="10" height="10" viewBox="0 0 12 12"><polygon points="6,1 11,6 6,11 1,6" fill="currentColor" /></svg> Choice
        </span>
        <span className="flex items-center gap-1" title="Optional relationship">
          <span className="w-2 h-2 rounded-full bg-foreground inline-block" /> Optional
        </span>
        <span className="flex items-center gap-1" title="Cardinality / multiplicity range">
          <span className="font-mono text-[10px] px-1 rounded border border-border">0..*</span> Mult
        </span>
        <span className="h-3 w-px bg-border inline-block" />
        <button
          type="button"
          onClick={() => setFilterReadyOnly((prev) => !prev)}
          className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-semibold transition-all cursor-pointer border ${
            filterReadyOnly
              ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30 shadow-xs"
              : "bg-muted/50 text-muted-foreground border-transparent hover:bg-muted"
          }`}
          title="Toggle spotlight: highlight Ready for Verification nodes and blur others"
        >
          <span className="w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-emerald-300 animate-pulse inline-block" />
          <span>Ready for Verification</span>
          <span className="text-[10px] font-mono px-1 py-0.2 rounded bg-background border">
            {filterReadyOnly ? "Spotlight ON" : "ALL"}
          </span>
        </button>
      </Panel>
      {statusMsg && (
        <Panel
          position="bottom-center"
          className="bg-foreground text-background text-xs px-3 py-1.5 rounded-md shadow-md select-none transition-opacity duration-200"
        >
          {statusMsg}
        </Panel>
      )}
      {edgeMenu && (
        <div
          ref={edgeMenuRef}
          style={{ top: `${edgeMenuTop}px`, left: `${edgeMenuLeft}px` }}
          className="fixed z-50 min-w-[200px] bg-card text-card-foreground border border-border rounded-md shadow-lg py-1.5 text-xs select-none"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="px-3 py-1.5 font-semibold text-muted-foreground border-b border-border/50 truncate max-w-[240px]">
            {edgeMenu.sourceTitle} → {edgeMenu.targetTitle}
          </div>

          <div className="px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            Relationship Type
          </div>
          <button
            type="button"
            className={`w-full flex items-center justify-between px-3 py-1.5 text-left transition-colors cursor-pointer hover:bg-accent hover:text-accent-foreground ${
              currentRelationship === "supportedBy" ? "font-semibold text-primary bg-primary/5" : ""
            }`}
            onClick={() => handleChangeRelationshipType(edgeMenu.id, "supportedBy")}
          >
            <div className="flex items-center gap-2">
              <span className="w-4 h-0.5 bg-sky-500 inline-block" />
              <span>SupportedBy</span>
            </div>
            {currentRelationship === "supportedBy" && <span className="text-[10px] text-primary">✓</span>}
          </button>
          <button
            type="button"
            className={`w-full flex items-center justify-between px-3 py-1.5 text-left transition-colors cursor-pointer hover:bg-accent hover:text-accent-foreground ${
              currentRelationship === "inContextOf" ? "font-semibold text-primary bg-primary/5" : ""
            }`}
            onClick={() => handleChangeRelationshipType(edgeMenu.id, "inContextOf")}
          >
            <div className="flex items-center gap-2">
              <span className="w-4 h-0.5 border-t border-dashed border-slate-400 inline-block" />
              <span>InContextOf</span>
            </div>
            {currentRelationship === "inContextOf" && <span className="text-[10px] text-primary">✓</span>}
          </button>

          <div className="border-t border-border/50 my-1" />

          <div className="px-3 pt-1 pb-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            Routing Style
          </div>
          <button
            type="button"
            className={`w-full flex items-center justify-between px-3 py-1.5 text-left transition-colors cursor-pointer hover:bg-accent hover:text-accent-foreground ${
              currentRouting === "bezier" ? "font-semibold text-primary bg-primary/5" : ""
            }`}
            onClick={() => handleChangeConnectorRouting(edgeMenu.id, "bezier")}
          >
            <span>Bezier (Curved)</span>
            {currentRouting === "bezier" && <span className="text-[10px] text-primary">✓</span>}
          </button>
          <button
            type="button"
            className={`w-full flex items-center justify-between px-3 py-1.5 text-left transition-colors cursor-pointer hover:bg-accent hover:text-accent-foreground ${
              currentRouting === "smoothstep" ? "font-semibold text-primary bg-primary/5" : ""
            }`}
            onClick={() => handleChangeConnectorRouting(edgeMenu.id, "smoothstep")}
          >
            <span>Smooth Step (Rounded)</span>
            {currentRouting === "smoothstep" && <span className="text-[10px] text-primary">✓</span>}
          </button>
          <button
            type="button"
            className={`w-full flex items-center justify-between px-3 py-1.5 text-left transition-colors cursor-pointer hover:bg-accent hover:text-accent-foreground ${
              currentRouting === "straight" ? "font-semibold text-primary bg-primary/5" : ""
            }`}
            onClick={() => handleChangeConnectorRouting(edgeMenu.id, "straight")}
          >
            <span>Straight</span>
            {currentRouting === "straight" && <span className="text-[10px] text-primary">✓</span>}
          </button>

          <div className="border-t border-border/50 my-1" />

          <button
            type="button"
            className="w-full flex items-center gap-2 px-3 py-1.5 text-destructive hover:bg-destructive/10 text-left transition-colors cursor-pointer"
            onClick={() => handleDeleteEdge(edgeMenu.id)}
          >
            <FontAwesomeIcon icon={faTrash} className="h-3 w-3" />
            <span>Delete Connector</span>
          </button>
        </div>
      )}
    </ReactFlow>
  );
});