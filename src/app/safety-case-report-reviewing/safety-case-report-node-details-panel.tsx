"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { SafetyCaseModel } from "@/src/types/safety-case-model";
import { SafetyCaseReportNodeModel } from "@/src/types/safety-case-report-node-model";
import { SafetyCaseLevelModel } from "@/src/types/safety-case-level-model";
import { GsnElementModel } from "@/src/types/gsn-element-model";
import { SafetyCaseStatusModel } from "@/src/types/safety-case-status-model";
import { SafetyCaseReportNodeCommentModel } from "@/src/types/safety-case-report-node-comment-model";
import { CommentTypeModel } from "@/src/types/comment-type-model";
import { getSafetyCaseLevels } from "@/src/services/safety-case-service";
import { getGsnElements } from "@/src/services/gsn-service";
import { getSafetyCaseStatuses } from "@/src/services/safety-case-status-service";
import { getCommentTypes } from "@/src/services/comment-type-service";
import {
  getSafetyCaseReportNodeComments,
  createSafetyCaseReportNodeComment,
} from "@/src/services/safety-case-report-node-comment-service";
import { useUserSettingContext } from "@/src/components/context/user-setting-context";
import { Button } from "@/src/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/src/components/ui/select";
import {
  X,
  Info,
  Layers,
  GitBranch,
  FileText,
  Tag,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  MessageSquare,
  RefreshCw,
  User,
  Plus,
  Maximize2,
  Minimize2,
} from "lucide-react";

interface SafetyCaseReportNodeDetailsPanelProps {
  node: SafetyCaseModel | SafetyCaseReportNodeModel;
  allNodes?: (SafetyCaseModel | SafetyCaseReportNodeModel)[];
  projectId?: number;
  onClose: () => void;
}

