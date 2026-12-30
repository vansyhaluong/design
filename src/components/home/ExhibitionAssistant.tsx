"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowUp,
  ArrowUpRight,
  CalendarDays,
  Compass,
  ImagePlus,
  MessageCircleMore,
  Plus,
  Search,
  Trophy,
  X,
} from "lucide-react";
import { sensitive } from "@/lib/exhibition-assistant";
import { answer, welcome, type Catalog } from "@/lib/assistant-conversation";
import { useAssistantSession } from "./AssistantSession";
import styles from "./ExhibitionAssistant.module.css";

const prompts = [
  { label: "Tìm tác phẩm", icon: Search },
  { label: "Lịch triển lãm", icon: CalendarDays },
  { label: "Xếp hạng", icon: Trophy },
  { label: "Cách nộp bài", icon: ImagePlus },
];

function showLastReply(box: HTMLDivElement | null) {
  const last = box?.lastElementChild;
  if (!box || !(last instanceof HTMLElement)) return;
  const reply = last.children[1];
  // Fit the results and the next-page action together when possible. On short
  // screens keep the beginning of the answer visible above the keyboard.
  if (last.querySelector("button") && reply instanceof HTMLElement) {
    box.scrollTop = Math.min(reply.offsetTop, box.scrollHeight - box.clientHeight);
  } else {
    box.scrollTop = last.offsetTop;
  }
}

