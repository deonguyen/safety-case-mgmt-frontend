"use client";

import { Panel } from "reactflow";
import { GsnElementModel } from "@/src/types/gsn-element-model";

export function DiagramLegendPanel({ elements }: { elements: GsnElementModel[] }) {
  return (
    <Panel
      position="top-left"
      className="bg-background/90 backdrop-blur-xs p-2 rounded-md border text-xs text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-1.5 shadow-xs max-w-4xl"
    >
      {elements.length > 0 ? (
        elements.map((el) => {
          const typeLower = el.type.toLowerCase();
          const badgeClass = typeLower.includes("goal")
            ? "bg-sky-500 rounded-xs"
            : typeLower.includes("strat")
            ? "bg-amber-500 skew-x-[-8deg] rounded-xs"
            : typeLower.includes("evid")
            ? "bg-emerald-500 rounded-full"
            : "bg-slate-400 rounded-full";
          return (
            <span key={el.id} className="flex items-center gap-1.5">
              <span className={`w-2.5 h-2.5 inline-block ${badgeClass}`} />
              {el.type} {el.shape ? `(${el.shape})` : ""}
            </span>
          );
        })
      ) : (
        <>
          <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-none bg-sky-500 inline-block" /> Goal</span>
          <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-none bg-amber-500 skew-x-[-8deg] inline-block" /> Strategy</span>
          <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" /> Evidence</span>
          <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-xs bg-slate-400 inline-block" /> Context</span>
        </>
      )}
      <span className="h-3 w-px bg-border inline-block" />
      <span className="flex items-center gap-1.5" title="Dialectic challenge refuted"><span className="w-2 h-2 rounded-full bg-red-500 inline-block" /> Defeated</span>
      <span className="flex items-center gap-1.5" title="Node has blocking comments"><span className="w-2 h-2 rounded-full bg-amber-500 inline-block" /> Blocked</span>
      <span className="flex items-center gap-1.5" title="Node is ready for verification"><span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" /> Ready</span>
      <span className="flex items-center gap-1.5" title="Node is verified"><span className="w-2 h-2 rounded-full bg-teal-500 inline-block" /> Verified</span>
      <span className="flex items-center gap-1.5" title="Node is in progress"><span className="w-2 h-2 rounded-full bg-blue-500 inline-block" /> In Progress</span>
      <span className="flex items-center gap-1.5" title="Node is draft"><span className="w-2 h-2 rounded-full bg-slate-400 inline-block" /> Draft</span>
    </Panel>
  );
}