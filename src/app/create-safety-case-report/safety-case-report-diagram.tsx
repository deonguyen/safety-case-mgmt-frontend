"use client";

import { forwardRef } from "react";
import {
  SafetyCaseDiagram as BaseSafetyCaseDiagram,
  SafetyCaseDiagramProps,
  SafetyCaseDiagramRef,
  parseSavedLayout,
  isContextualElement,
  resolveNodeDecorators,
  resolveEdgeAnnotations,
  layoutSafetyCases,
  mapPillarColumns,
} from "@/src/app/controls/safety-case-diagram";

export {
  parseSavedLayout,
  isContextualElement,
  resolveNodeDecorators,
  resolveEdgeAnnotations,
  layoutSafetyCases,
  mapPillarColumns,
};

export type SafetyCaseReportDiagramRef = SafetyCaseDiagramRef;
export type SafetyCaseReportDiagramProps = SafetyCaseDiagramProps;

export const SafetyCaseReportDiagram = forwardRef<
  SafetyCaseReportDiagramRef,
  SafetyCaseReportDiagramProps
>(function SafetyCaseReportDiagram(props, ref) {
  return <BaseSafetyCaseDiagram ref={ref} {...props} />;
});

export { SafetyCaseReportDiagram as SafetyCaseDiagram };
export default SafetyCaseReportDiagram;