"use client";

import { Button } from "@/src/components/ui/button";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faTriangleExclamation, faXmark } from "@fortawesome/free-solid-svg-icons";

interface SafetyCaseTopGoalWarningModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function SafetyCaseTopGoalWarningModal({
  isOpen,
  onClose,
}: SafetyCaseTopGoalWarningModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md bg-card text-card-foreground border rounded-lg p-5 shadow-lg space-y-4">
        <div className="flex items-center justify-between border-b pb-2">
          <div className="flex items-center gap-2 text-amber-500">
            <FontAwesomeIcon icon={faTriangleExclamation} className="h-4 w-4" />
            <h3 className="font-bold text-sm text-foreground">Action Not Allowed</h3>
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
            <FontAwesomeIcon icon={faXmark} className="h-4 w-4" />
          </button>
        </div>

        <p className="text-xs text-muted-foreground leading-relaxed">
          The top goal (<span className="font-semibold text-foreground">G0</span>) cannot be deleted as it serves as the root of the entire safety case structure.
        </p>

        <div className="flex justify-end pt-2 border-t">
          <Button size="sm" onClick={onClose}>Understood</Button>
        </div>
      </div>
    </div>
  );
}