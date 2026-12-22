import * as authService from "./auth-service";
import * as projectService from "./project-service";
import * as userService from "./user-service";
import * as userSettingsService from "./user-settings-service";
import * as safetyCaseService from "./safety-case-service";
import * as safetyCaseLayoutService from "./safety-case-layout-service";
import * as gsnService from "./gsn-service";
import * as safetyCaseStatusService from "./safety-case-status-service";
import * as safetyCaseReportService from "./safety-case-report-service";
import * as safetyCaseReportNodeService from "./safety-case-report-node-service";
import * as commentTypeService from "./comment-type-service";
import * as safetyCaseReleaseService from "./safety-case-release-service";
import * as safetyCaseReleaseNodeService from "./safety-case-release-node-service";
import * as safetyCaseReleaseLayoutService from "./safety-case-release-layout-service";
import * as safetyCaseAttachmentService from "./safety-case-attachment-service";
import * as safetyCaseReportNodeHistoryService from "./safety-case-report-node-history-service";

// Combine all known service modules into a single object
const allServices = {
  ...authService,
  ...projectService,
  ...userService,
  ...userSettingsService,
  ...safetyCaseService,
  ...safetyCaseLayoutService,
  ...gsnService,
  ...safetyCaseStatusService,
  ...safetyCaseReportService,
  ...safetyCaseReportNodeService,
  ...commentTypeService,
  ...safetyCaseReleaseService,
  ...safetyCaseReleaseNodeService,
  ...safetyCaseReleaseLayoutService,
  ...safetyCaseAttachmentService,
  ...safetyCaseReportNodeHistoryService,
};

/**
 * ServiceProxy acts as a centralized facade/proxy to call any method from the services folder.
 * Using a Javascript Proxy allows us to intercept and potentially log or handle errors for all service calls globally.
 */
export const ServiceProxy = new Proxy(allServices, {
  get(target, prop: keyof typeof allServices) {
    if (prop in target) {
      const targetProperty = target[prop];

      // Intercept function calls (e.g., API requests)
      if (typeof targetProperty === "function") {
        return async (...args: any[]) => {
          // You can add global logging, error handling, or metrics here
          // console.log(`[ServiceProxy] Calling ${String(prop)}`);
          const result = await (targetProperty as Function)(...args);

          if (
            prop !== "login" &&
            result &&
            typeof result === "object" &&
            result.status === 401
          ) {
            if (typeof window !== "undefined") {
              window.location.href = "/login";
            }
          }

          return result;
        };
      }

      return targetProperty;
    }
    throw new Error(
      `[ServiceProxy] Service method or property "${String(prop)}" does not exist.`,
    );
  },
}) as typeof allServices;

export default ServiceProxy;
