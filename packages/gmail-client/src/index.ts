export { GmailClient } from "./client";
export { EmailTemplates } from "./templates";
export { EmailResponseTracker } from "./tracker";
export {
  LinkedInAlertsReader,
  parseLinkedInAlertText,
  parseLinkedInAlertHtml,
} from "./linkedin-alerts";
export type { TrackedApplicationRef, TrackedEmailMatch } from "./tracker";
export type {
  LinkedInAlertJob,
  LinkedInAlertEmailMeta,
  FetchLinkedInAlertsOptions,
} from "./linkedin-alerts";
