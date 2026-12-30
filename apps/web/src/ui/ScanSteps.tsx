import { Check, X } from "lucide-react";
import type { ScanRow } from "../api/types.js";
import { scanSteps, scanView, type StepState } from "../status.js";

const spoken: Record<StepState, string> = {
  done: "done",
  active: "in progress",
  failed: "stopped here",
  todo: "not started",
};

/** The four stages of a scan as frames that expose one after another. */
export function ScanSteps({ scan }: { scan: ScanRow }) {
  const { steps } = scanView(scan);
  return (
    <ol className="steps">
      {scanSteps.map((label, index) => {
        const state = steps[index]!;
        return (
          <li key={label} className={`step step-${state}`}>
            {state === "done" ? <Check size={15} aria-hidden="true" /> : null}
            {state === "failed" ? <X size={15} aria-hidden="true" /> : null}
            <span>{label}</span>
            <span className="sr-only">{spoken[state]}</span>
          </li>
        );
      })}
    </ol>
  );
}
