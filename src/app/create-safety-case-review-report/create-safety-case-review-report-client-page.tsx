"use client";

import { useEffect, useState } from "react";
import { useUserSettingContext } from "@/src/components/context/user-setting-context";
import { SafetyCaseModel } from "@/src/types/safety-case-model";
import { SafetyCaseReportModel } from "@/src/types/safety-case-report-model";
import { SafetyCaseReportNodeModel } from "@/src/types/safety-case-report-node-model";
import { getSafetyCases } from "@/src/services/safety-case-service";
import {
  createSafetyCaseReport,
  updateSafetyCaseReport,
  getSafetyCaseReports,
} from "@/src/services/safety-case-report-service";
import {
  createSafetyCaseReportNodesBulk,
  createSafetyCaseReportNode,
  updateSafetyCaseReportNode,
  getSafetyCaseReportNodes,
  deleteSafetyCaseReportNode,
} from "@/src/services/safety-case-report-node-service";
import {
  getSafetyCaseLayouts,
  createSafetyCaseLayout,
  updateSafetyCaseLayout,
} from "@/src/services/safety-case-layout-service";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faFileLines, faXmark } from "@fortawesome/free-solid-svg-icons";
import { Input } from "@/src/components/ui/input";
import { Button } from "@/src/components/ui/button";
import { SafetyCaseDiagram } from "./safety-case-report-diagram";

