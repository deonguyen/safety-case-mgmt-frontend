"use client";

import { useCallback, useEffect, useState } from "react";
import { SafetyCaseModel } from "@/src/types/safety-case-model";
import { SafetyCaseReportNodeModel } from "@/src/types/safety-case-report-node-model";
import { SafetyCaseReportNodeCommentModel } from "@/src/types/safety-case-report-node-comment-model";
import { CommentTypeModel } from "@/src/types/comment-type-model";
import { getCommentTypes } from "@/src/services/comment-type-service";
import {
  getSafetyCaseReportNodeComments,
  createSafetyCaseReportNodeComment,
  updateSafetyCaseReportNodeComment,
} from "@/src/services/safety-case-report-node-comment-service";
import { getSafetyCaseStatuses } from "@/src/services/safety-case-status-service";
import { updateSafetyCaseReportNode } from "@/src/services/safety-case-report-node-service";
import { SafetyCaseStatusModel } from "@/src/types/safety-case-status-model";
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
  MessageSquare,
  RefreshCw,
  User,
  Plus,
  Maximize2,
  Minimize2,
  AlertCircle,
  CheckCircle2,
  Check,
  CheckCheck,
} from "lucide-react";

interface SafetyCaseReportNodeCommentsSectionProps {
  node: SafetyCaseModel | SafetyCaseReportNodeModel;
  projectId?: number;
  isCommentsExpanded?: boolean;
  onToggleExpand?: () => void;
  onNodeUpdate?: (updatedNode: SafetyCaseModel | SafetyCaseReportNodeModel) => void;
}

