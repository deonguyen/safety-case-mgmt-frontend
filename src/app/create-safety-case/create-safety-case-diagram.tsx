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
  SelectionMode,
  BaseEdge,
  EdgeLabelRenderer,
  EdgeProps,
  getBezierPath,
  getSmoothStepPath,
  getStraightPath,
} from "reactflow";
import "reactflow/dist/style.css";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faTrash, faPaperclip } from "@fortawesome/free-solid-svg-icons";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/src/components/ui/button";
import { nodeTypes } from "@/src/app/controls/diagram/gsn-node-control";
import { SafetyCaseModel } from "@/src/types/safety-case-model";
import { SafetyCaseLevelModel } from "@/src/types/safety-case-level-model";
import { GsnElementModel } from "@/src/types/gsn-element-model";
import { getSafetyCaseLevels, updateSafetyCase } from "@/src/services/safety-case-service";
import { useUserSettingContext } from "@/src/components/context/user-setting-context";
import { getGsnElements } from "@/src/services/gsn-service";
import { getSafetyCaseStatuses } from "@/src/services/safety-case-status-service";
import { SafetyCaseStatusModel } from "@/src/types/safety-case-status-model";
import { SafetyCaseAttachmentModel } from "@/src/types/safety-case-attachment-model";
import { getSafetyCaseAttachments } from "@/src/services/safety-case-attachment-service";
import {
  getSafetyCaseLayouts,
  getSafetyCaseLayoutByUserId,
  createSafetyCaseLayout,
  updateSafetyCaseLayout,
  deleteSafetyCaseLayout,
} from "@/src/services/safety-case-layout-service";
import { SafetyCaseLayoutModel } from "@/src/types/safety-case-layout-model";
import { resolveStatusConfig } from "@/src/app/controls/safety-case-diagram-control";

