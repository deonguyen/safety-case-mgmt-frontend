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
import { faXmark, faPlus, faTrash, faLink } from "@fortawesome/free-solid-svg-icons";
import { getGsnElements } from "@/src/services/gsn-service";
import { useUserSettingContext } from "@/src/components/context/user-setting-context";
import { GsnElementModel } from "@/src/types/gsn-element-model";
import {
  createSafetyCase,
  getSafetyCaseLevels,
  getSafetyCases,
} from "@/src/services/safety-case-service";
import { createSafetyCaseAttachment } from "@/src/services/safety-case-attachment-service";
import { getSafetyCaseStatuses } from "@/src/services/safety-case-status-service";
import { SafetyCaseLevelModel } from "@/src/types/safety-case-level-model";
import { SafetyCaseModel } from "@/src/types/safety-case-model";
import { SafetyCaseStatusModel } from "@/src/types/safety-case-status-model";

function findMatchingElementTypeId(
  elements: GsnElementModel[],
  targetType?: string | null,
): number | undefined {
  if (!targetType || elements.length === 0) return undefined;

  const target = targetType.toLowerCase().trim();

  const matched = elements.find((el) => {
    const t = (el.type || "").toLowerCase().trim();
    const name = ((el as unknown as { name?: string }).name || "")
      .toLowerCase()
      .trim();

    if (target.includes("goal")) {
      return t.includes("goal") || name.includes("goal");
    }
    if (target.includes("strategy")) {
      return t.includes("strategy") || name.includes("strategy");
    }
    if (target.includes("solution")) {
      return t.includes("solution") || name.includes("solution");
    }
    if (target.includes("claim")) {
      return t.includes("claim") || name.includes("claim");
    }
    if (target.includes("argument")) {
      return t.includes("argument") || name.includes("argument");
    }
    if (target.includes("evidence")) {
      return t.includes("evidence") || name.includes("evidence");
    }
    if (target.includes("assumption")) {
      return t.includes("assumption") || name.includes("assumption");
    }
    if (target.includes("justification")) {
      return t.includes("justification") || name.includes("justification");
    }
    if (target.includes("context")) {
      return t.includes("context") || name.includes("context");
    }
    return t === target || name === target;
  });

  if (matched) return matched.id;

  // In GSN, Assumption and Justification are in-context elements.
  // If the backend has no separate element type, fall back to "context".
  if (target.includes("assump") || target.includes("justif")) {
    const fallback = elements.find((el) =>
      (el.type || "").toLowerCase().includes("cont"),
    );
    if (fallback) return fallback.id;
  }
  return undefined;
}

interface AddSafetyCaseProps {
  isOpen: boolean;
  onClose: () => void;
  onAdd: (newNode: SafetyCaseModel) => void | Promise<void>;
  existingNodes: SafetyCaseModel[];
  projectId?: number;
  initialParentId?: number | null;
  initialType?: string | null;
}

