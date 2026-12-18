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
  faXmark,
  faTrash,
  faPen,
  faPlus,
  faLink,
  faExternalLinkAlt,
  faSpinner,
} from "@fortawesome/free-solid-svg-icons";
import { SafetyCaseModel } from "@/src/types/safety-case-model";
import { SafetyCaseLevelModel } from "@/src/types/safety-case-level-model";
import { SafetyCaseStatusModel } from "@/src/types/safety-case-status-model";
import { GsnElementModel } from "@/src/types/gsn-element-model";
import { SafetyCaseAttachmentModel } from "@/src/types/safety-case-attachment-model";
import { getSafetyCaseLevels } from "@/src/services/safety-case-service";
import { getSafetyCaseStatuses } from "@/src/services/safety-case-status-service";
import { getGsnElements } from "@/src/services/gsn-service";
import {
  getSafetyCaseAttachments,
  createSafetyCaseAttachment,
  deleteSafetyCaseAttachment,
} from "@/src/services/safety-case-attachment-service";

export interface SafetyCaseDetailsPanelProps {
  node: SafetyCaseModel;
  safetyCases: SafetyCaseModel[];
  safetyCaseLevels: SafetyCaseLevelModel[];
  safetyCaseStatuses: SafetyCaseStatusModel[];
  gsnElements: GsnElementModel[];
  projectId: number;
  showComments: boolean;
  initialEditMode?: boolean;
  onClose: () => void;
  onDelete?: (node: SafetyCaseModel) => void;
  onSave?: (updatedNode: SafetyCaseModel) => Promise<void> | void;
}

