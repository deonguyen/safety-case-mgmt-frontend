import CreateSafetyCaseReviewReportClientPage from "@/src/app/create-safety-case-report/create-safety-case-report-client-page";
import SafetyCaseReportReviewingClientPage from "@/src/app/review-safety-case-report/review-safety-case-report-client-page";
import Pagelayout from "@/src/components/layout/page-layout";

export default function SafetyCaseReportReviewingPage() {
  return (
    <Pagelayout>
      <ReviewSafetyCaseReportClientPage /> 
    </Pagelayout>
  );
}