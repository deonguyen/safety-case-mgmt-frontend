"use client";

import { memo } from "react";
import {
  BaseEdge,
  EdgeLabelRenderer,
  EdgeProps,
  getBezierPath,
  getSmoothStepPath,
  getStraightPath,
} from "reactflow";

export const GsnDecoratedEdge = memo(function GsnDecoratedEdge({
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  style = {},
  markerEnd,
  data,
}: EdgeProps) {
  const isDefeated = Boolean(data?.isDefeated);
  const isChoice = Boolean(data?.isChoice);
  const choiceLabel = data?.choiceLabel as string | undefined;
  const isOptional = Boolean(data?.isOptional);
  const multiplicity = data?.multiplicity as string | undefined;
  const connectorType = (data?.connectorType as string) || "bezier";

  const edgeParams = { sourceX, sourceY, sourcePosition, targetX, targetY, targetPosition };
  let edgePath = "";
  let labelX = 0;
  let labelY = 0;

  switch (connectorType) {
    case "straight":
      [edgePath, labelX, labelY] = getStraightPath(edgeParams);
      break;
    case "smoothstep":
      [edgePath, labelX, labelY] = getSmoothStepPath(edgeParams);
      break;
    case "bezier":
    default:
      [edgePath, labelX, labelY] = getBezierPath(edgeParams);
      break;
  }

  const hasAnnotations = isDefeated || isChoice || isOptional || Boolean(multiplicity);

  return (
    <>
      <BaseEdge path={edgePath} markerEnd={markerEnd} style={style} />
      {hasAnnotations && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: "absolute",
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
              pointerEvents: "all",
            }}
            className="nodrag nopan flex items-center gap-1.5 select-none"
          >
            {isDefeated && (
              <div className="flex items-center justify-center w-5 h-5 rounded-full bg-destructive/10 border border-destructive text-destructive font-black text-xs shadow-xs" title="Defeated Relationship">
                ✕
              </div>
            )}
            {isChoice && (
              <div className="flex items-center gap-1 bg-background/95 px-1.5 py-0.5 rounded border border-border shadow-xs" title={`Choice Branch${choiceLabel ? `: ${choiceLabel}` : ""}`}>
                <svg width="12" height="12" viewBox="0 0 12 12" className="shrink-0">
                  <polygon points="6,1 11,6 6,11 1,6" fill="currentColor" className="text-foreground" />
                </svg>
                {choiceLabel && <span className="text-[10px] font-semibold text-primary">{choiceLabel}</span>}
              </div>
            )}
            {isOptional && !isChoice && <div className="w-2.5 h-2.5 rounded-full bg-foreground border border-background shadow-xs shrink-0" title="Optional Relationship" />}
            {multiplicity && <span className="text-[10px] font-mono font-bold bg-background/95 text-foreground px-1.5 py-0.5 rounded border border-border shadow-xs" title={`Multiplicity: ${multiplicity}`}>{multiplicity}</span>}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
});