function getDefaultShape(type: string): string {
  const typeLower = type.toLowerCase();
  if (typeLower.includes("strat")) return "parallelogram";
  if (typeLower.includes("solu")) return "circle";
  if (typeLower.includes("claim")) return "oval";
  if (typeLower.includes("arg")) return "rounded-rectangle";
  if (typeLower.includes("evid")) return "rectangle";
  if (typeLower.includes("assump") || typeLower.includes("justif"))
    return "oval";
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

  let edges: Edge[] | null = null;
  if (Array.isArray(parsed.edges)) {
    edges = parsed.edges;
  } else if (Array.isArray(parsed.connectors)) {
    edges = parsed.connectors;
  }

  let positions: Record<string, { x: number; y: number }> | null = null;
  if (
    parsed.positions &&
    typeof parsed.positions === "object" &&
    !Array.isArray(parsed.positions)
  ) {
    positions = parsed.positions;
  } else if (
    parsed.nodes &&
    typeof parsed.nodes === "object" &&
    !Array.isArray(parsed.nodes)
  ) {
    positions = parsed.nodes;
  } else {
    const extracted: Record<string, { x: number; y: number }> = {};
    for (const [key, val] of Object.entries(parsed)) {
      if (key === "edges" || key === "nodes" || key === "positions") continue;
      if (
        val &&
        typeof (val as any).x === "number" &&
        typeof (val as any).y === "number"
      ) {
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
  defeatedStatusIds: Set<number> = new Set(),
  blockedStatusIds: Set<number> = new Set(),
  verifiedStatusIds: Set<number> = new Set(),
): {
  isUndeveloped: boolean;
  isUninstantiated: boolean;
  isDefeated: boolean;
  isBlocked: boolean;
  isReadyForVerification: boolean;
  isVerified: boolean;
} {
  const name = node.name || "";
  const statement = node.statement || "";
  const combinedText = `${name} ${statement}`;
  const rawStatus = (node as any).status;
  const statusObjCode =
    typeof rawStatus === "object" && rawStatus !== null
      ? rawStatus.code || rawStatus.name || ""
      : "";
  const statusString = typeof rawStatus === "string" ? rawStatus : "";
  const statusUpper =
    `${node.status_code || ""} ${(node as any).status_name || ""} ${statusObjCode} ${statusString}`
      .trim()
      .toUpperCase();

  const isDefeated =
    (node.status_id !== undefined &&
      node.status_id !== null &&
      defeatedStatusIds.has(Number(node.status_id))) ||
    Boolean((node as any).is_defeated) ||
    Boolean((node as any).defeated) ||
    statusUpper === "DEFEATED" ||
    statusUpper.includes("DEFEAT") ||
    /\[defeated\]/i.test(combinedText);

  const isBlocked =
    (node.status_id !== undefined &&
      node.status_id !== null &&
      blockedStatusIds.has(Number(node.status_id))) ||
    Boolean((node as any).is_blocked) ||
    Boolean((node as any).blocked) ||
    statusUpper === "BLOCKED" ||
    statusUpper.includes("BLOCK") ||
    /\[blocked\]/i.test(combinedText);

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
    (node.status_id !== undefined &&
      node.status_id !== null &&
      readyStatusIds.has(Number(node.status_id))) ||
    Boolean((node as any).is_ready_for_verification) ||
    Boolean((node as any).ready_for_verification) ||
    statusUpper === "READY_FOR_VERIFICATION" ||
    statusUpper === "READY FOR VERIFICATION" ||
    (statusUpper.includes("READY") && statusUpper.includes("VERIF")) ||
    /\[(?:ready-for-verification|ready_for_verification|ready-verification)\]/i.test(
      combinedText,
    );

  const isVerified =
    (node.status_id !== undefined &&
      node.status_id !== null &&
      verifiedStatusIds.has(Number(node.status_id))) ||
    Boolean((node as any).is_verified) ||
    Boolean((node as any).verified) ||
    statusUpper === "VERIFIED" ||
    ((statusUpper.includes("VERIF") || statusUpper.includes("APPROV")) &&
      !statusUpper.includes("READY")) ||
    /\[(?:verified|approved)\]/i.test(combinedText);

  return {
    isUndeveloped,
    isUninstantiated,
    isDefeated,
    isBlocked,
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
    (typeof (targetNode as any).choice === "string"
      ? (targetNode as any).choice
      : undefined) ||
    (targetNode as any).cardinality ||
    undefined;

  const isOptional =
    Boolean((targetNode as any).is_optional) ||
    Boolean((targetNode as any).optional) ||
    /\[optional\]/i.test(combinedText);

  const multMatch = combinedText.match(
    /\[(?:mult|multiplicity):\s*([0-9\.\*a-zA-Z]+)\]/i,
  );
  const multiplicity =
    multMatch?.[1]?.trim() || (targetNode as any).multiplicity || undefined;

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
  const { data, selected } = props;
  const isUndeveloped = Boolean(data?.isUndeveloped);
  const isUninstantiated = Boolean(data?.isUninstantiated);
  const isDefeated = Boolean(data?.isDefeated);
  const isBlocked = Boolean(data?.isBlocked);
  const isReadyForVerification = Boolean(data?.isReadyForVerification);
  const isVerified = Boolean(data?.isVerified);
  const isNodeSelected =
    Boolean(selected) ||
    Boolean(data?.isRootSelected) ||
    Boolean(data?.isSelected);
  const isDimmed = Boolean(data?.isDimmed) && !isNodeSelected;
  const attachmentCount = Number(data?.attachmentCount || 0);

  const typeLower = (data?.type || "").toLowerCase();
  const isClaim = typeLower === "claim";
  const isArgument = typeLower === "argument";
  const isEvidence = typeLower === "evidence";
  const isAssumption = typeLower === "assumption";
  const isJustification = typeLower === "justification";

  const statusConfig = resolveStatusConfig({
    status: data?.status,
    isDefeated,
    isBlocked,
    isReadyForVerification,
    isVerified,
  });

  return (
    <div
      className={`relative group transition-all duration-200 ${
        isDimmed
          ? "opacity-40 blur-[1.5px] hover:blur-none hover:opacity-100"
          : ""
      } ${
        isNodeSelected
          ? "ring-2 ring-primary ring-offset-2 ring-offset-background rounded-sm z-10"
          : ""
      }`}
    >
      <div
        className={`w-full h-full ${
          isClaim
            ? "[&_[data-shape]]:!border-sky-500 [&_[data-shape]]:!bg-sky-500/10 dark:[&_[data-shape]]:!bg-sky-950/30 [&>div]:!border-sky-500 [&>div]:!bg-sky-500/10 dark:[&>div]:!bg-sky-950/30"
            : isArgument
              ? "[&_[data-shape]]:!border-emerald-500 [&_[data-shape]]:!bg-emerald-500/10 dark:[&_[data-shape]]:!bg-emerald-950/30 [&>div]:!border-emerald-500 [&>div]:!bg-emerald-500/10 dark:[&>div]:!bg-emerald-950/30"
              : isEvidence
                ? "[&_[data-shape]]:!border-pink-500 [&_[data-shape]]:!bg-pink-500/10 dark:[&_[data-shape]]:!bg-pink-950/30 [&>div]:!border-pink-500 [&>div]:!bg-pink-500/10 dark:[&>div]:!bg-pink-950/30"
                : ""
        }`}
      >
        <OriginalGsnNode {...props} selected={isNodeSelected} />
      </div>

      {/* Assumption: Oval with an 'A' at bottom right */}
      {isAssumption && (
        <div
          className="absolute -bottom-2 -right-1.5 z-20 w-4 h-4 rounded-full bg-indigo-600 text-white font-black text-[10px] flex items-center justify-center shadow-xs border border-background pointer-events-none select-none"
          title="Assumption (A)"
        >
          A
        </div>
      )}

      {/* Justification: Oval with a 'J' at bottom right */}
      {isJustification && (
        <div
          className="absolute -bottom-2 -right-1.5 z-20 w-4 h-4 rounded-full bg-sky-600 text-white font-black text-[10px] flex items-center justify-center shadow-xs border border-background pointer-events-none select-none"
          title="Justification (J)"
        >
          J
        </div>
      )}

      {/* CAE Type Badges */}
      {isClaim && (
        <div className="absolute -top-2.5 left-1 z-30 pointer-events-none select-none">
          <span className="bg-sky-500 text-white text-[8px] font-bold px-1.5 py-0.2 rounded-full uppercase tracking-wider shadow-xs">
            Claim
          </span>
        </div>
      )}
      {isArgument && (
        <div className="absolute -top-2.5 left-1 z-30 pointer-events-none select-none">
          <span className="bg-emerald-600 text-white text-[8px] font-bold px-1.5 py-0.2 rounded-xs uppercase tracking-wider shadow-xs">
            Argument
          </span>
        </div>
      )}
      {isEvidence && (
        <div className="absolute -top-2.5 left-1 z-30 pointer-events-none select-none">
          <span className="bg-pink-600 text-white text-[8px] font-bold px-1.5 py-0.2 rounded-none uppercase tracking-wider shadow-xs">
            Evidence
          </span>
        </div>
      )}

      {/* Status Highlight Badge without border box */}
      {statusConfig && (
        <div
          className={`absolute -top-3 right-1 z-30 pointer-events-none select-none transition-opacity duration-200 ${
            data?.isDimmed ? "opacity-25" : "opacity-100"
          }`}
        >
          <span
            className={`flex items-center gap-1.5 ${statusConfig.badgeBg} ${statusConfig.badgeText} text-[9px] font-bold px-2 py-0.5 rounded-full backdrop-blur-xs shadow-xs uppercase tracking-wider`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${statusConfig.dotColor} ${
                statusConfig.pulse ? "animate-pulse" : ""
              }`}
            />
            {statusConfig.label}
          </span>
        </div>
      )}

      {/* Support Documents / Attachments Badge */}
      {attachmentCount > 0 && (
        <div
          className={`absolute -bottom-2 left-1.5 z-20 flex items-center gap-1 bg-card/95 text-foreground border border-border px-1.5 py-0.2 rounded-full shadow-xs text-[9px] font-semibold pointer-events-none select-none ${
            data?.isDimmed ? "opacity-30" : "opacity-100"
          }`}
          title={`${attachmentCount} support document${attachmentCount > 1 ? "s" : ""}`}
        >
          <FontAwesomeIcon
            icon={faPaperclip}
            className="h-2.5 w-2.5 text-primary"
          />
          <span>{attachmentCount}</span>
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
          <svg
            className="w-full h-full p-1.5"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
          >
            <line
              x1="2"
              y1="2"
              x2="98"
              y2="98"
              stroke="#ef4444"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <line
              x1="98"
              y1="2"
              x2="2"
              y2="98"
              stroke="#ef4444"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
          </svg>
        </div>
      )}

      {/* Bottom Centered Decorators: Undeveloped, Uninstantiated, or Combined */}
      {(isUndeveloped || isUninstantiated) && (
        <div
          className={`absolute left-1/2 -bottom-4.5 -translate-x-1/2 z-20 flex items-center justify-center pointer-events-none drop-shadow-xs ${
            data?.isDimmed ? "opacity-25 blur-[1px]" : "opacity-100"
          }`}
        >
          {isUndeveloped && isUninstantiated ? (
            /* Combined Diamond & Triangle */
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
            /* Hollow Diamond */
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
            /* Hollow Triangle */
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

  const edgeParams = {
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  };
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

  const hasAnnotations =
    isDefeated || isChoice || isOptional || Boolean(multiplicity);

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
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 12 12"
                  className="shrink-0"
                >
                  <polygon
                    points="6,1 11,6 6,11 1,6"
                    fill="currentColor"
                    className="text-foreground"
                  />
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
  const caeType = (node as any).cae_type;
  if (caeType) {
    const caeLower = String(caeType).toLowerCase();
    if (caeLower === "claim") {
      return { type: "claim", shape: "oval", typeName: "Claim" };
    }
    if (caeLower === "argument") {
      return { type: "argument", shape: "rounded-rectangle", typeName: "Argument" };
    }
    if (caeLower === "evidence") {
      return { type: "evidence", shape: "rectangle", typeName: "Evidence" };
    }
  }

  if (node.type_id !== null && node.type_id !== undefined) {
    const matched = elements.find(
      (el) => el.id === node.type_id || String(el.id) === String(node.type_id),
    );
    if (matched) {
      const typeLower = (matched.type || "").toLowerCase();
      let resolvedType = "goal";
      if (typeLower.includes("strat")) resolvedType = "strategy";
      else if (typeLower.includes("claim")) resolvedType = "claim";
      else if (typeLower.includes("arg")) resolvedType = "argument";
      else if (typeLower.includes("solu")) resolvedType = "solution";
      else if (typeLower.includes("evid")) resolvedType = "evidence";
      else if (typeLower.includes("assump")) resolvedType = "assumption";
      else if (typeLower.includes("justif")) resolvedType = "justification";
      else if (typeLower.includes("cont")) resolvedType = "context";
      else if (typeLower.includes("goal")) resolvedType = "goal";

      return {
        type: resolvedType,
        shape: matched.shape || getDefaultShape(resolvedType),
        typeName:
          matched.type ||
          resolvedType.charAt(0).toUpperCase() + resolvedType.slice(1),
      };
    }
  }

  const codeUpper = (node.code || "").trim().toUpperCase();
  const textLower = `${node.name || ""} ${node.statement || ""}`.toLowerCase();
  let fallbackType = "goal";
  if (codeUpper.startsWith("SN")) {
    fallbackType = "solution";
  } else if (codeUpper.startsWith("E")) {
    fallbackType = "evidence";
  } else if (codeUpper.startsWith("A") && textLower.includes("argument")) {
    fallbackType = "argument";
  } else if (codeUpper.startsWith("C") && textLower.includes("claim")) {
    fallbackType = "claim";
  } else if (codeUpper.startsWith("C")) {
    fallbackType = "context";
  } else if (codeUpper.startsWith("A")) {
    fallbackType = "assumption";
  } else if (codeUpper.startsWith("J")) {
    fallbackType = "justification";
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
  readyStatusIds: Set<number> = new Set(),
  defeatedStatusIds: Set<number> = new Set(),
  blockedStatusIds: Set<number> = new Set(),
  verifiedStatusIds: Set<number> = new Set(),
  statuses: SafetyCaseStatusModel[] = [],
  attachmentsByCaseId: Map<number, SafetyCaseAttachmentModel[]> = new Map(),
): {
  flowNodes: Node[];
  flowEdges: Edge[];
} {
  let effectiveLevels = levels;
  if (effectiveLevels.length === 0 && nodes.length > 0) {
    const discovered = new Set<string>();
    nodes.forEach((n) => {
      const codeUpper = (n.code || "").trim().toUpperCase();
      if (codeUpper === "G0" || codeUpper === "S0" || codeUpper === "C0")
        return;
      if (n.level_id !== null && n.level_id !== undefined) {
        const num = parseInt(String(n.level_id).replace(/\D/g, ""), 10);
        discovered.add(
          Number.isFinite(num) && num > 0 ? `P${num}` : String(n.level_id),
        );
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
          const pKey =
            Number.isFinite(num) && num > 0
              ? `P${num}`
              : key.startsWith("P")
                ? key
                : `P${key}`;
          const levelId = Number.isFinite(num) && num > 0 ? num : index + 1;
          return {
            id: levelId,
            code: pKey,
            name:
              Number.isFinite(num) && num > 0
                ? `Pillar ${num}`
                : `Pillar ${key.replace(/^P/i, "")}`,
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

  // Identify top goal: explicit "G0", or first root goal without a level_id
  let topGoal = nodes.find((n) => (n.code || "").trim().toUpperCase() === "G0");
  if (!topGoal) {
    topGoal = nodes.find((n) => {
      const isRoot = n.parent_id == null || !nodeById.has(String(n.parent_id));
      const hasNoLevel = n.level_id === null || n.level_id === undefined;
      return (
        isRoot && hasNoLevel && resolveGsnElement(n, elements).type === "goal"
      );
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
  const getEffectiveLevelId = (
    node: SafetyCaseModel,
  ): number | string | null | undefined => {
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
  const calculateDepth = (
    nodeId: string,
    visited = new Set<string>(),
  ): number => {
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
      const parentPos = node.parent_id
        ? positionMap.get(String(node.parent_id))
        : undefined;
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
        const parentPosA = a.parent_id
          ? positionMap.get(String(a.parent_id))
          : undefined;
        const parentPosB = b.parent_id
          ? positionMap.get(String(b.parent_id))
          : undefined;

        if (parentPosA && parentPosB) {
          if (parentPosA.y !== parentPosB.y) return parentPosA.y - parentPosB.y;
          if (parentPosA.x !== parentPosB.x) return parentPosA.x - parentPosB.x;
        } else if (parentPosA && !parentPosB) {
          return -1;
        } else if (!parentPosA && parentPosB) {
          return 1;
        }

        return String(a.code || a.id).localeCompare(
          String(b.code || b.id),
          undefined,
          {
            numeric: true,
          },
        );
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
      }
    });
  }

  const flowNodes: Node[] = nodes.map((node) => {
    const pos =
      positionMap.get(String(node.id)) ||
      (node.code ? positionMap.get(node.code) : undefined) ||
      { x: centerX, y: 300 };
    const elementInfo = resolveGsnElement(node, elements);
    const effectiveLevelId = getEffectiveLevelId(node);
    const {
      isUndeveloped,
      isUninstantiated,
      isDefeated,
      isBlocked,
      isReadyForVerification,
      isVerified,
    } = resolveNodeDecorators(
      node,
      readyStatusIds,
      defeatedStatusIds,
      blockedStatusIds,
      verifiedStatusIds,
    );
    const matchedLevel = effectiveLevels.find(
      (lvl) =>
        lvl.id === effectiveLevelId ||
        (effectiveLevelId !== null &&
          effectiveLevelId !== undefined &&
          String(lvl.id) === String(effectiveLevelId)) ||
        (lvl.code &&
          effectiveLevelId !== null &&
          effectiveLevelId !== undefined &&
          String(lvl.code).toUpperCase() ===
            String(effectiveLevelId).toUpperCase()) ||
        (effectiveLevelId !== null &&
          effectiveLevelId !== undefined &&
          extractLevelOrder(lvl) ===
            parseInt(String(effectiveLevelId).replace(/\D/g, ""), 10)),
    );
    const pillarKey = matchedLevel?.code || getPillarKey(effectiveLevelId);
    const isTop =
      (topGoal && node.id === topGoal.id) ||
      (node.code || "").toUpperCase() === "G0" ||
      (node.code || "").toUpperCase() === "S0" ||
      (node.code || "").toUpperCase() === "C0";
    const pillarLabel = isTop
      ? "Top"
      : matchedLevel?.name || matchedLevel?.code || pillarKey || "Top";
    const title = node.name
      ? node.code &&
        !node.name.toUpperCase().startsWith(node.code.toUpperCase())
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

    const nodeAttachments =
      attachmentsByCaseId.get(node.id) ||
      (node as any).attachments ||
      (node as any).safetyCaseAttachments ||
      [];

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
        attachments: nodeAttachments,
        attachmentCount: nodeAttachments.length,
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

      return {
        id: `e-${sourceId}-${targetId}`,
        source: sourceId,
        target: targetId,
        sourceHandle,
        targetHandle,
        type: "gsnEdge",
        style: {
          stroke: isEdgeDefeated
            ? "#ef4444"
            : isContext
              ? "#94a3b8"
              : "#0284c7",
          strokeWidth: isEdgeDefeated ? 2.5 : 2,
          strokeDasharray: isEdgeDefeated
            ? "4 3"
            : isContext
              ? "5 5"
              : undefined,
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
          ? {
              type: MarkerType.ArrowClosed,
              color: "#ef4444",
              width: 14,
              height: 14,
            }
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
      (e) =>
        validNodeIds.has(String(e.source)) &&
        validNodeIds.has(String(e.target)),
    );

    const savedEndpointSet = new Set(
      validSavedEdges.map((e) => `${e.source}->${e.target}`),
    );
    const savedEdgeIdSet = new Set(validSavedEdges.map((e) => e.id));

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

    resolvedEdges = [...validSavedEdges, ...newNodesEdges];
  }

  return { flowNodes, flowEdges: resolvedEdges };
}

interface CreateSafetyCaseDiagramProps {
  gsnElements: GsnElementModel[];
  safetyCaseLevels: SafetyCaseLevelModel[];
  safetyCases: SafetyCaseModel[];
  safetyCaseStatuses: SafetyCaseStatusModel[];
  savedSafetyCaseLayout?: SafetyCaseLayoutModel | null;
  autoSave?: boolean;
  onConnect?: (connection: Connection) => void;
  onEdgesDelete?: (edges: Edge[]) => void;
  onNodeClick?: (safetyCase: SafetyCaseModel) => void;
  onNodeContextMenu?: (
    safetyCase: SafetyCaseModel,
    event: React.MouseEvent,
  ) => void;
  onSaveLayout?: (
    positions: Record<string, { x: number; y: number }>,
    edges?: Edge[],
  ) => void;
  onNodesUpdate?: (updatedNodes: SafetyCaseModel[]) => void;
  onSelectionChange?: (selectedNodes: SafetyCaseModel[]) => void;
  onCreateReportFromSelection?: (selectedNodes: SafetyCaseModel[]) => void;
}

export interface CreateSafetyCaseDiagramRef {
  getCurrentLayout: () => {
    positions: Record<string, { x: number; y: number }>;
    edges: Edge[];
  };
  loadLayout: () => void;
  resetAutoLayout: () => Promise<void>;
  saveLayout: () => Promise<void>;
}

export const CreateSafetyCaseDiagram = forwardRef<
  CreateSafetyCaseDiagramRef,
  CreateSafetyCaseDiagramProps
>(function CreateSafetyCaseDiagram(
  {
    gsnElements = [],
    safetyCaseLevels = [],
    safetyCases = [],
    safetyCaseStatuses = [],
    savedSafetyCaseLayout,
    autoSave = true,
    onConnect: onConnectProp,
    onEdgesDelete: onEdgesDeleteProp,
    onNodeClick,
    onNodeContextMenu,
    onSaveLayout,
    onNodesUpdate,
    onSelectionChange: onSelectionChangeProp,
    onCreateReportFromSelection,
  },
  ref,
) {
  const { projectId, userId } = useUserSettingContext();
  const [levels, setLevels] = useState<SafetyCaseLevelModel[]>(
    safetyCaseLevels || [],
  );
  const [elements, setElements] = useState<GsnElementModel[]>(
    gsnElements || [],
  );
  const [statuses, setStatuses] = useState<SafetyCaseStatusModel[]>(
    safetyCaseStatuses || [],
  );
  const [attachmentsMap, setAttachmentsMap] = useState<
    Map<number, SafetyCaseAttachmentModel[]>
  >(new Map());
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [savedPositions, setSavedPositions] = useState<Record<
    string,
    { x: number; y: number }
  > | null>(null);
  const [layoutRecord, setLayoutRecord] = useState<SafetyCaseLayoutModel | null>(
    savedSafetyCaseLayout || null,
  );
  const layoutRecordRef = useRef<SafetyCaseLayoutModel | null>(
    savedSafetyCaseLayout || null,
  );
  const isSavingRef = useRef(false);
  const hasPendingSaveRef = useRef(false);
  const autoSaveTimerRef = useRef<NodeJS.Timeout | null>(null);
  const nodesRef = useRef(nodes);
  nodesRef.current = nodes;
  const edgesRef = useRef(edges);
  edgesRef.current = edges;
  const [savedEdges, setSavedEdges] = useState<Edge[] | null>(null);
  const selectedNodeIdsRef = useRef<string[]>([]);
  const [selectedNodeIds, setSelectedNodeIds] = useState<string[]>([]);
  selectedNodeIdsRef.current = selectedNodeIds;
  const [isUpdatingReadyStatus, setIsUpdatingReadyStatus] = useState(false);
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

  // Synchronize layout when passed from parent props
  useEffect(() => {
    if (savedSafetyCaseLayout?.layout) {
      setLayoutRecord(savedSafetyCaseLayout);
      layoutRecordRef.current = savedSafetyCaseLayout;
      const { positions, edges: loadedEdges } = parseSavedLayout(
        savedSafetyCaseLayout.layout,
      );
      if (positions && Object.keys(positions).length > 0) {
        setSavedPositions(positions);
        setSavedEdges(loadedEdges);
      }
    }
  }, [savedSafetyCaseLayout]);

  useEffect(() => {
    if (safetyCaseLevels && safetyCaseLevels.length > 0) {
      setLevels(safetyCaseLevels);
      return;
    }

    let isMounted = true;
    getSafetyCaseLevels()
      .then((res) => {
        if (
          isMounted &&
          res.safetyCaseLevels &&
          res.safetyCaseLevels.length > 0
        ) {
          setLevels(res.safetyCaseLevels);
        }
      })
      .catch((err) => {
        console.error("Failed to fetch safety case levels:", err);
      });

    return () => {
      isMounted = false;
    };
  }, [safetyCaseLevels]);

  useEffect(() => {
    if (gsnElements && gsnElements.length > 0) {
      setElements(gsnElements);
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
  }, [gsnElements]);

  useEffect(() => {
    if (safetyCaseStatuses && safetyCaseStatuses.length > 0) {
      setStatuses(safetyCaseStatuses);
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
  }, [safetyCaseStatuses]);

  // Fetch attachments by safety case ID for all nodes in the diagram
  useEffect(() => {
    if (!safetyCases || safetyCases.length === 0 || !projectId) {
      setAttachmentsMap(new Map());
      return;
    }

    let isMounted = true;

    const fetchAttachments = async () => {
      const initialMap = new Map<number, SafetyCaseAttachmentModel[]>();

      safetyCases.forEach((sc) => {
        const existing =
          (sc as any).attachments ||
          (sc as any).support_documents ||
          (sc as any).safetyCaseAttachments ||
          (sc as any).safety_case_attachments;
        if (Array.isArray(existing) && existing.length > 0) {
          initialMap.set(sc.id, existing);
        }
      });

      if (initialMap.size > 0 && isMounted) {
        setAttachmentsMap(new Map(initialMap));
      }

      try {
        const results = await Promise.allSettled(
          safetyCases.map((sc) => getSafetyCaseAttachments(projectId, sc.id)),
        );

        if (!isMounted) return;

        const updatedMap = new Map(initialMap);
        results.forEach((res, idx) => {
          if (res.status === "fulfilled" && res.value?.safetyCaseAttachments) {
            const scId = safetyCases[idx].id;
            updatedMap.set(scId, res.value.safetyCaseAttachments);
          }
        });

        setAttachmentsMap(updatedMap);
      } catch (err) {
        console.error("Failed to load attachments by safety case:", err);
      }
    };

    fetchAttachments();

    return () => {
      isMounted = false;
    };
  }, [safetyCases, projectId]);

  const {
    readyForVerificationStatusIds,
    defeatedStatusIds,
    blockedStatusIds,
    verifiedStatusIds,
  } = useMemo(() => {
    const readyForVerification = new Set<number>();
    const defeated = new Set<number>();
    const blocked = new Set<number>();
    const verified = new Set<number>();
    statuses.forEach((s) => {
      const code = (s.code || "").toUpperCase();
      const name = (s.name || "").toUpperCase();
      const id = Number(s.id);
      if (code === "READY_FOR_VERIFICATION") {
        readyForVerification.add(id);
      }
      if (code === "DEFEATED") {
        defeated.add(id);
      }
      if (code === "BLOCKED") {
        blocked.add(id);
      }
      if (
        code === "VERIFIED"
      ) {
        verified.add(id);
      }
    });
    return {
      readyForVerificationStatusIds: readyForVerification,
      defeatedStatusIds: defeated,
      blockedStatusIds: blocked,
      verifiedStatusIds: verified,
    };
  }, [statuses]);

  const onSelectionChange = useCallback(
    ({ nodes: selectedFlowNodes }: { nodes: Node[] }) => {
      const ids = selectedFlowNodes.map((n) => n.id);
      setSelectedNodeIds(ids);
      selectedNodeIdsRef.current = ids;
      if (ids.length > 1) {
        setSelectedNodeId(null);
      }
      if (onSelectionChangeProp) {
        const selected = safetyCases.filter((sc) => ids.includes(String(sc.id)));
        onSelectionChangeProp(selected);
      }
    },
    [safetyCases, onSelectionChangeProp],
  );

  const selectedNodes = useMemo(() => {
    return safetyCases.filter((sc) => selectedNodeIds.includes(String(sc.id)));
  }, [safetyCases, selectedNodeIds]);

  const selectedNodesAndDescendants = useMemo(() => {
    const rootIds =
      selectedNodeIds.length > 0
        ? selectedNodeIds
        : selectedNodeId
          ? [selectedNodeId]
          : [];
    if (rootIds.length === 0) return [];

    const descendantIds = new Set<string>(rootIds);
    const queue = [...rootIds];
    const childrenMap = new Map<string, Set<string>>();

    edges.forEach((edge) => {
      const src = String(edge.source);
      const tgt = String(edge.target);
      if (!childrenMap.has(src)) childrenMap.set(src, new Set());
      childrenMap.get(src)!.add(tgt);
    });

    safetyCases.forEach((sc) => {
      if (sc.parent_id !== null && sc.parent_id !== undefined) {
        const pId = String(sc.parent_id);
        const cId = String(sc.id);
        if (!childrenMap.has(pId)) childrenMap.set(pId, new Set());
        childrenMap.get(pId)!.add(cId);
      }
    });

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

    return safetyCases.filter((sc) => descendantIds.has(String(sc.id)));
  }, [safetyCases, selectedNodeIds, selectedNodeId, edges]);

  const readyStatus = useMemo(() => {
    return safetyCaseStatuses.find((s) => {
      const code = (s.code || "").toUpperCase();
      const name = (s.name || "").toUpperCase();
      return (
        code === "READY_FOR_VERIFICATION" ||
        name === "READY_FOR_VERIFICATION" ||
        (code.includes("READY") && code.includes("VERIF")) ||
        (name.includes("READY") && name.includes("VERIF"))
      );
    });
  }, [safetyCaseStatuses]);

  const unreadySelectedNodes = useMemo(() => {
    return selectedNodes.filter((node) => {
      return !(
        Boolean((node as any).is_ready_for_verification) ||
        Boolean((node as any).ready_for_verification) ||
        node.status_code === "READY_FOR_VERIFICATION" ||
        (node as any).status === "READY_FOR_VERIFICATION" ||
        (readyStatus?.id && node.status_id === readyStatus.id)
      );
    });
  }, [selectedNodes, readyStatus]);

  const handleMarkSelectedReadyForVerification = useCallback(async () => {
    if (unreadySelectedNodes.length === 0 || isUpdatingReadyStatus) return;

    setIsUpdatingReadyStatus(true);
    setStatusMsg(
      `Marking ${unreadySelectedNodes.length} node(s) as Ready for Verification...`,
    );

    const readyStatusCode = readyStatus?.code || "READY_FOR_VERIFICATION";
    const readyStatusId = readyStatus?.id;

    const updatedNodes: SafetyCaseModel[] = unreadySelectedNodes.map((node) => ({
      ...node,
      status: readyStatusCode,
      status_code: readyStatusCode,
      is_ready_for_verification: true,
      is_defeated: false,
      is_blocked: false,
      ...(readyStatusId ? { status_id: readyStatusId } : {}),
    }));

    try {
      await Promise.allSettled(
        updatedNodes.map((n) => updateSafetyCase(n.id, n)),
      );

      setNodes((prevNodes) => {
        const updatedMap = new Map(updatedNodes.map((u) => [String(u.id), u]));
        return prevNodes.map((flowNode) => {
          const updated = updatedMap.get(flowNode.id);
          if (!updated) return flowNode;
          return {
            ...flowNode,
            data: {
              ...flowNode.data,
              isReadyForVerification: true,
              isDefeated: false,
              isBlocked: false,
              status: readyStatusCode,
            },
          };
        });
      });

      if (onNodesUpdate) {
        onNodesUpdate(updatedNodes);
      }

      setStatusMsg(
        `${updatedNodes.length} node(s) marked as Ready for Verification`,
      );
    } catch (err) {
      console.error("Failed to mark nodes ready for verification:", err);
      setStatusMsg("Failed to mark some nodes ready for verification");
    } finally {
      setIsUpdatingReadyStatus(false);
      setTimeout(() => setStatusMsg(null), 3000);
    }
  }, [
    unreadySelectedNodes,
    isUpdatingReadyStatus,
    readyStatus,
    onNodesUpdate,
    setNodes,
  ]);

  useEffect(() => {
    if (!edgeMenu) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (
        edgeMenuRef.current &&
        edgeMenuRef.current.contains(e.target as unknown as HTMLElement)
      ) {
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
  const loadLayoutFromBackend = useCallback(
    async (showFeedback = false) => {
      if (!projectId) return;
      setIsLoadingLayout(true);
      try {
        let fetchedLayout: SafetyCaseLayoutModel | null = null;
        if (userId) {
          const res = await getSafetyCaseLayoutByUserId(projectId, userId);
          if (res?.safetyCaseLayout) {
            fetchedLayout = res.safetyCaseLayout;
          }
        }
        if (!fetchedLayout) {
          const res = await getSafetyCaseLayouts(projectId);
          if (res?.safetyCaseLayouts && res.safetyCaseLayouts.length > 0) {
            fetchedLayout =
              res.safetyCaseLayouts.find(
                (l) => (l as any).user_id === userId || (l as any).owner_id === userId,
              ) || res.safetyCaseLayouts[0];
          }
        }

        const activeLayout = fetchedLayout || savedSafetyCaseLayout;

        if (activeLayout?.layout) {
          setLayoutRecord(activeLayout);
          layoutRecordRef.current = activeLayout;
          const { positions, edges: loadedEdges } = parseSavedLayout(
            activeLayout.layout,
          );
          setSavedPositions(positions);
          setSavedEdges(loadedEdges);
          if (showFeedback) {
            setStatusMsg("Layout loaded from database");
            setTimeout(() => setStatusMsg(null), 2500);
          }
          return;
        } else {
          setSavedPositions(null);
          setSavedEdges(null);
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
    },
    [projectId, userId, savedSafetyCaseLayout],
  );

  useEffect(() => {
    if (projectId && !savedSafetyCaseLayout) {
      loadLayoutFromBackend(false);
    }
  }, [projectId, savedSafetyCaseLayout, loadLayoutFromBackend]);

  useEffect(() => {
    const { flowNodes, flowEdges } = layoutSafetyCases(
      safetyCases,
      safetyCaseLevels,
      gsnElements,
      savedPositions,
      savedEdges,
      readyForVerificationStatusIds,
      defeatedStatusIds,
      blockedStatusIds,
      verifiedStatusIds,
      safetyCaseStatuses,
      attachmentsMap,
    );
    setNodes((prevNodes) => {
      const prevNodeMap = new Map(prevNodes.map((n) => [n.id, n]));
      const currentSelectedIds = new Set(selectedNodeIdsRef.current);
      return flowNodes.map((fn) => {
        const prev = prevNodeMap.get(fn.id);
        const isSelected =
          currentSelectedIds.has(fn.id) || Boolean(prev?.selected);
        return {
          ...fn,
          selected: isSelected,
          data: {
            ...fn.data,
            isRootSelected: prev?.data?.isRootSelected ?? false,
            isHighlighted: prev?.data?.isHighlighted ?? false,
            isDimmed: prev?.data?.isDimmed ?? false,
            isSelected: isSelected || Boolean(prev?.data?.isSelected),
          },
        };
      });
    });
    setEdges(flowEdges);
    setSelectedNodeId((curr) =>
      curr && flowNodes.some((n) => n.id === curr) ? curr : null,
    );
  }, [
    safetyCases,
    safetyCaseLevels,
    gsnElements,
    savedPositions,
    savedEdges,
    readyForVerificationStatusIds,
    defeatedStatusIds,
    blockedStatusIds,
    verifiedStatusIds,
    safetyCaseStatuses,
    attachmentsMap,
    setNodes,
    setEdges,
  ]);

  useEffect(() => {
    if (!selectedNodeId) {
      setNodes((prevNodes) => {
        const currentSelectedIds = new Set(selectedNodeIdsRef.current);
        return prevNodes.map((node) => {
          const isSelected = currentSelectedIds.has(node.id);
          return {
            ...node,
            selected: isSelected,
            data: {
              ...node.data,
              isDimmed: false,
              isHighlighted: false,
              isRootSelected: false,
              isSelected,
            },
          };
        });
      });

      setEdges((prevEdges) =>
        prevEdges.map((edge) => {
          if (
            edge.style?.opacity === undefined &&
            edge.style?.filter === undefined
          ) {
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

      setNodes((prevNodes) => {
        const currentSelectedIds = new Set(selectedNodeIdsRef.current);
        return prevNodes.map((node) => {
          const isRoot = node.id === selectedNodeId;
          const isChild = subtreeNodeIds.has(node.id) && !isRoot;
          const isSelected = currentSelectedIds.has(node.id) || isRoot;
          const isDimmed = !subtreeNodeIds.has(node.id) && !isSelected;

          return {
            ...node,
            selected: isSelected,
            data: {
              ...node.data,
              isRootSelected: isRoot,
              isHighlighted: isChild,
              isDimmed,
              isSelected,
            },
          };
        });
      });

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

  const executeSaveLayout = useCallback(async (isAutoSave = false) => {
    const currentNodes = nodesRef.current;
    const currentEdges = edgesRef.current;

    const scMap = new Map<string, SafetyCaseModel>();
    safetyCases.forEach((sc) => {
      scMap.set(String(sc.id), sc);
      if (sc.code) {
        scMap.set(sc.code.trim().toUpperCase(), sc);
      }
    });

    const currentPositions: Record<string, { x: number; y: number }> = {};
    currentNodes.forEach((n) => {
      if (n?.position) {
        const pos = { x: n.position.x, y: n.position.y };
        currentPositions[n.id] = pos;
        const sc = scMap.get(n.id);
        if (sc?.code) {
          currentPositions[sc.code] = pos;
          currentPositions[sc.code.trim().toUpperCase()] = pos;
        }
      }
    });

    const serializedNodes = currentNodes.map((n) => ({
      id: String(n.id),
      type: n.type || "gsnNode",
      position: { x: n.position.x, y: n.position.y },
      data: n.data,
      width: n.width,
      height: n.height,
    }));

    const edgesToSave: Edge[] = currentEdges.map((e) => {
      const { opacity, filter, ...cleanedStyle } = (e.style || {}) as any;
      const isContext = Boolean(e.data?.isContext);
      const isDefeated = Boolean(e.data?.isDefeated);
      const connectorType = (e.data?.connectorType as string) || "bezier";

      const sourceNode = currentNodes.find((n) => n.id === e.source);
      const targetNode = currentNodes.find((n) => n.id === e.target);

      let sourceHandle = e.sourceHandle;
      let targetHandle = e.targetHandle;
      if (!sourceHandle || !targetHandle) {
        if (isContext) {
          if (sourceNode && targetNode && targetNode.position.x < sourceNode.position.x) {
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
        id: e.id,
        source: String(e.source),
        target: String(e.target),
        sourceHandle: sourceHandle || undefined,
        targetHandle: targetHandle || undefined,
        type: e.type || "gsnEdge",
        style: Object.keys(cleanedStyle).length > 0 ? cleanedStyle : defaultStyle,
        markerEnd: e.markerEnd || defaultMarkerEnd,
        data: {
          ...e.data,
          isContext,
          isDefeated,
          isChoice: Boolean(e.data?.isChoice),
          choiceLabel: e.data?.choiceLabel,
          isOptional: Boolean(e.data?.isOptional),
          multiplicity: e.data?.multiplicity,
          connectorType,
        },
      };
    });

    if (!projectId) {
      if (!isAutoSave) {
        setStatusMsg("Project ID is required to save layout");
      }
      return;
    }

    if (isSavingRef.current) {
      hasPendingSaveRef.current = true;
      return;
    }

    isSavingRef.current = true;
    setIsSavingLayout(true);
    setStatusMsg(isAutoSave ? "Auto-saving layout..." : "Saving layout...");

    const layoutDataToSave = {
      ...currentPositions,
      positions: currentPositions,
      nodes: currentPositions,
      serializedNodes,
      edges: edgesToSave,
      connectors: edgesToSave,
    };

    try {
      setSavedPositions(currentPositions);
      setSavedEdges(edgesToSave);
      if (onSaveLayout) {
        onSaveLayout(currentPositions, edgesToSave);
      }

      // Check if layout record exists in ref, state, or backend before creating
      let activeRecord =
        layoutRecordRef.current || layoutRecord || savedSafetyCaseLayout;

      if (!activeRecord?.id && userId) {
        try {
          const existing = await getSafetyCaseLayoutByUserId(projectId, userId);
          if (existing?.safetyCaseLayout?.id) {
            activeRecord = existing.safetyCaseLayout;
            layoutRecordRef.current = activeRecord;
            setLayoutRecord(activeRecord);
          } else {
            const allLayouts = await getSafetyCaseLayouts(projectId);
            const userLayout = allLayouts?.safetyCaseLayouts?.find(
              (l) => (l as any).user_id === userId || (l as any).owner_id === userId,
            );
            if (userLayout?.id) {
              activeRecord = userLayout;
              layoutRecordRef.current = activeRecord;
              setLayoutRecord(activeRecord);
            }
          }
        } catch (err) {
          console.warn("Failed to check existing layout before saving:", err);
        }
      }
      if (activeRecord?.id) {
        const updateRes = await updateSafetyCaseLayout(activeRecord.id, {
          layout: layoutDataToSave as any,
          project_id: projectId,
          name: `update-safety-case-layout-user-${userId}`,
        } as any);
        if (updateRes.success && updateRes.safetyCaseLayout) {
          layoutRecordRef.current = updateRes.safetyCaseLayout;
          setLayoutRecord(updateRes.safetyCaseLayout);
          setStatusMsg(isAutoSave ? "Layout auto-saved" : "Layout saved to database!");
        } else {
          setStatusMsg(updateRes.error || "Failed to update layout");
        }
      } else {
        const createRes = await createSafetyCaseLayout({
          name: `create-safety-case-layout-user-${userId}`,
          layout: layoutDataToSave as any,
          project_id: projectId,
        } as any);
        if (createRes.success && createRes.safetyCaseLayout) {
          layoutRecordRef.current = createRes.safetyCaseLayout;
          setLayoutRecord(createRes.safetyCaseLayout);
          setStatusMsg(isAutoSave ? "Layout auto-saved" : "Layout saved to database!");
        } else {
          setStatusMsg(createRes.error || "Failed to create layout");
        }
      }
    } catch (e) {
      console.error("Failed to save layout to backend:", e);
      setStatusMsg("Failed to save layout to database");
    } finally {
      isSavingRef.current = false;
      setIsSavingLayout(false);
      setTimeout(() => setStatusMsg(null), 2500);

      if (hasPendingSaveRef.current) {
        hasPendingSaveRef.current = false;
        if (autoSaveTimerRef.current) {
          clearTimeout(autoSaveTimerRef.current);
        }
        autoSaveTimerRef.current = setTimeout(() => {
          executeSaveLayoutRef.current(true);
        }, 500);
      }
    }
  }, [
    safetyCases,
    onSaveLayout,
    layoutRecord,
    savedSafetyCaseLayout,
    projectId,
    userId,
  ]);

  const executeSaveLayoutRef = useRef(executeSaveLayout);
  executeSaveLayoutRef.current = executeSaveLayout;

  const triggerAutoSave = useCallback(() => {
    if (!autoSave) return;
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }
    autoSaveTimerRef.current = setTimeout(() => {
      executeSaveLayoutRef.current(true);
    }, 800);
  }, [autoSave]);

  useEffect(() => {
    return () => {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
      }
    };
  }, []);

  const handleNodeDragStop = useCallback(
    (_event: React.MouseEvent, node: Node, draggedNodes: Node[]) => {
      const targetNodes =
        draggedNodes && draggedNodes.length > 0 ? draggedNodes : [node];
      const draggedMap = new Map(targetNodes.map((n) => [n.id, n.position]));
      nodesRef.current = nodesRef.current.map((n) =>
        draggedMap.has(n.id)
          ? { ...n, position: { ...draggedMap.get(n.id)! } }
          : n,
      );
      triggerAutoSave();
    },
    [triggerAutoSave],
  );

  const handleSaveLayout = useCallback(async () => {
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }
    await executeSaveLayout(false);
  }, [executeSaveLayout]);

  const handleLoadLayout = useCallback(() => {
    loadLayoutFromBackend(true);
  }, [loadLayoutFromBackend]);

  const handleResetAutoLayout = useCallback(async () => {
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }
    if (!projectId) return;

    setIsSavingLayout(true);
    setStatusMsg("Resetting layout...");

    try {
      const recordToDelete =
        layoutRecordRef.current || layoutRecord || savedSafetyCaseLayout;
      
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
      layoutRecordRef.current = null;
      setSavedPositions(null);
      setSavedEdges(null);
      const { flowNodes, flowEdges } = layoutSafetyCases(
        safetyCases,
        levels,
        elements,
        null,
        null,
        readyForVerificationStatusIds,
        defeatedStatusIds,
        blockedStatusIds,
        verifiedStatusIds,
        safetyCaseStatuses,
        attachmentsMap,
      );
      setNodes(flowNodes);
      setEdges(flowEdges);
      setIsSavingLayout(false);
      setStatusMsg("Auto layout reset");
      setTimeout(() => setStatusMsg(null), 2500);
    }
  }, [
    layoutRecord,
    savedSafetyCaseLayout,
    safetyCases,
    safetyCaseLevels,
    gsnElements,
    readyForVerificationStatusIds,
    defeatedStatusIds,
    blockedStatusIds,
    verifiedStatusIds,
    safetyCaseStatuses,
    attachmentsMap,
    setNodes,
    setEdges,
  ]);

  useImperativeHandle(
    ref,
    () => ({
      saveLayout: handleSaveLayout,
      loadLayout: handleLoadLayout,
      resetAutoLayout: handleResetAutoLayout,
      getCurrentLayout: () => {
        const currentPositions: Record<string, { x: number; y: number }> = {};
        nodes.forEach((n) => {
          if (n?.position) currentPositions[n.id] = { ...n.position };
        });
        return { positions: currentPositions, edges };
      },
    }),
    [handleSaveLayout, handleLoadLayout, handleResetAutoLayout, nodes, edges],
  );

  const onConnect = useCallback(
    (params: Connection) => {
      if (!params.source || !params.target || params.source === params.target) {
        return;
      }

      const targetNode = safetyCases.find(
        (sc) => String(sc.id) === params.target,
      );
      const targetElement = targetNode
        ? resolveGsnElement(targetNode, elements)
        : null;
      const isContext = targetElement
        ? isContextualElement(targetElement.type)
        : false;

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
          : {
              type: MarkerType.ArrowClosed,
              color: "#0284c7",
              width: 16,
              height: 16,
            },
      };

      setEdges((eds) => {
        const updatedEdges = addEdge(newEdge, eds);
        edgesRef.current = updatedEdges;
        return updatedEdges;
      });
      if (onConnectProp) {
        onConnectProp(params);
      }
      setStatusMsg("Connector created");
      setTimeout(() => setStatusMsg(null), 2500);
      triggerAutoSave();
    },
    [safetyCases, elements, nodes, onConnectProp, setEdges, triggerAutoSave],
  );

  const isValidConnection = useCallback((connection: Connection) => {
    if (!connection.source || !connection.target) return false;
    return connection.source !== connection.target;
  }, []);

  const handleEdgeClickOrContextMenu = useCallback(
    (event: React.MouseEvent, edge: Edge) => {
      event.preventDefault();
      event.stopPropagation();

      const sourceNode = safetyCases.find(
        (sc) => String(sc.id) === edge.source,
      );
      const targetNode = safetyCases.find(
        (sc) => String(sc.id) === edge.target,
      );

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
        const updatedEdges = eds.filter((e) => e.id !== edgeId);
        edgesRef.current = updatedEdges;
        return updatedEdges;
      });
      setEdgeMenu(null);
      setStatusMsg("Connector deleted");
      setTimeout(() => setStatusMsg(null), 2500);
      triggerAutoSave();
    },
    [onEdgesDeleteProp, setEdges, triggerAutoSave],
  );

  const handleChangeConnectorRouting = useCallback(
    (edgeId: string, routingType: "bezier" | "smoothstep" | "straight") => {
      setEdges((eds) =>
        {
          const updatedEdges = eds.map((e) => {
          if (e.id !== edgeId) return e;
          return {
            ...e,
            data: {
              ...e.data,
              connectorType: routingType,
            },
          };
          });
          edgesRef.current = updatedEdges;
          return updatedEdges;
        },
      );
      setStatusMsg(`Connector path set to ${routingType}`);
      setTimeout(() => setStatusMsg(null), 2000);
      setEdgeMenu(null);
      triggerAutoSave();
    },
    [setEdges, triggerAutoSave],
  );

  const handleChangeRelationshipType = useCallback(
    (edgeId: string, relationshipType: "supportedBy" | "inContextOf") => {
      setEdges((eds) =>
        {
          const updatedEdges = eds.map((e) => {
          if (e.id !== edgeId) return e;
          const isContext = relationshipType === "inContextOf";
          const isDefeated = Boolean(e.data?.isDefeated);
          const sourceNode = nodes.find((n) => n.id === e.source);
          const targetNode = nodes.find((n) => n.id === e.target);

          let sourceHandle = e.sourceHandle;
          let targetHandle = e.targetHandle;

          if (isContext) {
            if (
              sourceNode &&
              targetNode &&
              targetNode.position.x < sourceNode.position.x
            ) {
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
              stroke: isDefeated
                ? "#ef4444"
                : isContext
                  ? "#94a3b8"
                  : "#0284c7",
              strokeWidth: isDefeated ? 2.5 : 2,
              strokeDasharray: isDefeated
                ? "4 3"
                : isContext
                  ? "5 5"
                  : undefined,
            },
            markerEnd: isDefeated
              ? {
                  type: MarkerType.ArrowClosed,
                  color: "#ef4444",
                  width: 14,
                  height: 14,
                }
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
            data: {
              ...e.data,
              isContext,
              choiceLabel: isContext ? undefined : e.data?.choiceLabel,
            },
          };
          });
          edgesRef.current = updatedEdges;
          return updatedEdges;
        },
      );
      setStatusMsg(
        `Relationship set to ${relationshipType === "supportedBy" ? "SupportedBy" : "InContextOf"}`,
      );
      setTimeout(() => setStatusMsg(null), 2000);
      setEdgeMenu(null);
      triggerAutoSave();
    },
    [nodes, setEdges, triggerAutoSave],
  );

  const handleEdgesDelete = useCallback(
    (deletedEdges: Edge[]) => {
      if (onEdgesDeleteProp) {
        onEdgesDeleteProp(deletedEdges);
      }
      const deletedIds = new Set(deletedEdges.map((e) => e.id));
      edgesRef.current = edgesRef.current.filter((e) => !deletedIds.has(e.id));
      setStatusMsg("Connector deleted");
      setTimeout(() => setStatusMsg(null), 2500);
      triggerAutoSave();
    },
    [onEdgesDeleteProp, triggerAutoSave],
  );

  const handleNodeClick = useCallback(
    (event: React.MouseEvent, flowNode: Node) => {
      const isMulti = event.shiftKey || event.ctrlKey || event.metaKey;
      if (isMulti) {
        setSelectedNodeId(null);
      } else {
        setSelectedNodeId(flowNode.id);
        setSelectedNodeIds([flowNode.id]);
        selectedNodeIdsRef.current = [flowNode.id];
        const matched = safetyCases.find((sc) => String(sc.id) === flowNode.id);
        if (matched && onNodeClick) {
          const nodeAttachments = attachmentsMap.get(matched.id);
          const nodeWithAttachments = nodeAttachments
            ? ({ ...matched, attachments: nodeAttachments, safetyCaseAttachments: nodeAttachments } as SafetyCaseModel)
            : matched;
          onNodeClick(nodeWithAttachments);
        }
      }
    },
    [safetyCases, onNodeClick, attachmentsMap],
  );

  const handleNodeContextMenu = useCallback(
    (event: React.MouseEvent, flowNode: Node) => {
      event.preventDefault();
      setSelectedNodeId(flowNode.id);
      const matched = safetyCases.find((sc) => String(sc.id) === flowNode.id);
      if (matched && onNodeContextMenu) {
        const nodeAttachments = attachmentsMap.get(matched.id);
        const nodeWithAttachments = nodeAttachments
          ? ({ ...matched, attachments: nodeAttachments, safetyCaseAttachments: nodeAttachments } as SafetyCaseModel)
          : matched;
        onNodeContextMenu(nodeWithAttachments, event);
      }
    },
    [safetyCases, onNodeContextMenu, attachmentsMap],
  );

  const handlePaneClick = useCallback(() => {
    setSelectedNodeId(null);
    setSelectedNodeIds([]);
    selectedNodeIdsRef.current = [];
  }, []);

  const currentEdge = edgeMenu ? edges.find((e) => e.id === edgeMenu.id) : null;
  const currentRouting =
    (currentEdge?.data?.connectorType as string) || "bezier";
  const currentRelationship = currentEdge?.data?.isContext
    ? "inContextOf"
    : "supportedBy";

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
      onNodeDragStop={handleNodeDragStop}
      onEdgesChange={onEdgesChange}
      onSelectionChange={onSelectionChange}
      onNodeClick={handleNodeClick}
      onNodeContextMenu={handleNodeContextMenu}
      onPaneClick={handlePaneClick}
      onEdgeClick={handleEdgeClickOrContextMenu}
      onEdgeContextMenu={handleEdgeClickOrContextMenu}
      onEdgesDelete={handleEdgesDelete}
      onConnect={onConnect}
      isValidConnection={isValidConnection}
      connectionMode={ConnectionMode.Loose}
      selectionMode={SelectionMode.Partial}
      selectionKeyCode="Shift"
      multiSelectionKeyCode={["Meta", "Shift", "Control"]}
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
            const isAssump = typeLower.includes("assump");
            const isJustif = typeLower.includes("justif");
            const badgeClass = typeLower.includes("goal")
              ? "bg-sky-500 rounded-none"
              : typeLower.includes("strat")
                ? "bg-amber-500 skew-x-[-8deg] rounded-xs"
                : typeLower.includes("solu")
                  ? "bg-emerald-500 rounded-full"
                  : typeLower.includes("claim")
                    ? "bg-sky-500 rounded-full"
                    : typeLower.includes("arg")
                      ? "bg-emerald-500 rounded-xs"
                      : typeLower.includes("evid")
                        ? "bg-pink-500 rounded-none"
                    : isAssump
                      ? "bg-indigo-500 rounded-full"
                      : isJustif
                        ? "bg-sky-600 rounded-full"
                        : "bg-slate-400 rounded-xs";
            return (
              <span key={el.id} className="flex items-center gap-1.5">
                {isAssump ? (
                  <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 inline-flex items-center justify-center text-[7px] text-white font-bold">A</span>
                ) : isJustif ? (
                  <span className="w-2.5 h-2.5 rounded-full bg-sky-600 inline-flex items-center justify-center text-[7px] text-white font-bold">J</span>
                ) : (
                  <span className={`w-2.5 h-2.5 inline-block ${badgeClass}`} />
                )}
                {el.type} {el.shape ? `(${el.shape})` : ""}
              </span>
            );
          })
        ) : (
          <>
            <span className="flex items-center gap-1.5" title="Goal: Rectangle">
              <span className="w-2.5 h-2.5 rounded-none bg-sky-500 inline-block" />{" "}
              Goal
            </span>
            <span className="flex items-center gap-1.5" title="Strategy: Parallelogram">
              <span className="w-2.5 h-2.5 rounded-none bg-amber-500 skew-x-[-8deg] inline-block" />{" "}
              Strategy
            </span>
            <span className="flex items-center gap-1.5" title="Solution: Circle">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />{" "}
              Solution
            </span>
            <span className="flex items-center gap-1.5" title="Context: Rounded Rectangle">
              <span className="w-2.5 h-2.5 rounded-xs bg-slate-400 inline-block" />{" "}
              Context
            </span>
            <span className="flex items-center gap-1.5" title="Assumption: Oval with an A at the bottom right">
              <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 inline-flex items-center justify-center text-[7px] text-white font-bold">A</span>{" "}
              Assumption
            </span>
            <span className="flex items-center gap-1.5" title="Justification: Oval with a J at the bottom right">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-600 inline-flex items-center justify-center text-[7px] text-white font-bold">J</span>{" "}
              Justification
            </span>
            <span className="flex items-center gap-1.5" title="Claim: Blue Oval / Circle">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-500 inline-block" />{" "}
              Claim
            </span>
            <span className="flex items-center gap-1.5" title="Argument: Green Rounded Rectangle">
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500 inline-block" />{" "}
              Argument
            </span>
            <span className="flex items-center gap-1.5" title="Evidence: Pink Rectangle">
              <span className="w-2.5 h-2.5 rounded-none bg-pink-500 inline-block" />{" "}
              Evidence
            </span>
          </>
        )}
        <span className="h-3 w-px bg-border inline-block" />
        <span
          className="flex items-center gap-1.5"
          title="Dialectic challenge refuted"
        >
          <span className="w-2 h-2 rounded-full bg-red-500 inline-block" />{" "}
          Defeated
        </span>
        <span
          className="flex items-center gap-1.5"
          title="Node has blocking comments"
        >
          <span className="w-2 h-2 rounded-full bg-amber-500 inline-block" />{" "}
          Blocked
        </span>
        <span
          className="flex items-center gap-1.5"
          title="Node is ready for verification"
        >
          <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />{" "}
          Ready
        </span>
        <span className="flex items-center gap-1.5" title="Node is verified">
          <span className="w-2 h-2 rounded-full bg-teal-500 inline-block" />{" "}
          Verified
        </span>
        <span className="flex items-center gap-1.5" title="Node is in progress">
          <span className="w-2 h-2 rounded-full bg-blue-500 inline-block" /> In
          Progress
        </span>
        <span className="flex items-center gap-1.5" title="Node is draft">
          <span className="w-2 h-2 rounded-full bg-slate-400 inline-block" />{" "}
          Draft
        </span>
      </Panel>
      {selectedNodeIds.length > 0 && (
        <Panel
          position="top-right"
          className="bg-card/95 backdrop-blur-xs text-card-foreground border shadow-lg rounded-lg p-2 flex items-center gap-2 select-none z-20"
        >
          <div className="flex items-center gap-1.5 px-2 py-0.5 text-xs font-semibold text-muted-foreground border-r pr-3">
            <span className="inline-flex items-center justify-center bg-primary/10 text-primary rounded-full px-2 py-0.5 text-[11px] font-bold">
              {selectedNodeIds.length}
            </span>
            <span>Selected</span>
          </div>

          {onCreateReportFromSelection && (
            <Button
              size="sm"
              variant="default"
              className="h-7 text-xs gap-1.5"
              onClick={() =>
                onCreateReportFromSelection(selectedNodesAndDescendants)
              }
              title="Create a safety case report with selected nodes and all children"
            >
              <span>
                Create Report ({selectedNodesAndDescendants.length})
              </span>
            </Button>
          )}

          {selectedNodeIds.length > 1 && (
          <Button
            size="sm"
            variant="outline"
            className="h-7 text-xs gap-1.5 border-emerald-500 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
            disabled={isUpdatingReadyStatus || unreadySelectedNodes.length === 0}
            onClick={handleMarkSelectedReadyForVerification}
            title={
              unreadySelectedNodes.length === 0
                ? "All selected nodes are already ready for verification"
                : `Mark ${unreadySelectedNodes.length} node(s) as Ready for Verification`
            }
          >
            <CheckCircle2 className="size-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>
              {isUpdatingReadyStatus
                ? "Updating..."
                : unreadySelectedNodes.length === 0
                  ? "All Ready for Verification"
                  : `Ready for Verification (${unreadySelectedNodes.length})`}
            </span>
          </Button>
          )}

          <Button
            size="sm"
            variant="ghost"
            className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
            onClick={() => {
              setSelectedNodeIds([]);
              selectedNodeIdsRef.current = [];
              setSelectedNodeId(null);
              setNodes((nds) => nds.map((n) => ({ ...n, selected: false })));
            }}
            title="Clear selection"
          >
            Clear
          </Button>
        </Panel>
      )}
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
              currentRelationship === "supportedBy"
                ? "font-semibold text-primary bg-primary/5"
                : ""
            }`}
            onClick={() =>
              handleChangeRelationshipType(edgeMenu.id, "supportedBy")
            }
          >
            <div className="flex items-center gap-2">
              <span className="w-4 h-0.5 bg-sky-500 inline-block" />
              <span>SupportedBy</span>
            </div>
            {currentRelationship === "supportedBy" && (
              <span className="text-[10px] text-primary">✓</span>
            )}
          </button>
          <button
            type="button"
            className={`w-full flex items-center justify-between px-3 py-1.5 text-left transition-colors cursor-pointer hover:bg-accent hover:text-accent-foreground ${
              currentRelationship === "inContextOf"
                ? "font-semibold text-primary bg-primary/5"
                : ""
            }`}
            onClick={() =>
              handleChangeRelationshipType(edgeMenu.id, "inContextOf")
            }
          >
            <div className="flex items-center gap-2">
              <span className="w-4 h-0.5 border-t border-dashed border-slate-400 inline-block" />
              <span>InContextOf</span>
            </div>
            {currentRelationship === "inContextOf" && (
              <span className="text-[10px] text-primary">✓</span>
            )}
          </button>

          <div className="border-t border-border/50 my-1" />

          <div className="px-3 pt-1 pb-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            Routing Style
          </div>
          <button
            type="button"
            className={`w-full flex items-center justify-between px-3 py-1.5 text-left transition-colors cursor-pointer hover:bg-accent hover:text-accent-foreground ${
              currentRouting === "bezier"
                ? "font-semibold text-primary bg-primary/5"
                : ""
            }`}
            onClick={() => handleChangeConnectorRouting(edgeMenu.id, "bezier")}
          >
            <span>Bezier (Curved)</span>
            {currentRouting === "bezier" && (
              <span className="text-[10px] text-primary">✓</span>
            )}
          </button>
          <button
            type="button"
            className={`w-full flex items-center justify-between px-3 py-1.5 text-left transition-colors cursor-pointer hover:bg-accent hover:text-accent-foreground ${
              currentRouting === "smoothstep"
                ? "font-semibold text-primary bg-primary/5"
                : ""
            }`}
            onClick={() =>
              handleChangeConnectorRouting(edgeMenu.id, "smoothstep")
            }
          >
            <span>Smooth Step (Rounded)</span>
            {currentRouting === "smoothstep" && (
              <span className="text-[10px] text-primary">✓</span>
            )}
          </button>
          <button
            type="button"
            className={`w-full flex items-center justify-between px-3 py-1.5 text-left transition-colors cursor-pointer hover:bg-accent hover:text-accent-foreground ${
              currentRouting === "straight"
                ? "font-semibold text-primary bg-primary/5"
                : ""
            }`}
            onClick={() =>
              handleChangeConnectorRouting(edgeMenu.id, "straight")
            }
          >
            <span>Straight</span>
            {currentRouting === "straight" && (
              <span className="text-[10px] text-primary">✓</span>
            )}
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
