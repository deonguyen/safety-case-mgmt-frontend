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
import { nodeTypes } from "@/src/app/controls/gsn-node-control";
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
  getSafetyCaseLayouts,
  createSafetyCaseLayout,
  updateSafetyCaseLayout,
  deleteSafetyCaseLayout,
} from "@/src/services/safety-case-layout-service";
import { useUserSettingContext } from "@/src/components/context/user-setting-context";

export function getDefaultShape(type: string): string {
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
      ? (rawStatus.code || rawStatus.name || "")
      : "";
  const statusString = typeof rawStatus === "string" ? rawStatus : "";
  const statusUpper = `${node.status_code || ""} ${(node as any).status_name || ""} ${statusObjCode} ${statusString}`.trim().toUpperCase();

  const isDefeated =
    (node.status_id !== undefined && node.status_id !== null && defeatedStatusIds.has(Number(node.status_id))) ||
    Boolean((node as any).is_defeated) ||
    Boolean((node as any).defeated) ||
    statusUpper === "DEFEATED" ||
    statusUpper.includes("DEFEAT") ||
    /\[defeated\]/i.test(combinedText);

  const isBlocked =
    (node.status_id !== undefined && node.status_id !== null && blockedStatusIds.has(Number(node.status_id))) ||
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

export interface StatusConfig {
  key: string;
  label: string;
  dotColor: string;
  badgeBg: string;
  badgeText: string;
  glowShadow: string;
  pulse?: boolean;
}

export function resolveStatusConfig({
  status,
  isDefeated,
  isBlocked,
  isReadyForVerification,
  isVerified,
}: {
  status?: any;
  isDefeated?: boolean;
  isBlocked?: boolean;
  isReadyForVerification?: boolean;
  isVerified?: boolean;
}): StatusConfig | null {
  const rawStatus =
    typeof status === "object" && status !== null ? status.code || status.name : status;
  const statusStr = String(rawStatus || "").trim().toUpperCase();

  if (isDefeated || statusStr.includes("DEFEAT")) {
    return {
      key: "defeated",
      label: "Defeated",
      dotColor: "bg-red-500",
      badgeBg: "bg-red-500/15 dark:bg-red-500/25",
      badgeText: "text-red-700 dark:text-red-300",
      glowShadow: "shadow-[0_0_16px_rgba(239,68,68,0.4)]",
      pulse: true,
    };
  }

  if (isBlocked || statusStr.includes("BLOCK")) {
    return {
      key: "blocked",
      label: "Blocked",
      dotColor: "bg-amber-500",
      badgeBg: "bg-amber-500/15 dark:bg-amber-500/25",
      badgeText: "text-amber-700 dark:text-amber-300",
      glowShadow: "shadow-[0_0_16px_rgba(245,158,11,0.4)]",
      pulse: true,
    };
  }

  if (statusStr.includes("REJECT")) {
    return {
      key: "rejected",
      label: "Rejected",
      dotColor: "bg-rose-500",
      badgeBg: "bg-rose-500/15 dark:bg-rose-500/25",
      badgeText: "text-rose-700 dark:text-rose-300",
      glowShadow: "shadow-[0_0_16px_rgba(244,63,94,0.4)]",
    };
  }

  if (isReadyForVerification || (statusStr.includes("READY") && statusStr.includes("VERIF")) || statusStr.includes("READY")) {
    return {
      key: "ready_for_verification",
      label: "Ready for Verification",
      dotColor: "bg-emerald-500",
      badgeBg: "bg-emerald-500/15 dark:bg-emerald-500/25",
      badgeText: "text-emerald-700 dark:text-emerald-300",
      glowShadow: "shadow-[0_0_16px_rgba(16,185,129,0.4)]",
      pulse: true,
    };
  }

  if (isVerified || (statusStr.includes("VERIF") && !statusStr.includes("READY"))) {
    return {
      key: "verified",
      label: "Verified",
      dotColor: "bg-teal-500",
      badgeBg: "bg-teal-500/15 dark:bg-teal-500/25",
      badgeText: "text-teal-700 dark:text-teal-300",
      glowShadow: "shadow-[0_0_16px_rgba(13,148,136,0.4)]",
    };
  }

  if (statusStr.includes("APPROV")) {
    return {
      key: "approved",
      label: "Approved",
      dotColor: "bg-teal-500",
      badgeBg: "bg-teal-500/15 dark:bg-teal-500/25",
      badgeText: "text-teal-700 dark:text-teal-300",
      glowShadow: "shadow-[0_0_16px_rgba(20,184,166,0.4)]",
    };
  }

  if (statusStr.includes("RELEASE")) {
    return {
      key: "released",
      label: "Released",
      dotColor: "bg-cyan-500",
      badgeBg: "bg-cyan-500/15 dark:bg-cyan-500/25",
      badgeText: "text-cyan-700 dark:text-cyan-300",
      glowShadow: "shadow-[0_0_16px_rgba(6,182,212,0.4)]",
    };
  }

  if (statusStr.includes("SUBMIT") || statusStr.includes("REVIEW")) {
    return {
      key: "submitted",
      label: "Submitted",
      dotColor: "bg-violet-500",
      badgeBg: "bg-violet-500/15 dark:bg-violet-500/25",
      badgeText: "text-violet-700 dark:text-violet-300",
      glowShadow: "shadow-[0_0_16px_rgba(139,92,246,0.4)]",
    };
  }

  if (statusStr.includes("PROGRESS")) {
    return {
      key: "in_progress",
      label: "In Progress",
      dotColor: "bg-blue-500",
      badgeBg: "bg-blue-500/15 dark:bg-blue-500/25",
      badgeText: "text-blue-700 dark:text-blue-300",
      glowShadow: "shadow-[0_0_16px_rgba(59,130,246,0.4)]",
    };
  }

  if (statusStr.includes("DRAFT") || statusStr.includes("NEW")) {
    return {
      key: "draft",
      label: "Draft",
      dotColor: "bg-slate-400",
      badgeBg: "bg-slate-500/15 dark:bg-slate-500/25",
      badgeText: "text-slate-700 dark:text-slate-300",
      glowShadow: "shadow-[0_0_12px_rgba(148,163,184,0.3)]",
    };
  }

  if (statusStr) {
    const formatted = statusStr
      .toLowerCase()
      .split(/[_-\s]+/)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");

    return {
      key: statusStr.toLowerCase(),
      label: formatted,
      dotColor: "bg-sky-500",
      badgeBg: "bg-sky-500/15 dark:bg-sky-500/25",
      badgeText: "text-sky-700 dark:text-sky-300",
      glowShadow: "shadow-[0_0_14px_rgba(14,165,233,0.35)]",
    };
  }

  return null;
}

const OriginalGsnNode = nodeTypes.gsnNode;

function DecoratedGsnNode(props: any) {
  const { data } = props;
  const isUndeveloped = Boolean(data?.isUndeveloped);
  const isUninstantiated = Boolean(data?.isUninstantiated);
  const isDefeated = Boolean(data?.isDefeated);
  const isBlocked = Boolean(data?.isBlocked);
  const isReadyForVerification = Boolean(data?.isReadyForVerification);
  const isVerified = Boolean(data?.isVerified);
  const isDimmed = Boolean(data?.isDimmed);
  const isRootSelected = Boolean(data?.isRootSelected);
  const isHighlighted = Boolean(data?.isHighlighted);
  const filterReadyOnly = Boolean(data?.filterReadyOnly);

  const statusConfig = resolveStatusConfig({
    status: data?.status,
    isDefeated,
    isBlocked,
    isReadyForVerification,
    isVerified,
  });

  const isHighlightedStatus = Boolean(statusConfig);
  const isNotReady = filterReadyOnly && !isHighlightedStatus && !isRootSelected && !isHighlighted;

  return (
    <div
      className={`relative group transition-all duration-200 rounded-lg ${
        statusConfig?.glowShadow && !isDimmed ? statusConfig.glowShadow : ""
      } ${
        isNotReady || isDimmed
          ? "opacity-40 blur-[1.5px] hover:blur-none hover:opacity-100"
          : ""
      }`}
    >
      <OriginalGsnNode {...props} />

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

      {/* Defeated Cross Overlay */}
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

      {/* Undeveloped / Uninstantiated Decorator */}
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

export function resolveGsnElement(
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
  storageKey?: string;
  projectId?: number;
  readOnly?: boolean;
  filterReadyOnly?: boolean;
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
      storageKey,
      projectId: propProjectId,
      readOnly = false,
      filterReadyOnly = false,
      onNodeClick,
      onNodeContextMenu,
      onPaneClick,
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
    const [statuses, setStatuses] = useState<SafetyCaseStatusModel[]>(propStatuses || []);

    const [nodes, setNodes, onNodesChange] = useNodesState([]);
    const [edges, setEdges, onEdgesChange] = useEdgesState([]);
    const [savedPositions, setSavedPositions] = useState<Record<string, { x: number; y: number }> | null>(null);
    const [savedEdges, setSavedEdges] = useState<Edge[] | null>(null);
    const [layoutRecord, setLayoutRecord] = useState<SafetyCaseLayoutModel | null>(null);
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

    useEffect(() => {
      if (!propLayout) return;
      const { positions, edges: loadedEdges } = parseSavedLayout(propLayout);
      if (positions && Object.keys(positions).length > 0) {
        if (typeof propLayout === "object" && "id" in propLayout) {
          setLayoutRecord(propLayout as SafetyCaseLayoutModel);
        }
        setSavedPositions(positions);
        setSavedEdges(loadedEdges);
      }
    }, [propLayout]);

    const loadLayoutFromBackend = useCallback(async (showFeedback = false) => {
      if (!storageKey || !effectiveProjectId) return;
      try {
        const res = await getSafetyCaseLayouts(effectiveProjectId);
        const matched =
          res.safetyCaseLayouts?.find(
            (l) =>
              l.name === storageKey &&
              (effectiveProjectId !== undefined
                ? (l as any).project_id === effectiveProjectId ||
                  Number((l as any).project_id) === effectiveProjectId
                : true),
          ) || res.safetyCaseLayouts?.find((l) => l.name === storageKey);

        if (matched && matched.layout) {
          const { positions, edges: loadedEdges } = parseSavedLayout(matched.layout);
          setLayoutRecord(matched);
          setSavedPositions(positions);
          setSavedEdges(loadedEdges);
          if (showFeedback) {
            setStatusMsg("Layout loaded from database");
            setTimeout(() => setStatusMsg(null), 2500);
          }
          return;
        }
      } catch (err) {
        console.warn("Failed to load layout from backend:", err);
      }
    }, [storageKey, effectiveProjectId]);

    useEffect(() => {
      if (storageKey && !propLayout) {
        loadLayoutFromBackend(false);
      }
    }, [storageKey, propLayout, loadLayoutFromBackend]);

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
      setSelectedNodeId(null);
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
      setNodes,
      setEdges,
    ]);

    useImperativeHandle(
      ref,
      () => ({
        saveLayout: async () => {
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

          if (effectiveProjectId && storageKey) {
            const layoutPayload = {
              name: storageKey,
              layout: { positions: currentPositions, edges: currentEdges, nodes: currentPositions },
              project_id: effectiveProjectId,
            };
            if (layoutRecord?.id) {
              await updateSafetyCaseLayout(layoutRecord.id, layoutPayload as any);
            } else {
              const res = await createSafetyCaseLayout(layoutPayload as any);
              if (res.safetyCaseLayout) setLayoutRecord(res.safetyCaseLayout);
            }
          }
        },
        loadLayout: () => loadLayoutFromBackend(true),
        resetAutoLayout: async () => {
          if (layoutRecord?.id) {
            await deleteSafetyCaseLayout(layoutRecord.id).catch(() => null);
          }
          setLayoutRecord(null);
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
      [nodes, edges, effectiveProjectId, storageKey, layoutRecord, onSaveLayout, loadLayoutFromBackend],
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
          getSubtreeNodeAndEdgeIds(selectedNodeId, prevEdges);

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
    }, [selectedNodeId, setNodes, setEdges]);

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
              </>
            )}
            <span className="h-3 w-px bg-border inline-block" />
            <span className="flex items-center gap-1.5" title="Dialectic challenge refuted">
              <span className="w-2 h-2 rounded-full bg-red-500 inline-block" /> Defeated
            </span>
            <span className="flex items-center gap-1.5" title="Node has blocking comments">
              <span className="w-2 h-2 rounded-full bg-amber-500 inline-block" /> Blocked
            </span>
            <span className="flex items-center gap-1.5" title="Node is ready for verification">
              <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" /> Ready
            </span>
            <span className="flex items-center gap-1.5" title="Node is verified">
              <span className="w-2 h-2 rounded-full bg-teal-500 inline-block" /> Verified
            </span>
            <span className="flex items-center gap-1.5" title="Node is in progress">
              <span className="w-2 h-2 rounded-full bg-blue-500 inline-block" /> In Progress
            </span>
            <span className="flex items-center gap-1.5" title="Node is draft">
              <span className="w-2 h-2 rounded-full bg-slate-400 inline-block" /> Draft
            </span>
          </Panel>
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