export function AddSafetyCaseModal({
  isOpen,
  onClose,
  onAdd,
  existingNodes,
  projectId: propProjectId,
  initialParentId,
  initialType,
}: AddSafetyCaseProps) {
  const { projectId: contextProjectId } = useUserSettingContext();
  const effectiveProjectId = propProjectId ?? contextProjectId;
  const [formError, setFormError] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [selectedSafetyCaseType, setSelectedSafetyCaseType] =
    useState<number>();
  const [selectedSafetyCaseLevel, setSelectedSafetyCaseLevel] = useState<
    number | null
  >(null);
  const [selectedParentSafetyCase, setSelectedParentSafetyCase] = useState<
    number | null
  >();
  const [safetyCaseTypes, setSafetyCaseTypes] = useState<GsnElementModel[]>([]);
  const [safetyCaseLevels, setSafetyCaseLevels] = useState<
    SafetyCaseLevelModel[]
  >([]);
  const [safetyCaseStatuses, setSafetyCaseStatuses] = useState<
    SafetyCaseStatusModel[]
  >([]);
  const [selectedSafetyCaseStatusId, setSelectedSafetyCaseStatusId] =
    useState<number>();
  const [safetyCases, setSafetyCases] = useState<SafetyCaseModel[]>([]);
  const [safetyCaseCode, setSafetyCaseCode] = useState<string>("");
  const [safetyCaseName, setSafetyCaseName] = useState<string>("");
  const [safetyCaseDescription, setSafetyCaseDescription] =
    useState<string>("");
  const [attachmentLinks, setAttachmentLinks] = useState<string[]>([]);
  const [newAttachmentLink, setNewAttachmentLink] = useState<string>("");

  useEffect(() => {
    if (!isOpen) return;

    const isFirstNode =
      existingNodes.length === 0 ||
      (!initialParentId &&
        !existingNodes.some(
          (n) => (n.code || "").trim().toUpperCase() === "G0",
        ));

    if (isFirstNode) {
      setSafetyCaseCode("G0");
      setSafetyCaseName("G0");
      setSelectedParentSafetyCase(null);
      if (safetyCaseTypes.length > 0) {
        const defaultTopLevel = safetyCaseLevels.find(
          (lvl) => lvl.code?.trim().toUpperCase() === "0",
        )?.id;
        setSelectedSafetyCaseLevel(defaultTopLevel ?? null);
      }
    } else {
      setSafetyCaseCode("");
      setSafetyCaseName("");
      if (initialParentId !== undefined && initialParentId !== null) {
        setSelectedParentSafetyCase(initialParentId);
        const parentNode = existingNodes.find((n) => n.id === initialParentId);
        if (parentNode && isAddInContextOf) {
          setSelectedSafetyCaseLevel(parentNode.level_id);
        } else {
          setSelectedSafetyCaseLevel(null);
        }
      } else {
        setSelectedParentSafetyCase(undefined);
        setSelectedSafetyCaseLevel(null);
      }
    }

    setSafetyCaseDescription("");
    setAttachmentLinks([]);
    setNewAttachmentLink("");
    setFormError("");

    async function fetchData() {
      try {
        const [elements, levels, cases, statuses] = await Promise.all([
          getGsnElements(),
          getSafetyCaseLevels(),
          effectiveProjectId
            ? getSafetyCases(effectiveProjectId)
            : Promise.resolve({ safetyCases: [] }),
          getSafetyCaseStatuses(),
        ]);
        const fetchedElements = elements.gsnElements || [];
        const fetchedLevels = levels.safetyCaseLevels || [];
        const fetchedStatuses = statuses.safetyCaseStatuses || [];
        setSafetyCaseTypes(fetchedElements);
        setSafetyCaseLevels(fetchedLevels);
        setSafetyCases(cases.safetyCases || []);
        setSafetyCaseStatuses(fetchedStatuses);

        const defaultUndeveloped = fetchedStatuses.find((s) => {
          const code = (s.code || "").trim().toUpperCase();
          return code === "UNDEVELOPED";
        });
        if (defaultUndeveloped) {
          setSelectedSafetyCaseStatusId(defaultUndeveloped.id);
        }

        const targetType = isFirstNode ? "goal" : initialType;
        if (targetType) {
          const matchedId = findMatchingElementTypeId(
            fetchedElements,
            targetType,
          );
          if (matchedId) {
            setSelectedSafetyCaseType(matchedId);
          }
        }

        if (isFirstNode) {
          const defaultTopLevel = fetchedLevels.find(
            (lvl) =>
              String(lvl.id) === "0" ||
              (lvl.code || "").trim() === "0" ||
              (lvl.code || "").trim().toUpperCase() === "P0" ||
              (lvl.name || "").toLowerCase().includes("top goal"),
          );
          if (defaultTopLevel) {
            setSelectedSafetyCaseLevel(defaultTopLevel.id);
          }
        }
      } catch (error) {
        console.error("Error fetching data:", error);
      }
    }

    fetchData();
  }, [isOpen, initialParentId, existingNodes, initialType, effectiveProjectId]);

  const availableParentCases = useMemo(() => {
    return existingNodes.length > 0 ? existingNodes : safetyCases;
  }, [existingNodes, safetyCases]);

  const selectedParentNode = useMemo(() => {
    if (!selectedParentSafetyCase || selectedParentSafetyCase === undefined)
      return null;
    return (
      availableParentCases.find((n) => n.id === selectedParentSafetyCase) ||
      null
    );
  }, [selectedParentSafetyCase, availableParentCases]);

  const isContextual = useMemo(() => {
    const target = (initialType || "").toLowerCase();
    if (
      target.includes("cont") ||
      target.includes("assump") ||
      target.includes("justif")
    ) {
      return true;
    }
    if (selectedSafetyCaseType && safetyCaseTypes.length > 0) {
      const el = safetyCaseTypes.find((e) => e.id === selectedSafetyCaseType);
      const t = (el?.type || "").toLowerCase();
      if (t.includes("cont") || t.includes("assump") || t.includes("justif")) {
        return true;
      }
    }
    return false;
  }, [initialType, selectedSafetyCaseType, safetyCaseTypes]);

  const isAddSupportedBy = useMemo(() => {
    const target = (initialType || "").toLowerCase();
    return target === "goal" || target === "strategy" || target === "solution";
  }, [initialType]);

  const isAddClaimArgumentEvidence = useMemo(() => {
    const target = (initialType || "").toLowerCase();
    return target === "claim" || target === "argument" || target === "evidence";
  }, [initialType]);

  const isAddInContextOf = useMemo(() => {
    const target = (initialType || "").toLowerCase();
    return (
      target === "context" ||
      target === "assumption" ||
      target === "justification"
    );
  }, [initialType]);

  const topGoalLevel = useMemo(() => {
    return safetyCaseLevels.find(
      (lvl) =>
        String(lvl.id) === "0" ||
        (lvl.code || "").trim() === "0" ||
        (lvl.code || "").trim().toUpperCase() === "P0" ||
        (lvl.name || "").toLowerCase().includes("top goal"),
    );
  }, [safetyCaseLevels]);

  useEffect(() => {
    if (!isOpen || !isContextual || !selectedParentNode) return;

    const hasParent = initialParentId !== null && initialParentId !== undefined;
    if (
      selectedParentNode.level_id !== null &&
      selectedParentNode.level_id !== undefined
    ) {
      const isParentTopLevel =
        topGoalLevel && selectedParentNode.level_id === topGoalLevel.id;
      if (!hasParent || !isParentTopLevel) {
        setSelectedSafetyCaseLevel(selectedParentNode.level_id);
      }
    } else if (
      !hasParent &&
      ((selectedParentNode.code || "").trim().toUpperCase() === "G0" ||
        !selectedParentNode.parent_id)
    ) {
      if (topGoalLevel) {
        setSelectedSafetyCaseLevel(topGoalLevel.id);
      } else {
        setSelectedSafetyCaseLevel(0);
      }
    }
  }, [isOpen, isContextual, selectedParentNode, topGoalLevel, initialParentId]);

  const hasTopGoal = useMemo(
    () =>
      existingNodes.some((n) => (n.code || "").trim().toUpperCase() === "G0"),
    [existingNodes],
  );

  if (!isOpen) return null;

  const handleAddAttachmentLink = () => {
    const trimmed = newAttachmentLink.trim();
    if (!trimmed) return;
    if (attachmentLinks.includes(trimmed)) {
      return;
    }
    setAttachmentLinks((prev) => [...prev, trimmed]);
    setNewAttachmentLink("");
  };

  const handleRemoveAttachmentLink = (indexToRemove: number) => {
    setAttachmentLinks((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const handleSubmit = async () => {
    const trimmedId = safetyCaseCode.trim();
    const trimmedTitle = safetyCaseName.trim();
    const trimmedDesc = safetyCaseDescription.trim();

    if (
      selectedSafetyCaseLevel === undefined ||
      selectedSafetyCaseLevel === null
    ) {
      setFormError("Safety Case Level is required.");
      return;
    }

    if (!trimmedId) {
      setFormError(
        isAddClaimArgumentEvidence
          ? "Safety Case Identifier (ID) is required (e.g. C1_1, A1_1, E1_1)."
          : "Safety Case Identifier (ID) is required (e.g. G1_2, Sn1_2).",
      );
      return;
    }
    // if (!/^[a-zA-Z0-9_]+$/.test(trimmedId)) {
    //   setFormError(
    //     "Node ID can only contain letters, numbers, and underscores.",
    //   );
    //   return;
    // }
    if (
      existingNodes.some(
        (n) => n.code?.toLowerCase() === trimmedId.toLowerCase(),
      )
    ) {
      setFormError(
        `An item with ID '${trimmedId}' already exists in the diagram.`,
      );
      return;
    }
    if (!trimmedTitle) {
      setFormError("Title is required.");
      return;
    }

    if (!trimmedDesc) {
      setFormError("Statement is required.");
      return;
    }

    const targetProjectId =
      selectedParentNode?.project_id ??
      (effectiveProjectId ? Number(effectiveProjectId) : undefined);

    if (!targetProjectId) {
      setFormError(
        "Project ID is required. Please select a project before creating a safety case.",
      );
      return;
    }

    setIsSubmitting(true);
    setFormError("");

    const matchedStatus = safetyCaseStatuses.find(
      (s) => s.id === selectedSafetyCaseStatusId,
    );
    const statusName =
      matchedStatus?.name || matchedStatus?.code || "UNDEVELOPED";

    const payload: Partial<SafetyCaseModel> = {
      code: trimmedId,
      name: trimmedTitle,
      statement: trimmedDesc,
      status_id: selectedSafetyCaseStatusId,
      project_id: targetProjectId,
      level_id: selectedSafetyCaseLevel,
      type_id: selectedSafetyCaseType,
      parent_id:
        selectedParentSafetyCase && selectedParentSafetyCase !== undefined
          ? Number(selectedParentSafetyCase)
          : null,
    };

    try {
      const response = await createSafetyCase(payload);

      if (!response.success || response.error) {
        setFormError(response.error || "Failed to create safety case.");
        return;
      }

      if (response.safetyCase) {
        if (attachmentLinks.length > 0) {
          await Promise.allSettled(
            attachmentLinks.map((link) =>
              createSafetyCaseAttachment({
                project_id: targetProjectId,
                safety_case_id: response.safetyCase!.id,
                link,
              }),
            ),
          );
        }
        onAdd(response.safetyCase);
      }

      setSafetyCaseCode("");
      setSafetyCaseName("");
      setSafetyCaseDescription("");
      setAttachmentLinks([]);
      setNewAttachmentLink("");
      setSelectedSafetyCaseType(undefined);
      setSelectedSafetyCaseLevel(null);
      setSelectedParentSafetyCase(undefined);
      setFormError("");
      onClose();
    } catch (error) {
      console.error("Error creating safety case:", error);
      setFormError(
        "An unexpected error occurred while saving the safety case.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-[360px] md:w-[400px] h-full border-l bg-card flex flex-col z-20 shrink-0 shadow-lg">
      <div className="flex items-center justify-between px-4 py-2.5 border-b bg-muted/40 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <FontAwesomeIcon
            icon={faPlus}
            className="h-3.5 w-3.5 text-primary shrink-0"
          />
          <h3 className="font-semibold text-xs truncate">
            {isAddClaimArgumentEvidence
              ? `Add New ${initialType ? initialType.charAt(0).toUpperCase() + initialType.slice(1) : "Element"}`
              : "Add New Safety Case"}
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
        {formError && (
          <div className="p-2 text-xs font-bold text-red-600 dark:text-red-400 bg-destructive/10 rounded">
            {formError}
          </div>
        )}

        <div>
          <label className="font-semibold block mb-1">Safety Case Type</label>
          <Select
            disabled={hasTopGoal}
            value={selectedSafetyCaseType?.toString()}
            onValueChange={(value: string) =>
              setSelectedSafetyCaseType(Number(value))
            }
          >
            <SelectTrigger>
              <SelectValue placeholder="Select Safety Case Type" />
            </SelectTrigger>
            <SelectContent>
              {safetyCaseTypes.map((element) => (
                <SelectItem key={element.id} value={element.id.toString()}>
                  {element.type.charAt(0).toUpperCase() + element.type.slice(1)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <label className="font-semibold block mb-1">
            Safety Case Level (Pillar){" "}
            <span className="text-destructive">*</span>
          </label>
          <Select
            disabled={
              isAddInContextOf ||
              (!initialParentId && hasTopGoal && isContextual)
            }
            value={selectedSafetyCaseLevel?.toString()}
            onValueChange={(value: string) => {
              setSelectedSafetyCaseLevel(Number(value));
              if (formError) setFormError("");
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select Level" />
            </SelectTrigger>
            <SelectContent>
              {safetyCaseLevels.map((lvl) => {
                const isTopGoal =
                  (lvl.code || "").trim() === "0" ||
                  String(lvl.id) === "0" ||
                  (lvl.name || "").toLowerCase().includes("top goal");
                return (
                  <SelectItem
                    key={lvl.id}
                    value={lvl.id.toString()}
                    disabled={isAddSupportedBy && isTopGoal}
                  >
                    {lvl.code} - {lvl.name}
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
        </div>

        <div>
          <label className="font-semibold block mb-1">Parent Safety Case</label>
          <Select
            value={selectedParentSafetyCase?.toString()}
            onValueChange={(value: string) =>
              setSelectedParentSafetyCase(
                value === "null" ? undefined : Number(value),
              )
            }
          >
            <SelectTrigger>
              <SelectValue placeholder="Select Safety Case (Optional)" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="null">None</SelectItem>
              {availableParentCases.map((sc) => (
                <SelectItem key={sc.id} value={sc.id.toString()}>
                  {sc.code ? `${sc.code}: ${sc.name}` : sc.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <label className="font-semibold block mb-1">
            Safety Case Identifier (ID){" "}
            <span className="text-destructive">*</span>
          </label>
          <Input
            placeholder={
              initialType === "claim"
                ? "e.g. C1_1, C1_2"
                : initialType === "argument"
                  ? "e.g. A1_1, A1_2"
                  : initialType === "evidence"
                    ? "e.g. E1_1, Sn1_1"
                    : "e.g. G1_2, Sn2_1"
            }
            value={safetyCaseCode}
            onChange={(e) => {
              setSafetyCaseCode(e.target.value);
              if (formError) setFormError("");
            }}
          />
        </div>

        <div>
          <label className="font-semibold block mb-1">
            Title <span className="text-destructive">*</span>
          </label>
          <Input
            placeholder={
              initialType === "claim"
                ? "e.g. C1.1: System Integrity Claim"
                : initialType === "argument"
                  ? "e.g. A1.1: Argument by Hazard Mitigation"
                  : initialType === "evidence"
                    ? "e.g. E1.1: Verification Test Results"
                    : "e.g. G1.2: Safety Metric Assurance"
            }
            value={safetyCaseName}
            onChange={(e) => {
              setSafetyCaseName(e.target.value);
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
            placeholder={
              isAddClaimArgumentEvidence
                ? "Brief explanation of the claim, argument, or evidence..."
                : "Brief explanation of the goal, strategy, or evidence..."
            }
            value={safetyCaseDescription}
            onChange={(e) => {
              setSafetyCaseDescription(e.target.value);
              if (formError) setFormError("");
            }}
            className="flex w-full rounded-md border border-input bg-background p-2.5 text-xs ring-offset-background placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 leading-relaxed resize-none disabled:cursor-not-allowed disabled:opacity-50"
          />
        </div>

        <div>
          <label className="font-semibold block mb-1">Support Documents</label>
          <div className="flex gap-1.5 mb-2">
            <Input
              disabled={isSubmitting}
              placeholder="e.g. https://jama.corp.com/... or docs/spec.pdf"
              value={newAttachmentLink}
              onChange={(e) => setNewAttachmentLink(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleAddAttachmentLink();
                }
              }}
              className="text-xs h-8"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isSubmitting || !newAttachmentLink.trim()}
              onClick={handleAddAttachmentLink}
              className="h-8 text-xs shrink-0 px-2.5"
            >
              <FontAwesomeIcon icon={faPlus} className="h-3 w-3 mr-1" />
              Add
            </Button>
          </div>

          {attachmentLinks.length > 0 && (
            <div className="space-y-1.5 max-h-32 overflow-y-auto rounded-md border p-2 bg-muted/20">
              {attachmentLinks.map((link, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-2 p-1.5 rounded bg-background border text-xs"
                >
                  <span className="flex items-center gap-1.5 truncate text-muted-foreground min-w-0" title={link}>
                    <FontAwesomeIcon icon={faLink} className="h-3 w-3 shrink-0 text-primary" />
                    <span className="truncate">{link}</span>
                  </span>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => handleRemoveAttachmentLink(idx)}
                    className="text-muted-foreground hover:text-destructive shrink-0 p-0.5"
                    title="Remove document"
                  >
                    <FontAwesomeIcon icon={faTrash} className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="flex justify-end gap-2 p-3 border-t bg-muted/20 shrink-0">
        <Button
          variant="outline"
          size="sm"
          onClick={onClose}
          disabled={isSubmitting}
        >
          Cancel
        </Button>
        <Button size="sm" onClick={handleSubmit} disabled={isSubmitting}>
          {isSubmitting ? "Saving..." : "Add to Diagram"}
        </Button>
      </div>
    </div>
  );
}
