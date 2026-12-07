"use client";

import { useEffect, useState } from "react";
import { useUserSettingContext } from "@/src/components/context/user-setting-context";
import { SafetyCaseModel } from "@/src/types/safety-case-model";
import { getSafetyCases } from "@/src/services/safety-case-service";
import { SafetyCaseDiagram } from "./safety-case-report-diagram";

export default function CreateSafetyCaseReviewReportClientPage() {
  const { projectId } = useUserSettingContext();
  const [safetyCases, setSafetyCases] = useState<SafetyCaseModel[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedNode, setSelectedNode] = useState<SafetyCaseModel | null>(null);

  useEffect(() => {
    let isMounted = true;

    if (!projectId) {
      setIsLoading(false);
      return;
    }

    async function fetchSafetyCases() {
      setIsLoading(true);
      setError(null);
      try {
        const res = await getSafetyCases(undefined, 1000, projectId);
        if (isMounted) {
          if (res.safetyCases) {
            setSafetyCases(res.safetyCases);
          } else if (res.error) {
            setError(res.error);
          }
        }
      } catch (err) {
        console.error("Failed to load safety cases:", err);
        if (isMounted) {
          setError("Failed to load safety cases for the report diagram.");
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    fetchSafetyCases();

    return () => {
      isMounted = false;
    };
  }, [projectId]);

  return (
    <div className="flex flex-col gap-4 p-4 h-full">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight">Create Safety Case Review Report</h1>
        <p className="text-sm text-muted-foreground">
          Review the safety case argument structure below to prepare your review report.
        </p>
      </div>

      <div className="relative w-full h-[650px] border rounded-lg overflow-hidden bg-background shadow-xs">
        {isLoading ? (
          <div className="flex h-full w-full items-center justify-center text-sm text-muted-foreground">
            Loading safety case diagram...
          </div>
        ) : error ? (
          <div className="flex h-full w-full items-center justify-center text-sm text-destructive">
            {error}
          </div>
        ) : !projectId ? (
          <div className="flex h-full w-full items-center justify-center text-sm text-muted-foreground">
            Please select a project to view the safety case diagram.
          </div>
        ) : (
          <SafetyCaseDiagram
            safetyCases={safetyCases}
            projectId={projectId}
            storageKey={`safety_case_report_diagram_${projectId}`}
            onNodeClick={(node) => setSelectedNode(node)}
          />
        )}
      </div>
    </div>
  );
}