export default function CreateSafetyCaseReviewReportClientPage() {
  const { projectId } = useUserSettingContext();
  const [safetyCases, setSafetyCases] = useState<SafetyCaseModel[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedNode, setSelectedNode] = useState<SafetyCaseModel | null>(null);
  const [existingReport, setExistingReport] = useState<SafetyCaseReportModel | null>(null);
  const [isCreateReportOpen, setIsCreateReportOpen] = useState(false);

  // Form state
  const [reportTitle, setReportTitle] = useState("");
  const [reportVersion, setReportVersion] = useState("1.0.0");
  const [reviewerEmail, setReviewerEmail] = useState("");
  const [reportDescription, setReportDescription] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    if (!projectId) {
      setSafetyCases([]);
      setExistingReport(null);
      setReportTitle("");
      setReportVersion("1.0.0");
      setReviewerEmail("");
      setReportDescription("");
      setIsLoading(false);
      return;
    }

    async function fetchSafetyCasesAndReport() {
      setIsLoading(true);
      setError(null);
      try {
        const [casesRes, reportsRes] = await Promise.all([
          getSafetyCases(undefined, 1000, projectId),
          getSafetyCaseReports(projectId).catch((err) => {
            console.warn("Failed to fetch existing reports:", err);
            return { success: false, safetyCaseReports: [] };
          }),
        ]);

        if (isMounted) {
          if (casesRes.safetyCases) {
            setSafetyCases(casesRes.safetyCases);
          } else if (casesRes.error) {
            setError(casesRes.error);
          }

          const reports = reportsRes?.safetyCaseReports || [];
          const matched =
            reports.find((r) => Number(r.project_id) === Number(projectId)) || reports[0] || null;
          setExistingReport(matched);
          if (matched) {
            setReportTitle(matched.title || "");
            setReportVersion(matched.version || "1.0.0");
            setReviewerEmail(matched.reviewer_email || "");
            setReportDescription(matched.description || "");
          }
        }
      } catch (err) {
        console.error("Failed to load safety cases and reports:", err);
        if (isMounted) {
          setError("Failed to load safety cases for the report diagram.");
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    fetchSafetyCasesAndReport();

    return () => {
      isMounted = false;
    };
  }, [projectId]);

  const handleClosePanel = () => {
    if (isSubmitting) return;
    setIsCreateReportOpen(false);
    setFormError(null);
    if (existingReport) {
      setReportTitle(existingReport.title || "");
      setReportVersion(existingReport.version || "1.0.0");
      setReviewerEmail(existingReport.reviewer_email || "");
      setReportDescription(existingReport.description || "");
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTitle.trim()) {
      setFormError("Title is required.");
      return;
    }
    if (!reviewerEmail.trim()) {
      setFormError("Reviewer email is required.");
      return;
    }
    if (!projectId) {
      setFormError("Project ID is required.");
      return;
    }

    setIsSubmitting(true);
    setFormError(null);

    const reportPayload = {
      title: reportTitle.trim(),
      version: reportVersion.trim() || "1.0.0",
      reviewer_email: reviewerEmail.trim(),
      description: reportDescription.trim(),
      project_id: projectId,
    };

    try {
      // 1. Check existing report: Update if exists, else Create
      let reportId: number;
      let isUpdate = false;
      let activeReportId = existingReport?.id;

      if (!activeReportId) {
        const checkRes = await getSafetyCaseReports(projectId).catch(() => ({ safetyCaseReports: [] }));
        const reports = checkRes.safetyCaseReports || [];
        const matched =
          reports.find((r) => Number(r.project_id) === Number(projectId)) ||
          reports.find((r) => r.title?.trim().toLowerCase() === reportPayload.title.toLowerCase()) ||
          null;
        if (matched?.id) {
          activeReportId = matched.id;
        }
      }

      if (activeReportId) {
        isUpdate = true;
        const updateRes = await updateSafetyCaseReport(activeReportId, reportPayload);
        if (!updateRes.success || !updateRes.safetyCaseReport) {
          setFormError(updateRes.error || "Failed to update safety case report.");
          setIsSubmitting(false);
          return;
        }
        reportId = updateRes.safetyCaseReport.id;
        setExistingReport(updateRes.safetyCaseReport);
      } else {
        const createRes = await createSafetyCaseReport(reportPayload);
        if (!createRes.success || !createRes.safetyCaseReport) {
          setFormError(createRes.error || "Failed to create safety case report.");
          setIsSubmitting(false);
          return;
        }
        reportId = createRes.safetyCaseReport.id;
        setExistingReport(createRes.safetyCaseReport);
      }

      // 2. Sync safety cases to safety case report nodes (update if existing, create if not)
      const existingNodesRes = await getSafetyCaseReportNodes(reportId, projectId).catch(() => null);
      const existingReportNodes = existingNodesRes?.safetyCaseReportNodes || [];
      const existingNodeMap = new Map(
        existingReportNodes.map((node) => [String(node.id), node]),
      );

      // Clean up report nodes whose safety cases no longer exist
      const currentSafetyCaseIds = new Set(safetyCases.map((sc) => String(sc.id)));
      const nodesToDelete = existingReportNodes.filter(
        (node) => node.id && !currentSafetyCaseIds.has(String(node.id)),
      );
      if (nodesToDelete.length > 0) {
        try {
          await Promise.allSettled(nodesToDelete.map((n) => deleteSafetyCaseReportNode(n.id)));
        } catch (cleanErr) {
          console.warn("Failed to delete removed report nodes:", cleanErr);
        }
      }

      if (safetyCases.length > 0) {
        const nodesToCreate: Partial<SafetyCaseReportNodeModel>[] = [];
        const nodesToUpdate: { id: number; data: Partial<SafetyCaseReportNodeModel> }[] = [];

        safetyCases.forEach((sc) => {
          const nodePayload: Partial<SafetyCaseReportNodeModel> = {
            id: sc.id,
            safety_case_report_id: reportId,
            project_id: projectId,
            code: sc.code,
            name: sc.name,
            statement: sc.statement,
            version: reportPayload.version,
            type_id: sc.type_id,
            level_id: sc.level_id,
            status_id: sc.status_id,
            parent_id: sc.parent_id,
            owner_id: sc.owner_id,
          };

          const existing = existingNodeMap.get(String(sc.id));
          if (existing?.id) {
            nodesToUpdate.push({ id: existing.id, data: nodePayload });
          } else {
            nodesToCreate.push(nodePayload);
          }
        });

        if (nodesToUpdate.length > 0) {
          await Promise.allSettled(
            nodesToUpdate.map(({ id, data }) => updateSafetyCaseReportNode(id, data)),
          );
        }

        if (nodesToCreate.length > 0) {
          const bulkRes = await createSafetyCaseReportNodesBulk(nodesToCreate);
          if (!bulkRes.success) {
            await Promise.allSettled(
              nodesToCreate.map((node) => createSafetyCaseReportNode(node)),
            );
          }
        }
      }

      // 3. Copy diagram layout to safety case report layout (update if existing, create if not)
      try {
        let layoutToCopy: any = null;
        const baseLayoutsRes = await getSafetyCaseLayouts(projectId, undefined, 100, null).catch(() => null);
        const baseLayouts = baseLayoutsRes?.safetyCaseLayouts || [];
        const reportLayoutName = `safety_case_report_layout_${reportId}`;
        if (baseLayouts.length > 0) {
          const matched =
            baseLayouts.find(
              (l) => l.name === `safety_case_report_diagram_${projectId}`,
            ) ||
            baseLayouts.find(
              (l) => l.name === `safety_case_diagram_layout_${projectId}`,
            ) ||
            baseLayouts.find(
              (l) => l.name === "safety_case_diagram_layout",
            ) ||
            baseLayouts[0];

          if (matched?.layout) {
            layoutToCopy = matched.layout;
          }
        }

        if (!layoutToCopy && typeof window !== "undefined") {
          const local =
            localStorage.getItem(`safety_case_report_diagram_${projectId}`) ||
            localStorage.getItem(`safety_case_diagram_layout_${projectId}`) ||
            localStorage.getItem("safety_case_diagram_layout");
          if (local) {
            try {
              layoutToCopy = JSON.parse(local);
            } catch {
              layoutToCopy = local;
            }
          }
        }

        if (layoutToCopy) {
          // Check if report layout already exists for this report
          const reportLayoutsRes = await getSafetyCaseLayouts(projectId, undefined, 100, reportId).catch(() => null);
          let existingReportLayout = reportLayoutsRes?.safetyCaseLayouts?.find(
            (l) => l.name === reportLayoutName || Number((l as any).safety_case_report_id) === Number(reportId),
          );

          if (!existingReportLayout) {
            const allLayoutsRes = await getSafetyCaseLayouts(projectId, undefined, 100, undefined).catch(() => null);
            existingReportLayout = allLayoutsRes?.safetyCaseLayouts?.find(
              (l) =>
                l.name === reportLayoutName ||
                (reportId && Number((l as any).safety_case_report_id) === Number(reportId)),
            );
          }

          if (existingReportLayout?.id) {
            await updateSafetyCaseLayout(existingReportLayout.id, {
              name: reportLayoutName,
              layout: layoutToCopy,
              project_id: projectId,
              safety_case_report_id: reportId,
            } as any);
          } else {
            await createSafetyCaseLayout({
              name: reportLayoutName,
              layout: layoutToCopy,
              project_id: projectId,
              safety_case_report_id: reportId,
            } as any);
          }

          if (typeof window !== "undefined") {
            localStorage.setItem(
              reportLayoutName,
              typeof layoutToCopy === "string" ? layoutToCopy : JSON.stringify(layoutToCopy),
            );
          }
        }
      } catch (layoutErr) {
        console.warn("Failed to copy layout for safety case report:", layoutErr);
      }

      setIsCreateReportOpen(false);
      setSuccessMessage(
        isUpdate
          ? "Safety case review report updated successfully!"
          : "Safety case review report created successfully!",
      );
      setTimeout(() => setSuccessMessage(null), 4000);
    } catch (err) {
      console.error("Error creating safety case review report:", err);
      setFormError(
        err instanceof Error ? err.message : "An unexpected error occurred while creating report.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 p-4 h-full">
      {successMessage && (
        <div className="p-3 text-xs font-semibold text-emerald-800 bg-emerald-100 border border-emerald-300 rounded-md shadow-xs">
          {successMessage}
        </div>
      )}
      <div className="flex items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-bold tracking-tight">Create Safety Case Review Report</h1>
          <p className="text-sm text-muted-foreground">
            Review the safety case argument structure below to prepare your review report.
          </p>
        </div>
        <Button
          onClick={() => setIsCreateReportOpen(true)}
          disabled={isLoading || !projectId}
        >
          {existingReport ? "Edit Review Report" : "Create Review Report"}
        </Button>
      </div>

      <div className="relative w-full h-[650px] border rounded-lg overflow-hidden bg-background shadow-xs flex">
        <div className="flex-1 h-full min-w-0 relative">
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

        {isCreateReportOpen && (
          <div className="w-[360px] md:w-[400px] h-full border-l bg-card flex flex-col z-20 shrink-0 shadow-lg">
            <div className="flex items-center justify-between px-4 py-2.5 border-b bg-muted/40 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <FontAwesomeIcon
                  icon={faFileLines}
                  className="h-3.5 w-3.5 text-primary shrink-0"
                />
                <h3 className="font-semibold text-xs truncate">
                  {existingReport ? "Update Review Report" : "Create Review Report"}
                </h3>
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                onClick={handleClosePanel}
                title="Close panel"
              >
                <FontAwesomeIcon icon={faXmark} className="h-3.5 w-3.5" />
              </Button>
            </div>

            <form
              onSubmit={handleSubmitReport}
              className="flex-1 flex flex-col justify-between overflow-hidden"
            >
              <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-0 text-xs">
                {formError && (
                  <div className="p-2 text-xs font-semibold text-destructive bg-destructive/10 rounded">
                    {formError}
                  </div>
                )}

                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">
                    Title <span className="text-destructive">*</span>
                  </label>
                  <Input
                    value={reportTitle}
                    onChange={(e) => setReportTitle(e.target.value)}
                    placeholder="e.g. Safety Case Review Report"
                    className="h-[34px] text-xs"
                    disabled={isSubmitting}
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">
                    Version
                  </label>
                  <Input
                    value={reportVersion}
                    onChange={(e) => setReportVersion(e.target.value)}
                    placeholder="e.g. 1.0.0"
                    className="h-[34px] text-xs font-mono"
                    disabled={isSubmitting}
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">
                    Reviewer Email <span className="text-destructive">*</span>
                  </label>
                  <Input
                    type="email"
                    value={reviewerEmail}
                    onChange={(e) => setReviewerEmail(e.target.value)}
                    placeholder="reviewer@example.com"
                    className="h-[34px] text-xs"
                    disabled={isSubmitting}
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">
                    Description
                  </label>
                  <textarea
                    value={reportDescription}
                    onChange={(e) => setReportDescription(e.target.value)}
                    placeholder="Enter review report description..."
                    rows={4}
                    className="flex w-full rounded-md border border-input bg-background p-2.5 text-xs ring-offset-background placeholder:text-muted-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 leading-relaxed resize-none"
                    disabled={isSubmitting}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 p-3 border-t bg-muted/20 shrink-0">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleClosePanel}
                  disabled={isSubmitting}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={isSubmitting}>
                  {isSubmitting ? (existingReport ? "Updating..." : "Creating...") : existingReport ? "Update" : "Submit"}
                </Button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}