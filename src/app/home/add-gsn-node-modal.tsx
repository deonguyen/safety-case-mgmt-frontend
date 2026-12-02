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
import { faXmark } from "@fortawesome/free-solid-svg-icons";
import { GsnItemType, GsnNode, PILLARS_SUMMARY } from "./types";
import { createSafetyCaseNode } from "@/src/services/safety-case-service";

interface AddGsnNodeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAdd: (newNode: GsnNode) => void | Promise<void>;
  existingNodes: GsnNode[];
}

export function AddGsnNodeModal({
  isOpen,
  onClose,
  onAdd,
  existingNodes,
}: AddGsnNodeModalProps) {
  const [newItemType, setNewItemType] = useState<GsnItemType>("goal");
  const [newItemPillar, setNewItemPillar] = useState<string>("P1");
  const [newItemParent, setNewItemParent] = useState<string>("G1");
  const [newItemId, setNewItemId] = useState<string>("");
  const [newItemTitle, setNewItemTitle] = useState<string>("");
  const [newItemDescription, setNewItemDescription] = useState<string>("");
  const [formError, setFormError] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const eligibleParents = useMemo(() => {
    if (newItemPillar === "top") {
      return existingNodes.filter((n) => n.pillarId === "top");
    }
    return existingNodes.filter((n) => n.pillarId === newItemPillar || n.id === "S0");
  }, [existingNodes, newItemPillar]);

  useEffect(() => {
    if (eligibleParents.length > 0 && !eligibleParents.some((p) => p.id === newItemParent)) {
      setNewItemParent(eligibleParents[0].id);
    }
  }, [eligibleParents, newItemParent]);

  if (!isOpen) return null;

  const handleSubmit = async () => {
    const trimmedId = newItemId.trim();
    const trimmedTitle = newItemTitle.trim();
    const trimmedDesc = newItemDescription.trim();

    if (!trimmedId) {
      setFormError("Node ID is required (e.g. G1_2, Sn1_2).");
      return;
    }
    if (!/^[a-zA-Z0-9_]+$/.test(trimmedId)) {
      setFormError("Node ID can only contain letters, numbers, and underscores.");
      return;
    }
    if (existingNodes.some((n) => n.id.toLowerCase() === trimmedId.toLowerCase())) {
      setFormError(`An item with ID '${trimmedId}' already exists in the diagram.`);
      return;
    }
    if (!trimmedTitle) {
      setFormError("Title is required.");
      return;
    }

    setIsSubmitting(true);
    setFormError("");

    const newNode: GsnNode = {
      id: trimmedId,
      pillarId: newItemPillar,
      type: newItemType,
      title: trimmedTitle,
      description: trimmedDesc,
      parentId: newItemParent,
    };

    try {
      const result = await createSafetyCaseNode(newNode);

      if (!result.success) {
        setFormError(result.error || "Failed to save safety case node to server.");
        return;
      }

      onAdd(newNode);
      setNewItemId("");
      setNewItemTitle("");
      setNewItemDescription("");
      onClose();
    } catch (err) {
      setFormError("An unexpected error occurred while saving the node.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md bg-card border rounded-lg p-5 shadow-lg space-y-4">
        <div className="flex items-center justify-between border-b pb-2">
          <h3 className="font-bold text-sm">Add New GSN Node</h3>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
            <FontAwesomeIcon icon={faXmark} className="h-4 w-4" />
          </button>
        </div>

        {formError && (
          <div className="p-2 text-xs text-destructive bg-destructive/10 rounded">
            {formError}
          </div>
        )}

        <div className="space-y-3 text-xs">
          <div>
            <label className="font-semibold block mb-1">Item Type</label>
            <Select value={newItemType} onValueChange={(v: GsnItemType) => setNewItemType(v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="goal">Goal (Rectangle)</SelectItem>
                <SelectItem value="strategy">Strategy (Parallelogram)</SelectItem>
                <SelectItem value="evidence">Evidence (Oval)</SelectItem>
                <SelectItem value="context">Context (Rounded Box)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <label className="font-semibold block mb-1">Pillar Assignment</label>
            <Select value={newItemPillar} onValueChange={setNewItemPillar}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="top">Top Level</SelectItem>
                {PILLARS_SUMMARY.map((p) => (
                  <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <label className="font-semibold block mb-1">Parent Node</label>
            <Select value={newItemParent} onValueChange={setNewItemParent}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {eligibleParents.map((p) => (
                  <SelectItem key={p.id} value={p.id}>{p.title}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <label className="font-semibold block mb-1">Node Identifier (ID)</label>
            <Input placeholder="e.g. G1_2, Sn2_1" value={newItemId} onChange={(e) => setNewItemId(e.target.value)} />
          </div>

          <div>
            <label className="font-semibold block mb-1">Title</label>
            <Input placeholder="e.g. G1.2: Safety Metric Assurance" value={newItemTitle} onChange={(e) => setNewItemTitle(e.target.value)} />
          </div>

          <div>
            <label className="font-semibold block mb-1">Description</label>
            <Input placeholder="Brief explanation of the goal or evidence" value={newItemDescription} onChange={(e) => setNewItemDescription(e.target.value)} />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t">
          <Button variant="outline" size="sm" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button size="sm" onClick={handleSubmit} disabled={isSubmitting}>
            {isSubmitting ? "Saving..." : "Add to Diagram"}
          </Button>
        </div>
      </div>
    </div>
  );
}