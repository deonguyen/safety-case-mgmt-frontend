"use client";

import { SafetyCaseModel } from "@/src/types/safety-case-model";
import { SafetyCaseReportNodeModel } from "@/src/types/safety-case-report-node-model";
import { SafetyCaseReleaseNodeModel } from "@/src/types/safety-case-release-node-model";
import { SafetyCaseLayoutModel } from "@/src/types/safety-case-layout-model";
import { SafetyCaseReportLayoutModel } from "@/src/types/safety-case-report-layout-model";
import { SafetyCaseReleaseLayoutModel } from "@/src/types/safety-case-release-layout-model";
import {
  SafetyCaseDiagramControl,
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

export interface SafetyCaseReportReviewingDiagramProps {
  safetyCaseReportId?: number;
  projectId?: number;
  safetyCaseReportNodes?: (SafetyCaseModel | SafetyCaseReportNodeModel | SafetyCaseReleaseNodeModel)[];
  safetyCaseReportLayout?:
    | SafetyCaseLayoutModel
    | SafetyCaseReportLayoutModel
    | SafetyCaseReleaseLayoutModel
    | Record<string, unknown>
    | string
    | null;
  highlightDepth?: number | null;
  selectedNodeId?: string | number | null;
  onNodeClick?: (safetyCase: SafetyCaseModel) => void;
  onPaneClick?: () => void;
}

export const ReviewSafetyCaseReportDiagram = ({
  safetyCaseReportId: _safetyCaseReportId,
  projectId,
  safetyCaseReportNodes,
  safetyCaseReportLayout,
  highlightDepth,
  selectedNodeId,
  onNodeClick,
  onPaneClick,
}: SafetyCaseReportReviewingDiagramProps) => {
  return (
    <SafetyCaseDiagramControl
      safetyCases={safetyCaseReportNodes}
      layout={safetyCaseReportLayout}
      projectId={projectId}
      readOnly={true}
      highlightDepth={highlightDepth}
      selectedNodeId={selectedNodeId}
      onNodeClick={onNodeClick}
      onPaneClick={onPaneClick}
    />
  );
};

export default ReviewSafetyCaseReportDiagram;