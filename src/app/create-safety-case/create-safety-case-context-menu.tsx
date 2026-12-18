"use client";

import { useEffect, useRef } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faPlus,
  faTrash,
  faChevronRight,
} from "@fortawesome/free-solid-svg-icons";
import { SafetyCaseModel } from "@/src/types/safety-case-model";

interface SafetyCaseContextMenuProps {
  x: number;
  y: number;
  node: SafetyCaseModel;
  onClose: () => void;
  onAddInContextOf: (node: SafetyCaseModel, type: string) => void;
  onAddSupportedBy: (node: SafetyCaseModel, type: string) => void;
  onAddClaimArgumentEvidence?: (node: SafetyCaseModel, type: string) => void;
  onDelete: (node: SafetyCaseModel) => void;
}

export function CreateSafetyCaseContextMenu({
  x,
  y,
  node,
  onClose,
  onAddInContextOf,
  onAddSupportedBy,
  onAddClaimArgumentEvidence,
  onDelete,
}: SafetyCaseContextMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && menuRef.current.contains(e.target as Node)) {
        return;
      }
      onClose();
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };

    const timer = setTimeout(() => {
      window.addEventListener("click", handleClickOutside);
      window.addEventListener("contextmenu", handleClickOutside);
    }, 0);

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      clearTimeout(timer);
      window.removeEventListener("click", handleClickOutside);
      window.removeEventListener("contextmenu", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  const topPos = Math.max(10, Math.min(y, (typeof window !== "undefined" ? window.innerHeight : 800) - 220));
  const leftPos = Math.max(10, Math.min(x, (typeof window !== "undefined" ? window.innerWidth : 1200) - 200));

  return (
    <div
      ref={menuRef}
      style={{ top: `${topPos}px`, left: `${leftPos}px` }}
      className="fixed z-50 min-w-[170px] bg-card text-card-foreground border border-border rounded-md shadow-lg py-1 text-xs select-none"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="px-3 py-1.5 font-semibold text-muted-foreground border-b border-border/50 truncate max-w-[200px]">
        {node.code ? `${node.code}: ` : ""}
        {node.name || `Node #${node.id}`}
      </div>

      <div className="relative group/context-submenu">
        <button
          type="button"
          className="w-full flex items-center justify-between gap-2 px-3 py-2 hover:bg-accent hover:text-accent-foreground text-left transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2.5">
            <FontAwesomeIcon icon={faPlus} className="h-3.5 w-3.5 text-primary" />
            <span>InContextOf</span>
          </div>
          <FontAwesomeIcon icon={faChevronRight} className="h-2.5 w-2.5 text-muted-foreground" />
        </button>
        <div className="hidden group-hover/context-submenu:flex flex-col absolute left-full top-0 ml-0.5 min-w-[140px] bg-card text-card-foreground border border-border rounded-md shadow-lg py-1 text-xs z-50">
          <button
            type="button"
            className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-accent hover:text-accent-foreground text-left transition-colors cursor-pointer"
            onClick={() => onAddInContextOf(node, "context")}
          >
            <span className="w-2.5 h-2.5 bg-slate-400 rounded-xs inline-block shrink-0" />
            <span>Context</span>
          </button>
          <button
            type="button"
            className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-accent hover:text-accent-foreground text-left transition-colors cursor-pointer"
            onClick={() => onAddInContextOf(node, "assumption")}
          >
            <span className="w-2.5 h-2.5 bg-indigo-500 rounded-full inline-block shrink-0" />
            <span>Assumption</span>
          </button>
          <button
            type="button"
            className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-accent hover:text-accent-foreground text-left transition-colors cursor-pointer"
            onClick={() => onAddInContextOf(node, "justification")}
          >
            <span className="w-2.5 h-2.5 bg-sky-600 rounded-xs inline-block shrink-0" />
            <span>Justification</span>
          </button>
        </div>
      </div>

      <div className="relative group/supportedby-submenu">
        <button
          type="button"
          className="w-full flex items-center justify-between gap-2 px-3 py-2 hover:bg-accent hover:text-accent-foreground text-left transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2.5">
            <FontAwesomeIcon icon={faPlus} className="h-3.5 w-3.5 text-primary" />
            <span>SupportedBy</span>
          </div>
          <FontAwesomeIcon icon={faChevronRight} className="h-2.5 w-2.5 text-muted-foreground" />
        </button>
        <div className="hidden group-hover/supportedby-submenu:flex flex-col absolute left-full top-0 ml-0.5 min-w-[140px] bg-card text-card-foreground border border-border rounded-md shadow-lg py-1 text-xs z-50">
          <button
            type="button"
            className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-accent hover:text-accent-foreground text-left transition-colors cursor-pointer"
            onClick={() => onAddSupportedBy(node, "goal")}
          >
            <span className="w-2.5 h-2.5 bg-sky-500 rounded-none inline-block shrink-0" />
            <span>Sub Goal</span>
          </button>
          <button
            type="button"
            className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-accent hover:text-accent-foreground text-left transition-colors cursor-pointer"
            onClick={() => onAddSupportedBy(node, "strategy")}
          >
            <span className="w-2.5 h-2.5 bg-amber-500 skew-x-[-8deg] rounded-none inline-block shrink-0" />
            <span>Strategy</span>
          </button>
          <button
            type="button"
            className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-accent hover:text-accent-foreground text-left transition-colors cursor-pointer"
            onClick={() => onAddSupportedBy(node, "solution")}
          >
            <span className="w-2.5 h-2.5 bg-emerald-500 rounded-full inline-block shrink-0" />
            <span>Solution</span>
          </button>
        </div>
      </div>

      <div className="relative group/cae-submenu">
        <button
          type="button"
          className="w-full flex items-center justify-between gap-2 px-3 py-2 hover:bg-accent hover:text-accent-foreground text-left transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2.5">
            <FontAwesomeIcon icon={faPlus} className="h-3.5 w-3.5 text-primary" />
            <span>Claim-Argument-Evidence</span>
          </div>
          <FontAwesomeIcon icon={faChevronRight} className="h-2.5 w-2.5 text-muted-foreground" />
        </button>
        <div className="hidden group-hover/cae-submenu:flex flex-col absolute left-full top-0 ml-0.5 min-w-[140px] bg-card text-card-foreground border border-border rounded-md shadow-lg py-1 text-xs z-50">
          <button
            type="button"
            className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-accent hover:text-accent-foreground text-left transition-colors cursor-pointer"
            onClick={() =>
              onAddClaimArgumentEvidence
                ? onAddClaimArgumentEvidence(node, "claim")
                : onAddSupportedBy(node, "claim")
            }
          >
            <span className="w-2.5 h-2.5 bg-sky-500 rounded-full inline-block shrink-0" />
            <span>Claim</span>
          </button>
          <button
            type="button"
            className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-accent hover:text-accent-foreground text-left transition-colors cursor-pointer"
            onClick={() =>
              onAddClaimArgumentEvidence
                ? onAddClaimArgumentEvidence(node, "argument")
                : onAddSupportedBy(node, "argument")
            }
          >
            <span className="w-2.5 h-2.5 bg-amber-500 rounded-xs inline-block shrink-0" />
            <span>Argument</span>
          </button>
          <button
            type="button"
            className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-accent hover:text-accent-foreground text-left transition-colors cursor-pointer"
            onClick={() =>
              onAddClaimArgumentEvidence
                ? onAddClaimArgumentEvidence(node, "evidence")
                : onAddSupportedBy(node, "evidence")
            }
          >
            <span className="w-2.5 h-2.5 bg-emerald-500 rounded-none inline-block shrink-0" />
            <span>Evidence</span>
          </button>
        </div>
      </div>
      <div className="border-t border-border/50 my-1" />
      <button
        type="button"
        className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-destructive/10 text-destructive text-left transition-colors cursor-pointer"
        onClick={() => onDelete(node)}
      >
        <FontAwesomeIcon icon={faTrash} className="h-3.5 w-3.5 text-destructive" />
        <span>Delete</span>
      </button>
    </div>
  );
}