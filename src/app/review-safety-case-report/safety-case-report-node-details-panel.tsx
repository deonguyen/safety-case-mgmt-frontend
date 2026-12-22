"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { SafetyCaseModel } from "@/src/types/safety-case-model";
import { SafetyCaseReportNodeModel } from "@/src/types/safety-case-report-node-model";
import { SafetyCaseLevelModel } from "@/src/types/safety-case-level-model";
import { GsnElementModel } from "@/src/types/gsn-element-model";
import { SafetyCaseStatusModel } from "@/src/types/safety-case-status-model";
import { getSafetyCaseLevels } from "@/src/services/safety-case-service";
import { getGsnElements } from "@/src/services/gsn-service";
import { getSafetyCaseStatuses } from "@/src/services/safety-case-status-service";
import { updateSafetyCaseReportNode } from "@/src/services/safety-case-report-node-service";
import {
  createSafetyCaseReportNodeHistory,
} from "@/src/services/safety-case-report-node-history-service";
import { useUserSettingContext } from "@/src/components/context/user-setting-context";
import { Button } from "@/src/components/ui/button";
import { SafetyCaseReportNodeCommentsSection } from "./safety-case-report-node-comments-section";
import { SafetyCaseReportNodeHistorySection } from "./safety-case-report-node-history-section";
import {
  X,
  Info,
  Layers,
  GitBranch,
  FileText,
  Tag,
  CheckCircle2,
  MessageSquare,
  Minimize2,
  Save,
  History,
  RotateCcw,
} from "lucide-react";

interface SafetyCaseReportNodeDetailsPanelProps {
  node: SafetyCaseModel | SafetyCaseReportNodeModel;
  allNodes?: (SafetyCaseModel | SafetyCaseReportNodeModel)[];
  projectId?: number;
  safetyCaseReportId?: number;
  onClose: () => void;
  onNodeUpdate?: (updatedNode: SafetyCaseModel | SafetyCaseReportNodeModel) => void;
}

