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
import { faXmark, faPlus } from "@fortawesome/free-solid-svg-icons";
import { getGsnElements } from "@/src/services/gsn-service";
import { GsnElementModel } from "@/src/types/gsn-element-model";
import {
  createSafetyCase,
  getSafetyCaseLevels,
  getSafetyCases,
} from "@/src/services/safety-case-service";
import { getSafetyCaseStatuses } from "@/src/services/safety-case-status-service";
import { SafetyCaseStatusModel } from "@/src/types/safety-case-status-model";
import { SafetyCaseLevelModel } from "@/src/types/safety-case-level-model";
import { SafetyCaseModel } from "@/src/types/safety-case-model";

function findMatchingElementTypeId(
  elements: GsnElementModel[],
  targetType?: string | null,
): string | undefined {
  if (!targetType || elements.length === 0) return undefined;

  const target = targetType.toLowerCase().trim();

  const matched = elements.find((el) => {
    const t = (el.type || "").toLowerCase().trim();
    const name = ((el as unknown as { name?: string }).name || "").toLowerCase().trim();

    if (target.includes("goal")) {
      return t.includes("goal") || name.includes("goal");
    }
    if (target.includes("strat")) {
      return t.includes("strat") || name.includes("strat");
    }
    if (target.includes("solut") || target.includes("evid")) {
      return (
        t.includes("solut") ||
        t.includes("evid") ||
        name.includes("solut") ||
        name.includes("evid")
      );
    }
    if (target.includes("assump")) {
      return t.includes("assump") || name.includes("assump");
    }
    if (target.includes("justif")) {
      return t.includes("justif") || name.includes("justif");
    }
    if (target.includes("cont")) {
      return t.includes("cont") || name.includes("cont");
    }
    return t === target || name === target;
  });

  if (matched) return matched.id.toString();

  // In GSN, Assumption and Justification are in-context elements.
  // If the backend has no separate element type, fall back to "context".
  if (target.includes("assump") || target.includes("justif")) {
    const fallback = elements.find((el) => (el.type || "").toLowerCase().includes("cont"));
    if (fallback) return fallback.id.toString();
  }

  return undefined;
}

interface AddSafetyCaseProps {
  isOpen: boolean;
  onClose: () => void;
  onAdd: (newNode: SafetyCaseModel) => void | Promise<void>;
  existingNodes: SafetyCaseModel[];
  initialParentId?: number | null;
  initialType?: string | null;
}