export function ExhibitionAssistant(catalog: Catalog) {
  const dialog = useRef<HTMLDialogElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const { history, context, start, finish, selectWork } = useAssistantSession(
    [catalog.eventId, catalog.departmentId, catalog.year, catalog.themeId].join("|"),
  );
  const [draft, setDraft] = useState("");
  const [showPrompts, setShowPrompts] = useState(false);
  const promptsVisible = history.length === 0 || showPrompts;
  const toggle = useRef<HTMLButtonElement>(null);
  const firstPrompt = useRef<HTMLButtonElement>(null);
  const busy = history.length > 0 && !history.at(-1)?.reply;
  useEffect(() => {
    const viewport = window.visualViewport;
    const panel = dialog.current;
    if (!viewport || !panel) return;
    function resize() {
      if (!panel?.open || !viewport) return;
      panel.style.setProperty("--visible", viewport.height + "px");
      panel.style.setProperty(
        "--keyboard",
        Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop) + "px",
      );
    }
    viewport.addEventListener("resize", resize);
    viewport.addEventListener("scroll", resize);
    panel.addEventListener("toggle", resize);
    return () => {
      viewport.removeEventListener("resize", resize);
      viewport.removeEventListener("scroll", resize);
      panel.removeEventListener("toggle", resize);
    };
  }, []);
  useEffect(() => {
    showLastReply(log.current);
  }, [history]);

  async function ask(value: string) {
    const question = value.trim();
    if (!question || busy) return;
    const privateData = sensitive(question);
    const shown = privateData ? "Thông tin cá nhân đã được ẩn" : question;
    setShowPrompts(false);
    if (value === draft) setDraft("");
    start(shown);
    if (window.innerWidth > 600) input.current?.focus();
    try {
      const response = privateData
        ? {
            text: "Bạn không cần gửi thông tin cá nhân. Hãy nhập tên tác phẩm hoặc hỏi cách nộp bài.",
            context,
          }
        : await answer(question, catalog, context);
      finish(shown, response);
    } catch {
      finish(shown, { text: "Mình chưa tra cứu được lúc này. Bạn thử lại nhé.", context });
    }
  }

  return (
    <>
      <button
        className={styles.launch}
        aria-label="Mở trợ lý triển lãm"
        aria-haspopup="dialog"
        onClick={() => {
          dialog.current?.showModal();
          showLastReply(log.current);
          if (window.innerWidth > 600) input.current?.focus();
        }}
      >
        <MessageCircleMore size={24} aria-hidden="true" />
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="assistant-title"
        className={styles.panel}
        onClose={() => setShowPrompts(false)}
        onKeyDown={(event) => {
          if (!showPrompts || event.key !== "Escape") return;
          event.preventDefault();
          setShowPrompts(false);
          toggle.current?.focus();
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) dialog.current?.close();
        }}
      >
        <div className={styles.inner}>
          <div className={styles.head}>
            <Compass size={24} />
            <h2 id="assistant-title">Trợ lý triển lãm TDC</h2>
            <button aria-label="Đóng trợ lý" onClick={() => dialog.current?.close()}>
              <X size={19} />
            </button>
          </div>
          <div ref={log} className={styles.log} role="log" aria-label="Cuộc trò chuyện">
            <p>{welcome}</p>
            {!history.length && (
              <div className={styles.example}>Thử hỏi “Có website nào của khoa CNTT?”</div>
            )}
            {history.map(({ question, reply }, i) => (
              <section key={i}>
                <p className={styles.mine}>{question}</p>
                <p>{reply?.text ?? "Đang tra cứu…"}</p>
                {reply?.items?.map(({ work, detail, number }) => (
                  <Link
                    className={styles.card}
                    key={work.id}
                    href={"/artwork/" + encodeURIComponent(work.slug)}
                    prefetch={false}
                    onClick={() => {
                      selectWork(work.id);
                      dialog.current?.close();
                    }}
                  >
                    <Image src={work.imageUrl} alt="" unoptimized width={46} height={46} />
                    <span>
                      {number && <span className={styles.order}>{number}. </span>}
                      {work.title}
                      <small>{detail}</small>
                    </span>
                    <ArrowUpRight size={16} />
                  </Link>
                ))}
                {reply?.links?.map((link) => (
                  <Link
                    key={link.href}
                    target={link.external ? "_blank" : undefined}
                    rel={link.external ? "noopener noreferrer" : undefined}
                    href={link.href}
                    prefetch={false}
                    className={styles.action}
                    onClick={() => dialog.current?.close()}
                  >
                    {link.label} <ArrowUpRight size={15} />
                  </Link>
                ))}
                {i === history.length - 1 && reply?.more && context.search && (
                  <button
                    type="button"
                    className={styles.more}
                    disabled={busy}
                    onClick={() => void ask("Xem thêm")}
                  >
                    {reply.items ? "Xem thêm" : "Thử lại"}
                  </button>
                )}
              </section>
            ))}
          </div>
          <div id="assistant-prompts" className={styles.tray} inert={!promptsVisible}>
            <div>
              <div className={styles.prompts}>
                {prompts.map(({ label, icon: Icon }, index) => (
                  <button
                    key={label}
                    ref={index === 0 ? firstPrompt : undefined}
                    disabled={busy}
                    onClick={() => ask(label)}
                  >
                    <Icon size={15} />
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <form
            className={styles.form}
            onSubmit={(e) => {
              e.preventDefault();
              void ask(draft);
            }}
          >
            {history.length > 0 && (
              <button
                type="button"
                ref={toggle}
                className={styles.toggle}
                aria-label={showPrompts ? "Ẩn gợi ý" : "Mở gợi ý"}
                aria-controls="assistant-prompts"
                aria-expanded={showPrompts}
                disabled={busy}
                onClick={(event) => {
                  setShowPrompts(!showPrompts);
                  if (!showPrompts && event.detail === 0) {
                    requestAnimationFrame(() => firstPrompt.current?.focus({ preventScroll: true }));
                  }
                }}
              >
                <Plus size={20} />
              </button>
            )}
            <input
              aria-label="Câu hỏi"
              placeholder="Hỏi về triển lãm…"
              maxLength={300}
              ref={input}
              onFocus={() => setShowPrompts(false)}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              autoComplete="off"
            />
            <button aria-label="Gửi câu hỏi" disabled={busy || !draft.trim()}>
              <ArrowUp size={20} />
            </button>
          </form>
          <small className={styles.note}>
            Câu hỏi có thể gửi đến Gemini · Không nhập thông tin cá nhân
          </small>
        </div>
      </dialog>
    </>
  );
}
