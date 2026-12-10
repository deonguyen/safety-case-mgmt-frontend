import CreateSafetyCaseReviewReportClientPage from "@/src/app/create-safety-case-review-report/create-safety-case-review-report-client-page";
import SafetyCaseReleaseClientPage from "@/src/app/safety-case-release/safety-case-release-client-page";
import SafetyCaseReportReviewingClientPage from "@/src/app/safety-case-report-reviewing/safety-case-report-reviewing-client-page";
import Pagelayout from "@/src/components/layout/page-layout";

export default function SafetyCaseReleasePage() {
  return (
    <Pagelayout>
      <SafetyCaseReleaseClientPage /> 
    </Pagelayout>
  );
}