export function AddSafetyCaseModal({
  isOpen,
  onClose,
  onAdd,
  existingNodes,
  initialParentId,
  initialType,
}: AddSafetyCaseProps) {
  const [formError, setFormError] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [selectedSafetyCaseType, setSelectedSafetyCaseType] =
    useState<string>();
  const [selectedSafetyCaseLevel, setSelectedSafetyCaseLevel] =
    useState<string>();
  const [selectedParentSafetyCase, setSelectedParentSafetyCase] =
    useState<string>();
  const [selectedSafetyCaseStatus, setSelectedSafetyCaseStatus] =
    useState<number>();
  const [safetyCaseStatuses, setSafetyCaseStatuses] = useState<SafetyCaseStatusModel[]>([]);
  const [safetyCaseTypes, setSafetyCaseTypes] = useState<GsnElementModel[]>([]);
  const [safetyCaseLevels, setSafetyCaseLevels] = useState<
    SafetyCaseLevelModel[]
  >([]);
  const [safetyCases, setSafetyCases] = useState<SafetyCaseModel[]>([]);
  const [safetyCaseCode, setSafetyCaseCode] = useState<string>("");
  const [safetyCaseName, setSafetyCaseName] = useState<string>("");
  const [safetyCaseDescription, setSafetyCaseDescription] = useState<string>("");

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
      setSelectedParentSafetyCase("null");
      const defaultTopLevel = safetyCaseLevels.find(
        (lvl) =>
          String(lvl.id) === "0" ||
          (lvl.code || "").trim() === "0" ||
          (lvl.code || "").trim().toUpperCase() === "P0" ||
          (lvl.name || "").toLowerCase().includes("top goal"),
      );
      setSelectedSafetyCaseLevel(defaultTopLevel ? defaultTopLevel.id.toString() : undefined);

      if (safetyCaseTypes.length > 0) {
        const goalId = findMatchingElementTypeId(safetyCaseTypes, "goal");
        if (goalId) setSelectedSafetyCaseType(goalId);
      }
    } else {
      setSafetyCaseCode("");
      setSafetyCaseName("");
      if (initialParentId !== undefined && initialParentId !== null) {
        setSelectedParentSafetyCase(initialParentId.toString());
        const parentNode = existingNodes.find((n) => n.id === initialParentId);
        if (parentNode?.level_id) {
          setSelectedSafetyCaseLevel(parentNode.level_id.toString());
        } else {
          setSelectedSafetyCaseLevel(undefined);
        }
      } else {
        setSelectedParentSafetyCase("null");
        setSelectedSafetyCaseLevel(undefined);
      }

      if (initialType && safetyCaseTypes.length > 0) {
        const matchedId = findMatchingElementTypeId(safetyCaseTypes, initialType);
        setSelectedSafetyCaseType(matchedId);
      } else if (!initialType) {
        setSelectedSafetyCaseType(undefined);
      }
    }

    setSafetyCaseDescription("");
    setFormError("");

    async function fetchData() {
      try {
        const [elements, levels, cases, statuses] = await Promise.all([
          getGsnElements(),
          getSafetyCaseLevels(),
          getSafetyCases(),
          getSafetyCaseStatuses(),
        ]);
        const fetchedElements = elements.gsnElements || [];
        const fetchedLevels = levels.safetyCaseLevels || [];
        const fetchedStatuses = statuses.safetyCaseStatuses || [];
        setSafetyCaseTypes(fetchedElements);
        setSafetyCaseLevels(fetchedLevels);
        setSafetyCases(cases.safetyCases || []);
        setSafetyCaseStatuses(fetchedStatuses);

        const targetType = isFirstNode ? "goal" : initialType;
        if (targetType) {
          const matchedId = findMatchingElementTypeId(fetchedElements, targetType);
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
            setSelectedSafetyCaseLevel(defaultTopLevel.id.toString());
          }
        }

        const defaultStatus =
          fetchedStatuses.find(
            (s) =>
              (s.code || "").trim().toUpperCase() === "UNDEVELOPED" ||
              (s.name || "").trim().toUpperCase() === "UNDEVELOPED",
          ) || fetchedStatuses[0];
        if (defaultStatus) {
          setSelectedSafetyCaseStatus(defaultStatus.id);
        }
      } catch (error) {
        console.error("Error fetching data:", error);
      }
    }

    fetchData();
  }, [isOpen, initialParentId, existingNodes, initialType]);

  const availableParentCases = useMemo(() => {
    return existingNodes.length > 0 ? existingNodes : safetyCases;
  }, [existingNodes, safetyCases]);

  const selectedParentNode = useMemo(() => {
    if (!selectedParentSafetyCase || selectedParentSafetyCase === "null") return null;
    return availableParentCases.find((n) => n.id.toString() === selectedParentSafetyCase) || null;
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
      const el = safetyCaseTypes.find((e) => e.id.toString() === selectedSafetyCaseType);
      const t = (el?.type || "").toLowerCase();
      if (t.includes("cont") || t.includes("assump") || t.includes("justif")) {
        return true;
      }
    }
    return false;
  }, [initialType, selectedSafetyCaseType, safetyCaseTypes]);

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

    if (
      selectedParentNode.level_id !== null &&
      selectedParentNode.level_id !== undefined
    ) {
      setSelectedSafetyCaseLevel(selectedParentNode.level_id.toString());
    } else if (
      (selectedParentNode.code || "").trim().toUpperCase() === "G0" ||
      !selectedParentNode.parent_id
    ) {
      if (topGoalLevel) {
        setSelectedSafetyCaseLevel(topGoalLevel.id.toString());
      } else {
        setSelectedSafetyCaseLevel("0");
      }
    }
  }, [isOpen, isContextual, selectedParentNode, topGoalLevel]);

  const hasTopGoal = useMemo(
    () => existingNodes.some((n) => (n.code || "").trim().toUpperCase() === "G0"),
    [existingNodes],
  );

  const filteredSafetyCaseLevels = useMemo(() => {
    if (isContextual) {
      return safetyCaseLevels;
    }
    if (!hasTopGoal) return safetyCaseLevels;
    return safetyCaseLevels.filter((lvl) => {
      const isTopGoalLevel =
        String(lvl.id) === "0" ||
        (lvl.code || "").trim() === "0" ||
        (lvl.code || "").trim().toUpperCase() === "P0" ||
        (lvl.name || "").toLowerCase().includes("top goal");
      return !isTopGoalLevel;
    });
  }, [safetyCaseLevels, hasTopGoal, isContextual]);

  if (!isOpen) return null;

  const handleSubmit = async () => {
    const trimmedId = safetyCaseCode.trim();
    const trimmedTitle = safetyCaseName.trim();
    const trimmedDesc = safetyCaseDescription.trim();

    if (!trimmedId) {
      setFormError("Node ID is required (e.g. G1_2, Sn1_2).");
      return;
    }
    // if (!/^[a-zA-Z0-9_]+$/.test(trimmedId)) {
    //   setFormError(
    //     "Node ID can only contain letters, numbers, and underscores.",
    //   );
    //   return;
    // }
    if (
      existingNodes.some((n) => n.code?.toLowerCase() === trimmedId.toLowerCase())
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

    setIsSubmitting(true);
    setFormError("");

    const payload: Partial<SafetyCaseModel> & { status_id?: number | null } = {
      code: trimmedId,
      name: trimmedTitle,
      statement: trimmedDesc,
      status_id: selectedSafetyCaseStatus,
      level_id: selectedSafetyCaseLevel ? Number(selectedSafetyCaseLevel) : null,
      type_id: selectedSafetyCaseType ? Number(selectedSafetyCaseType) : null,
      parent_id:
        selectedParentSafetyCase && selectedParentSafetyCase !== "null"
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
        onAdd(response.safetyCase);
      }

      setSafetyCaseCode("");
      setSafetyCaseName("");
      setSafetyCaseDescription("");
      setSelectedSafetyCaseType(undefined);
      setSelectedSafetyCaseLevel(undefined);
      setSelectedParentSafetyCase(undefined);
      setSelectedSafetyCaseStatus(undefined);
      setFormError("");
      onClose();
    } catch (error) {
      console.error("Error creating safety case:", error);
      setFormError("An unexpected error occurred while saving the safety case.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-[360px] md:w-[400px] h-full border-l bg-card flex flex-col z-20 shrink-0 shadow-lg">
      <div className="flex items-center justify-between px-4 py-2.5 border-b bg-muted/40 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <FontAwesomeIcon icon={faPlus} className="h-3.5 w-3.5 text-primary shrink-0" />
          <h3 className="font-semibold text-xs truncate">Add New Safety Case</h3>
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
          <div className="p-2 text-xs text-destructive bg-destructive/10 rounded">
            {formError}
          </div>
        )}

        <div>
          <label className="font-semibold block mb-1">Safety Case Type</label>
          <Select
            disabled={hasTopGoal}
            value={selectedSafetyCaseType}
            onValueChange={(value: string) =>
              setSelectedSafetyCaseType(value)
            }
          >
            <SelectTrigger>
              <SelectValue placeholder="Select Safety Case Type" />
            </SelectTrigger>
            <SelectContent>
              {safetyCaseTypes.map((element) => (
                <SelectItem key={element.id} value={element.id.toString()}>
                  {element.type.charAt(0).toUpperCase() +
                    element.type.slice(1)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <label className="font-semibold block mb-1">
            Safety Case Level (Pillar)
          </label>
          <Select
            disabled={hasTopGoal && isContextual}
            value={selectedSafetyCaseLevel}
            onValueChange={(value: string) =>
              setSelectedSafetyCaseLevel(value)
            }
          >
            <SelectTrigger>
              <SelectValue placeholder="Select Level (Optional for Top Node)" />
            </SelectTrigger>
            <SelectContent>
              {filteredSafetyCaseLevels.map((lvl) => (
                <SelectItem key={lvl.id} value={lvl.id.toString()}>
                  {lvl.code} - {lvl.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <label className="font-semibold block mb-1">
            Parent Safety Case
          </label>
          <Select
            value={selectedParentSafetyCase}
            onValueChange={(value: string) =>
              setSelectedParentSafetyCase(value)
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
            Safety Case Identifier (ID)
          </label>
          <Input
            placeholder="e.g. G1_2, Sn2_1"
            value={safetyCaseCode}
            onChange={(e) => setSafetyCaseCode(e.target.value)}
          />
        </div>

        <div>
          <label className="font-semibold block mb-1">Title</label>
          <Input
            placeholder="e.g. G1.2: Safety Metric Assurance"
            value={safetyCaseName}
            onChange={(e) => setSafetyCaseName(e.target.value)}
          />
        </div>

        <div>
          <label className="font-semibold block mb-1">Statement</label>
          <Input
            placeholder="Brief explanation of the goal or evidence"
            value={safetyCaseDescription}
            onChange={(e) => setSafetyCaseDescription(e.target.value)}
          />
        </div>
      </div>

      <div className="flex justify-end gap-2 p-3 border-t bg-muted/20 shrink-0">
        <Button variant="outline" size="sm" onClick={onClose} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button size="sm" onClick={handleSubmit} disabled={isSubmitting}>
          {isSubmitting ? "Saving..." : "Add to Diagram"}
        </Button>
      </div>
    </div>
  );
}
