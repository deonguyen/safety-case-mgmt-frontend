import CreateSafetyCaseReviewReportClientPage from "@/src/app/create-safety-case-report/create-safety-case-report-client-page";
import SafetyCaseReleaseClientPage from "@/src/app/safety-case-release/safety-case-release-client-page";
import SafetyCaseReportReviewingClientPage from "@/src/app/review-safety-case-report/safety-case-report-review-client-page";
import Pagelayout from "@/src/components/layout/page-layout";

export default function SafetyCaseReleasePage() {
  return (
    <Pagelayout>
      <SafetyCaseReleaseClientPage /> 
    </Pagelayout>
  );
}