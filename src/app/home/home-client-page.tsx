"use client";

import { useEffect, useMemo, useState } from "react";
import { Button } from "@/src/components/ui/button";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faPlus,
  faDiagramProject,
} from "@fortawesome/free-solid-svg-icons";
import { SafetyCaseModel } from "@/src/types/safety-case-model";
import { SafetyCaseLevelModel } from "@/src/types/safety-case-level-model";
import {
  getSafetyCaseLevels,
  getSafetyCases,
} from "@/src/services/safety-case-service";
import { useUserSettingContext } from "@/src/components/context/user-setting-context";
import { AddSafetyCaseModal } from "../reactflow-diagram/add-safety-case-modal";
import { SafetyCaseDiagram } from "../reactflow-diagram/safety-case-diagram";

export default function HomeClientPage() {
  const { projectId } = useUserSettingContext();
  const [isAddFormOpen, setIsAddFormOpen] = useState(false);
  const [selectedParentId, setSelectedParentId] = useState<number | null>(null);
  const [viewMode, setViewMode] = useState<"gsn" | "tree">("gsn");
  const [allExpanded, setAllExpanded] = useState<boolean | null>(null);
  const [safetyCases, setSafetyCases] = useState<SafetyCaseModel[]>([]);
  const [safetyCaseLevels, setSafetyCaseLevels] = useState<SafetyCaseLevelModel[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    let isMounted = true;

    async function loadSafetyCasesAndLevels() {
      setIsLoading(true);
      try {
        const [casesResponse, levelsResponse] = await Promise.all([
          getSafetyCases(
            undefined,
            undefined,
            projectId ? Number(projectId) : undefined,
          ),
          getSafetyCaseLevels(),
        ]);
        if (isMounted) {
          if (casesResponse.safetyCases) {
            setSafetyCases(casesResponse.safetyCases);
          }
          if (levelsResponse.safetyCaseLevels) {
            setSafetyCaseLevels(levelsResponse.safetyCaseLevels);
          }
        }
      } catch (error) {
        console.error("Failed to load safety cases:", error);
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    loadSafetyCasesAndLevels();

    return () => {
      isMounted = false;
    };
  }, [projectId]);

  const handleAddNode = (newNode: SafetyCaseModel) => {
    setSafetyCases((prev) => [...prev, newNode]);
  };

  
  function handleNodeClick(safetyCase: SafetyCaseModel): void {
     setSelectedParentId(safetyCase.id);
    setIsAddFormOpen(true);
  }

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
            onClick={() => {
              setSelectedParentId(null);
              setIsAddFormOpen(true);
            }}
            className="h-8 gap-1.5 text-xs"
          >
            <FontAwesomeIcon icon={faPlus} className="h-3 w-3" />
            Add GSN Node
          </Button>
        </div>
      </div>

      <div className="flex-1 w-full border rounded-lg overflow-hidden bg-background relative shadow-inner">
        {isLoading ? (
          <div className="flex h-full w-full items-center justify-center">
            <div className="flex flex-col items-center gap-2">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
              <p className="text-xs text-muted-foreground">Loading safety cases...</p>
            </div>
          </div>
        ) : (
          <SafetyCaseDiagram
            safetyCases={safetyCases}
            levels={safetyCaseLevels}
            onNodeClick={handleNodeClick}
          />
        )}
      </div>

      <AddSafetyCaseModal
        isOpen={isAddFormOpen}
        onClose={() => {
          setIsAddFormOpen(false);
          setSelectedParentId(null);
        }}
        onAdd={handleAddNode}
        existingNodes={safetyCases}
        initialParentId={selectedParentId}
      />
    </div>
  );
}
