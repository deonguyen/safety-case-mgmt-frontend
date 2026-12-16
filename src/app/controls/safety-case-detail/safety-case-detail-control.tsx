"use client";

import { useEffect, useState } from "react";
import { SafetyCaseModel } from "@/src/types/safety-case-model";
import { SafetyCaseLevelModel } from "@/src/types/safety-case-level-model";
import { SafetyCaseStatusModel } from "@/src/types/safety-case-status-model";
import { GsnElementModel } from "@/src/types/gsn-element-model";
import { Button } from "@/src/components/ui/button";
import { Input } from "@/src/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/src/components/ui/select";
import {
  X,
  Edit2,
  Save,
  Trash2,
  ShieldAlert,
  Layers,
  FileText,
  Info,
  CheckCircle2,
} from "lucide-react";
import { SafetyCaseCommentControl } from "./safety-case-comment-control";

export interface SafetyCaseDetailControlProps {
  node: SafetyCaseModel;
  safetyCases?: SafetyCaseModel[];
  safetyCaseLevels?: SafetyCaseLevelModel[];
  safetyCaseStatuses?: SafetyCaseStatusModel[];
  gsnElements?: GsnElementModel[];
  projectId: number;
  readOnly: boolean;
  showComments: boolean;
  onClose?: () => void;
  onSave?: (updatedNode: SafetyCaseModel) => void | Promise<void>;
  onDelete?: (node: SafetyCaseModel) => void;
  onNodeUpdate?: (updatedNode: SafetyCaseModel) => void;
}