export function SafetyCaseReportNodeDetailsPanel({
  node,
  allNodes = [],
  projectId,
  safetyCaseReportId,
  onClose,
  onNodeUpdate,
}: SafetyCaseReportNodeDetailsPanelProps) {
  const { projectId: contextProjectId } = useUserSettingContext();
  const [levels, setLevels] = useState<SafetyCaseLevelModel[]>([]);
  const [elements, setElements] = useState<GsnElementModel[]>([]);
  const [statuses, setStatuses] = useState<SafetyCaseStatusModel[]>([]);
  const [isCommentsExpanded, setIsCommentsExpanded] = useState<boolean>(false);
  const [statement, setStatement] = useState<string>(node.statement || "");
  const [isHistoryView, setIsHistoryView] = useState<boolean>(false);
  const [historyWidth, setHistoryWidth] = useState<number>(640);
  const [isResizing, setIsResizing] = useState<boolean>(false);
  const [isSavingStatement, setIsSavingStatement] = useState<boolean>(false);
  const [statementError, setStatementError] = useState<string | null>(null);
  const [statementSuccess, setStatementSuccess] = useState<boolean>(false);

  const effectiveProjectId = projectId ?? node.project_id ?? contextProjectId;

  // Reset views and fields when selected node changes
  useEffect(() => {
    setIsCommentsExpanded(false);
    setStatement(node.statement || "");
    setStatementError(null);
    setStatementSuccess(false);
  }, [node?.id, node.statement]);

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
        if (statusesRes.safetyCaseStatuses)
          setStatuses(statusesRes.safetyCaseStatuses);
      })
      .catch((err) => {
        console.error("Failed to load node details metadata:", err);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const matchedLevel = useMemo(() => {
    if (node.level_id == null) return null;
    return levels.find(
      (l) =>
        l.id === node.level_id ||
        String(l.id) === String(node.level_id) ||
        String(l.code).toUpperCase() === String(node.level_id).toUpperCase(),
    );
  }, [node.level_id, levels]);

  const matchedStatus = useMemo(() => {
    if (node.status_id == null) return null;
    return statuses.find((s) => s.id === node.status_id);
  }, [node.status_id, statuses]);

  const statusString = useMemo(() => {
    const raw =
      (typeof node.status_code === "string" ? node.status_code : "") ||
      (typeof (node as any).status === "string" ? (node as any).status : "") ||
      (typeof (node as any).status === "object" && (node as any).status !== null
        ? (node as any).status.name || (node as any).status.code || ""
        : "") ||
      (typeof node.status_code === "object" && node.status_code !== null
        ? (node.status_code as any).name || (node.status_code as any).code || ""
        : "") ||
      matchedStatus?.name ||
      matchedStatus?.code ||
      "";
    return String(raw);
  }, [node, matchedStatus]);
  const statusUpper = statusString.toUpperCase();

  const isBlockedOrDefeated = useMemo(() => {
    const matchedStatusCode = (matchedStatus?.code || "").toUpperCase();
    const matchedStatusName = (matchedStatus?.name || "").toUpperCase();
    return (
      statusUpper.includes("BLOCK") ||
      statusUpper.includes("DEFEAT") ||
      matchedStatusCode.includes("BLOCK") ||
      matchedStatusCode.includes("DEFEAT") ||
      matchedStatusName.includes("BLOCK") ||
      matchedStatusName.includes("DEFEAT") ||
      Boolean((node as any).is_blocked) ||
      Boolean((node as any).is_defeated) ||
      Boolean((node as any).blocked) ||
      Boolean((node as any).defeated)
    );
  }, [statusUpper, matchedStatus, node]);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizing(true);
  }, []);

  useEffect(() => {
    if (!isResizing) return;

    const handleMouseMove = (e: MouseEvent) => {
      const newWidth = window.innerWidth - e.clientX;
      const minWidth = 360;
      const maxWidth = Math.min(1400, window.innerWidth - 60);
      setHistoryWidth(Math.max(minWidth, Math.min(newWidth, maxWidth)));
    };

    const handleMouseUp = () => {
      setIsResizing(false);
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [isResizing]);

  const handleSaveStatement = async () => {
    if (!node?.id) return;
    const oldStatement = node.statement || "";
    const newStatement = statement.trim();
    if (oldStatement === newStatement) return;

    setIsSavingStatement(true);
    setStatementError(null);
    setStatementSuccess(false);

    try {
      const payload = { statement: newStatement };
      const res = await updateSafetyCaseReportNode(node.id, payload as any);
      if (res?.error) {
        setStatementError(res.error);
        return;
      }

      const reportId = safetyCaseReportId ?? (node as any).safety_case_report_id;
      const scId = (node as any).safety_case_id ?? node.id;
      const reportNodeId = (node as any).safety_case_report_node_id ?? node.id;

      if (reportId && scId && reportNodeId) {
        try {
          await createSafetyCaseReportNodeHistory({
            old_statement: oldStatement,
            new_statement: newStatement,
            project_id: effectiveProjectId,
            safety_case_id: scId,
            safety_case_report_id: reportId,
            safety_case_report_node_id: reportNodeId,
          });
        } catch (historyErr) {
          console.warn("Failed to create statement history:", historyErr);
        }
      }

      const updatedNode = { ...node, statement: newStatement, ...(res?.safetyCaseReportNode || {}) };
      onNodeUpdate?.(updatedNode);
      setStatementSuccess(true);
      setTimeout(() => setStatementSuccess(false), 3000);
    } catch (err) {
      console.error("Failed to update node statement:", err);
      setStatementError("An unexpected error occurred while saving the statement.");
    } finally {
      setIsSavingStatement(false);
    }
  };

  const gsnTypeInfo = useMemo(() => {
    if (node.type_id != null) {
      const matched = elements.find(
        (el) => el.id === node.type_id || String(el.id) === String(node.type_id),
      );
      if (matched) {
        return {
          typeName: matched.type,
          type: (matched.type || "").toLowerCase(),
        };
      }
    }

    const codeUpper = (node.code || "").trim().toUpperCase();
    if (codeUpper.startsWith("C")) return { typeName: "Context", type: "context" };
    if (codeUpper.startsWith("A")) return { typeName: "Assumption", type: "assumption" };
    if (codeUpper.startsWith("J")) return { typeName: "Justification", type: "justification" };
    if (codeUpper.startsWith("SN") || codeUpper.startsWith("E"))
      return { typeName: "Evidence", type: "evidence" };
    if (codeUpper.startsWith("S")) return { typeName: "Strategy", type: "strategy" };
    return { typeName: "Goal", type: "goal" };
  }, [node.type_id, node.code, elements]);

  const parentNode = useMemo(() => {
    if (!node.parent_id) return null;
    return allNodes.find((n) => n.id === node.parent_id) || null;
  }, [node.parent_id, allNodes]);

  const isTopGoal = (node.code || "").trim().toUpperCase() === "G0";

  return (
    <div
      className={`absolute right-0 top-0 bottom-0 border-l bg-card/95 backdrop-blur-xs flex flex-col z-30 shadow-2xl animate-in slide-in-from-right-5 duration-200 ${
        isResizing ? "select-none" : "transition-all"
      } ${
        isHistoryView
          ? ""
          : isCommentsExpanded
            ? "w-full sm:w-[480px] md:w-[560px]"
            : "w-[320px] md:w-[360px]"
      }`}
      style={isHistoryView ? { width: `${historyWidth}px`, maxWidth: "95vw" } : undefined}
    >
      {/* Left Resize Handle for History View */}
      {isHistoryView && (
        <div
          onMouseDown={handleMouseDown}
          onDoubleClick={() => setHistoryWidth(640)}
          className={`absolute left-0 top-0 bottom-0 w-2.5 -translate-x-1/2 cursor-ew-resize z-40 flex items-center justify-center group select-none hover:bg-primary/20 transition-colors ${
            isResizing ? "bg-primary/30" : ""
          }`}
          title="Drag to resize HISTORY panel width (Double-click to reset)"
        >
          <div className="w-1 h-10 rounded-full bg-border group-hover:bg-primary transition-colors" />
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b bg-muted/40 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          {isHistoryView ? (
            <History className="size-4 text-primary shrink-0" />
          ) : isCommentsExpanded ? (
            <MessageSquare className="size-4 text-primary shrink-0" />
          ) : (
            <Info className="size-4 text-sky-500 shrink-0" />
          )}
          <div className="min-w-0">
            <h3 className="font-semibold text-xs text-foreground truncate">
              {isHistoryView
                ? "STATEMENT HISTORY"
                : isCommentsExpanded
                  ? "Node Comments"
                  : "Node Details"}
            </h3>
            <p className="text-[10px] text-muted-foreground truncate">
              {node.code ? `${node.code}: ` : ""}
              {node.name || `Node #${node.id}`}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            className={`h-7 w-7 p-0 ${
              isHistoryView
                ? "text-primary bg-primary/10"
                : "text-muted-foreground hover:text-foreground"
            }`}
            onClick={() => {
              setIsHistoryView((prev) => !prev);
              if (!isHistoryView) {
                setIsCommentsExpanded(false);
              }
            }}
            title={isHistoryView ? "Back to node details" : "View statement history"}
          >
            <History className="size-3.5" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
            onClick={onClose}
            title="Close panel"
          >
            <X className="size-4" />
          </Button>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 min-h-0 text-xs">
        {isHistoryView ? (
          <SafetyCaseReportNodeHistorySection
            node={node}
            historyWidth={historyWidth}
            onToggleWidth={() => setHistoryWidth((w) => (w >= 800 ? 560 : 880))}
          />
        ) : (
          <>
            {!isCommentsExpanded ? (
          <>
            {/* Identifier and GSN Type Badge */}
            <div className="flex items-center justify-between gap-2 p-2.5 rounded-md bg-muted/30 border">
              <div className="flex flex-col gap-0.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Identifier
                </span>
                <span className="font-mono font-bold text-sm text-foreground">
                  {node.code || `#${node.id}`}
                </span>
              </div>
              <span className="px-2 py-0.5 rounded text-[11px] font-semibold border bg-primary/10 text-primary border-primary/20">
                {gsnTypeInfo.typeName}
              </span>
            </div>

            {/* Title */}
            <div className="space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Tag className="size-3" />
                Title
              </span>
              <p className="p-2.5 rounded-md border bg-background font-semibold text-xs leading-relaxed text-foreground break-words">
                {node.name || "Untitled"}
              </p>
            </div>

            {/* Status */}
            <div className="space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <CheckCircle2 className="size-3" />
                Status
              </span>
              <div className="p-2.5 rounded-md border bg-background flex items-center gap-2">
                <span
                  className={`w-2 h-2 rounded-full inline-block ${
                    statusUpper.includes("APPROV") ||
                    statusUpper.includes("VERIF")
                      ? "bg-emerald-500"
                      : statusUpper.includes("REJECT") ||
                          statusUpper.includes("DEFEAT")
                        ? "bg-rose-500"
                        : statusUpper.includes("BLOCK")
                          ? "bg-amber-500"
                          : "bg-slate-400"
                  }`}
                />
                <span className="font-medium text-xs text-foreground">
                  {matchedStatus?.name || statusString || "Undeveloped"}
                </span>
              </div>
            </div>

            {/* Statement / Description */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <FileText className="size-3" />
                  Statement / Description
                </span>
                {isBlockedOrDefeated && (
                  <span className="text-[10px] text-amber-600 dark:text-amber-400 font-medium">
                    Editable
                  </span>
                )}
              </div>
              {isBlockedOrDefeated ? (
                <div className="space-y-1.5">
                  <textarea
                    value={statement}
                    onChange={(e) => {
                      setStatement(e.target.value);
                      if (statementError) setStatementError(null);
                      if (statementSuccess) setStatementSuccess(false);
                    }}
                    placeholder="Enter revised statement or description..."
                    rows={4}
                    disabled={isSavingStatement}
                    className="flex w-full rounded-md border border-input bg-background p-2.5 text-xs ring-offset-background placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring leading-relaxed resize-none"
                  />
                  {statementError && (
                    <p className="text-[10px] text-destructive">{statementError}</p>
                  )}
                  {statementSuccess && (
                    <p className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1">
                      <CheckCircle2 className="size-3" />
                      Statement saved successfully.
                    </p>
                  )}
                  <div className="flex justify-end gap-1.5">
                    {statement !== (node.statement || "") && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-6 px-2 text-[11px]"
                        onClick={() => {
                          setStatement(node.statement || "");
                          setStatementError(null);
                        }}
                        disabled={isSavingStatement}
                      >
                        Reset
                      </Button>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      className="h-6 px-2.5 text-[11px] gap-1"
                      onClick={handleSaveStatement}
                      disabled={isSavingStatement || statement === (node.statement || "")}
                    >
                      <Save className="size-3" />
                      {isSavingStatement ? "Saving..." : "Save Statement"}
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="p-2.5 rounded-md border bg-background min-h-[80px] max-h-[180px] overflow-y-auto leading-relaxed text-muted-foreground text-xs whitespace-pre-wrap break-words">
                  {node.statement ? (
                    node.statement
                  ) : (
                    <span className="italic text-muted-foreground/60">
                      No statement or description provided.
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Hierarchy Information */}
            <div className="space-y-2 pt-1 border-t">
              {/* Level / Pillar */}
              <div className="flex items-center justify-between gap-2 py-1">
                <span className="text-muted-foreground flex items-center gap-1.5 text-[11px]">
                  <Layers className="size-3.5" />
                  Pillar / Level
                </span>
                <span className="font-medium text-xs text-foreground">
                  {isTopGoal
                    ? "Top (Root Goal)"
                    : matchedLevel?.name
                      ? `${matchedLevel.code ? `${matchedLevel.code} - ` : ""}${matchedLevel.name}`
                      : node.level_id
                        ? `Level ${node.level_id}`
                        : "Top"}
                </span>
              </div>

              {/* Parent Element */}
              <div className="flex items-center justify-between gap-2 py-1">
                <span className="text-muted-foreground flex items-center gap-1.5 text-[11px]">
                  <GitBranch className="size-3.5" />
                  Parent Node
                </span>
                <span
                  className="font-medium text-xs text-foreground truncate max-w-[180px]"
                  title={
                    parentNode
                      ? `${parentNode.code ? `${parentNode.code}: ` : ""}${parentNode.name}`
                      : undefined
                  }
                >
                  {parentNode
                    ? `${parentNode.code ? `${parentNode.code}: ` : ""}${parentNode.name}`
                    : isTopGoal
                      ? "None (Root Goal)"
                      : "None (Top)"}
                </span>
              </div>
            </div>

            {/* Flags and Decorators */}
            {((node as any).is_defeated ||
              (node as any).is_blocked ||
              (node as any).is_undeveloped) && (
              <div className="flex flex-wrap gap-1.5 pt-2 border-t">
                {(node as any).is_defeated && (
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300 border border-rose-300">
                    Defeated
                  </span>
                )}
                {(node as any).is_blocked && (
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300 border border-amber-300">
                    Blocked
                  </span>
                )}
                {(node as any).is_undeveloped && (
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-muted text-muted-foreground border">
                    Undeveloped
                  </span>
                )}
              </div>
            )}
          </>
        ) : (
          <div className="flex items-center justify-between gap-2 p-2.5 rounded-md bg-muted/30 border shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-mono font-bold text-xs text-foreground shrink-0">
                {node.code || `#${node.id}`}
              </span>
              <span className="text-muted-foreground shrink-0">•</span>
              <span className="font-semibold text-xs text-foreground truncate">
                {node.name || "Untitled"}
              </span>
            </div>
            <span className="px-2 py-0.5 rounded text-[10px] font-semibold border bg-primary/10 text-primary border-primary/20 shrink-0">
              {gsnTypeInfo.typeName}
            </span>
          </div>
        )}
            {/* Comments Section */}
            <SafetyCaseReportNodeCommentsSection
              node={node}
              projectId={effectiveProjectId}
              isCommentsExpanded={isCommentsExpanded}
              onToggleExpand={() => setIsCommentsExpanded((prev) => !prev)}
              onNodeUpdate={onNodeUpdate}
            />
          </>
        )}

      </div>

      {/* Footer */}
      <div className="flex items-center justify-between p-3 border-t bg-muted/20 shrink-0">
        {isHistoryView ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsHistoryView(false)}
            className="h-8 text-xs gap-1.5 text-muted-foreground hover:text-foreground"
          >
            <RotateCcw className="size-3.5" />
            Back to Details
          </Button>
        ) : isCommentsExpanded ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsCommentsExpanded(false)}
            className="h-8 text-xs gap-1.5 text-muted-foreground hover:text-foreground"
          >
            <Minimize2 className="size-3.5" />
            Back to Details
          </Button>
        ) : <div />}
        <Button variant="outline" size="sm" onClick={onClose} className="h-8 text-xs">
          Close
        </Button>
      </div>
    </div>
  );
}