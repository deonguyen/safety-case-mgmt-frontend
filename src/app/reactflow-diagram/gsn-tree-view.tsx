"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/src/components/ui/button";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faChevronDown,
  faChevronRight,
} from "@fortawesome/free-solid-svg-icons";
import { GsnNode, GsnTreeNode, PILLARS_SUMMARY } from "./types";

export function buildGsnTree(nodes: GsnNode[]): GsnTreeNode[] {
  const nodeMap = new Map<string, GsnTreeNode>();
  nodes.forEach((n) => {
    nodeMap.set(n.id, { ...n, children: [] });
  });

  const roots: GsnTreeNode[] = [];
  nodeMap.forEach((node) => {
    if (node.parentId && nodeMap.has(node.parentId)) {
      nodeMap.get(node.parentId)!.children.push(node);
    } else {
      roots.push(node);
    }
  });

  return roots;
}

export function GsnTreeItem({
  node,
  allExpanded,
}: {
  node: GsnTreeNode;
  allExpanded: boolean | null;
}) {
  const [isOpen, setIsOpen] = useState(true);
  const hasChildren = node.children && node.children.length > 0;

  useEffect(() => {
    if (allExpanded !== null) {
      setIsOpen(allExpanded);
    }
  }, [allExpanded]);

  const typeBadge = useMemo(() => {
    switch (node.type) {
      case "goal":
        return (
          <span className="bg-sky-100 border border-sky-500 text-sky-800 dark:bg-sky-950 dark:border-sky-700 dark:text-sky-300 text-[10px] font-semibold px-2 py-0.5 rounded">
            Goal
          </span>
        );
      case "strategy":
        return (
          <span className="bg-amber-100 border border-amber-500 text-amber-800 dark:bg-amber-950 dark:border-amber-700 dark:text-amber-300 text-[10px] font-semibold px-2 py-0.5 rounded skew-x-[-8deg]">
            Strategy
          </span>
        );
      case "evidence":
        return (
          <span className="bg-emerald-100 border border-emerald-500 text-emerald-800 dark:bg-emerald-950 dark:border-emerald-700 dark:text-emerald-300 text-[10px] font-semibold px-2 py-0.5 rounded-full">
            Evidence
          </span>
        );
      case "context":
        return (
          <span className="bg-slate-100 border border-slate-500 text-slate-800 dark:bg-slate-800 dark:border-slate-600 dark:text-slate-300 text-[10px] font-semibold px-2 py-0.5 rounded-full">
            Context
          </span>
        );
    }
  }, [node.type]);

  const pillarName = useMemo(() => {
    if (node.pillarId === "top") return "Top Level";
    const found = PILLARS_SUMMARY.find((p) => p.id === node.pillarId);
    return found ? found.name : node.pillarId;
  }, [node.pillarId]);

  return (
    <div className="flex flex-col">
      <div className="flex items-start gap-2 rounded-md hover:bg-muted/60 transition-colors border border-transparent hover:border-border">
        {hasChildren ? (
          <button
            type="button"
            onClick={() => setIsOpen(!isOpen)}
            className="p-1 hover:bg-muted rounded text-muted-foreground hover:text-foreground mt-0.5"
            aria-label={isOpen ? "Collapse node" : "Expand node"}
          >
            <FontAwesomeIcon
              icon={isOpen ? faChevronDown : faChevronRight}
              className="w-3.5 h-3.5"
            />
          </button>
        ) : (
          <span className="w-5 h-5 inline-block" />
        )}

        <div className="flex flex-wrap items-center gap-2 flex-1">
          {typeBadge}
          <span className="font-semibold text-xs tracking-tight text-foreground">
            {node.title}
          </span>
          <span className="text-[10px] bg-muted text-muted-foreground px-1.5 py-0.5 rounded border">
            {pillarName}
          </span>
          {node.description && (
            <p className="w-full text-xs text-muted-foreground pl-1 mt-0.5">
              {node.description}
            </p>
          )}
        </div>
      </div>

      {isOpen && hasChildren && (
        <div className="ml-5 border-l-2 border-muted-foreground/20 space-y-1 mt-1">
          {node.children.map((child) => (
            <GsnTreeItem key={child.id} node={child} allExpanded={allExpanded} />
          ))}
        </div>
      )}
    </div>
  );
}

interface GsnTreeViewProps {
  treeNodes: GsnTreeNode[];
  allExpanded: boolean | null;
}

export function GsnTreeView({ treeNodes, allExpanded }: GsnTreeViewProps) {
  return (
    <div className="space-y-2">
      {treeNodes.map((root) => (
        <GsnTreeItem key={root.id} node={root} allExpanded={allExpanded} />
      ))}
    </div>
  );
}