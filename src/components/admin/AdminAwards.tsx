"use client";

import { GalleryCombobox } from "@/components/shared/GalleryCombobox";
import { useState } from "react";
import { ArrowUp, Plus, Trash2, Trophy } from "lucide-react";
import { defaultPrizes, parsePrizes, prizeSlots, finalize, type Prize, type Candidate } from "@/lib/awards";
import type { ExhibitionEvent } from "@/types/database";
import { AwardDialog } from "@/components/shared/EventAwards";
import s from "@/components/shared/Awards.module.css";

export function AdminAwards({ event, onSaved }: { event: ExhibitionEvent; onSaved: (ev: ExhibitionEvent) => void }) {
  const [current, setCurrent] = useState(event);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const [review, setReview] = useState(false);
  const [prizes, setPrizes] = useState<Prize[]>([]);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [picks, setPicks] = useState<string[][]>([]);
  const endpoint = `/api/admin/events/${event.id}/awards`;
  const results = current.award_results;
  const dirty = JSON.stringify(prizes) !== JSON.stringify(current.prizes ?? defaultPrizes);

  async function load() {
    setOpen(true);
    setBusy(true);
    setError("");
    setReady(false);
    try {
      const res = await fetch(endpoint, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      const ev: ExhibitionEvent = data.event;
      const config = ev.prizes ?? defaultPrizes;
      setCurrent(ev);
      setCandidates(data.candidates);
      setPrizes(config);
      setPicks(prizeSlots(config, data.candidates).map(group => group.map(slot => slot.suggested)));
      setReview(Boolean(ev.award_results));
      setReady(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không tải được giải thưởng");
    } finally { setBusy(false); }
  }

  async function save(publish: boolean) {
    setError("");
    try {
      const config = parsePrizes(prizes);
      if (publish) {
        finalize(config, candidates, picks);
        if (!window.confirm("Công bố kết quả và thông báo cho tác giả? Sau khi công bố, cơ cấu giải, thứ hạng và thời gian sự kiện sẽ được khóa.")) return;
      }
      setBusy(true);
      const res = await fetch(endpoint, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: publish ? "publish" : "save", prizes: config, revision: current.award_revision,
          winners: picks, standings: candidates.map(c => [c.id, c.votes]),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      onSaved(data.event);
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không lưu được giải thưởng");
    } finally { setBusy(false); }
  }

  function patch(index: number, change: Partial<Prize>) {
    setPrizes(prizes.map((row, i) => i === index ? { ...row, ...change } : row));
  }
  function close() {
    if (!ready || !dirty || window.confirm("Bỏ các thay đổi chưa lưu?")) setOpen(false);
  }

  const slots = review && !results ? prizeSlots(prizes, candidates) : [];
  const canReview = current.is_published && current.votingPhase === "ENDED" && candidates.length > 0 && prizes.length > 0 && !dirty;
  return <>
    <button type="button" className={s.trigger} onClick={load}>
      <Trophy size={15}/>{event.award_results ? "Đã trao giải" : "Giải thưởng"}
    </button>
    {open && <AwardDialog title={results && ready ? "Kết quả đã công bố" : review && ready ? "Xét giải" : "Giải thưởng"}
      name={event.name} busy={busy} close={close}>
      <div className={s.body} key={String(review)}>
        {!ready ? <p>{busy ? "Đang tải…" : "Vui lòng mở lại để thử lại"}</p> : !review ? <>
          <p className={s.muted}>Giải bình chọn xét từ trên xuống theo số phiếu giảm dần. Giải do ban giám khảo chọn được xét riêng.</p>
          {!prizes.length && <p>Sự kiện không trao giải</p>}
          {prizes.map((row, i) => (
            <section className={s.row} key={i}>
              <div className={s.tools}>
                <strong>Hạng mục {i + 1}</strong>
                <button type="button" disabled={!i} aria-label={`Đưa hạng mục ${i + 1} lên`} className={s.secondary}
                  onClick={() => {
                    const next = [...prizes];
                    [next[i - 1], next[i]] = [next[i], next[i - 1]];
                    setPrizes(next);
                  }}><ArrowUp size={14}/></button>
                <button type="button" className={s.secondary} aria-label={`Xóa hạng mục ${i + 1}`}
                  onClick={() => setPrizes(prizes.filter((_, idx) => idx !== i))}><Trash2 size={14}/></button>
              </div>
              <div className={s.fields}>
                <label>Tên giải<input maxLength={80} value={row.name} onChange={e => patch(i, {name: e.target.value})}/></label>
                <label>Phần thưởng<input maxLength={160} placeholder="Không bắt buộc" value={row.value} onChange={e => patch(i, {value: e.target.value})}/></label>
                <div className={s.comboField}>Cách xét<GalleryCombobox label="Cách xét" value={row.method}
                  onChange={method => patch(i, { method: method === "JURY" ? "JURY" : "VOTES" })}
                  options={[{ value: "VOTES", label: "Bình chọn" }, { value: "JURY", label: "Ban giám khảo" }]}/></div>
                <label>Số lượng<input type="number" min={1} max={50} value={row.count || ""} onChange={e => patch(i, {count: Number(e.target.value)})}/></label>
              </div>
            </section>
          ))}
          <div className={s.tools}>
            <button className={s.secondary} type="button" disabled={prizes.length >= 30} onClick={() => setPrizes([...prizes, {name:"", value:"", count:1, method:"JURY"}])}><Plus size={14}/>Thêm giải</button>
            <button className={s.secondary} type="button" onClick={() => setPrizes(defaultPrizes)}>Về mặc định</button>
            {!!prizes.length && <button className={s.secondary} type="button" onClick={() => setPrizes([])}>Không trao giải</button>}
          </div>
          <p className={s.muted}>{!current.is_published || current.votingPhase !== "ENDED" ? "Có thể xét giải khi đóng bình chọn" : dirty ? "Lưu thay đổi trước khi xét giải" : !candidates.length ? "Chưa có tác phẩm hợp lệ" : ""}</p>
        </> : <>
          <p className={s.muted}>{results ? "Đã chốt bảng xếp hạng và gửi thông báo cho tác giả" : "Kiểm tra tác phẩm được đề xuất và chọn người nhận cho các vị trí bằng phiếu hoặc do ban giám khảo quyết định"}</p>
          {prizes.map((row, i) => <section className={s.row} key={i}>
            <h3>{row.name}</h3>
            <p className={s.muted}>{row.method === "JURY" ? "Ban giám khảo" : "Bình chọn"}{row.value && " · " + row.value}</p>
            {results ? (results.winners[i].length ? results.winners[i].map(id => {
              const work = candidates.find(item => item.id === id);
              return <p key={id}>{work ? work.title + " · " + work.author : "Tác phẩm không còn công khai"}</p>;
            }) : <p>Không trao giải</p>) : slots[i].map(({options}, j) => {
              if (!options.length) return <p key={j}>Không đủ tác phẩm để trao suất {j + 1}</p>;
              const selected = options.find(c => c.id === picks[i][j]);
              return <div key={j} className={s.comboField}>
                <span>Suất {j + 1}{row.method === "VOTES" && options.length > 1 && " · Đồng phiếu"}</span>
                <GalleryCombobox label={row.name + " · Suất " + (j + 1)} value={picks[i][j]}
                  onChange={id => setPicks(picks.map((group, idx) => idx === i ? group.map((v, k) => k === j ? id : v) : group))}
                  options={[{ value: "", label: "Chọn tác phẩm" },
                    ...options.map(c => ({ value: c.id, label: c.title, detail: c.author + " · " + c.votes + " phiếu" }))]}/>
                {selected && <span className={s.selection}>{selected.author} · {selected.votes} phiếu</span>}
              </div>;
            })}
          </section>)}
        </>}
      </div>
      <footer className={s.footer}>
        {error && <p className={s.error} role="alert">{error}</p>}
        {ready && !results && <>
          {review && <button type="button" className={s.secondary} disabled={busy} onClick={() => {setReview(false); setError("");}}>Quay lại</button>}
          {!review && canReview &&
            <button type="button" className={s.primary} disabled={busy} onClick={() => {setReview(true); setError("");}}>Xét giải</button>}
          {(review || !canReview) && <button type="button" className={s.primary} disabled={busy || (!review && !dirty)} onClick={() => save(review)}>
            {busy ? "Đang lưu…" : review ? "Công bố kết quả" : "Lưu cơ cấu giải"}
          </button>}
        </>}
        {ready && results && <button type="button" className={s.primary} onClick={close}>Đóng</button>}
      </footer>
    </AwardDialog>}
  </>;
}
