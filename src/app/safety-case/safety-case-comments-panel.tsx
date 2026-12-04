"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/src/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/src/components/ui/select";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faComment, faTrash, faXmark } from "@fortawesome/free-solid-svg-icons";
import { SafetyCaseModel } from "@/src/types/safety-case-model";
import { SafetyCaseCommentModel } from "@/src/types/safety-case-comment-model";
import {
  createSafetyCaseComment,
  deleteSafetyCaseComment,
  getSafetyCaseComments,
} from "@/src/services/safety-case-comment-service";
import ServiceProxy from "@/src/services/service-proxy";

interface SafetyCaseCommentsPanelProps {
  node: SafetyCaseModel;
  onClose: () => void;
  onNodeStatusBlocked?: (nodeId: number, newStatus?: string) => void;
  autoFocus?: boolean;
}

export function SafetyCaseCommentsPanel({
  node,
  onClose,
  onNodeStatusBlocked,
  autoFocus = false,
}: SafetyCaseCommentsPanelProps) {
  const [comments, setComments] = useState<SafetyCaseCommentModel[]>([]);
  const [isLoadingComments, setIsLoadingComments] = useState(false);
  const [threadBlockReason, setThreadBlockReason] = useState<string>("Block");
  const [threadCommentText, setThreadCommentText] = useState("");
  const [isPostingComment, setIsPostingComment] = useState(false);
  const [threadError, setThreadError] = useState<string | null>(null);
  const commentInputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    let isMounted = true;
    async function loadNodeComments() {
      setIsLoadingComments(true);
      setThreadError(null);
      try {
        const res = await getSafetyCaseComments(undefined, 100, node.id);
        if (isMounted) {
          if (res.safetyCaseComments) {
            setComments(res.safetyCaseComments);
          } else if (res.error) {
            setThreadError(res.error);
          }
        }
      } catch (err) {
        console.error("Failed to load comments:", err);
        if (isMounted) setThreadError("Failed to load comments.");
      } finally {
        if (isMounted) setIsLoadingComments(false);
      }
    }

    loadNodeComments();
    if (autoFocus) {
      setTimeout(() => commentInputRef.current?.focus(), 50);
    }
    return () => {
      isMounted = false;
    };
  }, [node.id, autoFocus]);

  const handlePostThreadComment = async () => {
    if (!threadCommentText.trim()) return;
    setIsPostingComment(true);
    setThreadError(null);
    try {
      const res = await createSafetyCaseComment({
        safety_case_id: node.id,
        block_reason: threadBlockReason,
        comment: threadCommentText.trim(),
      });
      if (res.success && res.safetyCaseComment) {
        setComments((prev) => [...prev, res.safetyCaseComment!]);
        setThreadCommentText("");

        const newStatus = threadBlockReason === "Defeat" ? "DEFEATED" : "BLOCKED";

        try {
          if (
            "updateSafetyCase" in ServiceProxy &&
            typeof (ServiceProxy as any).updateSafetyCase === "function"
          ) {
            await (ServiceProxy as any).updateSafetyCase(node.id, {
              status: newStatus,
            });
          }
        } catch (err) {
          console.warn("Backend updateSafetyCase failed:", err);
        }

        onNodeStatusBlocked?.(node.id, newStatus);
      } else {
        setThreadError(res.error || "Failed to post comment.");
      }
    } catch (err) {
      console.error("Failed to post comment:", err);
      setThreadError("An unexpected error occurred while posting comment.");
    } finally {
      setIsPostingComment(false);
    }
  };

  const handleDeleteThreadComment = async (commentId: number) => {
    try {
      const res = await deleteSafetyCaseComment(commentId);
      if (res.success) {
        setComments((prev) => prev.filter((c) => c.id !== commentId));
      } else {
        alert(res.error || "Failed to delete comment.");
      }
    } catch (err) {
      console.error("Failed to delete comment:", err);
    }
  };

  return (
    <div className="w-[360px] md:w-[400px] h-full border-l bg-card flex flex-col z-20 shrink-0 shadow-lg">
      <div className="flex items-center justify-between px-4 py-2.5 border-b bg-muted/40 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <FontAwesomeIcon icon={faComment} className="h-3.5 w-3.5 text-amber-500 shrink-0" />
          <h3 className="font-semibold text-xs truncate">
            Comments - {node.code ? `${node.code}: ` : ""}
            {node.name || `Node #${node.id}`}
          </h3>
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
          onClick={onClose}
          title="Close comments"
        >
          <FontAwesomeIcon icon={faXmark} className="h-3.5 w-3.5" />
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-3 min-h-0 text-xs">
        {isLoadingComments ? (
          <div className="flex h-32 items-center justify-center">
            <p className="text-xs text-muted-foreground">Loading comments...</p>
          </div>
        ) : threadError ? (
          <div className="p-2 text-xs text-destructive bg-destructive/10 rounded">
            {threadError}
          </div>
        ) : comments.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-48 text-center text-muted-foreground gap-1.5">
            <FontAwesomeIcon icon={faComment} className="h-6 w-6 opacity-30" />
            <p>No comments yet for this node.</p>
            <p className="text-[11px] text-muted-foreground/80">Start the conversation below.</p>
          </div>
        ) : (
          comments.map((c) => (
            <div key={c.id} className="p-2.5 rounded-lg border bg-background/60 space-y-1.5">
              <div className="flex items-center justify-between gap-1 text-[11px] text-muted-foreground border-b border-border/50 pb-1">
                <div className="flex items-center gap-1.5 truncate">
                  <span className="font-medium text-foreground">
                    {c.user_name || (c.created_by ? `User #${c.created_by}` : "Commenter")}
                  </span>
                  {c.block_reason && (
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${
                        c.block_reason === "Blocker/Defect"
                          ? "bg-destructive/10 text-destructive border-destructive/30"
                          : c.block_reason === "Question"
                          ? "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/30"
                          : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
                      }`}
                    >
                      {c.block_reason}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <span>
                    {c.created_at
                      ? new Date(c.created_at).toLocaleString([], {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })
                      : ""}
                  </span>
                  <button
                    type="button"
                    className="text-muted-foreground hover:text-destructive p-0.5 transition-colors cursor-pointer"
                    title="Delete comment"
                    onClick={() => handleDeleteThreadComment(c.id)}
                  >
                    <FontAwesomeIcon icon={faTrash} className="h-2.5 w-2.5" />
                  </button>
                </div>
              </div>
              <p className="text-xs whitespace-pre-wrap break-words leading-relaxed text-foreground">
                {c.comment}
              </p>
            </div>
          ))
        )}
      </div>

      <div className="p-3 border-t bg-muted/20 shrink-0 space-y-2">
        <div className="space-y-1">
          <label className="text-[11px] font-semibold text-muted-foreground block">
            Block Reason
          </label>
          <Select
            value={threadBlockReason}
            onValueChange={(val) => setThreadBlockReason(val)}
            disabled={isPostingComment}
          >
            <SelectTrigger className="h-8 text-xs bg-background">
              <SelectValue placeholder="Select block reason" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Block">Block</SelectItem>
              <SelectItem value="Defeat">Defeat</SelectItem>
              <SelectItem value="Question">Question</SelectItem>
              <SelectItem value="Suggestion">Suggestion</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <textarea
          ref={commentInputRef}
          value={threadCommentText}
          onChange={(e) => setThreadCommentText(e.target.value)}
          placeholder="Write a comment..."
          rows={3}
          disabled={isPostingComment}
          className="flex w-full rounded-md border border-input bg-background p-2 text-xs ring-offset-background placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-50 resize-none"
        />
        <div className="flex items-center justify-end">
          <Button
            size="sm"
            className="h-7 text-xs px-3"
            onClick={handlePostThreadComment}
            disabled={!threadCommentText.trim() || isPostingComment}
          >
            {isPostingComment ? "Posting..." : "Post Comment"}
          </Button>
        </div>
      </div>
    </div>
  );
}