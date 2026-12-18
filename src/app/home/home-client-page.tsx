"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/src/components/ui/button";
import { Input } from "@/src/components/ui/input";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faPlus,
  faDiagramProject,
  faXmark,
} from "@fortawesome/free-solid-svg-icons";
import { SafetyCaseModel } from "@/src/types/safety-case-model";
import { SafetyCaseLevelModel } from "@/src/types/safety-case-level-model";
import {
  getSafetyCaseLevels,
  getSafetyCases,
  updateSafetyCase,
} from "@/src/services/safety-case-service";
import { getSafetyCaseStatuses } from "@/src/services/safety-case-status-service";
import { getGsnElements } from "@/src/services/gsn-service";
import { SafetyCaseStatusModel } from "@/src/types/safety-case-status-model";
import { GsnElementModel } from "@/src/types/gsn-element-model";
import { useUserSettingContext } from "@/src/components/context/user-setting-context";
import { AddSafetyCaseModal } from "../create-safety-case/add-safety-case-modal";
import {
  CreateSafetyCaseDiagram,
  CreateSafetyCaseDiagramRef,
} from "../create-safety-case/create-safety-case-diagram";
import { SafetyCaseDetailControl } from "@/src/app/controls/safety-case-detail";
import { CreateSafetyCaseContextMenu } from "../create-safety-case/create-safety-case-context-menu";
import { SafetyCaseDeleteModal } from "../create-safety-case/safety-case-delete-modal";
import { SafetyCaseTopGoalWarningModal } from "../create-safety-case/safety-case-top-goal-warning-modal";
import { SafetyCaseLayoutModel } from "@/src/types/safety-case-layout-model";
import { getSafetyCaseLayoutByUserId } from "@/src/services/safety-case-layout-service";

