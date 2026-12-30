import type { ScanRow } from "./api/types.js";
import type { Tone } from "./ui/Badge.js";
import type { Mark } from "./ui/Film.js";

interface ChangeLike {
  status: string;
  significance?: string | null;
  classification: string | null;
  approvalStatus: string | null;
}

export interface Outcome {
  label: string;
  tone: Tone;
  mark: Mark;
}

/** One plain answer to "what happened to this change?" */
export function changeOutcome(change: ChangeLike): Outcome {
  if (change.approvalStatus === "pending")
    return { label: "Needs you", tone: "attention", mark: null };
  if (change.approvalStatus === "approved")
    return { label: "Approved", tone: "success", mark: "circle" };
  if (change.approvalStatus === "rejected")
    return { label: "Rejected", tone: "neutral", mark: "cross" };
  if (change.status === "ignored") return { label: "Skipped", tone: "neutral", mark: null };
  if (change.classification === "UNCHANGED" || change.classification === "IGNORE")
    return { label: "Left out", tone: "neutral", mark: null };
  if (change.status === "analyzed") return { label: "Read", tone: "info", mark: null };
  return { label: "Found", tone: "info", mark: null };
}

export const scanSteps = ["Check", "Scout", "Analyst", "Curator"] as const;

const stepOf: Record<string, number> = {
  SCAN_PENDING: 0,
  SCANNING: 0,
  SCOUTING: 1,
  ANALYZING: 2,
  CURATING: 3,
};

const doing: Record<string, string> = {
  SCAN_PENDING: "Waiting to start",
  SCANNING: "Checking for new commits",
  SCOUTING: "Scout is sorting the changes",
  ANALYZING: "Analyst is reading the code",
  CURATING: "Curator is deciding what fits",
};

export type StepState = "done" | "active" | "failed" | "todo";

export interface ScanView {
  running: boolean;
  text: string;
  tone: Tone;
  steps: StepState[];
}

export function scanView(scan: ScanRow): ScanView {
  const failed = scan.status === "failed";
  const retrying = scan.status === "pending" && scan.error !== null;
  const running = !failed && !retrying && scan.status !== "completed";
  const at = stepOf[(failed ? scan.failedFrom : scan.state) ?? ""] ?? 0;
  if (scan.status === "completed") {
    const waiting = scan.state === "PENDING_APPROVAL";
    return {
      running,
      text: waiting ? "Finished. A change needs you" : "Finished",
      tone: waiting ? "attention" : "success",
      steps: scanSteps.map(() => "done"),
    };
  }
  const now: StepState = running ? "active" : "failed";
  return {
    running,
    text: failed
      ? "Stopped"
      : retrying
        ? "Stopped. It tries again within the hour"
        : (doing[scan.state ?? ""] ?? "Working"),
    tone: running ? "info" : failed ? "danger" : "warning",
    steps: scanSteps.map((_, index) => (index < at ? "done" : index === at ? now : "todo")),
  };
}

export const triggerLabel: Record<ScanRow["trigger"], string> = {
  manual: "You started it",
  scheduled: "Scheduled scan",
  push: "After a push",
  recheck: "You asked for another look",
  connected: "First scan after connecting",
};