export function SafetyCaseReportNodeCommentsSection({
  node,
  projectId,
  isCommentsExpanded = false,
  onToggleExpand,
  onNodeUpdate,
}: SafetyCaseReportNodeCommentsSectionProps) {
  const { userSetting, projectId: contextProjectId } = useUserSettingContext();
  const [comments, setComments] = useState<SafetyCaseReportNodeCommentModel[]>([]);
  const [commentTypes, setCommentTypes] = useState<CommentTypeModel[]>([]);
  const [selectedCommentTypeId, setSelectedCommentTypeId] = useState<number | undefined>();
  const [statuses, setStatuses] = useState<SafetyCaseStatusModel[]>([]);
  const [isLoadingComments, setIsLoadingComments] = useState<boolean>(false);
  const [commentsError, setCommentsError] = useState<string | null>(null);
  const [isAddingComment, setIsAddingComment] = useState<boolean>(false);
  const [newCommentText, setNewCommentText] = useState<string>("");
  const [isSubmittingComment, setIsSubmittingComment] = useState<boolean>(false);
  const [commentSubmitError, setCommentSubmitError] = useState<string | null>(null);
  const [resolvingCommentId, setResolvingCommentId] = useState<number | null>(null);
  const [isResolvingAll, setIsResolvingAll] = useState<boolean>(false);

  const effectiveProjectId = projectId ?? node.project_id ?? contextProjectId;

  useEffect(() => {
    getCommentTypes()
      .then((res) => {
        if (res?.commentTypes) {
          setCommentTypes(res.commentTypes);
          if (res.commentTypes.length > 0) {
            setSelectedCommentTypeId(res.commentTypes[0].id);
          }
        }
      })
      .catch((err) => {
        console.error("Failed to load comment types:", err);
      });

    getSafetyCaseStatuses()
      .then((res) => {
        if (res?.safetyCaseStatuses) {
          setStatuses(res.safetyCaseStatuses);
        }
      })
      .catch((err) => {
        console.error("Failed to load safety case statuses:", err);
      });
  }, []);

  const fetchComments = useCallback(async () => {
    if (!node?.id) {
      setComments([]);
      return;
    }
    setIsLoadingComments(true);
    setCommentsError(null);
    try {
      const res = await getSafetyCaseReportNodeComments(node.id, effectiveProjectId);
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
    setComments([]);
    fetchComments();
  }, [fetchComments]);

  const hasUnresolvedComments = comments.some(
    (c) => !c.is_resolved && !(c as any).resolved,
  );

  const handleResolveAll = async () => {
    if (!node?.id || isResolvingAll) return;
    const unresolved = comments.filter(
      (c) => !c.is_resolved && !(c as any).resolved,
    );
    if (unresolved.length === 0) return;

    setIsResolvingAll(true);
    setCommentsError(null);

    const now = new Date().toISOString();
    const payload: any = {
      is_resolved: true,
      resolved: true,
      ...(userSetting?.user_id ? { resolved_by_id: userSetting.user_id } : {}),
      resolved_time: now,
    };

    try {
      const results = await Promise.all(
        unresolved.map((c) => updateSafetyCaseReportNodeComment(c.id, payload)),
      );

      const hasError = results.some((res) => res?.error);
      if (hasError) {
        setCommentsError("Failed to resolve some comments.");
      }

      const updatedComments = comments.map((c) => ({
        ...c,
        is_resolved: true,
        resolved: true,
        ...(userSetting?.user_id ? { resolved_by_id: userSetting.user_id } : {}),
        resolved_time: now,
      }));
      setComments(updatedComments);

      const readyStatus = statuses.find((s) => {
        const code = (s.code || "").toUpperCase();
        const name = (s.name || "").toUpperCase();
        return (
          code === "READY_FOR_VERIFICATION" ||
          name === "READY_FOR_VERIFICATION" ||
          (code.includes("READY") && code.includes("VERIF")) ||
          (name.includes("READY") && name.includes("VERIF")) ||
          code.includes("READY") ||
          name.includes("READY")
        );
      });

      const nodeUpdatePayload = {
        is_defeated: false,
        is_blocked: false,
        status: readyStatus?.code || "READY_FOR_VERIFICATION",
        status_code: readyStatus?.code || "READY_FOR_VERIFICATION",
        ...(readyStatus?.id ? { status_id: readyStatus.id } : {}),
      };

      try {
        const updateRes = await updateSafetyCaseReportNode(node.id, nodeUpdatePayload);
        const updatedNode = { ...node, ...nodeUpdatePayload, ...(updateRes?.safetyCaseReportNode || {}) };
        onNodeUpdate?.(updatedNode);
      } catch (updateErr) {
        console.warn("Failed to update node status after resolving all comments:", updateErr);
      }
    } catch (err) {
      console.error("Failed to resolve all comments:", err);
      setCommentsError("Failed to resolve all comments.");
    } finally {
      setIsResolvingAll(false);
    }
  };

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

        // Determine status based on selected comment type
        const selectedType = commentTypes.find((t) => t.id === selectedCommentTypeId);
        const typeNameOrCode = `${selectedType?.name || ""} ${selectedType?.code || ""}`.toLowerCase();
        const isDefeat = typeNameOrCode.includes("defeat");
        const targetStatusCode = isDefeat ? "DEFEATED" : "BLOCKED";

        const matchedStatus = statuses.find(
          (s) =>
            (s.code && s.code.toUpperCase() === targetStatusCode) ||
            (s.name && s.name.toUpperCase().includes(targetStatusCode)),
        );

        const nodeUpdatePayload: any = {
          status: targetStatusCode,
          status_code: targetStatusCode,
          is_defeated: isDefeat,
          is_blocked: !isDefeat,
          ...(matchedStatus?.id ? { status_id: matchedStatus.id } : {}),
        };

        try {
          const updateRes = await updateSafetyCaseReportNode(node.id, nodeUpdatePayload);
          const updatedNode = { ...node, ...nodeUpdatePayload, ...(updateRes?.safetyCaseReportNode || {}) };
          onNodeUpdate?.(updatedNode);
        } catch (updateErr) {
          console.warn("Failed to update node status after comment:", updateErr);
        }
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

  const handleToggleResolve = async (commentId: number, currentResolved: boolean) => {
    if (!commentId || !node?.id) return;
    setResolvingCommentId(commentId);

    const newResolved = !currentResolved;
    const payload: any = {
      is_resolved: newResolved,
      resolved: newResolved,
      ...(newResolved && userSetting?.user_id ? { resolved_by_id: userSetting.user_id } : {}),
      ...(newResolved ? { resolved_time: new Date().toISOString() } : { resolved_time: null }),
    };

    try {
      const res = await updateSafetyCaseReportNodeComment(commentId, payload);
      if (res?.error) {
        setCommentsError(res.error);
        return;
      }

      const updatedComments = comments.map((c) =>
        c.id === commentId
          ? {
              ...c,
              is_resolved: newResolved,
              resolved: newResolved,
              ...(res.comment || {}),
            }
          : c,
      );
      setComments(updatedComments);

      // Recalculate node flags based on remaining unresolved comments
      const unresolvedComments = updatedComments.filter(
        (c) => !c.is_resolved && !(c as any).resolved,
      );

      let nodeUpdatePayload: any;
      if (unresolvedComments.length === 0) {
        const readyStatus = statuses.find((s) => {
          const code = (s.code || "").toUpperCase();
          const name = (s.name || "").toUpperCase();
          return (
            code === "READY_FOR_VERIFICATION" ||
            name === "READY_FOR_VERIFICATION" ||
            (code.includes("READY") && code.includes("VERIF")) ||
            (name.includes("READY") && name.includes("VERIF")) ||
            code.includes("READY") ||
            name.includes("READY")
          );
        });

        nodeUpdatePayload = {
          is_defeated: false,
          is_blocked: false,
          status: readyStatus?.code || "READY_FOR_VERIFICATION",
          status_code: readyStatus?.code || "READY_FOR_VERIFICATION",
          ...(readyStatus?.id ? { status_id: readyStatus.id } : {}),
        };
      } else {
        const hasUnresolvedDefeat = unresolvedComments.some((c) => {
          const cTypeId =
            c.type_id ??
            (typeof c.type_id === "object" ? (c.type_id as any)?.id : undefined);
          const selectedType = commentTypes.find((t) => t.id === cTypeId);
          const typeText = `${selectedType?.name || ""} ${selectedType?.code || ""} ${
            typeof c.type_id === "string" ? c.type_id : ""
          }`.toLowerCase();
          return typeText.includes("defeat");
        });

        const targetStatusCode = hasUnresolvedDefeat ? "DEFEATED" : "BLOCKED";
        const matchedStatus = statuses.find(
          (s) =>
            (s.code && s.code.toUpperCase() === targetStatusCode) ||
            (s.name && s.name.toUpperCase().includes(targetStatusCode)),
        );

        nodeUpdatePayload = {
          status: targetStatusCode,
          status_code: targetStatusCode,
          is_defeated: hasUnresolvedDefeat,
          is_blocked: !hasUnresolvedDefeat,
          ...(matchedStatus?.id ? { status_id: matchedStatus.id } : {}),
        };
      }

      const updateRes = await updateSafetyCaseReportNode(node.id, nodeUpdatePayload);
      const updatedNode = { ...node, ...nodeUpdatePayload, ...(updateRes?.safetyCaseReportNode || {}) };
      onNodeUpdate?.(updatedNode);
    } catch (err) {
      console.error("Failed to toggle resolved state for comment:", err);
      setCommentsError("Failed to update comment resolution status.");
    } finally {
      setResolvingCommentId(null);
    }
  };

  return (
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
          {hasUnresolvedComments && (
            <Button
              variant="ghost"
              size="sm"
              className="h-6 w-6 p-0 text-muted-foreground hover:text-emerald-600 dark:hover:text-emerald-400"
              onClick={handleResolveAll}
              disabled={isLoadingComments || isResolvingAll || resolvingCommentId !== null}
              title="Resolve all comments"
            >
              {isResolvingAll ? (
                <RefreshCw className="size-3 animate-spin text-primary" />
              ) : (
                <CheckCheck className="size-3.5" />
              )}
            </Button>
          )}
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
          {onToggleExpand && (
            <Button
              variant="ghost"
              size="sm"
              className="h-6 w-6 p-0 text-muted-foreground hover:text-foreground"
              onClick={onToggleExpand}
              title={isCommentsExpanded ? "Switch to node details" : "Expand to full panel"}
            >
              {isCommentsExpanded ? <Minimize2 className="size-3" /> : <Maximize2 className="size-3" />}
            </Button>
          )}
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
            const author =comment.created_by_name;

            const rawDate = comment.created_time || comment.created_at || comment.updated_time;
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
                //formattedDate = rawDate;
              }
            }

            const commentText =
              comment.comment || (comment as any).content || "";
            const isResolved = Boolean(
              comment.is_resolved || (comment as any).resolved,
            );

            const commentTypeLabel =
              comment.type?.name ||
              comment.type?.code ||
              (typeof (comment as any).comment_type === "object"
                ? (comment as any).comment_type?.name || (comment as any).comment_type?.code
                : (comment as any).comment_type) ||
              commentTypes.find((t) => t.id === (comment.type_id ?? (comment as any).comment_type_id))?.name ||
              commentTypes.find((t) => t.id === (comment.type_id ?? (comment as any).comment_type_id))?.code;

            return (
              <div
                key={comment.id ?? index}
                className={`py-2.5 first:pt-0 last:pb-0 space-y-1.5 transition-opacity ${
                  isResolved ? "opacity-75 hover:opacity-100" : ""
                }`}
              >
                <div className="flex items-center justify-between gap-1 text-[11px]">
                  <span className="font-semibold text-foreground flex items-center gap-1.5 truncate">
                    {isResolved && (
                      <span className="px-1.5 py-0.2 rounded text-[9px] font-semibold bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300 flex items-center gap-0.5 shrink-0">
                        <CheckCircle2 className="size-2.5" />
                        Resolved
                      </span>
                    )}
                    <User className="size-3 text-muted-foreground shrink-0" />
                    <span className="truncate" title={comment.created_by_name || author}>{author}</span>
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
                <p className={`text-xs leading-relaxed whitespace-pre-wrap break-words ${
                  isResolved ? "text-muted-foreground/80" : "text-muted-foreground"
                }`}>
                  {commentText}
                </p>
                <div className="flex justify-end pt-0.5">
                  <Button
                    type="button"
                    variant={isResolved ? "ghost" : "outline"}
                    size="sm"
                    className={`h-5 px-1.5 text-[10px] gap-1 ${
                      isResolved
                        ? "text-muted-foreground hover:text-foreground"
                        : "text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 border-emerald-300"
                    }`}
                    onClick={() => handleToggleResolve(comment.id, isResolved)}
                    disabled={resolvingCommentId === comment.id || isResolvingAll}
                  >
                    {resolvingCommentId === comment.id ? (
                      <RefreshCw className="size-2.5 animate-spin" />
                    ) : isResolved ? (
                      "Reopen"
                    ) : (
                      <>
                        <Check className="size-2.5" />
                        Mark Resolved
                      </>
                    )}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}