"use client";

import { forwardRef } from "react";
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
export type SafetyCaseReportDiagramProps = SafetyCaseDiagramControlProps;

export const SafetyCaseReportDiagram = forwardRef<
  SafetyCaseReportDiagramRef,
  SafetyCaseReportDiagramProps
>(function SafetyCaseReportDiagram(props, ref) {
  return <BaseSafetyCaseDiagram ref={ref} {...props} />;
});

export { SafetyCaseReportDiagram as SafetyCaseDiagram };
export default SafetyCaseReportDiagram;