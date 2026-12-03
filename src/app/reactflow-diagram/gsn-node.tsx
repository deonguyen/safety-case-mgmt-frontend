"use client";

import { GsnElementModel } from "@/src/types/gsn-element-model";
import { useMemo } from "react";
import { Handle, Position } from "reactflow";

export interface GsnCustomNodeData {
  id: string;
  pillarId: string;
  type: GsnElementModel;
  shape?: string;
  typeName?: string;
  title: string;
  description: string;
}

export function GsnNodeComponent({ data }: { data: GsnCustomNodeData }) {
  const { typeBadge, borderColor, bgColor } = useMemo(() => {
    switch (data.type) {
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
  }, [data.type, data.typeName]);

  const shapeClass = useMemo(() => {
    const shape = (data.shape || "").toLowerCase();
    if (shape.includes("circle") || shape.includes("oval") || data.type === "evidence") {
      return "rounded-3xl border-2";
    }
    if (shape.includes("para") || data.type === "strategy") {
      return "rounded-md border-2";
    }
    if (shape.includes("round") || data.type === "context") {
      return "rounded-2xl border-2";
    }
    return "rounded-lg border-2";
  }, [data.shape, data.type]);

  return (
    <div
      className={`w-[240px] p-3 shadow-sm ${borderColor} ${bgColor} ${shapeClass} text-card-foreground transition-all duration-150 hover:shadow-md cursor-pointer`}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!bg-slate-400 !w-2.5 !h-2.5"
      />
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-1">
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
        className="!bg-slate-400 !w-2.5 !h-2.5"
      />
    </div>
  );
}

export const nodeTypes = {
  gsnNode: GsnNodeComponent,
};