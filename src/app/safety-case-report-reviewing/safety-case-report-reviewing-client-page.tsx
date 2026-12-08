"use client";

import { useEffect, useState, useCallback } from "react";
import { useUserSettingContext } from "@/src/components/context/user-setting-context";
import { SafetyCaseModel } from "@/src/types/safety-case-model";
import { SafetyCaseReportModel } from "@/src/types/safety-case-report-model";
import { getSafetyCaseReports } from "@/src/services/safety-case-report-service";
import { getSafetyCaseReportNodes } from "@/src/services/safety-case-report-node-service";
import { getSafetyCases } from "@/src/services/safety-case-service";
import { Button } from "@/src/components/ui/button";
import { FileText, RefreshCw, User, AlertCircle } from "lucide-react";
import { SafetyCaseReportReviewingDiagram } from "./safety-case-report-reviewing-diagram";

export default function SafetyCaseReportReviewingClientPage() {
  const { projectId } = useUserSettingContext();
  const [reports, setReports] = useState<SafetyCaseReportModel[]>([]);
  const [selectedReport, setSelectedReport] =
    useState<SafetyCaseReportModel | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [reportSafetyCases, setReportSafetyCases] = useState<SafetyCaseModel[]>(
    [],
  );
  const [isLoadingDiagram, setIsLoadingDiagram] = useState<boolean>(false);
  const [diagramError, setDiagramError] = useState<string | null>(null);
  const [selectedNode, setSelectedNode] = useState<SafetyCaseModel | null>(
    null,
  );

  const fetchReports = useCallback(async () => {
    if (!projectId) {
      setReports([]);
      setSelectedReport(null);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const res = await getSafetyCaseReports(projectId);
      if (res.success && res.safetyCaseReports) {
        setReports(res.safetyCaseReports);
        setSelectedReport((prev) => {
          if (!prev) return res.safetyCaseReports?.[0] || null;
          return (
            res.safetyCaseReports?.find((r) => r.id === prev.id) ||
            res.safetyCaseReports?.[0] ||
            null
          );
        });
      } else {
        setError(res.error || "Failed to load safety case reports.");
      }
    } catch (err) {
      console.error("Failed to load safety case reports:", err);
      setError("An unexpected error occurred while loading reports.");
    } finally {
      setIsLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  // Fetch report argument nodes whenever a report is selected
  useEffect(() => {
    let isMounted = true;
    if (!selectedReport || !projectId) {
      setReportSafetyCases([]);
      setIsLoadingDiagram(false);
      return;
    }

    async function loadReportNodes() {
      setIsLoadingDiagram(true);
      setDiagramError(null);
      try {
        const nodesRes = await getSafetyCaseReportNodes(
          selectedReport!.id,
          projectId!,
        );
        if (
          nodesRes.success &&
          nodesRes.safetyCaseReportNodes &&
          nodesRes.safetyCaseReportNodes.length > 0
        ) {
          if (isMounted) {
            setReportSafetyCases(
              nodesRes.safetyCaseReportNodes as unknown as SafetyCaseModel[],
            );
          }
        } else {
          // Fallback to project safety cases if report-specific node snapshot is not present
          const casesRes = await getSafetyCases(undefined, 1000, projectId!);
          if (isMounted) {
            if (casesRes.safetyCases) {
              setReportSafetyCases(casesRes.safetyCases);
            } else if (casesRes.error) {
              setDiagramError(casesRes.error);
            }
          }
        }
      } catch (err) {
        console.error("Failed to load report diagram nodes:", err);
        if (isMounted) {
          setDiagramError(
            "Failed to load safety cases for the selected report.",
          );
        }
      } finally {
        if (isMounted) {
          setIsLoadingDiagram(false);
        }
      }
    }

    loadReportNodes();
    return () => {
      isMounted = false;
    };
  }, [selectedReport?.id, projectId]);

  return (
    <div className="flex flex-col gap-4 p-4 h-full">
      <div className="flex items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold tracking-tight">
            Review Safety Case Reports
          </h1>
          <p className="text-sm text-muted-foreground">
            Select a review report from the list on the right to inspect its
            content and details.
          </p>
        </div>
      </div>

      <div className="relative w-full flex-1 min-h-[600px] border rounded-lg overflow-hidden bg-background shadow-xs flex">
        {/* Main Content View */}
        <div className="flex-1 h-full min-w-0 flex flex-col relative">
          {selectedReport ? (
            <>
              {/* Compact Header Bar */}
              <div className="px-4 py-2.5 border-b bg-muted/20 flex flex-wrap items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <h2 className="text-base font-bold text-foreground truncate">
                    {selectedReport.title}
                  </h2>
                  {selectedReport.version && (
                    <span className="px-2 py-0.5 text-xs font-mono font-semibold rounded bg-muted text-muted-foreground border shrink-0">
                      v{selectedReport.version}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-4 text-xs text-muted-foreground">
                  {selectedReport.reviewer_email && (
                    <span className="flex items-center gap-1.5">
                      <User className="size-3.5" />
                      Reviewer:{" "}
                      <span className="font-medium text-foreground">
                        {selectedReport.reviewer_email}
                      </span>
                    </span>
                  )}
                  {selectedReport.description && (
                    <span
                      className="max-w-[320px] truncate italic hidden sm:inline"
                      title={selectedReport.description}
                    >
                      {selectedReport.description}
                    </span>
                  )}
                </div>
              </div>

              {/* Diagram Canvas */}
              <div className="flex-1 w-full h-full min-h-0 relative">
                {isLoadingDiagram ? (
                  <div className="flex h-full w-full items-center justify-center text-sm text-muted-foreground">
                    Loading report diagram...
                  </div>
                ) : diagramError ? (
                  <div className="flex h-full w-full items-center justify-center text-sm text-destructive">
                    {diagramError}
                  </div>
                ) : reportSafetyCases.length === 0 ? (
                  <div className="flex h-full w-full items-center justify-center text-sm text-muted-foreground">
                    No safety case elements found for this report.
                  </div>
                ) : (
                  <SafetyCaseReportReviewingDiagram
                    safetyCaseReportId={selectedReport.id}
                    projectId={projectId}
                    
                  />
                )}
              </div>
            </>
          ) : (
            <div className="flex h-full w-full items-center justify-center text-sm text-muted-foreground">
              {!projectId
                ? "Please select a project to view review reports."
                : isLoading
                  ? "Loading reports..."
                  : "Select a report from the list on the right to review."}
            </div>
          )}
        </div>

        {/* Right Sidebar: Report List */}
        <div className="w-[320px] md:w-[360px] h-full border-l bg-card flex flex-col z-10 shrink-0 shadow-xs">
          <div className="flex items-center justify-between px-4 py-3 border-b bg-muted/30 shrink-0">
            <div className="flex items-center gap-2">
              <FileText className="size-4 text-primary shrink-0" />
              <h3 className="font-semibold text-sm">Reports</h3>
              <span className="text-xs font-medium px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground">
                {reports.length}
              </span>
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
              onClick={fetchReports}
              disabled={isLoading || !projectId}
              title="Refresh reports"
            >
              <RefreshCw
                className={`size-3.5 ${isLoading ? "animate-spin" : ""}`}
              />
            </Button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2 min-h-0">
            {isLoading ? (
              <div className="p-4 text-center text-xs text-muted-foreground">
                Loading reports...
              </div>
            ) : error ? (
              <div className="p-3 text-xs text-destructive bg-destructive/10 rounded flex items-center gap-2">
                <AlertCircle className="size-4 shrink-0" />
                <span>{error}</span>
              </div>
            ) : !projectId ? (
              <div className="p-4 text-center text-xs text-muted-foreground">
                Select a project to see reports.
              </div>
            ) : reports.length === 0 ? (
              <div className="p-6 text-center text-xs text-muted-foreground">
                No safety case review reports found.
              </div>
            ) : (
              reports.map((report) => {
                const isSelected = selectedReport?.id === report.id;
                return (
                  <button
                    key={report.id}
                    type="button"
                    onClick={() => setSelectedReport(report)}
                    className={`w-full text-left p-3 rounded-md border transition-all cursor-pointer flex flex-col gap-1.5 ${
                      isSelected
                        ? "border-primary bg-primary/5 shadow-xs"
                        : "border-border hover:bg-muted/50 hover:border-muted-foreground/30"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-semibold text-xs text-foreground line-clamp-1">
                        {report.title}
                      </span>
                      {report.version && (
                        <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-muted text-muted-foreground border shrink-0">
                          v{report.version}
                        </span>
                      )}
                    </div>

                    {report.reviewer_email && (
                      <div className="text-[11px] text-muted-foreground truncate flex items-center gap-1">
                        <User className="size-3 shrink-0" />
                        <span className="truncate">
                          {report.reviewer_email}
                        </span>
                      </div>
                    )}

                    {report.description && (
                      <p className="text-[11px] text-muted-foreground line-clamp-2 leading-relaxed">
                        {report.description}
                      </p>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
