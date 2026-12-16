"use client";

import { forwardRef, useEffect, useState } from "react";
import { useUserSettingContext } from "@/src/components/context/user-setting-context";
import {
  getSafetyCaseLayoutByUserId,
  getSafetyCaseLayouts,
} from "@/src/services/safety-case-layout-service";
import { SafetyCaseLayoutModel } from "@/src/types/safety-case-layout-model";
import {
  SafetyCaseDiagramControl as BaseSafetyCaseDiagram,
  SafetyCaseDiagramControlProps,
  SafetyCaseDiagramControlRef,
  parseSavedLayout,
  isContextualElement,
  resolveNodeDecorators,
  resolveEdgeAnnotations,
  layoutSafetyCases,
  mapPillarColumns,
} from "@/src/app/controls/safety-case-diagram-control";

export {
  parseSavedLayout,
  isContextualElement,
  resolveNodeDecorators,
  resolveEdgeAnnotations,
  layoutSafetyCases,
  mapPillarColumns,
};

export type SafetyCaseReportDiagramRef = SafetyCaseDiagramControlRef;
export interface SafetyCaseReportDiagramProps
  extends SafetyCaseDiagramControlProps {
  safetyCaseLayout?: SafetyCaseLayoutModel | null;
}

export const SafetyCaseReportDiagram = forwardRef<
  SafetyCaseReportDiagramRef,
  SafetyCaseReportDiagramProps
>(function SafetyCaseReportDiagram(props, ref) {
  const { projectId: contextProjectId, userId, userSetting } =
    useUserSettingContext();
  const effectiveProjectId = props.projectId ?? contextProjectId;
  const effectiveUserId = userId ?? userSetting?.user_id;

  const [dbLayout, setDbLayout] = useState<SafetyCaseLayoutModel | null>(null);

  useEffect(() => {
    // If layout is explicitly provided via props, use it directly
    if (props.layout || props.safetyCaseLayout) {
      return;
    }

    if (!effectiveProjectId) {
      setDbLayout(null);
      return;
    }

    let isMounted = true;

    async function loadLayoutFromDb() {
      try {
        let layout: SafetyCaseLayoutModel | null = null;

        if (effectiveUserId) {
          const res = await getSafetyCaseLayoutByUserId(
            effectiveProjectId,
            effectiveUserId,
          );
          if (res?.safetyCaseLayout) {
            layout = res.safetyCaseLayout;
          }
        }

        if (!layout) {
          const res = await getSafetyCaseLayouts(effectiveProjectId);
          if (res?.safetyCaseLayouts && res.safetyCaseLayouts.length > 0) {
            layout =
              res.safetyCaseLayouts.find(
                (l) =>
                  (effectiveUserId && (l as any).user_id === effectiveUserId) ||
                  (effectiveUserId && (l as any).owner_id === effectiveUserId),
              ) || res.safetyCaseLayouts[0];
          }
        }

        if (isMounted && layout) {
          setDbLayout(layout);
        }
      } catch (err) {
        console.warn("Failed to load safety case layout from database:", err);
      }
    }

    loadLayoutFromDb();

    return () => {
      isMounted = false;
    };
  }, [props.layout, props.safetyCaseLayout, effectiveProjectId, effectiveUserId]);

  const activeLayout = props.layout || props.safetyCaseLayout || dbLayout;

  return (
    <BaseSafetyCaseDiagram
      ref={ref}
      {...props}
      projectId={effectiveProjectId}
      layout={activeLayout}
    />
  );
});

export { SafetyCaseReportDiagram as SafetyCaseDiagram };
export default SafetyCaseReportDiagram;