export function SafetyCaseReportNodeDetailsPanel({
  node,
  allNodes = [],
  projectId,
  onClose,
}: SafetyCaseReportNodeDetailsPanelProps) {
  const { userSetting, projectId: contextProjectId } = useUserSettingContext();
  const [levels, setLevels] = useState<SafetyCaseLevelModel[]>([]);
  const [elements, setElements] = useState<GsnElementModel[]>([]);
  const [statuses, setStatuses] = useState<SafetyCaseStatusModel[]>([]);
  const [commentTypes, setCommentTypes] = useState<CommentTypeModel[]>([]);
  const [selectedCommentTypeId, setSelectedCommentTypeId] = useState<number | undefined>();
  const [comments, setComments] = useState<SafetyCaseReportNodeCommentModel[]>([]);
  const [isLoadingComments, setIsLoadingComments] = useState<boolean>(false);
  const [commentsError, setCommentsError] = useState<string | null>(null);
  const [isAddingComment, setIsAddingComment] = useState<boolean>(false);
  const [newCommentText, setNewCommentText] = useState<string>("");
  const [isSubmittingComment, setIsSubmittingComment] = useState<boolean>(false);
  const [commentSubmitError, setCommentSubmitError] = useState<string | null>(null);
  const [isCommentsExpanded, setIsCommentsExpanded] = useState<boolean>(false);

  const effectiveProjectId = projectId ?? node.project_id ?? contextProjectId;

  const fetchComments = useCallback(async () => {
    if (!node?.id) {
      setComments([]);
      return;
    }
    setIsLoadingComments(true);
    setCommentsError(null);
    try {
      const res = await getSafetyCaseReportNodeComments(
        node.id,
        effectiveProjectId,
      );
      if (res.safetyCaseReportNodeComments) {
        setComments(res.safetyCaseReportNodeComments);
      } else if (res.error) {
        setCommentsError(res.error);
      } else {
        setComments([]);
      }
    } catch (err) {
      console.error("Failed to load node comments:", err);
      setCommentsError("Failed to load comments for this node.");
    } finally {
      setIsLoadingComments(false);
    }
  }, [node?.id, effectiveProjectId]);

  useEffect(() => {
    setIsAddingComment(false);
    setNewCommentText("");
    setCommentSubmitError(null);
    setIsCommentsExpanded(false);
    setComments([]);
    fetchComments();
  }, [fetchComments]);

  const handleAddComment = async () => {
    const text = newCommentText.trim();
    if (!text || !node?.id) return;

    setIsSubmittingComment(true);
    setCommentSubmitError(null);

    try {
      const payload: any = {
        safety_case_report_node_id: node.id,
        comment: text,
        statement: text,
        comment_type_id: selectedCommentTypeId,
        type_id: selectedCommentTypeId,
      };
      if (effectiveProjectId) {
        payload.project_id = effectiveProjectId;
      }
      if (userSetting?.user_id) {
        payload.author_id = userSetting.user_id;
      }

      const res = await createSafetyCaseReportNodeComment(payload);
      if (res.comment) {
        setComments((prev) => [res.comment!, ...prev]);
        setNewCommentText("");
        setIsAddingComment(false);
      } else {
        setCommentSubmitError(res.error || "Failed to post comment.");
      }
    } catch (err) {
      console.error("Failed to post comment:", err);
      setCommentSubmitError("An error occurred while posting your comment.");
    } finally {
      setIsSubmittingComment(false);
    }
  };

  useEffect(() => {
    let isMounted = true;
    Promise.all([
      getSafetyCaseLevels(),
      getGsnElements(),
      getSafetyCaseStatuses(),
      getCommentTypes(),
    ])
      .then(([levelsRes, elementsRes, statusesRes, commentTypesRes]) => {
        if (!isMounted) return;
        if (levelsRes.safetyCaseLevels) setLevels(levelsRes.safetyCaseLevels);
        if (elementsRes.gsnElements) setElements(elementsRes.gsnElements);
        if (statusesRes.safetyCaseStatuses)
          setStatuses(statusesRes.safetyCaseStatuses);
        if (commentTypesRes?.commentTypes) {
          setCommentTypes(commentTypesRes.commentTypes);
          if (commentTypesRes.commentTypes.length > 0) {
            setSelectedCommentTypeId(commentTypesRes.commentTypes[0].id);
          }
        }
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

  const statusCode =
    (node as any).status_code ||
    matchedStatus?.code ||
    matchedStatus?.name ||
    (node as any).status;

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
      className={`absolute right-0 top-0 bottom-0 border-l bg-card/95 backdrop-blur-xs flex flex-col z-30 shadow-2xl animate-in slide-in-from-right-5 duration-200 transition-all ${
        isCommentsExpanded
          ? "w-full sm:w-[480px] md:w-[560px]"
          : "w-[320px] md:w-[360px]"
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b bg-muted/40 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          {isCommentsExpanded ? (
            <MessageSquare className="size-4 text-primary shrink-0" />
          ) : (
            <Info className="size-4 text-sky-500 shrink-0" />
          )}
          <div className="min-w-0">
            <h3 className="font-semibold text-xs text-foreground truncate">
              {isCommentsExpanded ? "Node Comments" : "Node Details"}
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
            className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
            onClick={() => setIsCommentsExpanded((prev) => !prev)}
            title={
              isCommentsExpanded
                ? "Collapse to details view"
                : "Expand comments to full panel"
            }
          >
            {isCommentsExpanded ? (
              <Minimize2 className="size-3.5" />
            ) : (
              <Maximize2 className="size-3.5" />
            )}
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
                    statusCode?.toUpperCase().includes("APPROV") ||
                    statusCode?.toUpperCase().includes("VERIF")
                      ? "bg-emerald-500"
                      : statusCode?.toUpperCase().includes("REJECT") ||
                          statusCode?.toUpperCase().includes("DEFEAT")
                        ? "bg-rose-500"
                        : statusCode?.toUpperCase().includes("BLOCK")
                          ? "bg-amber-500"
                          : "bg-slate-400"
                  }`}
                />
                <span className="font-medium text-xs text-foreground">
                  {matchedStatus?.name || statusCode || "Undeveloped"}
                </span>
              </div>
            </div>

            {/* Statement / Description */}
            <div className="space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <FileText className="size-3" />
                Statement / Description
              </span>
              <div className="p-2.5 rounded-md border bg-background min-h-[80px] max-h-[180px] overflow-y-auto leading-relaxed text-muted-foreground text-xs whitespace-pre-wrap break-words">
                {node.statement ? (
                  node.statement
                ) : (
                  <span className="italic text-muted-foreground/60">
                    No statement or description provided.
                  </span>
                )}
              </div>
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
        <div className={`space-y-2.5 ${!isCommentsExpanded ? "pt-3 border-t" : ""}`}>
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <MessageSquare className="size-3 text-primary" />
              Comments
              {comments.length > 0 && (
                <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-muted font-normal text-muted-foreground">
                  {comments.length}
                </span>
              )}
            </span>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="sm"
                className="h-6 w-6 p-0 text-muted-foreground hover:text-foreground"
                onClick={() => {
                  setIsAddingComment((prev) => !prev);
                  setCommentSubmitError(null);
                }}
                disabled={isLoadingComments}
                title="Add a new comment"
              >
                <Plus className="size-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="h-6 w-6 p-0 text-muted-foreground hover:text-foreground"
                onClick={fetchComments}
                disabled={isLoadingComments}
                title="Refresh comments"
              >
                <RefreshCw className={`size-3 ${isLoadingComments ? "animate-spin" : ""}`} />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="h-6 w-6 p-0 text-muted-foreground hover:text-foreground"
                onClick={() => setIsCommentsExpanded((prev) => !prev)}
                title={isCommentsExpanded ? "Collapse view" : "Expand to full panel"}
              >
                {isCommentsExpanded ? (
                  <Minimize2 className="size-3" />
                ) : (
                  <Maximize2 className="size-3" />
                )}
              </Button>
            </div>
          </div>

          {isAddingComment && (
            <div className="p-2.5 rounded-md border bg-muted/20 space-y-2">
              {commentTypes.length > 0 && (
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">
                    Comment Type
                  </label>
                  <Select
                    value={selectedCommentTypeId?.toString()}
                    onValueChange={(val) => setSelectedCommentTypeId(Number(val))}
                    disabled={isSubmittingComment}
                  >
                    <SelectTrigger className="h-7 text-xs bg-background">
                      <SelectValue placeholder="Select Comment Type" />
                    </SelectTrigger>
                    <SelectContent>
                      {commentTypes.map((type) => (
                        <SelectItem key={type.id} value={type.id.toString()}>
                          {type.name || type.code || `Type #${type.id}`}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <textarea
                value={newCommentText}
                onChange={(e) => {
                  setNewCommentText(e.target.value);
                  if (commentSubmitError) setCommentSubmitError(null);
                }}
                placeholder="Write a comment..."
                rows={3}
                className="flex w-full rounded-md border border-input bg-background p-2 text-xs ring-offset-background placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring leading-relaxed resize-none"
                disabled={isSubmittingComment}
                autoFocus
              />
              {commentSubmitError && (
                <p className="text-[10px] text-destructive">{commentSubmitError}</p>
              )}
              <div className="flex justify-end gap-1.5">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-6 px-2 text-[11px]"
                  onClick={() => {
                    setIsAddingComment(false);
                    setNewCommentText("");
                    setCommentSubmitError(null);
                  }}
                  disabled={isSubmittingComment}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  size="sm"
                  className="h-6 px-2 text-[11px]"
                  onClick={handleAddComment}
                  disabled={isSubmittingComment || !newCommentText.trim()}
                >
                  {isSubmittingComment ? "Posting..." : "Post"}
                </Button>
              </div>
            </div>
          )}

          {isLoadingComments ? (
            <div className="p-3 text-center text-xs text-muted-foreground flex items-center justify-center gap-2 rounded-md border bg-muted/20">
              <RefreshCw className="size-3 animate-spin text-primary" />
              <span>Loading comments...</span>
            </div>
          ) : commentsError ? (
            <div className="p-2.5 text-xs text-destructive bg-destructive/10 border border-destructive/20 rounded-md flex items-start gap-2">
              <AlertCircle className="size-4 shrink-0 mt-0.5" />
              <div className="flex-1">
                <p>{commentsError}</p>
                <button
                  type="button"
                  onClick={fetchComments}
                  className="mt-1 text-[11px] font-semibold underline hover:no-underline text-destructive"
                >
                  Try again
                </button>
              </div>
            </div>
          ) : comments.length === 0 ? (
            <div className="p-3 text-center text-xs text-muted-foreground rounded-md border border-dashed bg-muted/10">
              No comments on this node yet.
            </div>
          ) : (
            <div className="divide-y divide-dashed divide-border">
              {comments.map((comment, index) => {
                const author =
                  comment.author_name ||
                  comment.created_by ||
                  (comment.user
                    ? [comment.user.first_name, comment.user.last_name]
                        .filter(Boolean)
                        .join(" ") || comment.user.email
                    : undefined) ||
                  comment.author_email ||
                  "Reviewer";

                const rawDate =
                  comment.created_time ||
                  comment.created_at ||
                  comment.updated_time;

                let formattedDate = "";
                if (rawDate) {
                  try {
                    const d = new Date(rawDate);
                    if (!isNaN(d.getTime())) {
                      formattedDate = d.toLocaleString(undefined, {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      });
                    }
                  } catch {
                    formattedDate = rawDate;
                  }
                }

                const commentText =
                  comment.comment ||
                  comment.statement ||
                  (comment as any).content ||
                  "";

                const commentTypeLabel =
                  (typeof comment.comment_type === "object"
                    ? comment.comment_type?.name || comment.comment_type?.code
                    : comment.comment_type) ||
                  commentTypes.find((t) => t.id === comment.comment_type_id)?.name ||
                  commentTypes.find((t) => t.id === comment.comment_type_id)?.code;

                return (
                  <div
                    key={comment.id ?? index}
                    className="py-2.5 first:pt-0 last:pb-0 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-1 text-[11px]">
                      <span className="font-semibold text-foreground flex items-center gap-1.5 truncate">
                        <User className="size-3 text-muted-foreground shrink-0" />
                        <span className="truncate">{author}</span>
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {commentTypeLabel && (
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-medium border bg-muted text-muted-foreground">
                            {commentTypeLabel}
                          </span>
                        )}
                        {formattedDate && (
                          <span className="text-[10px] text-muted-foreground shrink-0">
                            {formattedDate}
                          </span>
                        )}
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed whitespace-pre-wrap break-words">
                      {commentText}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between p-3 border-t bg-muted/20 shrink-0">
        {isCommentsExpanded ? (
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