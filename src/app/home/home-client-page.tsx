"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/src/components/ui/button";
import { Input } from "@/src/components/ui/input";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faPlus,
  faDiagramProject,
  faEdit,
  faTrash,
  faComment,
  faXmark,
  faChevronRight,
  faTriangleExclamation,
} from "@fortawesome/free-solid-svg-icons";
import { SafetyCaseModel } from "@/src/types/safety-case-model";
import { SafetyCaseLevelModel } from "@/src/types/safety-case-level-model";
import {
  deleteSafetyCase,
  getSafetyCaseLevels,
  getSafetyCases,
} from "@/src/services/safety-case-service";
import {
  createSafetyCaseComment,
  deleteSafetyCaseComment,
  getSafetyCaseComments,
} from "@/src/services/safety-case-comment-service";
import { SafetyCaseCommentModel } from "@/src/types/safety-case-comment-model";
import { useUserSettingContext } from "@/src/components/context/user-setting-context";
import { AddSafetyCaseModal } from "../reactflow-diagram/add-safety-case-modal";
import { SafetyCaseDiagram } from "../reactflow-diagram/safety-case-diagram";

export default function HomeClientPage() {
  const { projectId } = useUserSettingContext();
  const [isAddFormOpen, setIsAddFormOpen] = useState(false);
  const [selectedParentId, setSelectedParentId] = useState<number | null>(null);
  const [selectedInitialType, setSelectedInitialType] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"gsn" | "tree">("gsn");
  const [allExpanded, setAllExpanded] = useState<boolean | null>(null);
  const [safetyCases, setSafetyCases] = useState<SafetyCaseModel[]>([]);
  const [safetyCaseLevels, setSafetyCaseLevels] = useState<
    SafetyCaseLevelModel[]
  >([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    node: SafetyCaseModel;
  } | null>(null);
  const [editingNode, setEditingNode] = useState<SafetyCaseModel | null>(null);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [nodeToDelete, setNodeToDelete] = useState<SafetyCaseModel | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isTopGoalWarningOpen, setIsTopGoalWarningOpen] = useState(false);
  const [viewingCommentNode, setViewingCommentNode] =
    useState<SafetyCaseModel | null>(null);
  const [comments, setComments] = useState<SafetyCaseCommentModel[]>([]);
  const [isLoadingComments, setIsLoadingComments] = useState(false);
  const [threadCommentText, setThreadCommentText] = useState("");
  const [isPostingComment, setIsPostingComment] = useState(false);
  const [threadError, setThreadError] = useState<string | null>(null);
  const commentInputRef = useRef<HTMLTextAreaElement>(null);
  const lastMousePos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const menuRef = useRef<HTMLDivElement>(null);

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

  useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      lastMousePos.current = { x: e.clientX, y: e.clientY };
    };
    window.addEventListener("pointerdown", handlePointerDown);
    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
    };
  }, []);

  useEffect(() => {
    if (!contextMenu) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && menuRef.current.contains(e.target as Node)) {
        return;
      }
      setContextMenu(null);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setContextMenu(null);
    };

    // Delay attaching listeners so the click that opened the menu doesn't immediately close it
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
  }, [contextMenu]);

  useEffect(() => {
    if (!viewingCommentNode) {
      setComments([]);
      return;
    }

    let isMounted = true;
    async function loadNodeComments() {
      setIsLoadingComments(true);
      setThreadError(null);
      try {
        const res = await getSafetyCaseComments(undefined, 100, viewingCommentNode!.id);
        if (isMounted) {
          if (res.safetyCaseComments) {
            setComments(res.safetyCaseComments);
          } else if (res.error) {
            setThreadError(res.error);
          }
        }
      } catch (err) {
        console.error("Failed to load comments:", err);
        if (isMounted) setThreadError("Failed to load comments.");
      } finally {
        if (isMounted) setIsLoadingComments(false);
      }
    }

    loadNodeComments();
    return () => {
      isMounted = false;
    };
  }, [viewingCommentNode]);

  const handleAddNode = (newNode: SafetyCaseModel) => {
    setSafetyCases((prev) => [...prev, newNode]);
  };

  function handleNodeClick(
    arg1: SafetyCaseModel | React.MouseEvent | unknown,
    arg2?: SafetyCaseModel | React.MouseEvent | unknown,
  ): void {
    let event: React.MouseEvent | MouseEvent | null = null;
    let rawNode: unknown = null;

    if (arg1 && typeof arg1 === "object" && "clientX" in arg1) {
      event = arg1 as React.MouseEvent;
      rawNode = arg2;
    } else {
      rawNode = arg1;
      if (arg2 && typeof arg2 === "object" && "clientX" in arg2) {
        event = arg2 as React.MouseEvent;
      }
    }

    event?.stopPropagation?.();
    event?.preventDefault?.();

    const raw = rawNode as any;
    if (!raw) return;

    let safetyCase: SafetyCaseModel | undefined;
    if (
      raw.statement !== undefined ||
      raw.level_id !== undefined ||
      raw.code !== undefined
    ) {
      safetyCase = raw as SafetyCaseModel;
    } else if (raw.data?.safetyCase) {
      safetyCase = raw.data.safetyCase;
    } else if (
      raw.data?.statement !== undefined ||
      raw.data?.name !== undefined
    ) {
      safetyCase = raw.data as SafetyCaseModel;
    } else if (raw.id !== undefined) {
      safetyCase =
        safetyCases.find((sc) => String(sc.id) === String(raw.id)) || raw;
    } else {
      safetyCase = raw as SafetyCaseModel;
    }

    const x =
      event?.clientX ??
      (lastMousePos.current.x > 0 ? lastMousePos.current.x : 200);
    const y =
      event?.clientY ??
      (lastMousePos.current.y > 0 ? lastMousePos.current.y : 200);
    setContextMenu({ x, y, node: safetyCase });
  }

  const handleContextAddNode = (node: SafetyCaseModel) => {
    setViewingCommentNode(null);
    setSelectedParentId(node.id);
    setSelectedInitialType(null);
    setIsAddFormOpen(true);
    setContextMenu(null);
  };

  const handleContextAddInContextOf = (node: SafetyCaseModel, type: string = "context") => {
    setSelectedParentId(node.id);
    setSelectedInitialType(type);
    setIsAddFormOpen(true);
    setContextMenu(null);
  };

  const handleContextAddSupportedBy = (node: SafetyCaseModel, type: string) => {
    setViewingCommentNode(null);
    setSelectedParentId(node.id);
    setSelectedInitialType(type);
    setIsAddFormOpen(true);
    setContextMenu(null);
  };

  const handleContextEditNode = (node: SafetyCaseModel) => {
    setEditingNode(node);
    setEditName(node.name || "");
    setEditDescription(node.statement || "");
    setContextMenu(null);
  };

  const handleSaveEditNode = () => {
    if (!editingNode) return;
    setSafetyCases((prev) =>
      prev.map((sc) =>
        sc.id === editingNode.id
          ? { ...sc, name: editName, statement: editDescription }
          : sc,
      ),
    );
    setEditingNode(null);
  };

  const handleContextAddComment = (node: SafetyCaseModel) => {
    setContextMenu(null);
    setIsAddFormOpen(false);
    setViewingCommentNode(node);
    setThreadCommentText("");
    setThreadError(null);
    setTimeout(() => commentInputRef.current?.focus(), 50);
  };

  const handleContextViewComment = (node: SafetyCaseModel) => {
    setIsAddFormOpen(false);
    setContextMenu(null);
    setViewingCommentNode(node);
    setThreadCommentText("");
    setThreadError(null);
  };

  const handlePostThreadComment = async () => {
    if (!viewingCommentNode || !threadCommentText.trim()) return;
    setIsPostingComment(true);
    setThreadError(null);
    try {
      const res = await createSafetyCaseComment({
        safety_case_id: viewingCommentNode.id,
        comment: threadCommentText.trim(),
      });
      if (res.success && res.safetyCaseComment) {
        setComments((prev) => [...prev, res.safetyCaseComment!]);
        setThreadCommentText("");
      } else {
        setThreadError(res.error || "Failed to post comment.");
      }
    } catch (err) {
      console.error("Failed to post comment:", err);
      setThreadError("An unexpected error occurred while posting comment.");
    } finally {
      setIsPostingComment(false);
    }
  };

  const handleDeleteThreadComment = async (commentId: number) => {
    try {
      const res = await deleteSafetyCaseComment(commentId);
      if (res.success) {
        setComments((prev) => prev.filter((c) => c.id !== commentId));
      } else {
        alert(res.error || "Failed to delete comment.");
      }
    } catch (err) {
      console.error("Failed to delete comment:", err);
    }
  };

  const handleSaveComment = async () => {
    if (!commentingNode || !commentText.trim()) return;

    setIsSavingComment(true);
    setCommentError(null);

    try {
      const response = await createSafetyCaseComment({
        safety_case_id: commentingNode.id,
        comment: commentText.trim(),
      });

      if (response.success) {
        if (viewingCommentNode?.id === commentingNode.id && response.safetyCaseComment) {
          setComments((prev) => [...prev, response.safetyCaseComment!]);
        }
        setCommentingNode(null);
        setCommentText("");
      } else {
        setCommentError(response.error || "Failed to save comment.");
      }
    } catch (error) {
      console.error("Failed to save comment:", error);
      setCommentError("An unexpected error occurred while saving the comment.");
    } finally {
      setIsSavingComment(false);
    }
  };

  const handleContextDeleteNode = (node: SafetyCaseModel) => {
    setContextMenu(null);

    const isTopGoal = (node.code || "").trim().toUpperCase() === "G0";
    if (isTopGoal) {
      setIsTopGoalWarningOpen(true);
      return;
    }

    setDeleteError(null);
    setNodeToDelete(node);
  };

  const handleConfirmDelete = async () => {
    if (!nodeToDelete) return;

    setIsDeleting(true);
    setDeleteError(null);
    try {
      const response = await deleteSafetyCase(nodeToDelete.id);
      if (response.success) {
        setSafetyCases((prev) => prev.filter((sc) => sc.id !== nodeToDelete.id));
        setNodeToDelete(null);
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
              setViewingCommentNode(null);
              setSelectedParentId(null);
              setSelectedInitialType(null);
              setIsAddFormOpen(true);
            }}
            className="h-8 gap-1.5 text-xs"
          >
            <FontAwesomeIcon icon={faPlus} className="h-3 w-3" />
            Add GSN Node
          </Button>
        </div>
      </div>

      <div className="flex-1 w-full flex min-h-0 border rounded-lg overflow-hidden bg-background relative shadow-inner">
        <div className="flex-1 h-full min-w-0 relative">
          {isLoading ? (
            <div className="flex h-full w-full items-center justify-center">
              <div className="flex flex-col items-center gap-2">
                <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                <p className="text-xs text-muted-foreground">
                  Loading safety cases...
                </p>
              </div>
            </div>
          ) : (
            <SafetyCaseDiagram
              safetyCases={safetyCases}
              levels={safetyCaseLevels}
              onNodeClick={handleNodeClick}
              storageKey={
                projectId
                  ? `safety_case_diagram_layout_${projectId}`
                  : "safety_case_diagram_layout"
              }
              {...({ onNodeContextMenu: handleNodeClick } as any)}
            />
          )}
        </div>

        {isAddFormOpen && (
          <AddSafetyCaseModal
            isOpen={isAddFormOpen}
            onClose={() => {
              setIsAddFormOpen(false);
              setSelectedParentId(null);
              setSelectedInitialType(null);
            }}
            onAdd={handleAddNode}
            existingNodes={safetyCases}
            initialParentId={selectedParentId}
            initialType={selectedInitialType}
          />
        )}

        {viewingCommentNode && (
          <div className="w-[360px] md:w-[400px] h-full border-l bg-card flex flex-col z-20 shrink-0 shadow-lg">
            <div className="flex items-center justify-between px-4 py-2.5 border-b bg-muted/40 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <FontAwesomeIcon icon={faComment} className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                <h3 className="font-semibold text-xs truncate">
                  Comments - {viewingCommentNode.code ? `${viewingCommentNode.code}: ` : ""}
                  {viewingCommentNode.name || `Node #${viewingCommentNode.id}`}
                </h3>
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                onClick={() => setViewingCommentNode(null)}
                title="Close comments"
              >
                <FontAwesomeIcon icon={faXmark} className="h-3.5 w-3.5" />
              </Button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-3 min-h-0 text-xs">
              {isLoadingComments ? (
                <div className="flex h-32 items-center justify-center">
                  <p className="text-xs text-muted-foreground">Loading comments...</p>
                </div>
              ) : threadError ? (
                <div className="p-2 text-xs text-destructive bg-destructive/10 rounded">
                  {threadError}
                </div>
              ) : comments.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-48 text-center text-muted-foreground gap-1.5">
                  <FontAwesomeIcon icon={faComment} className="h-6 w-6 opacity-30" />
                  <p>No comments yet for this node.</p>
                  <p className="text-[11px] text-muted-foreground/80">Start the conversation below.</p>
                </div>
              ) : (
                comments.map((c) => (
                  <div key={c.id} className="p-2.5 rounded-lg border bg-background/60 space-y-1.5">
                    <div className="flex items-center justify-between gap-1 text-[11px] text-muted-foreground border-b border-border/50 pb-1">
                      <span className="font-medium text-foreground">
                        {c.user_name || (c.created_by ? `User #${c.created_by}` : "Commenter")}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span>
                          {c.created_at
                            ? new Date(c.created_at).toLocaleString([], {
                                month: "short",
                                day: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                              })
                            : ""}
                        </span>
                        <button
                          type="button"
                          className="text-muted-foreground hover:text-destructive p-0.5 transition-colors cursor-pointer"
                          title="Delete comment"
                          onClick={() => handleDeleteThreadComment(c.id)}
                        >
                          <FontAwesomeIcon icon={faTrash} className="h-2.5 w-2.5" />
                        </button>
                      </div>
                    </div>
                    <p className="text-xs whitespace-pre-wrap break-words leading-relaxed text-foreground">
                      {c.comment}
                    </p>
                  </div>
                ))
              )}
            </div>

            <div className="p-3 border-t bg-muted/20 shrink-0 space-y-2">
              <textarea
                ref={commentInputRef}
                value={threadCommentText}
                onChange={(e) => setThreadCommentText(e.target.value)}
                placeholder="Write a comment..."
                rows={3}
                disabled={isPostingComment}
                className="flex w-full rounded-md border border-input bg-background p-2 text-xs ring-offset-background placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-50 resize-none"
              />
              <div className="flex items-center justify-end">
                <Button
                  size="sm"
                  className="h-7 text-xs px-3"
                  onClick={handlePostThreadComment}
                  disabled={!threadCommentText.trim() || isPostingComment}
                >
                  {isPostingComment ? "Posting..." : "Post Comment"}
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>

      {contextMenu && (
        <div
          ref={menuRef}
          style={{
            top: `${Math.max(10, Math.min(contextMenu.y, (typeof window !== "undefined" ? window.innerHeight : 800) - 220))}px`,
            left: `${Math.max(10, Math.min(contextMenu.x, (typeof window !== "undefined" ? window.innerWidth : 1200) - 200))}px`,
          }}
          className="fixed z-50 min-w-[170px] bg-card text-card-foreground border border-border rounded-md shadow-lg py-1 text-xs select-none"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="px-3 py-1.5 font-semibold text-muted-foreground border-b border-border/50 truncate max-w-[200px]">
            {contextMenu.node.code ? `${contextMenu.node.code}: ` : ""}
            {contextMenu.node.name || `Node #${contextMenu.node.id}`}
          </div>
          <div className="relative group/context-submenu">
            <button
              type="button"
              className="w-full flex items-center justify-between gap-2 px-3 py-2 hover:bg-accent hover:text-accent-foreground text-left transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2.5">
                <FontAwesomeIcon
                  icon={faPlus}
                  className="h-3.5 w-3.5 text-primary"
                />
                <span>InContextOf</span>
              </div>
              <FontAwesomeIcon
                icon={faChevronRight}
                className="h-2.5 w-2.5 text-muted-foreground"
              />
            </button>
            <div className="hidden group-hover/context-submenu:flex flex-col absolute left-full top-0 ml-0.5 min-w-[140px] bg-card text-card-foreground border border-border rounded-md shadow-lg py-1 text-xs z-50">
              <button
                type="button"
                className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-accent hover:text-accent-foreground text-left transition-colors cursor-pointer"
                onClick={() => handleContextAddInContextOf(contextMenu.node, "context")}
              >
                <span className="w-2.5 h-2.5 bg-slate-400 rounded-xs inline-block shrink-0" />
                <span>Context</span>
              </button>
              <button
                type="button"
                className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-accent hover:text-accent-foreground text-left transition-colors cursor-pointer"
                onClick={() => handleContextAddInContextOf(contextMenu.node, "assumption")}
              >
                <span className="w-2.5 h-2.5 bg-indigo-500 rounded-full inline-block shrink-0" />
                <span>Assumption</span>
              </button>
              <button
                type="button"
                className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-accent hover:text-accent-foreground text-left transition-colors cursor-pointer"
                onClick={() => handleContextAddInContextOf(contextMenu.node, "justification")}
              >
                <span className="w-2.5 h-2.5 bg-sky-600 rounded-xs inline-block shrink-0" />
                <span>Justification</span>
              </button>
            </div>
          </div>
          <div className="relative group/submenu">
            <button
              type="button"
              className="w-full flex items-center justify-between gap-2 px-3 py-2 hover:bg-accent hover:text-accent-foreground text-left transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2.5">
                <FontAwesomeIcon
                  icon={faPlus}
                  className="h-3.5 w-3.5 text-primary"
                />
                <span>SupportedBy</span>
              </div>
              <FontAwesomeIcon
                icon={faChevronRight}
                className="h-2.5 w-2.5 text-muted-foreground"
              />
            </button>
            <div className="hidden group-hover/submenu:flex flex-col absolute left-full top-0 ml-0.5 min-w-[140px] bg-card text-card-foreground border border-border rounded-md shadow-lg py-1 text-xs z-50">
              <button
                type="button"
                className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-accent hover:text-accent-foreground text-left transition-colors cursor-pointer"
                onClick={() => handleContextAddSupportedBy(contextMenu.node, "goal")}
              >
                <span className="w-2.5 h-2.5 bg-sky-500 rounded-none inline-block shrink-0" />
                <span>Sub Goal</span>
              </button>
              <button
                type="button"
                className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-accent hover:text-accent-foreground text-left transition-colors cursor-pointer"
                onClick={() => handleContextAddSupportedBy(contextMenu.node, "strategy")}
              >
                <span className="w-2.5 h-2.5 bg-amber-500 skew-x-[-8deg] rounded-none inline-block shrink-0" />
                <span>Strategy</span>
              </button>
              <button
                type="button"
                className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-accent hover:text-accent-foreground text-left transition-colors cursor-pointer"
                onClick={() => handleContextAddSupportedBy(contextMenu.node, "solution")}
              >
                <span className="w-2.5 h-2.5 bg-emerald-500 rounded-full inline-block shrink-0" />
                <span>Solution</span>
              </button>
            </div>
          </div>
          <button
            type="button"
            className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-accent hover:text-accent-foreground text-left transition-colors cursor-pointer"
            onClick={() => handleContextEditNode(contextMenu.node)}
          >
            <FontAwesomeIcon
              icon={faEdit}
              className="h-3.5 w-3.5 text-blue-500"
            />
            <span>Edit</span>
          </button>
          <button
            type="button"
            className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-accent hover:text-accent-foreground text-left transition-colors cursor-pointer"
            onClick={() => handleContextAddComment(contextMenu.node)}
          >
            <FontAwesomeIcon
              icon={faComment}
              className="h-3.5 w-3.5 text-amber-500"
            />
            <span>Add Comment</span>
          </button>
          <button
            type="button"
            className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-accent hover:text-accent-foreground text-left transition-colors cursor-pointer"
            onClick={() => handleContextViewComment(contextMenu.node)}
          >
            <FontAwesomeIcon
              icon={faComment}
              className="h-3.5 w-3.5 text-amber-500"
            />
            <span>View Comment</span>
          </button>
          <div className="border-t border-border/50 my-1" />
          <button
            type="button"
            className="w-full flex items-center gap-2.5 px-3 py-2 hover:bg-destructive/10 text-destructive text-left transition-colors cursor-pointer"
            onClick={() => handleContextDeleteNode(contextMenu.node)}
          >
            <FontAwesomeIcon
              icon={faTrash}
              className="h-3.5 w-3.5 text-destructive"
            />
            <span>Delete</span>
          </button>
        </div>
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

      {/* Delete Confirmation Modal */}
      {nodeToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md bg-card text-card-foreground border rounded-lg p-5 shadow-lg space-y-4">
            <div className="flex items-center justify-between border-b pb-2">
              <div className="flex items-center gap-2 text-destructive">
                <FontAwesomeIcon icon={faTrash} className="h-4 w-4" />
                <h3 className="font-bold text-sm">Delete Safety Case</h3>
              </div>
              <button
                onClick={() => {
                  if (!isDeleting) setNodeToDelete(null);
                }}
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
                {nodeToDelete.code ? `${nodeToDelete.code}: ` : ""}
                {nodeToDelete.name || `Node #${nodeToDelete.id}`}
              </span>
              ? This action cannot be undone.
            </p>

            <div className="flex justify-end gap-2 pt-2 border-t">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setNodeToDelete(null)}
                disabled={isDeleting}
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
              >
                {isDeleting ? "Deleting..." : "Delete"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Top Goal (G0) Cannot Be Deleted Warning Modal */}
      {isTopGoalWarningOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md bg-card text-card-foreground border rounded-lg p-5 shadow-lg space-y-4">
            <div className="flex items-center justify-between border-b pb-2">
              <div className="flex items-center gap-2 text-amber-500">
                <FontAwesomeIcon
                  icon={faTriangleExclamation}
                  className="h-4 w-4"
                />
                <h3 className="font-bold text-sm text-foreground">
                  Action Not Allowed
                </h3>
              </div>
              <button
                onClick={() => setIsTopGoalWarningOpen(false)}
                className="text-muted-foreground hover:text-foreground"
              >
                <FontAwesomeIcon icon={faXmark} className="h-4 w-4" />
              </button>
            </div>

            <p className="text-xs text-muted-foreground leading-relaxed">
              The top goal (<span className="font-semibold text-foreground">G0</span>)
              cannot be deleted as it serves as the root of the entire safety case structure.
            </p>

            <div className="flex justify-end pt-2 border-t">
              <Button
                size="sm"
                onClick={() => setIsTopGoalWarningOpen(false)}
              >
                Understood
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