export function SafetyCaseDetailControl({
  node,
  safetyCases = [],
  safetyCaseLevels = [],
  safetyCaseStatuses = [],
  gsnElements = [],
  projectId,
  readOnly = false,
  showComments = true,
  onClose,
  onSave,
  onDelete,
  onNodeUpdate,
}: SafetyCaseDetailControlProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [code, setCode] = useState(node.code || "");
  const [name, setName] = useState(node.name || "");
  const [statement, setStatement] = useState(node.statement || "");
  const [levelId, setLevelId] = useState<number>(node.level_id);
  const [statusId, setStatusId] = useState<number>(node.status_id);
  const [typeId, setTypeId] = useState<number>(node.type_id);
  const [parentId, setParentId] = useState<number | null>(
    node.parent_id ? Number(node.parent_id) : null,
  );
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setCode(node.code || "");
    setName(node.name || "");
    setStatement(node.statement || "");
    setLevelId(node.level_id);
    setStatusId(node.status_id);
    setTypeId(node.type_id);
    setParentId(node.parent_id ? Number(node.parent_id) : null);
    setIsEditing(node.status_code === "UNDEVELOPED" ? true : false);
  }, [node]);

  const matchedLevel = safetyCaseLevels.find(
    (l) => l.id === node.level_id || String(l.id) === String(node.level_id),
  );
  const matchedStatus = safetyCaseStatuses.find(
    (s) => s.id === node.status_id || String(s.id) === String(node.status_id),
  );
  const matchedType = gsnElements.find(
    (e) => e.id === node.type_id || String(e.id) === String(node.type_id),
  );
  const parentNode = safetyCases.find(
    (sc) =>
      sc.id === node.parent_id || String(sc.id) === String(node.parent_id),
  );

  const isReadyForVerification = Boolean(
    (node as any).is_ready_for_verification ||
      (node as any).ready_for_verification ||
      node.status_code === "READY_FOR_VERIFICATION" ||
      (node as any).status === "READY_FOR_VERIFICATION" ||
      matchedStatus?.code?.toUpperCase() === "READY_FOR_VERIFICATION" ||
      (matchedStatus?.name &&
        matchedStatus.name.toUpperCase().includes("READY") &&
        matchedStatus.name.toUpperCase().includes("VERIF")),
  );

  const handleMarkReadyForVerification = async () => {
    if (readOnly || isSaving) return;
    setIsSaving(true);
    try {
      const readyStatus = safetyCaseStatuses.find((s) => {
        const code = (s.code || "").toUpperCase();
        const name = (s.name || "").toUpperCase();
        return (
          code === "READY_FOR_VERIFICATION" ||
          name === "READY_FOR_VERIFICATION" ||
          (code.includes("READY") && code.includes("VERIF")) ||
          (name.includes("READY") && name.includes("VERIF"))
        );
      });

      const updatedNode: SafetyCaseModel = {
        ...node,
        status: readyStatus?.code || "READY_FOR_VERIFICATION",
        status_code: readyStatus?.code || "READY_FOR_VERIFICATION",
        is_ready_for_verification: true,
        is_defeated: false,
        is_blocked: false,
        ...(readyStatus?.id ? { status_id: readyStatus.id } : {}),
      };

      if (readyStatus?.id) {
        setStatusId(readyStatus.id);
      }

      if (onSave) {
        await onSave(updatedNode);
      }
      if (onNodeUpdate) {
        onNodeUpdate(updatedNode);
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleSave = async () => {
    if (readOnly) return;
    setIsSaving(true);
    try {
      const updatedNode: SafetyCaseModel = {
        ...node,
        code: code.trim() || node.code,
        name,
        statement,
        level_id: levelId,
        status_id: statusId,
        type_id: typeId,
        parent_id: parentId,
      };

      if (onSave) {
        await onSave(updatedNode);
      }
      setIsEditing(false);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <aside
      className="w-80 md:w-96 border-l bg-card flex flex-col h-full shrink-0 shadow-sm z-10"
      aria-label="Safety Case Details"
    >
      <div className="flex items-center justify-between px-4 py-3 border-b bg-muted/20">
        <div className="flex items-center gap-2 truncate">
          <span className="font-mono text-xs font-bold text-primary bg-primary/10 px-2 py-0.5 rounded">
            {node.code || `SC-${node.id}`}
          </span>
          <h2 className="text-sm font-semibold truncate text-foreground">
            {isEditing ? "Edit Node Details" : node.name || "Node Details"}
          </h2>
        </div>
        <div className="flex items-center gap-1">
          {!readOnly && !isEditing && (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
              onClick={() => setIsEditing(true)}
              title="Edit node"
            >
              <Edit2 className="size-3.5" />
            </Button>
          )}
          {onDelete && !readOnly && (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 w-7 p-0 text-destructive/80 hover:text-destructive hover:bg-destructive/10"
              onClick={() => onDelete(node)}
              title="Delete node"
            >
              <Trash2 className="size-3.5" />
            </Button>
          )}
          {onClose && (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
              onClick={onClose}
              title="Close panel"
            >
              <X className="size-4" />
            </Button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
        {isEditing ? (
          <div className="space-y-3">
            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block mb-1">
                Identifier
              </label>
              <Input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="e.g. G1_1, Sn1_2"
                className="h-8 text-xs font-mono font-semibold"
              />
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block mb-1">
                Title / Name
              </label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Node Title"
                className="h-8 text-xs"
              />
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block mb-1">
                Statement / Description
              </label>
              <textarea
                value={statement}
                onChange={(e) => setStatement(e.target.value)}
                placeholder="Goal or evidence statement..."
                rows={4}
                className="flex w-full rounded-md border border-input bg-background p-2 text-xs ring-offset-background placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring leading-relaxed resize-none"
              />
            </div>

            {safetyCaseLevels.length > 0 && (
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block mb-1">
                  Pillar / Level
                </label>
                <Select
                  value={levelId.toString()}
                  onValueChange={(val) => setLevelId(Number(val))}
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Select Pillar" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Top Level (None)</SelectItem>
                    {safetyCaseLevels.map((lvl) => (
                      <SelectItem key={lvl.id} value={String(lvl.id)}>
                        {lvl.name || lvl.code || `Pillar ${lvl.id}`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {gsnElements.length > 0 && (
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block mb-1">
                  GSN Element Type
                </label>
                <Select
                  value={typeId.toString()}
                  onValueChange={(val) => setTypeId(Number(val))}
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Select Element Type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Default (Goal)</SelectItem>
                    {gsnElements.map((el) => (
                      <SelectItem key={el.id} value={String(el.id)}>
                        {el.type} {el.shape ? `(${el.shape})` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {safetyCaseStatuses.length > 0 && (
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block mb-1">
                  Status
                </label>
                <Select
                  value={statusId.toString()}
                  onValueChange={(val) => setStatusId(Number(val))}
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Select Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No Status</SelectItem>
                    {safetyCaseStatuses.map((st) => (
                      <SelectItem key={st.id} value={String(st.id)}>
                        {st.name || st.code}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {safetyCases.length > 0 && (
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block mb-1">
                  Parent Node
                </label>
                <Select
                  value={parentId?.toString()}
                  onValueChange={(val) => setParentId(Number(val))}
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue placeholder="Select Parent Node" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Root (No Parent)</SelectItem>
                    {safetyCases
                      .filter((sc) => sc.id !== node.id)
                      .map((sc) => (
                        <SelectItem key={sc.id} value={String(sc.id)}>
                          {sc.code ? `${sc.code}: ` : ""}
                          {sc.name || `SC-${sc.id}`}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t">
              
              <Button
                variant="outline"
                size="sm"
                className="h-7 text-xs"
                onClick={() => setIsEditing(false)}
                disabled={isSaving}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                className="h-7 text-xs gap-1"
                onClick={handleSave}
                disabled={isSaving}
              >
                <Save className="size-3.5" />
                {isSaving ? "Saving..." : "Save"}
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-3.5">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block mb-0.5">
                Title
              </span>
              <p className="font-semibold text-sm text-foreground">
                {node.name || "Untitled Safety Case"}
              </p>
            </div>

            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block mb-0.5">
                Statement
              </span>
              <p className="text-muted-foreground whitespace-pre-wrap leading-relaxed bg-muted/20 p-2.5 rounded-md border">
                {node.statement || "No statement provided."}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1 border-t">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block mb-0.5">
                  Pillar
                </span>
                <span className="inline-flex items-center gap-1 font-medium text-foreground">
                  <Layers className="size-3 text-muted-foreground" />
                  {matchedLevel?.name || matchedLevel?.code || "Top Level"}
                </span>
              </div>

              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block mb-0.5">
                  Status
                </span>
                <span className="inline-flex items-center gap-1 font-medium text-foreground">
                  <ShieldAlert className="size-3 text-muted-foreground" />
                  {matchedStatus?.name ||
                    matchedStatus?.code ||
                    (node as any).status ||
                    "Draft"}
                </span>
              </div>

              {matchedType && (
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block mb-0.5">
                    Type
                  </span>
                  <span className="font-medium text-foreground">
                    {matchedType.type}
                  </span>
                </div>
              )}

              {parentNode && (
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block mb-0.5">
                    Parent
                  </span>
                  <span
                    className="font-medium text-foreground truncate block"
                    title={parentNode.name || parentNode.code}
                  >
                    {parentNode.code ||
                      parentNode.name ||
                      `Node #${parentNode.id}`}
                  </span>
                </div>
              )}
            </div>

            {!readOnly && (
              <div className="pt-2 border-t">
                <Button
                  size="sm"
                  variant={isReadyForVerification ? "secondary" : "outline"}
                  className={`w-full h-8 text-xs gap-1.5 font-medium ${
                    isReadyForVerification
                      ? "text-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 dark:text-emerald-300 border-emerald-300"
                      : "border-primary/40 text-primary hover:bg-primary/10"
                  }`}
                  onClick={handleMarkReadyForVerification}
                  disabled={isSaving || isReadyForVerification}
                  title={
                    isReadyForVerification
                      ? "Node is already marked as ready for verification"
                      : "Mark node as ready for verification"
                  }
                >
                  <CheckCircle2 className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>
                    {isSaving
                      ? "Updating Status..."
                      : isReadyForVerification
                        ? "Ready for Verification"
                        : "Mark Ready for Verification"}
                  </span>
                </Button>
              </div>
            )}
          </div>
        )}

        {showComments && (
          <SafetyCaseCommentControl
            node={node}
            projectId={projectId}
            readOnly={readOnly}
            onNodeUpdate={onNodeUpdate}
          />
        )}
      </div>
    </aside>
  );
}
