"use client";

import { SafetyCaseReportModel } from "@/src/types/safety-case-report-model";
import { Button } from "@/src/components/ui/button";
import {
  FileText,
  RefreshCw,
  User,
  UserCheck,
  AlertCircle,
  PanelRightClose,
} from "lucide-react";

interface SafetyCaseReportsListPanelProps {
  safetyCaseReports: SafetyCaseReportModel[];
  selectedReport: SafetyCaseReportModel | null;
  onSelectReport: (report: SafetyCaseReportModel) => void;
  onClose: () => void;
  onRefresh?: () => void;
  isLoading?: boolean;
  error?: string | null;
  projectId?: number;
}

export function SafetyCaseReportsListPanel({
  safetyCaseReports,
  selectedReport,
  onSelectReport,
  onClose,
  onRefresh,
  isLoading = false,
  error = null,
  projectId,
}: SafetyCaseReportsListPanelProps) {
  return (
    <div className="w-[320px] md:w-[360px] h-full border-l bg-card flex flex-col z-10 shrink-0 shadow-xs">
      {/* Panel Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b bg-muted/30 shrink-0">
        <div className="flex items-center gap-2">
          <FileText className="size-4 text-primary shrink-0" />
          <h3 className="font-semibold text-sm">Reports</h3>
          <span className="text-xs font-medium px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground">
            {safetyCaseReports.length}
          </span>
        </div>
        <div className="flex items-center gap-1">
          {onRefresh && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
              onClick={onRefresh}
              disabled={isLoading || !projectId}
              title="Refresh reports"
            >
              <RefreshCw
                className={`size-3.5 ${isLoading ? "animate-spin" : ""}`}
              />
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onClose();
            }}
            title="Hide reports panel"
          >
            <PanelRightClose className="size-3.5" />
          </Button>
        </div>
      </div>

      {/* Reports List */}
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
        ) : safetyCaseReports.length === 0 ? (
          <div className="p-6 text-center text-xs text-muted-foreground">
            No safety case review reports found.
          </div>
        ) : (
          safetyCaseReports.map((report) => {
            const isSelected = selectedReport?.id === report.id;
            const statusCode = report.status_code || (report as any).status;
            const reporter =
              (report as any).reporter_email ||
              (report as any).reporter_name ||
              (report as any).reporter?.email ||
              (report as any).reporter?.name ||
              (typeof (report as any).reporter === "string" ? (report as any).reporter : "") ||
              (report as any).created_by_name ||
              (report as any).created_by_email;

            const reviewer =
              report.reviewer_email ||
              (report as any).reviewer_name ||
              (report as any).reviewer?.email ||
              (report as any).reviewer?.name ||
              (typeof (report as any).reviewer === "string" ? (report as any).reviewer : "");

            return (
              <button
                key={report.id}
                type="button"
                onClick={() => onSelectReport(report)}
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
                  {statusCode && (
                    <span
                      className={`text-[10px] font-semibold px-1.5 py-0.2 rounded border shrink-0 ${
                        statusCode === "APPROVED"
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300"
                          : statusCode === "REJECTED"
                            ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300"
                            : "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300"
                      }`}
                    >
                      {statusCode}
                    </span>
                  )}
                </div>

                {(reporter || reviewer) && (
                  <div className="flex flex-col gap-1 text-[11px] text-muted-foreground">
                    {reporter && (
                      <div className="truncate flex items-center gap-1" title={`Reporter: ${reporter}`}>
                        <User className="size-3 shrink-0" />
                        <span className="truncate">
                          <span className="font-medium text-foreground/80">Reporter:</span> {reporter}
                        </span>
                      </div>
                    )}
                    {reviewer && (
                      <div className="truncate flex items-center gap-1" title={`Reviewer: ${reviewer}`}>
                        <UserCheck className="size-3 shrink-0" />
                        <span className="truncate">
                          <span className="font-medium text-foreground/80">Reviewer:</span> {reviewer}
                        </span>
                      </div>
                    )}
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
  );
}