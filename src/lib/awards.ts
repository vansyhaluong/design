export type Prize = {
  name: string;
  value: string;
  count: number;
  method: "VOTES" | "JURY";
};

export type Candidate = { id: string; title: string; author: string; votes: number };
export type Results = {
  publishedAt: string;
  winners: string[][];
  standings: { id: string; votes: number }[];
};

export const defaultPrizes: Prize[] = ["Giải Nhất", "Giải Nhì", "Giải Ba"].map(name => ({
  name, value: "", count: 1, method: "VOTES",
}));

export function parsePrizes(input: unknown): Prize[] {
  if (!Array.isArray(input) || input.length > 30) throw new Error("Tối đa 30 hạng mục");
  const seen = new Set<string>();
  return input.map(row => {
    const name = typeof row?.name === "string" ? row.name.trim() : "";
    const key = name.normalize().toLowerCase();
    if (!name || name.length > 80 || seen.has(key)) throw new Error("Tên giải cần khác nhau và dài từ 1 đến 80 ký tự");
    seen.add(key);
    if (typeof row.value !== "string" || row.value.length > 160) throw new Error("Phần thưởng tối đa 160 ký tự");
    if (!Number.isInteger(row.count) || row.count < 1 || row.count > 50) throw new Error("Số lượng mỗi giải từ 1 đến 50");
    if (row.method !== "JURY" && row.method !== "VOTES") throw new Error("Cách xét giải không hợp lệ");
    return { name, value: row.value.trim(), count: row.count, method: row.method };
  });
}

// Each vote slot consumes the next rank. Tied candidates can exchange positions.
export function prizeSlots(prizes: Prize[], candidates: Candidate[]) {
  let rank = 0;
  const voteGroups = new Map<number, Candidate[]>();
  for (const item of candidates) {
    const group = voteGroups.get(item.votes) ?? [];
    group.push(item);
    voteGroups.set(item.votes, group);
  }
  return prizes.map(prize => Array.from({ length: prize.count }, () => {
    if (prize.method === "JURY") return { options: candidates, suggested: "" };
    const next = candidates[rank++];
    const options = next ? voteGroups.get(next.votes)! : [];
    return { options, suggested: options.length === 1 ? next.id : "" };
  }));
}

export function finalize(prizes: Prize[], candidates: Candidate[], picks: unknown) {
  if (!prizes.length || !candidates.length || !Array.isArray(picks) || picks.length !== prizes.length)
    throw new Error("Cần có cơ cấu giải và tác phẩm hợp lệ");
  const voted = new Set<string>();
  const winners = prizeSlots(prizes, candidates).map((slots, index) => {
    const used = prizes[index].method === "VOTES" ? voted : new Set<string>();
    const selected = picks[index];
    if (!Array.isArray(selected) || selected.length !== slots.length) throw new Error("Kiểm tra lại số lượng giải");
    return slots.flatMap(({ options }, i) => {
      const id = selected[i];
      if (!options.length && id === "") return [];
      if (typeof id !== "string" || !options.some(item => item.id === id) || used.has(id))
        throw new Error(`Chọn đủ tác phẩm hợp lệ, không trùng cho ${prizes[index].name}`);
      used.add(id);
      return [id];
    });
  });
  const byId = new Map(candidates.map(item => [item.id, item]));
  const order = [...voted, ...candidates.filter(item => !voted.has(item.id)).map(item => item.id)];
  return { winners, standings: order.map(id => ({ id, votes: byId.get(id)!.votes })) };
}

export function wonPrizes(prizes: Prize[] | null | undefined, results: Results | null | undefined, id: string) {
  return (prizes ?? defaultPrizes).filter((_, index) => results?.winners[index]?.includes(id));
}
