"use client";

import { useEffect, useState } from "react";
import { Button } from "@/src/components/ui/button";
import { Input } from "@/src/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/src/components/ui/select";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCircleInfo, faComment, faXmark } from "@fortawesome/free-solid-svg-icons";
import { SafetyCaseModel } from "@/src/types/safety-case-model";
import { SafetyCaseCommentModel } from "@/src/types/safety-case-comment-model";
import { getSafetyCaseComments } from "@/src/services/safety-case-comment-service";
import { SafetyCaseLevelModel } from "@/src/types/safety-case-level-model";
import { getSafetyCaseStatuses } from "@/src/services/safety-case-status-service";
import { SafetyCaseStatusModel } from "@/src/types/safety-case-status-model";
import ServiceProxy from "@/src/services/service-proxy";

interface SafetyCaseDetailsPanelProps {
  node: SafetyCaseModel;
  safetyCases: SafetyCaseModel[];
  levels: SafetyCaseLevelModel[];
  onClose: () => void;
  onSave: (updatedNode: SafetyCaseModel) => void;
}

function getStatusColorClass(statusCodeOrName?: string | null): string {
  const upper = (statusCodeOrName || "").toUpperCase();
  if (upper.includes("BLOCK")) return "bg-amber-500";
  if (upper.includes("DEFEAT")) return "bg-red-500";
  if (upper.includes("UNDEVELOP")) return "bg-slate-400";
  if (upper.includes("VERIF") || upper.includes("APPROV")) return "bg-emerald-500";
  if (upper.includes("PROGRESS")) return "bg-blue-500";
  return "bg-slate-400";
}

