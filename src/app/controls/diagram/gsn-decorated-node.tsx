"use client";

import { memo } from "react";
import { nodeTypes } from "@/src/app/controls/diagram/gsn-node-control";
import { resolveStatusConfig } from "./diagram-resolvers";

const OriginalGsnNode = nodeTypes.gsnNode;

export const DecoratedGsnNode = memo(function DecoratedGsnNode(props: any) {
  const { data } = props;
  const isUndeveloped = Boolean(data?.isUndeveloped);
  const isUninstantiated = Boolean(data?.isUninstantiated);
  const isDefeated = Boolean(data?.isDefeated);
  const isBlocked = Boolean(data?.isBlocked);
  const isReadyForVerification = Boolean(data?.isReadyForVerification);
  const isVerified = Boolean(data?.isVerified);
  const isDimmed = Boolean(data?.isDimmed);
  const isRootSelected = Boolean(data?.isRootSelected);
  const isHighlighted = Boolean(data?.isHighlighted);
  const filterReadyOnly = Boolean(data?.filterReadyOnly);

  const statusConfig = resolveStatusConfig({
    status: data?.status,
    isDefeated,
    isBlocked,
    isReadyForVerification,
    isVerified,
  });

  const isReady = isReadyForVerification || statusConfig?.key === "ready_for_verification";
  const isNotReady = filterReadyOnly && !isReady && !isRootSelected && !isHighlighted;

  return (
    <div
      className={`relative group transition-all duration-200 ${
        isNotReady || isDimmed
          ? "opacity-40 blur-[1.5px] hover:blur-none hover:opacity-100"
          : ""
      }`}
    >
      <OriginalGsnNode {...props} />

      {/* Status Highlight Badge without border box */}
      {statusConfig && (
        <div
          className={`absolute -top-3 right-1 z-30 pointer-events-none select-none transition-opacity duration-200 ${
            data?.isDimmed ? "opacity-25" : "opacity-100"
          }`}
        >
          <span
            className={`flex items-center gap-1.5 ${statusConfig.badgeBg} ${statusConfig.badgeText} text-[9px] font-bold px-2 py-0.5 rounded-full backdrop-blur-xs shadow-xs uppercase tracking-wider`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${statusConfig.dotColor} ${
                statusConfig.pulse ? "animate-pulse" : ""
              }`}
            />
            {statusConfig.label}
          </span>
        </div>
      )}

      {/* Defeated Cross Overlay */}
      {isDefeated && (
        <div
          className={`absolute inset-0 pointer-events-none z-30 flex items-center justify-center overflow-hidden ${
            data?.isDimmed ? "opacity-25" : "opacity-100"
          }`}
          title="Defeated: Dialectic challenge successfully refuted"
        >
          <svg className="w-full h-full p-1.5" viewBox="0 0 100 100" preserveAspectRatio="none">
            <line x1="2" y1="2" x2="98" y2="98" stroke="#ef4444" strokeWidth="3.5" strokeLinecap="round" />
            <line x1="98" y1="2" x2="2" y2="98" stroke="#ef4444" strokeWidth="3.5" strokeLinecap="round" />
          </svg>
        </div>
      )}

      {/* Undeveloped / Uninstantiated Decorator */}
      {(isUndeveloped || isUninstantiated) && (
        <div
          className={`absolute left-1/2 -bottom-4.5 -translate-x-1/2 z-20 flex items-center justify-center pointer-events-none drop-shadow-xs ${
            data?.isDimmed ? "opacity-25 blur-[1px]" : "opacity-100"
          }`}
        >
          {isUndeveloped && isUninstantiated ? (
            <svg width="24" height="22" viewBox="0 0 24 22">
              <polygon
                points="12,1 23,11 12,21 1,11"
                fill="var(--background, #ffffff)"
                stroke="currentColor"
                strokeWidth="1.8"
                className="text-foreground"
              />
              <polygon
                points="12,5 18,17 6,17"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                className="text-foreground"
              />
            </svg>
          ) : isUndeveloped ? (
            <svg width="18" height="18" viewBox="0 0 18 18">
              <polygon
                points="9,1 17,9 9,17 1,9"
                fill="var(--background, #ffffff)"
                stroke="currentColor"
                strokeWidth="2"
                className="text-foreground"
              />
            </svg>
          ) : (
            <svg width="18" height="16" viewBox="0 0 18 16">
              <polygon
                points="9,1 17,15 1,15"
                fill="var(--background, #ffffff)"
                stroke="currentColor"
                strokeWidth="2"
                className="text-foreground"
              />
            </svg>
          )}
        </div>
      )}
    </div>
  );
});