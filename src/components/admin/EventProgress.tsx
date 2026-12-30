import { Check, Clock } from "lucide-react";
import styles from "./EventProgress.module.css";

export type EventProgressState = "done" | "active" | "future";

export interface EventProgressStep {
  label: string;
  state: EventProgressState;
  range: string;
  rangeState?: EventProgressState;
}

export interface EventProgressProps {
  steps: EventProgressStep[];
  summary: string;
}

type SegmentTone = "none" | "done" | "active" | "future";

const STATE_SR_LABEL: Record<EventProgressState, string> = {
  done: "đã hoàn thành",
  active: "đang diễn ra",
  future: "chưa bắt đầu",
};

function getSegmentTone(
  current: EventProgressState,
  neighbor: EventProgressState | undefined
): SegmentTone {
  if (!neighbor) return "none";
  if (current === "done" && (neighbor === "done" || neighbor === "active")) {
    return "done";
  }
  if (current === "active" && neighbor === "done") {
    return "done";
  }
  if (current === "active" && neighbor === "active") {
    return "active";
  }
  return "future";
}

function getConnectorClass(tone: SegmentTone): string {
  switch (tone) {
    case "done":
      return styles.connectorDone;
    case "active":
      return styles.connectorActive;
    case "future":
      return styles.connectorFuture;
    default:
      return styles.connectorNone;
  }
}

export function EventProgress({ steps, summary }: EventProgressProps) {
  const trimmedSummary = summary.trim();
  const rangedSteps = steps.filter((step) => step.range.trim().length > 0);

  return (
    <div className={styles.root}>
      {trimmedSummary.length > 0 && (
        <div className={styles.summaryRow}>
          <Clock
            className={styles.summaryIcon}
            size={13}
            strokeWidth={2}
            aria-hidden="true"
          />
          <p className={styles.summaryText}>{summary}</p>
        </div>
      )}

      {steps.length > 0 && (
        <ol className={styles.steps} aria-label="Tiến độ các giai đoạn sự kiện">
          {steps.map((step, index) => {
            const leftTone = getSegmentTone(step.state, steps[index - 1]?.state);
            const rightTone = getSegmentTone(step.state, steps[index + 1]?.state);

            return (
              <li
                key={`${step.label}-${index}`}
                className={styles.step}
                data-state={step.state}
              >
                <div className={styles.markerRow} aria-hidden="true">
                  <span
                    className={`${styles.connector} ${styles.connectorStart} ${getConnectorClass(leftTone)}`}
                  />
                  <span className={styles.node}>
                    {step.state === "done" && (
                      <Check
                        className={styles.checkIcon}
                        size={10}
                        strokeWidth={2.75}
                        aria-hidden="true"
                      />
                    )}
                    {step.state === "active" && (
                      <span className={styles.activeCore} />
                    )}
                  </span>
                  <span
                    className={`${styles.connector} ${styles.connectorEnd} ${getConnectorClass(rightTone)}`}
                  />
                </div>

                <span className={styles.label}>
                  {step.label}
                  <span className={styles.srOnly}>
                    {" "}
                    ({STATE_SR_LABEL[step.state]})
                  </span>
                </span>
              </li>
            );
          })}
        </ol>
      )}

      {rangedSteps.length > 0 && (
        <ul className={styles.ranges} aria-label="Mốc thời gian sự kiện">
          {rangedSteps.map((step, index) => (
            <li
              key={`${step.label}-${step.range}-${index}`}
              className={styles.rangeItem}
              data-state={step.rangeState ?? step.state}
            >
              <span className={styles.rangeDot} aria-hidden="true" />
              <span className={styles.rangeText}>{step.range}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