export function SafetyCaseDetailsPanel({
  node,
  safetyCases,
  levels,
  onClose,
  onSave,
}: SafetyCaseDetailsPanelProps) {
  const [detailCode, setDetailCode] = useState("");
  const [detailName, setDetailName] = useState("");
  const [detailDescription, setDetailDescription] = useState("");
  const [detailStatus, setDetailStatus] = useState("IN PROGRESS");
  const [detailStatusId, setDetailStatusId] = useState<number | null>(node.status_id ?? null);
  const [statuses, setStatuses] = useState<SafetyCaseStatusModel[]>([]);
  const [detailLevelId, setDetailLevelId] = useState<string>("none");
  const [detailParentId, setDetailParentId] = useState<string>("none");
  const [isSavingDetail, setIsSavingDetail] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [comments, setComments] = useState<SafetyCaseCommentModel[]>([]);
  const [isLoadingComments, setIsLoadingComments] = useState(false);
  const [commentsError, setCommentsError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    getSafetyCaseStatuses()
      .then((res) => {
        if (isMounted && res.safetyCaseStatuses) {
          setStatuses(res.safetyCaseStatuses);
        }
      })
      .catch((err) => {
        console.error("Failed to load safety case statuses:", err);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    setDetailCode(node.code || "");
    setDetailName(node.name || "");
    setDetailDescription(node.statement || "");

    const currentStatusStr = (node as any).status || node.status_code || "";
    const matched =
      statuses.find((s) => s.id === node.status_id) ||
      statuses.find(
        (s) =>
          (s.code && s.code.toUpperCase() === currentStatusStr.toUpperCase()) ||
          (s.name && s.name.toUpperCase() === currentStatusStr.toUpperCase()),
      );

    setDetailStatusId(matched ? matched.id : node.status_id ?? null);
    setDetailStatus(matched ? matched.name || matched.code || currentStatusStr : currentStatusStr || "IN PROGRESS");
    setDetailLevelId(
      node.level_id !== null && node.level_id !== undefined
        ? String(node.level_id)
        : "none",
    );
    setDetailParentId(
      node.parent_id !== null && node.parent_id !== undefined
        ? String(node.parent_id)
        : "none",
    );
    setDetailError(null);
  }, [node, statuses]);

  useEffect(() => {
    let isMounted = true;
    async function loadComments() {
      setIsLoadingComments(true);
      setCommentsError(null);
      try {
        const res = await getSafetyCaseComments(undefined, 100, node.id);
        if (isMounted) {
          if (res.safetyCaseComments) {
            setComments(res.safetyCaseComments);
          } else if (res.error) {
            setCommentsError(res.error);
          }
        }
      } catch (err) {
        console.error("Failed to load comments:", err);
        if (isMounted) setCommentsError("Failed to load comments.");
      } finally {
        if (isMounted) setIsLoadingComments(false);
      }
    }
    loadComments();
    return () => {
      isMounted = false;
    };
  }, [node.id]);

  const isTopGoal = (node.code || "").trim().toUpperCase() === "G0";

  const handleSave = async () => {
    const trimmedTitle = detailName.trim();
    if (!trimmedTitle) {
      setDetailError("Title is required.");
      return;
    }

    setIsSavingDetail(true);
    setDetailError(null);

    const updatedNode: SafetyCaseModel = {
      ...node,
      code: detailCode.trim() || node.code,
      name: trimmedTitle,
      statement: detailDescription.trim(),
      status: detailStatus,
      status_id: (detailStatusId !== null ? detailStatusId : node.status_id) as number,
      status_code: detailStatus,
      level_id:
        detailLevelId && detailLevelId !== "none" ? Number(detailLevelId) : null,
      parent_id:
        detailParentId && detailParentId !== "none"
          ? Number(detailParentId)
          : null,
    };

    try {
      if (
        "updateSafetyCase" in ServiceProxy &&
        typeof (ServiceProxy as any).updateSafetyCase === "function"
      ) {
        const response = await (ServiceProxy as any).updateSafetyCase(
          node.id,
          updatedNode,
        );
        if (response?.error) {
          setDetailError(response.error);
          setIsSavingDetail(false);
          return;
        }
      }
    } catch (err) {
      console.warn("Backend updateSafetyCase not available or failed:", err);
    }

    onSave(updatedNode);
    setIsSavingDetail(false);
  };

  const handleSubmitForReview = async () => {
    const trimmedTitle = detailName.trim();
    if (!trimmedTitle) {
      setDetailError("Title is required.");
      return;
    }

    setIsSavingDetail(true);
    setDetailError(null);

    const readyStatus = statuses.find((s) => {
      const code = (s.code || "").toUpperCase();
      const name = (s.name || "").toUpperCase();
      return (
        code === "READY_FOR_VERIFICATION" ||
        name === "READY_FOR_VERIFICATION" ||
        code.includes("READY") ||
        name.includes("READY")
      );
    });
    const resolvedStatusName = readyStatus?.name || readyStatus?.code || "READY_FOR_VERIFICATION";

    const updatedNode: SafetyCaseModel = {
      ...node,
      code: detailCode.trim() || node.code,
      name: trimmedTitle,
      statement: detailDescription.trim(),
      status: resolvedStatusName,
      status_id: (readyStatus ? readyStatus.id : node.status_id) as number,
      status_code: readyStatus?.code || resolvedStatusName,
      level_id:
        detailLevelId && detailLevelId !== "none" ? Number(detailLevelId) : null,
      parent_id:
        detailParentId && detailParentId !== "none"
          ? Number(detailParentId)
          : null,
    };

    try {
      if (
        "updateSafetyCase" in ServiceProxy &&
        typeof (ServiceProxy as any).updateSafetyCase === "function"
      ) {
        const response = await (ServiceProxy as any).updateSafetyCase(
          node.id,
          updatedNode,
        );
        if (response?.error) {
          setDetailError(response.error);
          setIsSavingDetail(false);
          return;
        }
      }
    } catch (err) {
      console.warn("Backend updateSafetyCase not available or failed:", err);
    }

    if (readyStatus) {
      setDetailStatusId(readyStatus.id);
    }
    setDetailStatus(resolvedStatusName);
    onSave(updatedNode);
    setIsSavingDetail(false);
  };

  return (
    <div className="w-[360px] md:w-[400px] h-full border-l bg-card flex flex-col z-20 shrink-0 shadow-lg">
      <div className="flex items-center justify-between px-4 py-2.5 border-b bg-muted/40 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <FontAwesomeIcon icon={faCircleInfo} className="h-3.5 w-3.5 text-sky-500 shrink-0" />
          <h3 className="font-semibold text-xs truncate">
            Node Details - {node.code ? `${node.code}: ` : ""}
            {node.name || `Node #${node.id}`}
          </h3>
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
          onClick={onClose}
          title="Close panel"
        >
          <FontAwesomeIcon icon={faXmark} className="h-3.5 w-3.5" />
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-0 text-xs">
        {detailError && (
          <div className="p-2 text-xs text-destructive bg-destructive/10 rounded">
            {detailError}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">
              Identifier
            </label>
            <Input
              value={detailCode}
              onChange={(e) => setDetailCode(e.target.value)}
              placeholder="e.g. G1_1"
              className="h-[34px] text-xs font-mono font-semibold"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">
              Status
            </label>
            <Select
              value={detailStatusId !== null && detailStatusId !== undefined ? String(detailStatusId) : ""}
              onValueChange={(val) => {
                const selectedId = Number(val);
                setDetailStatusId(selectedId);
                const matched = statuses.find((s) => s.id === selectedId);
                if (matched) {
                  setDetailStatus(matched.name || matched.code || "");
                }
              }}
            >
              <SelectTrigger className="h-[34px] text-xs bg-muted/30 border">
                <SelectValue placeholder="Select Status" />
              </SelectTrigger>
              <SelectContent>
                {statuses.map((status) => (
                  <SelectItem key={status.id} value={String(status.id)}>
                    <span className="flex items-center gap-1.5">
                      <span className={`w-2 h-2 rounded-full inline-block ${getStatusColorClass(status.code || status.name)}`} />
                      {status.name || status.code}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">
            Title
          </label>
          <Input
            value={detailName}
            onChange={(e) => setDetailName(e.target.value)}
            placeholder="Safety Case Title"
            className="text-xs"
          />
        </div>

        <div className="space-y-1">
          <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">
            Statement / Description
          </label>
          <textarea
            value={detailDescription}
            onChange={(e) => setDetailDescription(e.target.value)}
            placeholder="Statement or description"
            rows={4}
            className="flex w-full rounded-md border border-input bg-background p-2.5 text-xs ring-offset-background placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 leading-relaxed resize-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">
              Level (Pillar)
            </label>
            <Select value={detailLevelId} onValueChange={setDetailLevelId}>
              <SelectTrigger className="h-[34px] text-xs bg-background border">
                <SelectValue placeholder="Select Level" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">None (Top)</SelectItem>
                {levels.map((lvl) => (
                  <SelectItem key={lvl.id} value={String(lvl.id)}>
                    {lvl.code} - {lvl.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">
              Parent Node
            </label>
            <Select
              value={detailParentId}
              onValueChange={setDetailParentId}
              disabled={isTopGoal}
            >
              <SelectTrigger className="h-[34px] text-xs bg-background border">
                <SelectValue placeholder="Select Parent" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">None (Root)</SelectItem>
                {safetyCases
                  .filter((sc) => sc.id !== node.id)
                  .map((sc) => (
                    <SelectItem key={sc.id} value={String(sc.id)}>
                      {sc.code ? `${sc.code}: ${sc.name}` : sc.name}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Comments Section */}
        <div className="pt-2 border-t space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
              <FontAwesomeIcon icon={faComment} className="h-3 w-3 text-amber-500" />
              Comments ({comments.length})
            </label>
          </div>

          {isLoadingComments ? (
            <p className="text-[11px] text-muted-foreground py-2 text-center">Loading comments...</p>
          ) : commentsError ? (
            <p className="text-[11px] text-destructive py-1">{commentsError}</p>
          ) : comments.length === 0 ? (
            <p className="text-[11px] text-muted-foreground italic py-1">No comments for this node.</p>
          ) : (
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {comments.map((c) => (
                <div key={c.id} className="p-2 rounded border bg-muted/30 space-y-1 text-xs">
                  <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                    <span className="font-semibold text-foreground">
                      {c.user_name || (c.created_by ? `User #${c.created_by}` : "Commenter")}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {c.block_reason && (
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-medium border bg-background">
                          {c.block_reason}
                        </span>
                      )}
                      {c.created_at && (
                        <span>
                          {new Date(c.created_at).toLocaleString([], {
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="text-[11px] whitespace-pre-wrap break-words text-foreground">
                    {c.comment}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 p-3 border-t bg-muted/20 shrink-0">
        <Button
          variant="secondary"
          size="sm"
          onClick={handleSubmitForReview}
          disabled={isSavingDetail || detailStatus === "READY_FOR_VERIFICATION"}
          title="Submit this node for verification review"
        >
          Submit for Review
        </Button>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={onClose}
            disabled={isSavingDetail}
          >
            Cancel
          </Button>
          <Button
            size="sm"
            onClick={handleSave}
            disabled={isSavingDetail}
          >
            {isSavingDetail ? "Saving..." : "Save"}
          </Button>
        </div>
      </div>
    </div>
  );
}