"use client";

import { useCallback, useEffect, useState } from "react";
import { SafetyCaseModel } from "@/src/types/safety-case-model";
import { SafetyCaseReportNodeModel } from "@/src/types/safety-case-report-node-model";
import { SafetyCaseReportNodeHistoryModel } from "@/src/types/safety-case-report-node-history-model";
import { getSafetyCaseReportNodeHistoriesByReportNodeId } from "@/src/services/safety-case-report-node-history-service";
import { Button } from "@/src/components/ui/button";
import { RefreshCw, AlertCircle, User, Clock } from "lucide-react";

interface SafetyCaseReportNodeHistorySectionProps {
  node: SafetyCaseModel | SafetyCaseReportNodeModel;
  historyWidth?: number;
  onToggleWidth?: () => void;
}

export function SafetyCaseReportNodeHistorySection({
  node,
  historyWidth,
  onToggleWidth,
}: SafetyCaseReportNodeHistorySectionProps) {
  const [histories, setHistories] = useState<SafetyCaseReportNodeHistoryModel[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState<boolean>(false);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const fetchHistory = useCallback(async () => {
    const reportNodeId = (node as any).safety_case_report_node_id ?? node?.id;
    if (!reportNodeId) return;

    setIsLoadingHistory(true);
    setHistoryError(null);
    try {
      const res = await getSafetyCaseReportNodeHistoriesByReportNodeId(reportNodeId);
      if (res?.safetyCaseReportNodeHistories) {
        setHistories(res.safetyCaseReportNodeHistories);
      } else if (res?.error) {
        setHistoryError(res.error);
      } else {
        setHistories([]);
      }
    } catch (err) {
      console.error("Failed to load node history:", err);
      setHistoryError("Failed to load statement revision history.");
    } finally {
      setIsLoadingHistory(false);
    }
  }, [node]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  return (
    <div className="space-y-3">
      {/* Header info bar */}
      <div className="flex items-center justify-between gap-2 p-2.5 rounded-md bg-muted/30 border">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-mono font-bold text-xs text-foreground shrink-0">
            {node.code || `#${node.id}`}
          </span>
          <span className="text-muted-foreground shrink-0">•</span>
          <span className="font-semibold text-xs text-foreground truncate">
            {node.name || "Untitled"}
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {onToggleWidth && historyWidth !== undefined && (
            <button
              type="button"
              onClick={onToggleWidth}
              className="px-1.5 py-0.5 text-[10px] font-mono rounded border bg-background hover:bg-muted text-muted-foreground hover:text-foreground cursor-pointer"
              title="Toggle wide / compact width"
            >
              {historyWidth >= 800 ? "Compact" : "Wide"}
            </button>
          )}
          <Button
            variant="ghost"
            size="sm"
            className="h-6 w-6 p-0 text-muted-foreground hover:text-foreground"
            onClick={fetchHistory}
            disabled={isLoadingHistory}
            title="Refresh history"
          >
            <RefreshCw className={`size-3 ${isLoadingHistory ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      {isLoadingHistory ? (
        <div className="p-4 text-center text-xs text-muted-foreground flex items-center justify-center gap-2 rounded-md border bg-muted/20">
          <RefreshCw className="size-3.5 animate-spin text-primary" />
          <span>Loading statement history...</span>
        </div>
      ) : historyError ? (
        <div className="p-3 text-xs text-destructive bg-destructive/10 border border-destructive/20 rounded-md flex items-start gap-2">
          <AlertCircle className="size-4 shrink-0 mt-0.5" />
          <div className="flex-1">
            <p>{historyError}</p>
            <button
              type="button"
              onClick={fetchHistory}
              className="mt-1 text-[11px] font-semibold underline hover:no-underline text-destructive"
            >
              Try again
            </button>
          </div>
        </div>
      ) : histories.length === 0 ? (
        <div className="p-4 text-center text-xs text-muted-foreground rounded-md border border-dashed bg-muted/10">
          No revision history found for this statement.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-md border bg-background shadow-2xs">
          <table className="w-full border-collapse text-left text-[11px]">
            <thead className="bg-muted/50 border-b text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-2.5 py-2 min-w-[110px]">Date &amp; Time</th>
                <th className="px-2.5 py-2 min-w-[90px]">Author</th>
                <th className="px-2.5 py-2 min-w-[160px]">Previous Statement</th>
                <th className="px-2.5 py-2 min-w-[160px]">Revised Statement</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {histories.map((hist, index) => {
                const updaterName =
                  hist.update_by_name ||
                  hist.updated_by_name ||
                  hist.created_by_name ||
                  "Author";
                const rawDate =
                  hist.updated_time ||
                  hist.created_time ||
                  hist.created_at ||
                  (hist as any).updated_at;
                let formattedDate = "";
                if (rawDate) {
                  try {
                    const d = new Date(rawDate);
                    if (!isNaN(d.getTime())) {
                      formattedDate = d.toLocaleString(undefined, {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      });
                    }
                  } catch {}
                }

                return (
                  <tr key={hist.id ?? index} className="align-top hover:bg-muted/20">
                    <td className="px-2.5 py-2 whitespace-nowrap text-muted-foreground">
                      {formattedDate ? (
                        <span className="flex items-center gap-1 text-[10px]">
                          <Clock className="size-2.5 shrink-0" />
                          <span>{formattedDate}</span>
                        </span>
                      ) : (
                        <span className="italic text-[10px]">—</span>
                      )}
                    </td>
                    <td className="px-2.5 py-2 whitespace-nowrap">
                      <span className="font-semibold text-foreground flex items-center gap-1 truncate max-w-[110px]" title={updaterName}>
                        <User className="size-3 text-muted-foreground shrink-0" />
                        <span className="truncate">{updaterName}</span>
                      </span>
                    </td>
                    <td className="px-2.5 py-2">
                      <div className="p-1.5 rounded text-[11px] text-muted-foreground whitespace-pre-wrap break-words line-through">
                        {hist.old_statement || <span className="italic no-underline">Empty</span>}
                      </div>
                    </td>
                    <td className="px-2.5 py-2">
                      <div className="p-1.5 rounded text-[11px] text-foreground whitespace-pre-wrap break-words font-medium">
                        {hist.new_statement}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}