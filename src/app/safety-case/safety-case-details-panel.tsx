"use client";

import { useEffect, useMemo, useState } from "react";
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
import {
  faCircleInfo,
  faXmark,
} from "@fortawesome/free-solid-svg-icons";
import { SafetyCaseModel } from "@/src/types/safety-case-model";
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
  if (upper.includes("VERIF") || upper.includes("APPROV"))
    return "bg-emerald-500";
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
  const [detailStatusId, setDetailStatusId] = useState<number>(node.status_id);
  const [statuses, setStatuses] = useState<SafetyCaseStatusModel[]>([]);
  const [detailLevelId, setDetailLevelId] = useState<number>(node.level_id);
  const [detailParentId, setDetailParentId] = useState<number | null>(
    node.parent_id ?? null,
  );
  const [isSavingDetail, setIsSavingDetail] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const readyForVerificationStatus = statuses.find((s) => {
    const code = (s.code || "").toUpperCase();
    const name = (s.name || "").toUpperCase();
    return (
      code === "READY_FOR_VERIFICATION" ||
      name === "READY_FOR_VERIFICATION" ||
      name === "READY FOR VERIFICATION" ||
      code.includes("READY") ||
      name.includes("READY")
    );
  });

  const isReadOnlyStatus = useMemo(() => {
    const matched = statuses.find((s) => s.id === node.status_id);
    const code = (matched?.code || node.status_code || "").toUpperCase();
    const name = (matched?.name || (node as any).status_name || "").toUpperCase();
    const rawStatus = (
      typeof (node as any).status === "string"
        ? (node as any).status
        : (node as any).status?.code || (node as any).status?.name || ""
    ).toUpperCase();

    const isReady =
      code === "READY_FOR_VERIFICATION" ||
      name === "READY_FOR_VERIFICATION" ||
      name === "READY FOR VERIFICATION" ||
      (code.includes("READY") && code.includes("VERIF")) ||
      (name.includes("READY") && name.includes("VERIF")) ||
      Boolean((node as any).is_ready_for_verification) ||
      Boolean((node as any).ready_for_verification) ||
      rawStatus.includes("READY");

    const isVerified =
      code === "VERIFIED" ||
      name === "VERIFIED" ||
      ((code.includes("VERIF") || name.includes("VERIF")) &&
        !code.includes("READY") &&
        !name.includes("READY")) ||
      Boolean((node as any).is_verified) ||
      Boolean((node as any).verified) ||
      rawStatus === "VERIFIED";

    return isReady || isVerified;
  }, [node, statuses]);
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
    setDetailStatusId(node.status_id);
    setDetailLevelId(node.level_id);
    setDetailParentId(node.parent_id ?? null);
    setDetailError(null);
  }, [node, statuses]);

  const isTopGoal = (node.code || "").trim().toUpperCase() === "G0";

  const handleSave = async () => {
    if (isReadOnlyStatus) return;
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
      status_id: detailStatusId,
      level_id: detailLevelId,
      parent_id: detailParentId,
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

  const handleReadyForVerification = async () => {
    if (isReadOnlyStatus) return;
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
        name === "READY FOR VERIFICATION" ||
        code.includes("READY") ||
        name.includes("READY")
      );
    });
    const updatedNode: SafetyCaseModel = {
      ...node,
      code: detailCode.trim() || node.code,
      name: trimmedTitle,
      statement: detailDescription.trim(),
      status_id: (readyStatus ? readyStatus.id : node.status_id) as number,
      level_id: detailLevelId,
      parent_id: detailParentId,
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
    onSave(updatedNode);
    setIsSavingDetail(false);
  };

  return (
    <div className="w-[360px] md:w-[400px] h-full border-l bg-card flex flex-col z-20 shrink-0 shadow-lg">
      <div className="flex items-center justify-between px-4 py-2.5 border-b bg-muted/40 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <FontAwesomeIcon
            icon={faCircleInfo}
            className="h-3.5 w-3.5 text-sky-500 shrink-0"
          />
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
        {isReadOnlyStatus && (
          <div className="p-2 text-xs font-medium text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded">
            This node is in a verification or verified state and cannot be edited.
          </div>
        )}

        <div className="space-y-1">
          <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">
            Identifier
          </label>
          <Input
            value={detailCode}
            onChange={(e) => setDetailCode(e.target.value)}
            disabled={isReadOnlyStatus || isSavingDetail}
            placeholder="e.g. G1_1"
            className="h-[34px] text-xs font-mono font-semibold"
          />
        </div>

        <div className="space-y-1">
          <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">
            Status
          </label>
          <Select
            value={detailStatusId?.toString()}
            disabled={isReadOnlyStatus || isSavingDetail}
            onValueChange={(val) => setDetailStatusId(Number(val))}
          >
            <SelectTrigger className="h-[34px] text-xs bg-muted/30 border">
              <SelectValue placeholder="Select Status" />
            </SelectTrigger>
            <SelectContent>
              {statuses.map((status) => (
                <SelectItem key={status.id} value={String(status.id)}>
                  <span className="flex items-center gap-1.5">
                    <span
                      className={`w-2 h-2 rounded-full inline-block ${getStatusColorClass(status.code || status.name)}`}
                    />
                    {status.name || status.code}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">
            Title
          </label>
          <Input
            value={detailName}
            onChange={(e) => setDetailName(e.target.value)}
            disabled={isReadOnlyStatus || isSavingDetail}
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
            disabled={isReadOnlyStatus || isSavingDetail}
            className="flex w-full rounded-md border border-input bg-background p-2.5 text-xs ring-offset-background placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 leading-relaxed resize-none disabled:cursor-not-allowed disabled:opacity-50"
          />
        </div>

        <div className="space-y-1">
          <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">
            Level (Pillar)
          </label>
          <Select
            value={detailLevelId?.toString()}
            onValueChange={(val) => setDetailLevelId(Number(val))}
            disabled={isReadOnlyStatus || isSavingDetail}
          >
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
            value={detailParentId?.toString() || "none"}
            onValueChange={(val) => setDetailParentId(Number(val))}
            disabled={isTopGoal || isReadOnlyStatus || isSavingDetail}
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

      <div className="flex items-center justify-between gap-2 p-3 border-t bg-muted/20 shrink-0">
        <Button
          variant="secondary"
          size="sm"
          onClick={handleReadyForVerification}
          disabled={
            isReadOnlyStatus ||
            detailStatusId === readyForVerificationStatus?.id ||
            isSavingDetail
          }
          title="Submit this node for verification review"
        >
          Ready for Verification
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
            disabled={isReadOnlyStatus || isSavingDetail}
          >
            {isSavingDetail ? "Saving..." : "Save"}
          </Button>
        </div>
      </div>
    </div>
  );
}