export default function HomeClientPage() {
  const { projectId, userId } = useUserSettingContext();
  const [isAddFormOpen, setIsAddFormOpen] = useState(false);
  const [selectedParentId, setSelectedParentId] = useState<number | null>(null);
  const [selectedInitialType, setSelectedInitialType] = useState<string | null>(
    null,
  );
  const [safetyCases, setSafetyCases] = useState<SafetyCaseModel[]>([]);
  const [safetyCaseLevels, setSafetyCaseLevels] = useState<
    SafetyCaseLevelModel[]
  >([]);
  const [safetyCaseStatuses, setSafetyCaseStatuses] = useState<
    SafetyCaseStatusModel[]
  >([]);
  const [savedSafetyCaseLayout, setSavedSafetyCaseLayout] = useState<SafetyCaseLayoutModel | null>(null);
  const [gsnElements, setGsnElements] = useState<GsnElementModel[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    node: SafetyCaseModel;
  } | null>(null);
  const [editingNode, setEditingNode] = useState<SafetyCaseModel | null>(null);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editStatus, setEditStatus] = useState<string>("IN PROGRESS");
  const [nodeToDelete, setNodeToDelete] = useState<SafetyCaseModel | null>(
    null,
  );
  const [selectedDetailNode, setSelectedDetailNode] =
    useState<SafetyCaseModel | null>(null);
  const [isTopGoalWarningOpen, setIsTopGoalWarningOpen] = useState(false);
  const [isCommentAutoFocus, setIsCommentAutoFocus] = useState(false);
  const diagramRef = useRef<CreateSafetyCaseDiagramRef>(null);

  useEffect(() => {
    let isMounted = true;

    async function loadSafetyCasesAndLevels() {
      if (!projectId) {
        if (isMounted) {
          setSafetyCases([]);
          setIsLoading(false);
        }
        return;
      }

      setIsLoading(true);
      try {
        const [safetyCasesResponse, safetyCaseLevelsResponse, safetyCaseStatusesResponse, gsnElementsResponse, safetyCaseLayoutResponse] = await Promise.all([
          getSafetyCases(projectId),
          getSafetyCaseLevels(),
          getSafetyCaseStatuses().catch(() => ({ safetyCaseStatuses: [] })),
          getGsnElements().catch(() => ({ gsnElements: [] })),
          getSafetyCaseLayoutByUserId(projectId, userId).catch(() => ({ safetyCaseLayout: null })),
        ]);
        if (isMounted) {
          if (safetyCasesResponse.safetyCases) {
            setSafetyCases(safetyCasesResponse.safetyCases);
          }
          if (safetyCaseLevelsResponse.safetyCaseLevels) {
            setSafetyCaseLevels(safetyCaseLevelsResponse.safetyCaseLevels);
          }
          if (safetyCaseStatusesResponse.safetyCaseStatuses) {
            setSafetyCaseStatuses(safetyCaseStatusesResponse.safetyCaseStatuses);
          }
          if (gsnElementsResponse.gsnElements) {
            setGsnElements(gsnElementsResponse.gsnElements);
          }
          if (safetyCaseLayoutResponse?.safetyCaseLayout) {
            setSavedSafetyCaseLayout(safetyCaseLayoutResponse.safetyCaseLayout);
          } else {
            setSavedSafetyCaseLayout(null);
          }
          setIsLoading(false)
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
  }, [projectId, userId]);

  const handleAddNode = (newNode: SafetyCaseModel) => {
    setSafetyCases((prev) => [...prev, newNode]);
  };

  function handleNodeClick(safetyCase: SafetyCaseModel): void {
    setContextMenu(null);
    setSelectedParentId(safetyCase.id);
    setIsAddFormOpen(false);
    setSelectedDetailNode(safetyCase);
  }

  function handleNodeContextMenu(
    safetyCase: SafetyCaseModel,
    event: React.MouseEvent,
  ): void {
    event.preventDefault();
    event.stopPropagation();
    setSelectedParentId(safetyCase.id);
    setContextMenu({
      x: event.clientX,
      y: event.clientY,
      node: safetyCase,
    });
  }

  const handleContextAddInContextOf = (
    node: SafetyCaseModel,
    type: string = "context",
  ) => {
    setSelectedParentId(node.id);
    setSelectedDetailNode(null);
    setSelectedInitialType(type);
    setIsAddFormOpen(true);
    setContextMenu(null);
  };

  const handleContextAddSupportedBy = (node: SafetyCaseModel, type: string) => {
    setSelectedDetailNode(null);
    setSelectedParentId(node.id);
    setSelectedInitialType(type);
    setIsAddFormOpen(true);
    setContextMenu(null);
  };

  const handleContextAddClaimArgumentEvidence = (
    node: SafetyCaseModel,
    type: string,
  ) => {
    setSelectedDetailNode(null);
    setSelectedParentId(node.id);
    setSelectedInitialType(type);
    setIsAddFormOpen(true);
    setContextMenu(null);
  };

  const handleSaveEditNode = () => {
    if (!editingNode) return;
    setSafetyCases((prev) => {
      const updatedList = prev.map((sc) =>
        sc.id === editingNode.id
          ? {
              ...sc,
              name: editName,
              statement: editDescription,
              status: editStatus,
            }
          : sc,
      );
      return updatedList;
    });
    if (selectedDetailNode?.id === editingNode.id) {
      setSelectedDetailNode((prev) =>
        prev
          ? {
              ...prev,
              name: editName,
              statement: editDescription,
              status: editStatus,
            }
          : null,
      );
    }
    setEditingNode(null);
  };

  const handleSaveDetailNode = async (updatedNode: SafetyCaseModel) => {
    try {
      await updateSafetyCase(updatedNode.id, updatedNode);
    } catch (err) {
      console.warn("Failed to update safety case on backend:", err);
    }
    setSafetyCases((prev) =>
      prev.map((sc) => (sc.id === updatedNode.id ? updatedNode : sc)),
    );
    setSelectedDetailNode(updatedNode);
  };

  const handleNodesUpdate = (updatedNodes: SafetyCaseModel[]) => {
    const updatedMap = new Map(updatedNodes.map((n) => [n.id, n]));
    setSafetyCases((prev) =>
      prev.map((sc) => (updatedMap.has(sc.id) ? updatedMap.get(sc.id)! : sc)),
    );
    if (selectedDetailNode && updatedMap.has(selectedDetailNode.id)) {
      setSelectedDetailNode(updatedMap.get(selectedDetailNode.id)!);
    }
  };

  const handleSelectionChange = (selectedNodes: SafetyCaseModel[]) => {
    if (selectedNodes.length > 1) {
      setSelectedDetailNode(null);
    } else if (selectedNodes.length === 1) {
      setSelectedDetailNode(selectedNodes[0]);
    }
  };

  const handleCancelDetail = () => {
    setSelectedDetailNode(null);
  };

  const handleContextDeleteNode = (node: SafetyCaseModel) => {
    setContextMenu(null);

    const isTopGoal = (node.code || "").trim().toUpperCase() === "G0";
    if (isTopGoal) {
      setIsTopGoalWarningOpen(true);
      return;
    }

    setNodeToDelete(node);
  };

  const handleNodeDeleted = (deletedId: number) => {
    setSafetyCases((prev) => prev.filter((sc) => sc.id !== deletedId));
    if (selectedDetailNode?.id === deletedId) {
      setSelectedDetailNode(null);
    }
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
              Interactive Goal Structuring Notation flow diagram & assurance
              arguments
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => diagramRef.current?.saveLayout()}
            className="h-8 gap-1.5 text-xs"
          >
            Save Layout
          </Button>

          <Button
            size="sm"
            variant="outline"
            onClick={() => diagramRef.current?.loadLayout()}
            className="h-8 gap-1.5 text-xs"
          >
            Load Layout
          </Button>

          <Button
            size="sm"
            variant="outline"
            onClick={() => diagramRef.current?.resetAutoLayout()}
            className="h-8 gap-1.5 text-xs"
          >
            Reset Layout
          </Button>

          <Button
            size="sm"
            onClick={() => {
              setSelectedDetailNode(null);
              setSelectedParentId(null);
              setSelectedInitialType(null);
              setIsAddFormOpen(true);
            }}
            disabled={isLoading || !projectId || safetyCases.length > 0}
            className="h-8 gap-1.5 text-xs"
          >
            <FontAwesomeIcon icon={faPlus} className="h-3 w-3" />
            Add Top Goal
          </Button>
        </div>
      </div>

      <div className="flex-1 w-full flex min-h-0 border rounded-lg overflow-hidden bg-background relative shadow-inner">
        <div className="flex-1 h-full min-w-0 relative">
          {!projectId ? (
            <div className="flex h-full w-full items-center justify-center">
              <div className="text-center space-y-1">
                <p className="text-sm font-semibold text-foreground">
                  No Project Selected
                </p>
                <p className="text-xs text-muted-foreground">
                  Please select a project from the top menu to view or create
                  safety cases.
                </p>
              </div>
            </div>
          ) : isLoading ? (
            <div className="flex h-full w-full items-center justify-center">
              <div className="flex flex-col items-center gap-2">
                <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                <p className="text-xs text-muted-foreground">
                  Loading safety cases...
                </p>
              </div>
            </div>
          ) : (
            <CreateSafetyCaseDiagram
              ref={diagramRef}
              safetyCases={safetyCases}
              safetyCaseLevels={safetyCaseLevels}
              onNodeClick={handleNodeClick}
              onNodeContextMenu={handleNodeContextMenu}
              onNodesUpdate={handleNodesUpdate}
              onSelectionChange={handleSelectionChange}
              gsnElements={gsnElements}
              safetyCaseStatuses={safetyCaseStatuses}
              savedSafetyCaseLayout={savedSafetyCaseLayout}
            />
          )}
        </div>

        {isAddFormOpen && projectId && (
          <AddSafetyCaseModal
            isOpen={isAddFormOpen}
            onClose={() => {
              setIsAddFormOpen(false);
              setSelectedParentId(null);
              setSelectedInitialType(null);
            }}
            onAdd={handleAddNode}
            existingNodes={safetyCases}
            projectId={Number(projectId)}
            initialParentId={selectedParentId}
            initialType={selectedInitialType}
          />
        )}

        {selectedDetailNode && !isAddFormOpen && (
          <SafetyCaseDetailControl
            node={selectedDetailNode}
            safetyCases={safetyCases}
            safetyCaseLevels={safetyCaseLevels}
            safetyCaseStatuses={safetyCaseStatuses}
            gsnElements={gsnElements}
            projectId={projectId}
            showComments={false}
            onClose={handleCancelDetail}
            onDelete={handleContextDeleteNode}
            onSave={handleSaveDetailNode}
            onNodeUpdate={handleSaveDetailNode}
          />
        )}
      </div>

      {contextMenu && (
        <CreateSafetyCaseContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          node={contextMenu.node}
          onClose={() => setContextMenu(null)}
          onAddInContextOf={handleContextAddInContextOf}
          onAddSupportedBy={handleContextAddSupportedBy}
          onAddClaimArgumentEvidence={handleContextAddClaimArgumentEvidence}
          onDelete={handleContextDeleteNode}
        />
      )}

      {editingNode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md bg-card border rounded-lg p-5 shadow-lg space-y-4">
            <div className="flex items-center justify-between border-b pb-2">
              <h3 className="font-bold text-sm">
                Edit Safety Case ({editingNode.code || editingNode.id})
              </h3>
              <button
                onClick={() => setEditingNode(null)}
                className="text-muted-foreground hover:text-foreground"
              >
                <FontAwesomeIcon icon={faXmark} className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="font-semibold block mb-1">Title</label>
                <Input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="Safety Case Title"
                />
              </div>
              <div>
                <label className="font-semibold block mb-1">Statement</label>
                <Input
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  placeholder="Statement / Description"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setEditingNode(null)}
              >
                Cancel
              </Button>
              <Button size="sm" onClick={handleSaveEditNode}>
                Save Changes
              </Button>
            </div>
          </div>
        </div>
      )}

      {nodeToDelete && (
        <SafetyCaseDeleteModal
          node={nodeToDelete}
          onClose={() => setNodeToDelete(null)}
          onDeleted={handleNodeDeleted}
        />
      )}

      <SafetyCaseTopGoalWarningModal
        isOpen={isTopGoalWarningOpen}
        onClose={() => setIsTopGoalWarningOpen(false)}
      />
    </div>
  );
}
