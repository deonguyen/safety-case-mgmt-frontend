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
  MessageSquare,
  RefreshCw,
  User,
  Plus,
  Maximize2,
  Minimize2,
  AlertCircle,
} from "lucide-react";

interface SafetyCaseReportNodeCommentsSectionProps {
  node: SafetyCaseModel | SafetyCaseReportNodeModel;
  projectId?: number;
  isCommentsExpanded?: boolean;
  onToggleExpand?: () => void;
}

export function SafetyCaseReportNodeCommentsSection({
  node,
  projectId,
  isCommentsExpanded = false,
  onToggleExpand,
}: SafetyCaseReportNodeCommentsSectionProps) {
  const { userSetting, projectId: contextProjectId } = useUserSettingContext();
  const [comments, setComments] = useState<SafetyCaseReportNodeCommentModel[]>([]);
  const [commentTypes, setCommentTypes] = useState<CommentTypeModel[]>([]);
  const [selectedCommentTypeId, setSelectedCommentTypeId] = useState<number | undefined>();
  const [isLoadingComments, setIsLoadingComments] = useState<boolean>(false);
  const [commentsError, setCommentsError] = useState<string | null>(null);
  const [isAddingComment, setIsAddingComment] = useState<boolean>(false);
  const [newCommentText, setNewCommentText] = useState<string>("");
  const [isSubmittingComment, setIsSubmittingComment] = useState<boolean>(false);
  const [commentSubmitError, setCommentSubmitError] = useState<string | null>(null);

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
            const author =
              comment.author_name ||
              comment.created_by ||
              (comment.user
                ? [comment.user.first_name, comment.user.last_name].filter(Boolean).join(" ") ||
                  comment.user.email
                : undefined) ||
              comment.author_email ||
              "Reviewer";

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
                formattedDate = rawDate;
              }
            }

            const commentText =
              comment.comment || comment.statement || (comment as any).content || "";

            const commentTypeLabel =
              (typeof comment.comment_type === "object"
                ? comment.comment_type?.name || comment.comment_type?.code
                : comment.comment_type) ||
              commentTypes.find((t) => t.id === comment.comment_type_id)?.name ||
              commentTypes.find((t) => t.id === comment.comment_type_id)?.code;

            return (
              <div key={comment.id ?? index} className="py-2.5 first:pt-0 last:pb-0 space-y-1">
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
  );
}