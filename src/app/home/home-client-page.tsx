"use client";

import { useMemo, useState } from "react";
import { Button } from "@/src/components/ui/button";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faPlus,
  faDiagramProject,
} from "@fortawesome/free-solid-svg-icons";
import { GsnNode, INITIAL_GSN_NODES } from "@/src/app/reactflow-diagram/types";
import { GsnFlowDiagram } from "@/src/app/reactflow-diagram/gsn-flow-diagram";
import { buildGsnTree, GsnTreeView } from "@/src/app/reactflow-diagram/gsn-tree-view";
import { AddGsnNodeModal } from "@/src/app/reactflow-diagram/add-gsn-node-modal";

export default function HomeClientPage() {
  const [gsnNodes, setGsnNodes] = useState<GsnNode[]>(INITIAL_GSN_NODES);
  const [isAddFormOpen, setIsAddFormOpen] = useState(false);
  const [viewMode, setViewMode] = useState<"gsn" | "tree">("gsn");
  const [allExpanded, setAllExpanded] = useState<boolean | null>(null);

  const treeNodes = useMemo(() => buildGsnTree(gsnNodes), [gsnNodes]);

  const handleAddNode = (newNode: GsnNode) => {
    setGsnNodes((prev) => [...prev, newNode]);
  };

  return (
    <div className="flex flex-col w-full h-[calc(100vh-5rem)] p-4 gap-3">
      <div className="flex flex-wrap items-center justify-between gap-4 bg-card border rounded-lg px-4 py-3 shrink-0 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-primary/10 rounded-md text-primary">
            <FontAwesomeIcon icon={faDiagramProject} className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight">
              Safety Case Assurance (GSN)
            </h1>
            <p className="text-xs text-muted-foreground">
              Interactive Goal Structuring Notation flow diagram & assurance arguments
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center border rounded-md p-0.5 bg-muted/40">
            <Button
              size="sm"
              variant={viewMode === "gsn" ? "default" : "ghost"}
              className="h-7 text-xs"
              onClick={() => setViewMode("gsn")}
            >
              Flow Diagram
            </Button>
            <Button
              size="sm"
              variant={viewMode === "tree" ? "default" : "ghost"}
              className="h-7 text-xs"
              onClick={() => setViewMode("tree")}
            >
              Tree View
            </Button>
          </div>

          <Button
            size="sm"
            onClick={() => setIsAddFormOpen(true)}
            className="h-8 gap-1.5 text-xs"
          >
            <FontAwesomeIcon icon={faPlus} className="h-3 w-3" />
            Add GSN Node
          </Button>
        </div>
      </div>

      <div className="flex-1 w-full border rounded-lg overflow-hidden bg-background relative shadow-inner">
        {viewMode === "gsn" ? (
          <GsnFlowDiagram gsnNodes={gsnNodes} />
        ) : (
          <div className="h-full overflow-y-auto p-4 space-y-2">
            <div className="flex gap-2 mb-3">
              <Button
                size="sm"
                variant="outline"
                onClick={() => setAllExpanded(true)}
              >
                Expand All
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setAllExpanded(false)}
              >
                Collapse All
              </Button>
            </div>
            <GsnTreeView treeNodes={treeNodes} allExpanded={allExpanded} />
          </div>
        )}
      </div>

      <AddGsnNodeModal
        isOpen={isAddFormOpen}
        onClose={() => setIsAddFormOpen(false)}
        onAdd={handleAddNode}
        existingNodes={gsnNodes}
      />
    </div>
  );
}
