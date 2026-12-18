"use client";

import { useId, useMemo } from "react";
import { AlertCircle, Check, Plus, Sparkles } from "lucide-react";
import { themeKey, type Theme, type ThemeSelection } from "@/lib/themes";

const MAX_THEMES = 3;
const MAX_SUGGESTION_LENGTH = 80;

export interface ThemePickerProps {
  themes: Theme[];
  value: ThemeSelection;
  onChange: (v: ThemeSelection) => void;
  allowOther: boolean;
}


export function ThemePicker({
  themes,
  value,
  onChange,
  allowOther,
}: ThemePickerProps) {
  const groupLabelId = useId();
  const suggestionInputId = useId();
  const suggestionHintId = useId();

  const selectedIdSet = useMemo(
    () => new Set(value.theme_ids),
    [value.theme_ids]
  );

  const visibleThemes = useMemo(
    () => themes.filter((theme) => theme.active || selectedIdSet.has(theme.id)),
    [themes, selectedIdSet]
  );

  const otherChecked = allowOther && value.theme_suggestion !== null;
  const selectedCount = value.theme_ids.length + (otherChecked ? 1 : 0);
  const atLimit = selectedCount >= MAX_THEMES;

  const suggestionText = value.theme_suggestion ?? "";

  const duplicateTheme = useMemo(() => {
    if (!otherChecked) return null;
    const normalized = themeKey(suggestionText);
    if (!normalized) return null;
    return (
      themes.find((theme) => themeKey(theme.name) === normalized) ??
      null
    );
  }, [otherChecked, suggestionText, themes]);

  function toggleTheme(themeId: string) {
    if (selectedIdSet.has(themeId)) {
      onChange({
        ...value,
        theme_ids: value.theme_ids.filter((id) => id !== themeId),
      });
      return;
    }
    if (atLimit) return;
    onChange({
      ...value,
      theme_ids: [...value.theme_ids, themeId],
    });
  }

  function toggleOther() {
    if (!allowOther) return;
    if (otherChecked) {
      onChange({
        ...value,
        theme_suggestion: null,
      });
      return;
    }
    if (atLimit) return;
    onChange({
      ...value,
      theme_suggestion: "",
    });
  }

  function handleSuggestionChange(next: string) {
    onChange({
      ...value,
      theme_suggestion: next.slice(0, MAX_SUGGESTION_LENGTH),
    });
  }

  function handleUseExistingTheme(theme: Theme) {
    const nextIds = selectedIdSet.has(theme.id)
      ? value.theme_ids
      : [...value.theme_ids, theme.id];
    onChange({
      theme_ids: nextIds,
      theme_suggestion: null,
    });
  }

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span
          id={groupLabelId}
          className="block text-[12.5px] font-semibold text-[#0d0c22]"
        >
          Chủ đề *
        </span>
        <span
          className={`text-[11.5px] font-medium tabular-nums ${
            atLimit ? "text-[#ea4c89]" : "text-[#6e6d7a]"
          }`}
        >
          Đã chọn {selectedCount}/{MAX_THEMES}
        </span>
      </div>

      <p className="text-[11.5px] leading-relaxed text-[#6e6d7a]">
        Chọn 1–{MAX_THEMES} chủ đề.{allowOther && " Chọn Khác để đề xuất chủ đề mới."}
      </p>

      {visibleThemes.length === 0 && !allowOther ? (
        <div className="rounded-xl border border-dashed border-[#e7e7e9] bg-[#faf9fb] px-3.5 py-3 text-[12.5px] text-[#6e6d7a]">
          Hiện chưa có chủ đề nào khả dụng.
        </div>
      ) : (
        <div
          role="group"
          aria-labelledby={groupLabelId}
          className="flex flex-wrap gap-2"
        >
          {visibleThemes.map((theme) => {
            const checked = selectedIdSet.has(theme.id);
            const disabled = !checked && atLimit;

            return (
              <button
                key={theme.id}
                type="button"
                role="checkbox"
                aria-checked={checked}
                disabled={disabled}
                onClick={() => toggleTheme(theme.id)}
                title={theme.description || theme.name}
                className={`inline-flex max-w-full cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ea4c89]/40 focus-visible:ring-offset-1 ${
                  checked
                    ? "border-[#0d0c22] bg-[#0d0c22] text-white"
                    : "border-[#e7e7e9] bg-[#faf9fb] text-[#524b63] hover:border-[#0d0c22]/30 hover:bg-white hover:text-[#0d0c22]"
                } disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:border-[#e7e7e9] disabled:hover:bg-[#faf9fb] disabled:hover:text-[#524b63]`}
              >
                <span
                  aria-hidden="true"
                  className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full transition-colors ${
                    checked
                      ? "bg-[#ea4c89] text-white"
                      : "border border-[#d2d1d7] bg-white"
                  }`}
                >
                  {checked && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                </span>
                <span className="truncate">{theme.name}</span>
                {!theme.active && (
                  <span
                    className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                      checked
                        ? "bg-white/15 text-white/85"
                        : "bg-[#ecebf0] text-[#6e6d7a]"
                    }`}
                  >
                    Tạm ẩn
                  </span>
                )}
              </button>
            );
          })}

          {allowOther && (
            <button
              type="button"
              role="checkbox"
              aria-checked={otherChecked}
              disabled={!otherChecked && atLimit}
              onClick={toggleOther}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ea4c89]/40 focus-visible:ring-offset-1 ${
                otherChecked
                  ? "border-[#ea4c89] bg-[#fdedf3] font-semibold text-[#0d0c22]"
                  : "border-dashed border-[#d2d1d7] bg-white text-[#524b63] hover:border-[#ea4c89]/60 hover:bg-[#fdedf3]/40 hover:text-[#0d0c22]"
              } disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:border-[#d2d1d7] disabled:hover:bg-white disabled:hover:text-[#524b63]`}
            >
              <span
                aria-hidden="true"
                className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full ${
                  otherChecked
                    ? "bg-[#ea4c89] text-white"
                    : "bg-[#f3f3f6] text-[#6e6d7a]"
                }`}
              >
                {otherChecked ? (
                  <Check className="h-2.5 w-2.5 stroke-[3]" />
                ) : (
                  <Plus className="h-2.5 w-2.5 stroke-[2.5]" />
                )}
              </span>
              <span>Khác</span>
            </button>
          )}
        </div>
      )}

      {otherChecked && (
        <div className="space-y-2 rounded-xl border border-[#e7e7e9] bg-[#faf9fb] p-3">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor={suggestionInputId}
              className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#0d0c22]"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#ea4c89]" />
              <span>Đề xuất chủ đề khác *</span>
            </label>
            <span className="text-[11px] text-[#6e6d7a] tabular-nums">
              {suggestionText.length}/{MAX_SUGGESTION_LENGTH}
            </span>
          </div>

          <input
            id={suggestionInputId}
            type="text"
            required
            maxLength={MAX_SUGGESTION_LENGTH}
            value={suggestionText}
            onChange={(e) => handleSuggestionChange(e.target.value)}
            aria-describedby={duplicateTheme ? suggestionHintId : undefined}
            placeholder="Nhập tên chủ đề mới bạn muốn đề xuất..."
            className="h-10 w-full rounded-xl border border-[#e7e7e9] bg-white px-3 text-[13px] text-[#0d0c22] outline-none placeholder:text-[#98959f] focus:border-[#0d0c22]"
          />

          {duplicateTheme && (
            <div
              id={suggestionHintId}
              role="status"
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#fdedf3]/75 px-3 py-2 text-[12px] text-[#0d0c22] ring-1 ring-[#ea4c89]/25"
            >
              <span className="inline-flex items-start gap-1.5 leading-snug">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#ea4c89]" />
                <span>
                  {selectedIdSet.has(duplicateTheme.id) ? (
                    <>
                      Bạn đã chọn chủ đề{" "}
                      <strong>&ldquo;{duplicateTheme.name}&rdquo;</strong> ở trên.
                    </>
                  ) : duplicateTheme.active ? (
                    <>
                      Chủ đề{" "}
                      <strong>&ldquo;{duplicateTheme.name}&rdquo;</strong> đã có
                      sẵn trong danh sách.
                    </>
                  ) : (
                    <>
                      Chủ đề{" "}
                      <strong>&ldquo;{duplicateTheme.name}&rdquo;</strong> đã tồn
                      tại nhưng hiện đang tạm ẩn.
                    </>
                  )}
                </span>
              </span>

              {duplicateTheme.active && !selectedIdSet.has(duplicateTheme.id) && (
                <button
                  type="button"
                  onClick={() => handleUseExistingTheme(duplicateTheme)}
                  className="inline-flex h-7 shrink-0 cursor-pointer items-center rounded-full bg-[#0d0c22] px-2.5 text-[11.5px] font-semibold text-white transition-colors hover:bg-[#3a3546]"
                >
                  Chọn chủ đề này
                </button>
              )}

              {selectedIdSet.has(duplicateTheme.id) && (
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      ...value,
                      theme_suggestion: null,
                    })
                  }
                  className="inline-flex h-7 shrink-0 cursor-pointer items-center rounded-full border border-[#ea4c89]/30 bg-white px-2.5 text-[11.5px] font-semibold text-[#ea4c89] transition-colors hover:bg-[#fdedf3]"
                >
                  Bỏ mục Khác
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
