"use client";

import { useId } from "react";
import s from "./EventScheduleFields.module.css";

export type ScheduleKey =
  | "submission_starts_at"
  | "submission_ends_at"
  | "starts_at"
  | "ends_at"
  | "voting_starts_at"
  | "voting_ends_at";

export interface EventScheduleFieldsProps {
  value: Record<ScheduleKey, string>;
  onChange: (patch: Partial<Record<ScheduleKey, string>>) => void;
  locked: boolean;
  synced: boolean;
  onSync: (v: boolean) => void;
}

interface ScheduleGroup {
  id: string;
  title: string;
  context: string;
  startKey: ScheduleKey;
  endKey: ScheduleKey;
  isVoting?: boolean;
}

const SCHEDULE_GROUPS: readonly ScheduleGroup[] = [
  {
    id: "submission",
    title: "Nhận tác phẩm",
    context: "nhận tác phẩm",
    startKey: "submission_starts_at",
    endKey: "submission_ends_at",
  },
  {
    id: "exhibition",
    title: "Triển lãm",
    context: "triển lãm",
    startKey: "starts_at",
    endKey: "ends_at",
  },
  {
    id: "voting",
    title: "Bình chọn",
    context: "bình chọn",
    startKey: "voting_starts_at",
    endKey: "voting_ends_at",
    isVoting: true,
  },
];

export function EventScheduleFields({
  value,
  onChange,
  locked,
  synced,
  onSync,
}: EventScheduleFieldsProps) {
  const baseId = useId();

  return (
    <div className={s.root}>
      {SCHEDULE_GROUPS.map((group) => {
        const headingId = `${baseId}-${group.id}-heading`;
        const startId = `${baseId}-${group.startKey}`;
        const endId = `${baseId}-${group.endKey}`;
        const syncId = `${baseId}-voting-sync`;
        const hideInputs = Boolean(group.isVoting && synced);

        return (
          <div
            key={group.id}
            role="group"
            aria-labelledby={headingId}
            className={s.group}
          >
            <div className={s.header}>
              <span id={headingId} className={s.title}>
                {group.title}
              </span>

              {group.isVoting && (
                <label htmlFor={syncId} className={s.syncLabel}>
                  <input
                    id={syncId}
                    type="checkbox"
                    checked={synced}
                    disabled={locked}
                    onChange={(e) => onSync(e.target.checked)}
                    className={s.checkbox}
                  />
                  <span>Trùng thời gian triển lãm</span>
                </label>
              )}
            </div>

            {!hideInputs && (
              <div className={s.grid}>
                <div className={s.field}>
                  <label htmlFor={startId} className={s.label}>
                    Bắt đầu
                    <span className={s.srOnly}> {group.context}</span>
                    <span className={s.required} aria-hidden="true">
                      *
                    </span>
                  </label>
                  <input
                    id={startId}
                    name={group.startKey}
                    type="datetime-local"
                    required
                    disabled={locked}
                    value={value[group.startKey]}
                    onChange={(e) =>
                      onChange({ [group.startKey]: e.target.value })
                    }
                    className={s.input}
                  />
                </div>

                <div className={s.field}>
                  <label htmlFor={endId} className={s.label}>
                    Kết thúc
                    <span className={s.srOnly}> {group.context}</span>
                    <span className={s.required} aria-hidden="true">
                      *
                    </span>
                  </label>
                  <input
                    id={endId}
                    name={group.endKey}
                    type="datetime-local"
                    required
                    disabled={locked}
                    value={value[group.endKey]}
                    onChange={(e) =>
                      onChange({ [group.endKey]: e.target.value })
                    }
                    className={s.input}
                  />
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
