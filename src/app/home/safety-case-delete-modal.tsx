"use client";

import { useState } from "react";
import { Button } from "@/src/components/ui/button";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faTrash, faXmark } from "@fortawesome/free-solid-svg-icons";
import { SafetyCaseModel } from "@/src/types/safety-case-model";
import { deleteSafetyCase } from "@/src/services/safety-case-service";

interface SafetyCaseDeleteModalProps {
  node: SafetyCaseModel;
  onClose: () => void;
  onDeleted: (nodeId: number) => void;
}

export function SafetyCaseDeleteModal({
  node,
  onClose,
  onDeleted,
}: SafetyCaseDeleteModalProps) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleConfirmDelete = async () => {
    setIsDeleting(true);
    setDeleteError(null);
    try {
      const response = await deleteSafetyCase(node.id);
      if (response.success) {
        onDeleted(node.id);
        onClose();
      } else {
        setDeleteError(response.error || "Failed to delete safety case.");
      }
    } catch (error) {
      console.error("Failed to delete safety case:", error);
      setDeleteError("An unexpected error occurred while deleting the safety case.");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md bg-card text-card-foreground border rounded-lg p-5 shadow-lg space-y-4">
        <div className="flex items-center justify-between border-b pb-2">
          <div className="flex items-center gap-2 text-destructive">
            <FontAwesomeIcon icon={faTrash} className="h-4 w-4" />
            <h3 className="font-bold text-sm">Delete Safety Case</h3>
          </div>
          <button
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground"
            disabled={isDeleting}
          >
            <FontAwesomeIcon icon={faXmark} className="h-4 w-4" />
          </button>
        </div>

        {deleteError && (
          <div className="p-2 text-xs text-destructive bg-destructive/10 rounded">
            {deleteError}
          </div>
        )}

        <p className="text-xs text-muted-foreground leading-relaxed">
          Are you sure you want to delete{" "}
          <span className="font-semibold text-foreground">
            {node.code ? `${node.code}: ` : ""}
            {node.name || `Node #${node.id}`}
          </span>
          ? This action cannot be undone.
        </p>

        <div className="flex justify-end gap-2 pt-2 border-t">
          <Button variant="outline" size="sm" onClick={onClose} disabled={isDeleting}>
            Cancel
          </Button>
          <Button variant="destructive" size="sm" onClick={handleConfirmDelete} disabled={isDeleting}>
            {isDeleting ? "Deleting..." : "Delete"}
          </Button>
        </div>
      </div>
    </div>
  );
}