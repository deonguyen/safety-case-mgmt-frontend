import { SafetyCaseModel } from "@/src/types/safety-case-model";
import { GsnElementModel } from "@/src/types/gsn-element-model";
import { StatusConfig } from "./diagram-types";

export function getDefaultShape(type: string): string {
  const typeLower = type.toLowerCase();
  if (typeLower.includes("strat")) return "parallelogram";
  if (typeLower.includes("solu")) return "circle";
  if (typeLower.includes("claim")) return "oval";
  if (typeLower.includes("arg")) return "rounded-rectangle";
  if (typeLower.includes("evid")) return "rectangle";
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
    };
  }

  if (isReadyForVerification || (statusStr.includes("READY") && statusStr.includes("VERIF")) || statusStr.includes("READY")) {
    return {
      key: "ready_for_verification",
      label: "Ready for Verification",
      dotColor: "bg-emerald-500",
      badgeBg: "bg-emerald-500/15 dark:bg-emerald-500/25",
      badgeText: "text-emerald-700 dark:text-emerald-300",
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
    };
  }

  if (statusStr.includes("APPROV")) {
    return {
      key: "approved",
      label: "Approved",
      dotColor: "bg-teal-500",
      badgeBg: "bg-teal-500/15 dark:bg-teal-500/25",
      badgeText: "text-teal-700 dark:text-teal-300",
    };
  }

  if (statusStr.includes("RELEASE")) {
    return {
      key: "released",
      label: "Released",
      dotColor: "bg-cyan-500",
      badgeBg: "bg-cyan-500/15 dark:bg-cyan-500/25",
      badgeText: "text-cyan-700 dark:text-cyan-300",
    };
  }

  if (statusStr.includes("SUBMIT") || statusStr.includes("REVIEW")) {
    return {
      key: "submitted",
      label: "Submitted",
      dotColor: "bg-violet-500",
      badgeBg: "bg-violet-500/15 dark:bg-violet-500/25",
      badgeText: "text-violet-700 dark:text-violet-300",
    };
  }

  if (statusStr.includes("PROGRESS")) {
    return {
      key: "in_progress",
      label: "In Progress",
      dotColor: "bg-blue-500",
      badgeBg: "bg-blue-500/15 dark:bg-blue-500/25",
      badgeText: "text-blue-700 dark:text-blue-300",
    };
  }

  if (statusStr.includes("DRAFT") || statusStr.includes("NEW")) {
    return {
      key: "draft",
      label: "Draft",
      dotColor: "bg-slate-400",
      badgeBg: "bg-slate-500/15 dark:bg-slate-500/25",
      badgeText: "text-slate-700 dark:text-slate-300",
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
    };
  }

  return null;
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

export function getPillarKey(levelId?: number | string | null): string {
  if (levelId === null || levelId === undefined) return "";
  const str = String(levelId).trim().toUpperCase();
  return str.startsWith("P") ? str : `P${str}`;
}