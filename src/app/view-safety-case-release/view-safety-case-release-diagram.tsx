"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import ReactFlow, {
  Background,
  Controls,
  Panel,
  useNodesState,
  useEdgesState,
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
import { nodeTypes } from "@/src/app/controls/gsn-node";
import { SafetyCaseModel } from "@/src/types/safety-case-model";
import { SafetyCaseLevelModel } from "@/src/types/safety-case-level-model";
import { GsnElementModel } from "@/src/types/gsn-element-model";
import { SafetyCaseReportNodeModel } from "@/src/types/safety-case-report-node-model";
import { SafetyCaseLayoutModel } from "@/src/types/safety-case-layout-model";
import { SafetyCaseReleaseNodeModel } from "@/src/types/safety-case-release-node-model";
import { SafetyCaseReleaseLayoutModel } from "@/src/types/safety-case-release-layout-model";
import { SafetyCaseStatusModel } from "@/src/types/safety-case-status-model";
import { getSafetyCaseLevels } from "@/src/services/safety-case-service";
import { getGsnElements } from "@/src/services/gsn-service";
import { getSafetyCaseStatuses } from "@/src/services/safety-case-status-service";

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

  // Handle array of layout records (e.g., API returning [ { layout: ... } ])
  if (Array.isArray(parsed)) {
    if (
      parsed.length > 0 &&
      (parsed[0]?.layout ||
        parsed[0]?.positions ||
        parsed[0]?.nodes ||
        parsed[0]?.safety_case_release_id ||
        parsed[0]?.safety_case_report_id)
    ) {
      const nested = parseSavedLayout(parsed[0]);
      if (nested.positions || nested.edges) {
        return nested;
      }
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

  // Unwrap common API envelope wrappers
  if (parsed.safetyCaseReleaseLayout) {
    const nested = parseSavedLayout(parsed.safetyCaseReleaseLayout);
    if (nested.positions || nested.edges) return nested;
  }
  if (Array.isArray(parsed.safetyCaseReleaseLayouts) && parsed.safetyCaseReleaseLayouts.length > 0) {
    const nested = parseSavedLayout(parsed.safetyCaseReleaseLayouts[0]);
    if (nested.positions || nested.edges) return nested;
  }
  if (parsed.safetyCaseLayout) {
    const nested = parseSavedLayout(parsed.safetyCaseLayout);
    if (nested.positions || nested.edges) return nested;
  }
  if (Array.isArray(parsed.safetyCaseLayouts) && parsed.safetyCaseLayouts.length > 0) {
    const nested = parseSavedLayout(parsed.safetyCaseLayouts[0]);
    if (nested.positions || nested.edges) return nested;
  }
  if (parsed.data && typeof parsed.data === "object") {
    const nested = parseSavedLayout(parsed.data);
    if (nested.positions || nested.edges) return nested;
  }

  if (parsed.layout) {
    const nested = parseSavedLayout(parsed.layout);
    if (nested.positions || nested.edges) {
      return nested;
    }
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

  if (typeof parsed.positions === "string") {
    try {
      parsed.positions = JSON.parse(parsed.positions);
    } catch {
      parsed.positions = null;
    }
  }
  if (typeof parsed.nodes === "string") {
    try {
      parsed.nodes = JSON.parse(parsed.nodes);
    } catch {
      parsed.nodes = null;
    }
  }

  let positions: Record<string, { x: number; y: number }> | null = null;
  if (parsed.positions && typeof parsed.positions === "object" && !Array.isArray(parsed.positions)) {
    const extracted: Record<string, { x: number; y: number }> = {};
    for (const [key, val] of Object.entries(parsed.positions)) {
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
  } else if (Array.isArray(parsed.positions)) {
    const extracted: Record<string, { x: number; y: number }> = {};
    parsed.positions.forEach((p: any) => {
      if (p && p.id) {
        if (p.position && typeof p.position.x === "number" && typeof p.position.y === "number") {
          extracted[String(p.id)] = { x: p.position.x, y: p.position.y };
        } else if (typeof p.x === "number" && typeof p.y === "number") {
          extracted[String(p.id)] = { x: p.x, y: p.y };
        }
      }
    });
    if (Object.keys(extracted).length > 0) {
      positions = extracted;
    }
  } else if (parsed.nodes && typeof parsed.nodes === "object" && !Array.isArray(parsed.nodes)) {
    const extracted: Record<string, { x: number; y: number }> = {};
    for (const [key, val] of Object.entries(parsed.nodes)) {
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
      } else if (n && n.id && typeof n.x === "number" && typeof n.y === "number") {
        extracted[String(n.id)] = { x: n.x, y: n.y };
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
        key === "safety_case_release_id" ||
        key === "safety_case_report_id" ||
        key === "created_at" ||
        key === "updated_at" ||
        key === "created_time" ||
        key === "updated_time" ||
        key === "status" ||
        key === "status_id" ||
        key === "version"
      )
        continue;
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
  verifiedStatusIds: Set<number> = new Set(),
): {
  isUndeveloped: boolean;
  isUninstantiated: boolean;
  isDefeated: boolean;
  isReadyForVerification: boolean;
  isVerified: boolean;
} {
  const name = node.name || "";
  const statement = node.statement || "";
  const combinedText = `${name} ${statement}`;
  const rawStatus = (node as any).status;
  const statusObjCode =
    typeof rawStatus === "object" && rawStatus !== null
      ? (rawStatus.code || rawStatus.name || "")
      : "";
  const statusString = typeof rawStatus === "string" ? rawStatus : "";
  const statusUpper = `${node.status_code || ""} ${(node as any).status_name || ""} ${statusObjCode} ${statusString}`.trim().toUpperCase();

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

  const isVerified =
    (node.status_id !== undefined && node.status_id !== null && verifiedStatusIds.has(Number(node.status_id))) ||
    Boolean((node as any).is_verified) ||
    Boolean((node as any).verified) ||
    statusUpper === "VERIFIED" ||
    ((statusUpper.includes("VERIF") || statusUpper.includes("APPROV")) && !statusUpper.includes("READY")) ||
    /\[(?:verified|approved)\]/i.test(combinedText);

  return {
    isUndeveloped,
    isUninstantiated,
    isDefeated,
    isReadyForVerification,
    isVerified,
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
  const isVerified = Boolean(data?.isVerified);
  const isDimmed = Boolean(data?.isDimmed);
  const isRootSelected = Boolean(data?.isRootSelected);
  const isHighlighted = Boolean(data?.isHighlighted);
  const isHighlightedStatus = isReadyForVerification || isVerified;
  const isNotReady = !isHighlightedStatus && !isRootSelected && !isHighlighted;

  return (
    <div
      className={`relative group transition-all duration-200 ${
        isNotReady || isDimmed
          ? "opacity-40 blur-[1.5px] hover:blur-none hover:opacity-100"
          : ""
      }`}
    >
      <OriginalGsnNode {...props} />

      {isReadyForVerification && !isVerified && !isDefeated && (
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

      {/* Verified Badge */}
      {isVerified && !isDefeated && (
        <div
          className={`absolute -top-3 right-1 z-30 pointer-events-none select-none transition-opacity duration-200 ${
            data?.isDimmed ? "opacity-25" : "opacity-100"
          }`}
        >
          <span className="flex items-center gap-1 bg-teal-600 text-white text-[9px] font-bold px-2 py-0.5 rounded-full shadow-md uppercase tracking-wider border border-teal-300">
            <svg className="w-2.5 h-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12" />
            </svg>
            Verified
          </span>
        </div>
      )}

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

      {(isUndeveloped || isUninstantiated) && (
        <div
          className={`absolute left-1/2 -bottom-4.5 -translate-x-1/2 z-20 flex items-center justify-center pointer-events-none drop-shadow-xs ${
            data?.isDimmed ? "opacity-25 blur-[1px]" : "opacity-100"
          }`}
        >
          {isUndeveloped && isUninstantiated ? (
            <svg width="24" height="22" viewBox="0 0 24 22">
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
            <svg width="18" height="18" viewBox="0 0 18 18">
              <polygon
                points="9,1 17,9 9,17 1,9"
                fill="var(--background, #ffffff)"
                stroke="currentColor"
                strokeWidth="2"
                className="text-foreground"
              />
            </svg>
          ) : (
            <svg width="18" height="16" viewBox="0 0 18 16">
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
            {isDefeated && (
              <div
                className="flex items-center justify-center w-5 h-5 rounded-full bg-destructive/10 border border-destructive text-destructive font-black text-xs shadow-xs"
                title="Defeated Relationship"
              >
                ✕
              </div>
            )}
            {isChoice && (
              <div
                className="flex items-center gap-1 bg-background/95 px-1.5 py-0.5 rounded border border-border shadow-xs"
                title={`Choice Branch${choiceLabel ? `: ${choiceLabel}` : ""}`}
              >
                <svg width="12" height="12" viewBox="0 0 12 12" className="shrink-0">
                  <polygon points="6,1 11,6 6,11 1,6" fill="currentColor" className="text-foreground" />
                </svg>
                {choiceLabel && (
                  <span className="text-[10px] font-semibold text-primary">{choiceLabel}</span>
                )}
              </div>
            )}
            {isOptional && !isChoice && (
              <div
                className="w-2.5 h-2.5 rounded-full bg-foreground border border-background shadow-xs shrink-0"
                title="Optional Relationship"
              />
            )}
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
  if (codeUpper.startsWith("C")) fallbackType = "context";
  else if (codeUpper.startsWith("A")) fallbackType = "assumption";
  else if (codeUpper.startsWith("J")) fallbackType = "justification";
  else if (codeUpper.startsWith("SN") || codeUpper.startsWith("E")) fallbackType = "evidence";
  else if (codeUpper.startsWith("S")) fallbackType = "strategy";

  return {
    type: fallbackType,
    shape: getDefaultShape(fallbackType),
    typeName: fallbackType.charAt(0).toUpperCase() + fallbackType.slice(1),
  };
}

function getPillarKey(levelId?: number | string | null): string {
  if (levelId === null || levelId === undefined) return "";
  const str = String(levelId).trim().toUpperCase();
  return str.startsWith("P") ? str : `P${str}`;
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

export function getSavedNodePosition(
  node: SafetyCaseModel,
  savedPositions?: Record<string, { x: number; y: number }> | null,
): { x: number; y: number } | undefined {
  if (!savedPositions) return undefined;
  const codeTrimmed = node.code ? node.code.trim() : undefined;
  const idStr = node.id != null ? String(node.id) : undefined;
  const scIdStr = (node as any).safety_case_id != null ? String((node as any).safety_case_id) : undefined;
  const reportNodeIdStr = (node as any).safety_case_report_node_id != null ? String((node as any).safety_case_report_node_id) : undefined;

  const candidates: (string | undefined)[] = [
    idStr,
    idStr ? `SC-${idStr}` : undefined,
    idStr ? `node-${idStr}` : undefined,
    idStr ? `node_${idStr}` : undefined,
    codeTrimmed,
    codeTrimmed ? codeTrimmed.toUpperCase() : undefined,
    codeTrimmed ? codeTrimmed.toLowerCase() : undefined,
    scIdStr,
    scIdStr ? `SC-${scIdStr}` : undefined,
    scIdStr ? `node-${scIdStr}` : undefined,
    reportNodeIdStr,
    reportNodeIdStr ? `node-${reportNodeIdStr}` : undefined,
  ];

  for (const cand of candidates) {
    if (!cand) continue;
    const pos = savedPositions[cand];
    if (pos) {
      const x = typeof pos.x === "number" ? pos.x : Number(pos.x ?? (pos as any).position?.x);
      const y = typeof pos.y === "number" ? pos.y : Number(pos.y ?? (pos as any).position?.y);
      if (!isNaN(x) && !isNaN(y)) {
        return { x, y };
      }
    }
  }
  return undefined;
}

export function layoutSafetyCases(
  nodes: SafetyCaseModel[],
  levels: SafetyCaseLevelModel[] = [],
  elements: GsnElementModel[] = [],
  savedPositions?: Record<string, { x: number; y: number }> | null,
  savedEdges?: Edge[] | null,
  readyStatusIds: Set<number> = new Set(),
  filterReadyOnly: boolean = false,
  verifiedStatusIds: Set<number> = new Set(),
): {
  flowNodes: Node[];
  flowEdges: Edge[];
} {
  const columnMap = mapPillarColumns(levels);
  const sortedLevels = [...levels].sort(
    (a, b) => extractLevelOrder(a) - extractLevelOrder(b),
  );
  const totalColumns = sortedLevels.length > 0 ? sortedLevels.length : 7;
  const middleColIndex = (totalColumns - 1) / 2;
  const centerX = PILLAR_START_X + middleColIndex * PILLAR_COLUMN_WIDTH;

  const nodeById = new Map<string, SafetyCaseModel>();
  nodes.forEach((n) => nodeById.set(String(n.id), n));

  const releaseNodeByAnyId = new Map<string, string>();
  nodes.forEach((n) => {
    const rId = String(n.id);
    releaseNodeByAnyId.set(rId, rId);
    if (n.code) {
      const trimmed = n.code.trim();
      releaseNodeByAnyId.set(trimmed, rId);
      releaseNodeByAnyId.set(trimmed.toUpperCase(), rId);
      releaseNodeByAnyId.set(trimmed.toLowerCase(), rId);
    }
    if ((n as any).safety_case_id != null) {
      releaseNodeByAnyId.set(String((n as any).safety_case_id), rId);
    }
    if ((n as any).safety_case_report_node_id != null) {
      releaseNodeByAnyId.set(String((n as any).safety_case_report_node_id), rId);
    }
  });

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

    const parentIdStr =
      node.parent_id !== null && node.parent_id !== undefined
        ? releaseNodeByAnyId.get(String(node.parent_id)) || String(node.parent_id)
        : null;

    if (
      !parentIdStr ||
      !nodeById.has(parentIdStr)
    ) {
      const defaultRootDepth = hasTopStructure ? 2 : 0;
      depthMap.set(nodeId, defaultRootDepth);
      return defaultRootDepth;
    }

    const parentDepth = calculateDepth(parentIdStr, visited);
    const el = resolveGsnElement(node, elements);

    if (parentIdStr === String(topGoal?.id)) {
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

  // 1. Establish default layout positions
  if (topGoal) {
    positionMap.set(String(topGoal.id), { x: centerX, y: 60 });
  }

  nodes.forEach((node) => {
    const codeUpper = (node.code || "").trim().toUpperCase();
    const elementInfo = resolveGsnElement(node, elements);
    const isContextual = isContextualElement(elementInfo.type);
    const isTopContext =
      codeUpper === "C0" ||
      codeUpper === "A0" ||
      codeUpper === "J0" ||
      (Boolean(topGoal) && String(node.parent_id) === String(topGoal?.id) && isContextual);

    if (isTopContext && node.id !== topGoal?.id) {
      if (topContextLeftCount <= topContextRightCount) {
        positionMap.set(String(node.id), {
          x: leftContextX,
          y: 60 + topContextLeftCount * 120,
        });
        topContextLeftCount++;
      } else {
        positionMap.set(String(node.id), {
          x: rightContextX,
          y: 60 + topContextRightCount * 120,
        });
        topContextRightCount++;
      }
    }
  });

  nodes.forEach((node) => {
    const codeUpper = (node.code || "").trim().toUpperCase();
    const elementInfo = resolveGsnElement(node, elements);
    const effectiveLevelId = getEffectiveLevelId(node);
    const isTopStrategy =
      codeUpper === "S0" ||
      (Boolean(topGoal) &&
        String(node.parent_id) === String(topGoal?.id) &&
        elementInfo.type === "strategy" &&
        !effectiveLevelId);

    if (isTopStrategy && node.id !== topGoal?.id) {
      positionMap.set(String(node.id), { x: centerX, y: 220 });
    }
  });

  for (let d = minPillarDepth; d <= maxDepth; d++) {
    const nodesAtDepth = depthGroups.get(d) || [];
    const colIndexMap = new Map<string, number>();
    const baseY = rowBaseY.get(d) ?? 380;

    nodesAtDepth.forEach((node) => {
      const effLevel = getEffectiveLevelId(node);
      const { x, colKey } = getNodeColumn(node, effLevel);
      const indexInCol = colIndexMap.get(colKey) || 0;
      colIndexMap.set(colKey, indexInCol + 1);

      const y = baseY + indexInCol * NODE_Y_STEP;
      positionMap.set(String(node.id), { x, y });
    });
  }

  // 2. Override positions with saved release layout when available
  if (savedPositions && Object.keys(savedPositions).length > 0) {
    nodes.forEach((n) => {
      const pos = getSavedNodePosition(n, savedPositions);
      if (pos) {
        positionMap.set(String(n.id), pos);
      }
    });

    Object.entries(savedPositions).forEach(([key, rawPos]) => {
      if (!rawPos) return;
      const x = typeof rawPos.x === "number" ? rawPos.x : Number(rawPos.x ?? (rawPos as any).position?.x);
      const y = typeof rawPos.y === "number" ? rawPos.y : Number(rawPos.y ?? (rawPos as any).position?.y);
      if (isNaN(x) || isNaN(y)) return;

      const pos = { x, y };
      const matchedNodeId =
        releaseNodeByAnyId.get(key) ||
        releaseNodeByAnyId.get(key.trim()) ||
        releaseNodeByAnyId.get(key.trim().toUpperCase()) ||
        releaseNodeByAnyId.get(key.trim().toLowerCase());

      if (matchedNodeId) {
        positionMap.set(matchedNodeId, pos);
      }
      if (!positionMap.has(key)) {
        positionMap.set(key, pos);
      }
    });
  }

  const flowNodes: Node[] = nodes.map((node) => {
    const defaultY = hasTopStructure ? 380 : 60;
    const pos = positionMap.get(String(node.id)) || { x: centerX, y: defaultY };
    const elementInfo = resolveGsnElement(node, elements);
    const effectiveLevelId = getEffectiveLevelId(node);
    const { isUndeveloped, isUninstantiated, isDefeated, isReadyForVerification, isVerified } =
      resolveNodeDecorators(node, readyStatusIds, verifiedStatusIds);
    const matchedLevel = levels.find(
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
        isVerified,
      },
    };
  });

  const validNodeIds = new Set(nodes.map((n) => String(n.id)));
  const flowEdges: Edge[] = nodes
    .filter((n) => {
      if (n.parent_id === null || n.parent_id === undefined) return false;
      const pid = releaseNodeByAnyId.get(String(n.parent_id)) || String(n.parent_id);
      return validNodeIds.has(pid);
    })
    .map((n) => {
      const elementInfo = resolveGsnElement(n, elements);
      const isContext = isContextualElement(elementInfo.type);
      const edgeAnnotations = resolveEdgeAnnotations(n);
      const isEdgeDefeated = edgeAnnotations.isDefeated;
      const sourceId = releaseNodeByAnyId.get(String(n.parent_id)) || String(n.parent_id);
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
    const idMap = new Map<string, string>();
    nodes.forEach((n) => {
      const releaseNodeId = String(n.id);
      idMap.set(releaseNodeId, releaseNodeId);
      if (n.code) {
        const trimmed = n.code.trim();
        idMap.set(trimmed, releaseNodeId);
        idMap.set(trimmed.toUpperCase(), releaseNodeId);
        idMap.set(trimmed.toLowerCase(), releaseNodeId);
      }
      if ((n as any).safety_case_id != null) {
        idMap.set(String((n as any).safety_case_id), releaseNodeId);
      }
      if ((n as any).safety_case_report_node_id != null) {
        idMap.set(String((n as any).safety_case_report_node_id), releaseNodeId);
      }
    });

    const mappedSavedEdges: Edge[] = [];
    savedEdges.forEach((e) => {
      const rawSrc = String(e.source).trim();
      const rawTgt = String(e.target).trim();
      const src = idMap.get(rawSrc) || idMap.get(rawSrc.toUpperCase()) || idMap.get(rawSrc.toLowerCase());
      const tgt = idMap.get(rawTgt) || idMap.get(rawTgt.toUpperCase()) || idMap.get(rawTgt.toLowerCase());
      if (src && tgt && validNodeIds.has(src) && validNodeIds.has(tgt)) {
        const matchingFlowEdge = flowEdges.find(
          (fe) => fe.source === src && fe.target === tgt,
        );
        const mergedData = {
          ...(matchingFlowEdge?.data || {}),
          ...(e.data || {}),
        };
        mappedSavedEdges.push({
          ...(matchingFlowEdge || {}),
          ...e,
          id: `e-${src}-${tgt}`,
          source: src,
          target: tgt,
          type: e.type || matchingFlowEdge?.type || "gsnEdge",
          sourceHandle: e.sourceHandle || matchingFlowEdge?.sourceHandle,
          targetHandle: e.targetHandle || matchingFlowEdge?.targetHandle,
          style: e.style || matchingFlowEdge?.style,
          markerEnd: e.markerEnd || matchingFlowEdge?.markerEnd,
          data: mergedData,
        });
      }
    });

    if (mappedSavedEdges.length > 0) {
      const savedEndpointSet = new Set(
        mappedSavedEdges.map((e) => `${e.source}->${e.target}`),
      );
      const newNodesEdges = flowEdges.filter(
        (fe) => !savedEndpointSet.has(`${fe.source}->${fe.target}`),
      );
      resolvedEdges = [...mappedSavedEdges, ...newNodesEdges];
    }
  }

  return { flowNodes, flowEdges: resolvedEdges };
}

export interface SafetyCaseReleaseDiagramProps {
  safetyCaseReleaseId?: number;
  safetyCaseReportId?: number;
  projectId?: number;
  safetyCaseReleaseNodes?: (SafetyCaseModel | SafetyCaseReleaseNodeModel | SafetyCaseReportNodeModel)[];
  safetyCaseReportNodes?: (SafetyCaseModel | SafetyCaseReportNodeModel)[];
  safetyCaseReleaseLayout?: SafetyCaseReleaseLayoutModel | SafetyCaseLayoutModel | Record<string, unknown> | string | null;
  safetyCaseReportLayout?: SafetyCaseLayoutModel | Record<string, unknown> | string | null;
  onNodeClick?: (safetyCase: SafetyCaseModel) => void;
}

export const ViewSafetyCaseReleaseDiagram = ({
  safetyCaseReleaseNodes,
  safetyCaseReportNodes: propReportNodes,
  safetyCaseReleaseLayout,
  safetyCaseReportLayout: propReportLayout,
  onNodeClick,
}: SafetyCaseReleaseDiagramProps) => {
  const rawNodes = safetyCaseReleaseNodes ?? propReportNodes ?? [];
  const layoutProp = safetyCaseReleaseLayout ?? propReportLayout;

  const [levels, setLevels] = useState<SafetyCaseLevelModel[]>([]);
  const [elements, setElements] = useState<GsnElementModel[]>([]);
  const [statuses, setStatuses] = useState<SafetyCaseStatusModel[]>([]);

  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [savedPositions, setSavedPositions] = useState<Record<string, { x: number; y: number }> | null>(() => {
    if (!layoutProp) return null;
    return parseSavedLayout(layoutProp).positions;
  });
  const [savedEdges, setSavedEdges] = useState<Edge[] | null>(() => {
    if (!layoutProp) return null;
    return parseSavedLayout(layoutProp).edges;
  });
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const memoizedNodeTypes = useMemo(() => customNodeTypes, []);
  const memoizedEdgeTypes = useMemo(() => customEdgeTypes, []);
  const defaultEdgeOptions = useMemo(() => ({ type: "gsnEdge", interactionWidth: 25 }), []);

  // Load auxiliary data (levels, elements, statuses)
  useEffect(() => {
    let isMounted = true;
    Promise.all([
      getSafetyCaseLevels(),
      getGsnElements(),
      getSafetyCaseStatuses(),
    ])
      .then(([levelsRes, elementsRes, statusesRes]) => {
        if (!isMounted) return;
        if (levelsRes.safetyCaseLevels) setLevels(levelsRes.safetyCaseLevels);
        if (elementsRes.gsnElements) setElements(elementsRes.gsnElements);
        if (statusesRes.safetyCaseStatuses) setStatuses(statusesRes.safetyCaseStatuses);
      })
      .catch((err) => {
        console.error("Failed to load diagram metadata:", err);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const { readyStatusIds, verifiedStatusIds } = useMemo(() => {
    const ready = new Set<number>();
    const verified = new Set<number>();
    statuses.forEach((s) => {
      const code = (s.code || "").toUpperCase();
      const name = (s.name || "").toUpperCase();
      const id = Number(s.id);
      if (code.includes("READY") || name.includes("READY")) {
        ready.add(id);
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
    return { readyStatusIds: ready, verifiedStatusIds: verified };
  }, [statuses]);

  // Parse saved layout from props when safetyCaseReleaseLayout changes
  useEffect(() => {
    if (!layoutProp) {
      setSavedPositions(null);
      setSavedEdges(null);
      return;
    }

    const { positions, edges: loadedEdges } = parseSavedLayout(layoutProp);
    setSavedPositions(positions);
    setSavedEdges(loadedEdges);
  }, [layoutProp]);

  // Convert SafetyCaseReleaseNodeModel into SafetyCaseModel for diagram renderer
  const releaseSafetyCases: SafetyCaseModel[] = useMemo(() => {
    return rawNodes.map((rn) => ({
      id: rn.id,
      project_id: rn.project_id,
      code: rn.code,
      name: rn.name,
      statement: rn.statement,
      type_id: rn.type_id,
      level_id: rn.level_id,
      status_id: rn.status_id,
      parent_id: rn.parent_id,
      owner_id: rn.owner_id,
      status: (rn as any).status || (rn as any).status_code,
      status_code: (rn as any).status_code || (rn as any).status,
      is_defeated: (rn as any).is_defeated,
      is_ready_for_verification:
        (rn as any).is_ready_for_verification || (rn as any).ready_for_verification,
      is_verified: (rn as any).is_verified || (rn as any).verified,
      safety_case_id: (rn as any).safety_case_id,
      safety_case_report_node_id: (rn as any).safety_case_report_node_id,
      safety_case_release_id: (rn as any).safety_case_release_id,
      safety_case_report_id: (rn as any).safety_case_report_id,
    } as unknown as SafetyCaseModel));
  }, [rawNodes]);

  // Generate React Flow nodes and edges from report nodes & layout
  useEffect(() => {
    const { flowNodes, flowEdges } = layoutSafetyCases(
      releaseSafetyCases,
      levels,
      elements,
      savedPositions,
      savedEdges,
      readyStatusIds,
      false,
      verifiedStatusIds,
    );
    setNodes(flowNodes);
    setEdges(flowEdges);
    setSelectedNodeId(null);
  }, [
    releaseSafetyCases,
    levels,
    elements,
    savedPositions,
    savedEdges,
    readyStatusIds,
    verifiedStatusIds,
    setNodes,
    setEdges,
  ]);

  const handleNodeClick = useCallback(
    (_event: React.MouseEvent, flowNode: Node) => {
      setSelectedNodeId((prev) => (prev === flowNode.id ? null : flowNode.id));
      const matched = releaseSafetyCases.find((sc) => String(sc.id) === flowNode.id);
      if (matched && onNodeClick) {
        onNodeClick(matched);
      }
    },
    [releaseSafetyCases, onNodeClick],
  );

  const handlePaneClick = useCallback(() => {
    setSelectedNodeId(null);
  }, []);

  // Subtree selection spotlighting & dimming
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
          return { ...edge, style: restStyle };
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
            data: { ...node.data, isRootSelected: isRoot, isHighlighted: isChild, isDimmed },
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
  }, [selectedNodeId, setNodes, setEdges]);

  if (releaseSafetyCases.length === 0) {
    return (
      <div className="flex h-full w-full items-center justify-center text-xs text-muted-foreground">
        No safety case elements found for this release.
      </div>
    );
  }

  return (
    <div className="w-full h-full min-h-[500px] relative">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeClick={handleNodeClick}
        onPaneClick={handlePaneClick}
        connectionMode={ConnectionMode.Loose}
        deleteKeyCode={[]}
        defaultEdgeOptions={defaultEdgeOptions}
        nodeTypes={memoizedNodeTypes}
        edgeTypes={memoizedEdgeTypes}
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
        <span className="flex items-center gap-1" title="Node is verified">
          <span className="w-2 h-2 rounded-full bg-teal-600 inline-block" /> Verified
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
      </Panel>
      </ReactFlow>
    </div>
  );
};

export default ViewSafetyCaseReleaseDiagram;