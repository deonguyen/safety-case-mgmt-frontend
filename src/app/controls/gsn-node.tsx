"use client";

import { GsnElementModel } from "@/src/types/gsn-element-model";
import { useMemo } from "react";
import { Handle, Position } from "reactflow";

export interface GsnCustomNodeData {
  id: string;
  pillarId: string;
  type: string | GsnElementModel;
  shape?: string;
  typeName?: string;
  title: string;
  description?: string | null;
  isRootSelected?: boolean;
  isHighlighted?: boolean;
  isDimmed?: boolean;
}

export function GsnNodeComponent({ data }: { data: GsnCustomNodeData }) {
  const normalizedType = useMemo(() => {
    const raw = typeof data.type === "string" ? data.type : (data.type?.type || "");
    const lower = raw.toLowerCase();
    if (lower.includes("goal")) return "goal";
    if (lower.includes("strat")) return "strategy";
    if (lower.includes("solut")) return "solution";
    if (lower.includes("evid")) return "evidence";
    if (lower.includes("assump")) return "assumption";
    if (lower.includes("justif")) return "justification";
    if (lower.includes("cont")) return "context";
    return lower || "goal";
  }, [data.type]);

  const { typeBadge, borderColor, bgColor } = useMemo(() => {
    switch (normalizedType) {
      case "goal":
        return {
          borderColor: "border-sky-500",
          bgColor: "bg-sky-50 dark:bg-sky-950/60",
          typeBadge: (
            <span className="bg-sky-100 text-sky-800 dark:bg-sky-900 dark:text-sky-200 text-[10px] font-semibold px-2 py-0.5 rounded border border-sky-400">
              {data.typeName || "Goal"}
            </span>
          ),
        };
      case "strategy":
        return {
          borderColor: "border-amber-500",
          bgColor: "bg-amber-50 dark:bg-amber-950/60",
          typeBadge: (
            <span className="bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200 text-[10px] font-semibold px-2 py-0.5 rounded skew-x-[-6deg] border border-amber-400">
              {data.typeName || "Strategy"}
            </span>
          ),
        };
      case "solution":
        return {
          borderColor: "border-emerald-500",
          bgColor: "bg-emerald-50 dark:bg-emerald-950/60",
          typeBadge: (
            <span className="bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200 text-[10px] font-semibold px-2 py-0.5 rounded-full border border-emerald-400">
              {data.typeName || "Solution"}
            </span>
          ),
        };
      case "evidence":
        return {
          borderColor: "border-emerald-500",
          bgColor: "bg-emerald-50 dark:bg-emerald-950/60",
          typeBadge: (
            <span className="bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200 text-[10px] font-semibold px-2 py-0.5 rounded-full border border-emerald-400">
              {data.typeName || "Evidence"}
            </span>
          ),
        };
      case "assumption":
        return {
          borderColor: "border-indigo-500",
          bgColor: "bg-indigo-50 dark:bg-indigo-950/60",
          typeBadge: (
            <span className="bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-200 text-[10px] font-semibold px-2 py-0.5 rounded-full border border-indigo-400">
              {data.typeName || "Assumption"}
            </span>
          ),
        };
      case "justification":
        return {
          borderColor: "border-sky-600",
          bgColor: "bg-sky-50 dark:bg-sky-950/60",
          typeBadge: (
            <span className="bg-sky-100 text-sky-800 dark:bg-sky-900 dark:text-sky-200 text-[10px] font-semibold px-2 py-0.5 rounded-full border border-sky-600">
              {data.typeName || "Justification"}
            </span>
          ),
        };
      case "context":
        return {
          borderColor: "border-slate-400",
          bgColor: "bg-slate-50 dark:bg-slate-900/60",
          typeBadge: (
            <span className="bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-300 text-[10px] font-semibold px-2 py-0.5 rounded-full border border-slate-400">
              {data.typeName || "Context"}
            </span>
          ),
        };
      default:
        return {
          borderColor: "border-slate-400",
          bgColor: "bg-slate-50 dark:bg-slate-900/60",
          typeBadge: (
            <span className="bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-300 text-[10px] font-semibold px-2 py-0.5 rounded border border-slate-400">
              {data.typeName || "Node"}
            </span>
          ),
        };
    }
  }, [normalizedType, data.typeName]);

  const { shapeClass, isParallelogram, isCircle } = useMemo(() => {
    const shape = (
      data.shape ||
      (typeof data.type !== "string" ? data.type?.shape : "") ||
      ""
    ).toLowerCase();

    if (shape.includes("para") || normalizedType === "strategy") {
      return {
        shapeClass: "skew-x-[-10deg] rounded-none border-2",
        isParallelogram: true,
        isCircle: false,
      };
    }

    if (
      shape.includes("circle") ||
      normalizedType === "solution" ||
      (normalizedType === "evidence" && shape.includes("circle"))
    ) {
      return {
        shapeClass: "aspect-square rounded-full border-2 flex flex-col justify-center items-center text-center",
        isParallelogram: false,
        isCircle: true,
      };
    }

    if (
      shape.includes("oval") ||
      normalizedType === "evidence" ||
      normalizedType === "assumption" ||
      normalizedType === "justification"
    ) {
      return {
        shapeClass: "rounded-[28px] border-2 px-4 py-3",
        isParallelogram: false,
        isCircle: false,
      };
    }

    if (shape.includes("round") || normalizedType === "context") {
      return {
        shapeClass: "rounded-2xl border-2",
        isParallelogram: false,
        isCircle: false,
      };
    }

    return {
      shapeClass: "rounded-none border-2",
      isParallelogram: false,
        isCircle: false,
    };
  }, [data.shape, data.type, normalizedType]);

  const highlightClass = useMemo(() => {
    if (data.isDimmed) {
      return "opacity-25 blur-[1.5px] scale-[0.98] grayscale-[30%] hover:opacity-75 hover:blur-none hover:scale-100";
    }
    if (data.isRootSelected) {
      return "opacity-100 ring-2 ring-primary ring-offset-2 ring-offset-background shadow-xl scale-[1.02]";
    }
    if (data.isHighlighted) {
      return "opacity-100 ring-2 ring-sky-400 shadow-md";
    }
    return "opacity-100";
  }, [data.isDimmed, data.isRootSelected, data.isHighlighted]);

  return (
    <div
      className={`relative w-[240px] ${isCircle ? "p-5" : "p-3"} shadow-sm ${borderColor} ${bgColor} ${shapeClass} ${highlightClass} text-card-foreground transition-all duration-200 hover:shadow-md cursor-pointer`}
    >
      <Handle
        type="target"
        position={Position.Top}
        id="target-top"
        className={`!bg-slate-400 !w-2.5 !h-2.5 ${isParallelogram ? "skew-x-[10deg]" : ""}`}
      />
      <Handle
        type="target"
        position={Position.Left}
        id="target-left"
        className={`!bg-slate-400 !w-2.5 !h-2.5 ${isParallelogram ? "skew-x-[10deg]" : ""}`}
      />
      <Handle
        type="source"
        position={Position.Left}
        id="source-left"
        className={`!bg-slate-400 !w-2.5 !h-2.5 ${isParallelogram ? "skew-x-[10deg]" : ""}`}
      />
      <Handle
        type="target"
        position={Position.Right}
        id="target-right"
        className={`!bg-slate-400 !w-2.5 !h-2.5 ${isParallelogram ? "skew-x-[10deg]" : ""}`}
      />
      <Handle
        type="source"
        position={Position.Right}
        id="source-right"
        className={`!bg-slate-400 !w-2.5 !h-2.5 ${isParallelogram ? "skew-x-[10deg]" : ""}`}
      />
      <div className={`flex flex-col gap-1.5 w-full ${isCircle ? "items-center text-center" : ""} ${isParallelogram ? "skew-x-[10deg]" : ""}`}>
        <div className={`flex items-center ${isCircle ? "justify-center gap-1.5" : "justify-between gap-1"} w-full`}>
          {typeBadge}
          <span className="text-[10px] bg-muted/80 text-muted-foreground px-1.5 py-0.5 rounded border font-mono">
            {data.pillarId === "top" ? "Top" : data.pillarId}
          </span>
        </div>
        <h4 className="font-bold text-xs leading-snug break-words">
          {data.title}
        </h4>
        {data.description && (
          <p className="text-[11px] text-muted-foreground leading-tight line-clamp-3">
            {data.description}
          </p>
        )}
      </div>
      <Handle
        type="source"
        position={Position.Bottom}
        id="source-bottom"
        className={`!bg-slate-400 !w-2.5 !h-2.5 ${isParallelogram ? "skew-x-[10deg]" : ""}`}
      />
      {(normalizedType === "assumption" || normalizedType === "justification") && (
        <span
          className={`absolute bottom-1.5 right-3.5 w-5 h-5 rounded-full bg-background/95 ${borderColor} border flex items-center justify-center font-bold text-[11px] leading-none text-foreground shadow-xs pointer-events-none select-none`}
          title={
            normalizedType === "assumption"
              ? "Assumption: States an unsubstantiated condition taken as given for the argument to hold."
              : "Justification: Provides the rationale explaining why a goal or strategy is appropriate."
          }
        >
          {normalizedType === "assumption" ? "A" : "J"}
        </span>
      )}
    </div>
  );
}

export const nodeTypes = {
  gsnNode: GsnNodeComponent,
};