export function SafetyCaseDetailsPanel({
  node,
  safetyCases = [],
  safetyCaseLevels = [],
  safetyCaseStatuses = [],
  gsnElements = [],
  projectId,
  showComments = false,
  onClose,
  onDelete,
  onSave,
}: SafetyCaseDetailsPanelProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Form fields
  const [code, setCode] = useState(node.code || "");
  const [name, setName] = useState(node.name || "");
  const [statement, setStatement] = useState(node.statement || "");
  const [typeId, setTypeId] = useState<number>(node.type_id);
  const [levelId, setLevelId] = useState<number>(node.level_id);
  const [statusId, setStatusId] = useState<number>(node.status_id);
  const [parentId, setParentId] = useState<number | null>(
    node.parent_id !== null && node.parent_id !== undefined
      ? Number(node.parent_id)
      : null,
  );
  const [attachments, setAttachments] = useState<SafetyCaseAttachmentModel[]>([]);
  const [newAttachmentLink, setNewAttachmentLink] = useState("");
  const [isSubmittingAttachment, setIsSubmittingAttachment] = useState(false);
  const [isLoadingAttachments, setIsLoadingAttachments] = useState(false);

  // Fallback options state
  const [internalLevels, setInternalLevels] = useState<SafetyCaseLevelModel[]>(safetyCaseLevels);
  const [internalElements, setInternalElements] = useState<GsnElementModel[]>(gsnElements);
  const [internalStatuses, setInternalStatuses] = useState<SafetyCaseStatusModel[]>(safetyCaseStatuses);

  // Sync fields whenever the selected node changes
  useEffect(() => {
    setCode(node.code || "");
    setName(node.name || "");
    setStatement(node.statement || "");
    setTypeId(node.type_id);
    setLevelId(node.level_id);
    setStatusId(node.status_id);
    setParentId(node.parent_id !== null ? Number(node.parent_id) : null,);
    setFormError("");
    setSuccessMsg("");
  }, [node]);

  useEffect(() => {
    if (!node?.id || !projectId) {
      setAttachments([]);
      setNewAttachmentLink("");
      setIsLoadingAttachments(false);
      return;
    }

    // Pre-populate if node already carries attached documents
    const existingAttachments =
      (node as any).attachments ||
      (node as any).support_documents ||
      (node as any).safetyCaseAttachments ||
      (node as any).safety_case_attachments;

    if (Array.isArray(existingAttachments) && existingAttachments.length > 0) {
      setAttachments(existingAttachments);
    } else {
      setAttachments([]);
    }

    let isMounted = true;
    setIsLoadingAttachments(true);

    getSafetyCaseAttachments(node.id, projectId)
      .then((res: any) => {
        if (!isMounted) return;
        const fetched =
          res?.safetyCaseAttachments ||
          res?.attachments ||
          res?.safety_case_attachments ||
          (Array.isArray(res) ? res : null) ||
          res?.results;
        if (fetched && Array.isArray(fetched)) {
          setAttachments(fetched);
        }
      })
      .catch((err) => console.error("Failed to load attachments:", err))
      .finally(() => {
        if (isMounted) setIsLoadingAttachments(false);
      });

    return () => {
      isMounted = false;
    };
  }, [node?.id, projectId]);

  // Fetch lookup data if not provided via props
  useEffect(() => {
    if (safetyCaseLevels.length > 0) {
      setInternalLevels(safetyCaseLevels);
    } else {
      getSafetyCaseLevels()
        .then((res) => {
          if (res.safetyCaseLevels) setInternalLevels(res.safetyCaseLevels);
        })
        .catch((err) => console.error("Failed to load levels:", err));
    }
  }, [safetyCaseLevels]);

  useEffect(() => {
    if (gsnElements.length > 0) {
      setInternalElements(gsnElements);
    } else {
      getGsnElements()
        .then((res) => {
          if (res.gsnElements) setInternalElements(res.gsnElements);
        })
        .catch((err) => console.error("Failed to load elements:", err));
    }
  }, [gsnElements]);

  useEffect(() => {
    if (safetyCaseStatuses.length > 0) {
      setInternalStatuses(safetyCaseStatuses);
    } else {
      getSafetyCaseStatuses()
        .then((res) => {
          if (res.safetyCaseStatuses) setInternalStatuses(res.safetyCaseStatuses);
        })
        .catch((err) => console.error("Failed to load statuses:", err));
    }
  }, [safetyCaseStatuses]);

  const isTopGoal = (node.code || "").trim().toUpperCase() === "G0";

  // Exclude current node from selectable parents to prevent cyclic relationships
  const availableParentCases = useMemo(() => {
    return safetyCases.filter((sc) => sc.id !== node.id);
  }, [safetyCases, node.id]);

  const resetFormValues = () => {
    setCode(node.code || "");
    setName(node.name || "");
    setStatement(node.statement || "");
    setTypeId(node.type_id);
    setLevelId(node.level_id);
    setStatusId(node.status_id);
    setParentId(node.parent_id !== null ? Number(node.parent_id) : null,);
    setNewAttachmentLink("");
    setFormError("");
  };

  const handleAddAttachment = async () => {
    const trimmed = newAttachmentLink.trim();
    if (!trimmed || !node?.id || isSubmittingAttachment) return;

    setIsSubmittingAttachment(true);
    try {
      const res = await createSafetyCaseAttachment({
        project_id: projectId,
        safety_case_id: node.id,
        link: trimmed,
      });
      const newAttachment =
        res?.safetyCaseAttachment ||
        (res as any)?.attachment ||
        (res as any)?.data;
      if ((res?.success || newAttachment) && newAttachment) {
        setAttachments((prev) => [...prev, newAttachment]);
        setNewAttachmentLink("");
      }
    } catch (err) {
      console.error("Failed to add attachment:", err);
    } finally {
      setIsSubmittingAttachment(false);
    }
  };

  const handleDeleteAttachment = async (attachmentId: number) => {
    try {
      await deleteSafetyCaseAttachment(attachmentId);
      setAttachments((prev) => prev.filter((a) => a.id !== attachmentId));
    } catch (err) {
      console.error("Failed to delete attachment:", err);
    }
  };

  const handleSave = async () => {
    const trimmedCode = code.trim();
    const trimmedName = name.trim();
    const trimmedStatement = statement.trim();

    if (!trimmedCode) {
      setFormError("Safety Case Identifier (ID) is required.");
      return;
    }
    if (!trimmedName) {
      setFormError("Title is required.");
      return;
    }
    if (!trimmedStatement) {
      setFormError("Statement is required.");
      return;
    }

    const duplicate = safetyCases.find(
      (sc) =>
        sc.id !== node.id &&
        sc.code &&
        sc.code.trim().toLowerCase() === trimmedCode.toLowerCase(),
    );
    if (duplicate) {
      setFormError(`An item with ID '${trimmedCode}' already exists.`);
      return;
    }

    setIsSubmitting(true);
    setFormError("");
    setSuccessMsg("");

    const updatedNode: SafetyCaseModel = {
      ...node,
      code: trimmedCode,
      name: trimmedName,
      statement: trimmedStatement,
      type_id: typeId,
      level_id: levelId,
      status_id: statusId,
      parent_id:
        parentId !== undefined && parentId !== null ? Number(parentId) : null,
      project_id: projectId ?? node.project_id,
    };

    try {
      if (onSave) {
        await onSave(updatedNode);
      }
      setSuccessMsg("Changes saved successfully!");
      setTimeout(() => setSuccessMsg(""), 3000);
    } catch (err) {
      console.error("Failed to save safety case:", err);
      setFormError("An unexpected error occurred while saving.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-[360px] md:w-[400px] h-full border-l bg-card flex flex-col z-20 shrink-0 shadow-lg">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2.5 border-b bg-muted/40 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <FontAwesomeIcon
            icon={faPen}
            className="h-3.5 w-3.5 text-primary shrink-0"
          />
          <h3 className="font-semibold text-xs truncate">
            {node.code
              ? `${node.code}: ${node.name || "Safety Case"}`
              : node.name || "Safety Case"}
          </h3>
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              resetFormValues();
              onClose();
            }}
            title="Close panel"
          >
            <FontAwesomeIcon icon={faXmark} className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {/* Edit Form with Disable/Enable controls */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-0 text-xs">
        {formError && (
          <div className="p-2 text-xs font-semibold text-destructive bg-destructive/10 rounded">
            {formError}
          </div>
        )}
        {successMsg && (
          <div className="p-2 text-xs font-semibold text-emerald-800 bg-emerald-100 border border-emerald-300 rounded dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800">
            {successMsg}
          </div>
        )}

        <div>
          <label className="font-semibold block mb-1">Safety Case Type</label>
          <Select
            disabled={isSubmitting}
            value={typeId !== undefined && typeId !== null ? String(typeId) : undefined}
            onValueChange={(val) => {
              setTypeId(Number(val));
              if (formError) setFormError("");
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select Safety Case Type" />
            </SelectTrigger>
            <SelectContent>
              {internalElements.map((el) => (
                <SelectItem key={el.id} value={String(el.id)}>
                  {el.type
                    ? el.type.charAt(0).toUpperCase() + el.type.slice(1)
                    : `Type ${el.id}`}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <label className="font-semibold block mb-1">Status</label>
          <Select
            disabled={isSubmitting}
            value={statusId.toString()}
            onValueChange={(val) => {
              setStatusId(Number(val));
              if (formError) setFormError("");
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select Status" />
            </SelectTrigger>
            <SelectContent>
              {internalStatuses.map((s) => (
                <SelectItem key={s.id} value={String(s.id)}>
                  {s.name || s.code}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <label className="font-semibold block mb-1">
            Safety Case Level (Pillar) <span className="text-destructive">*</span>
          </label>
          <Select
            disabled={isSubmitting}
            value={levelId !== undefined && levelId !== null ? String(levelId) : undefined}
            onValueChange={(val) => {
              setLevelId(Number(val));
              if (formError) setFormError("");
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select Level" />
            </SelectTrigger>
            <SelectContent>
              {internalLevels.map((lvl) => (
                <SelectItem key={lvl.id} value={String(lvl.id)}>
                  {lvl.code} - {lvl.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <label className="font-semibold block mb-1">Parent Safety Case</label>
          <Select
            disabled={isSubmitting}
            value={parentId !== undefined && parentId !== null ? String(parentId) : "null"}
            onValueChange={(val) => {
              setParentId(val === "null" ? null : Number(val));
              if (formError) setFormError("");
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select Parent (Optional)" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="null">None (Root)</SelectItem>
              {availableParentCases.map((sc) => (
                <SelectItem key={sc.id} value={String(sc.id)}>
                  {sc.code ? `${sc.code}: ${sc.name}` : sc.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <label className="font-semibold block mb-1">
            Safety Case Identifier (ID) <span className="text-destructive">*</span>
          </label>
          <Input
            disabled={isSubmitting}
            placeholder="e.g. G1, S1_1, Sn2_1"
            value={code}
            onChange={(e) => {
              setCode(e.target.value);
              if (formError) setFormError("");
            }}
          />
        </div>

        <div>
          <label className="font-semibold block mb-1">
            Title <span className="text-destructive">*</span>
          </label>
          <Input
            disabled={isSubmitting}
            placeholder="e.g. System Hazard Mitigation"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (formError) setFormError("");
            }}
          />
        </div>

        <div>
          <label className="font-semibold block mb-1">
            Statement <span className="text-destructive">*</span>
          </label>
          <textarea
            disabled={isSubmitting}
            rows={4}
            placeholder="Brief explanation of the goal, strategy, or evidence..."
            value={statement}
            onChange={(e) => {
              setStatement(e.target.value);
              if (formError) setFormError("");
            }}
            className="flex w-full rounded-md border border-input bg-background p-2.5 text-xs ring-offset-background placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 leading-relaxed resize-none disabled:cursor-not-allowed disabled:opacity-50"
          />
        </div>

        <div>
          <label className="font-semibold block mb-1">Support Documents</label>
          <div className="flex gap-1.5 mb-2">
            <Input
              disabled={isSubmitting || isSubmittingAttachment || isLoadingAttachments}
              placeholder="e.g. https://... or docs/spec.pdf"
              value={newAttachmentLink}
              onChange={(e) => setNewAttachmentLink(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleAddAttachment();
                }
              }}
              className="text-xs h-8"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={
                isSubmitting ||
                isSubmittingAttachment ||
                !newAttachmentLink.trim()
              }
              onClick={handleAddAttachment}
              className="h-8 text-xs shrink-0 px-2.5"
            >
              <FontAwesomeIcon icon={faPlus} className="h-3 w-3 mr-1" />
              {isSubmittingAttachment ? "Adding..." : "Add"}
            </Button>
          </div>

          {attachments.length > 0 ? (
            <div className="space-y-1.5 max-h-32 overflow-y-auto rounded-md border p-2 bg-muted/20">
              {attachments.map((att) => (
                <div
                  key={att.id}
                  className="flex items-center justify-between gap-2 p-1.5 rounded bg-background border text-xs"
                >
                  <a
                    href={att.link.startsWith("http") ? att.link : `https://${att.link}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1.5 truncate text-primary hover:underline min-w-0"
                    title={att.link}
                  >
                    <FontAwesomeIcon icon={faLink} className="h-3 w-3 shrink-0" />
                    <span className="truncate">{att.link}</span>
                    <FontAwesomeIcon icon={faExternalLinkAlt} className="h-2.5 w-2.5 shrink-0 opacity-70" />
                  </a>
                  <button
                    type="button"
                    onClick={() => handleDeleteAttachment(att.id)}
                    className="text-muted-foreground hover:text-destructive shrink-0 p-0.5"
                    title="Delete document"
                  >
                    <FontAwesomeIcon icon={faTrash} className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[11px] text-muted-foreground italic">
              No support documents attached yet.
            </p>
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between p-3 border-t bg-muted/20 shrink-0">
        {onDelete ? (
          <Button
            variant="destructive"
            size="sm"
            className="h-7 text-xs gap-1.5"
            onClick={() => onDelete(node)}
            disabled={isSubmitting || isTopGoal}
            title={isTopGoal ? "Top goal (G0) cannot be deleted" : "Delete safety case"}
          >
            <FontAwesomeIcon icon={faTrash} className="h-3 w-3" />
            <span>Delete</span>
          </Button>
        ) : (
          <div />
        )}

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="h-7 text-xs"
            onClick={() => {
              resetFormValues();
              onClose();
            }}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button
            size="sm"
            className="h-7 text-xs"
            onClick={handleSave}
            disabled={isSubmitting}
          >
            {isSubmitting ? "Saving..." : "Save Changes"}
          </Button>
        </div>
      </div>
    </div>
  );
}

export default SafetyCaseDetailsPanel;
