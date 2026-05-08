import sinonimData from "@/data/sinonim.json";

export type Role = "civillian" | "undercover" | "mr.white";

export type SinonimPair = {
  id: number;
  kategori: string;
  kata_normal: string;
  kata_white: string;
};

export type Participant = {
  id: string;
  name: string;
  role: Role;
  word: string | null;
  active: boolean;
  revealed: boolean;
  eliminated: boolean;
  score: number;
};

export type GameCounts = {
  civillian: number;
  undercover: number;
  mrWhite: number;
};

function shuffle<T>(items: T[]) {
  return [...items].sort(() => Math.random() - 0.5);
}

export function pickRandomPair(): SinonimPair {
  const pairs = sinonimData.pasangan;
  return pairs[Math.floor(Math.random() * pairs.length)];
}

export function buildParticipants(
  names: string[],
  counts: GameCounts,
  pair: SinonimPair,
  previousScoreMap: Record<string, number> = {}
): Participant[] {
  const total = counts.civillian + counts.undercover + counts.mrWhite;
  if (names.length !== total) {
    throw new Error("Jumlah nama peserta tidak sesuai dengan konfigurasi peran.");
  }

  const rolePool: Role[] = [
    ...Array(counts.civillian).fill("civillian" as const),
    ...Array(counts.undercover).fill("undercover" as const),
    ...Array(counts.mrWhite).fill("mr.white" as const),
  ];

  const shuffledRoles = shuffle(rolePool);

  return names.map((name, index) => {
    const role = shuffledRoles[index];
    const word = role === "mr.white" ? null : role === "civillian" ? pair.kata_normal : pair.kata_white;
    return {
      id: `${name}-${index}-${Math.random().toString(36).slice(2, 8)}`,
      name: name.trim(),
      role,
      word,
      active: true,
      revealed: false,
      eliminated: false,
      score: previousScoreMap[name.trim()] ?? 0,
    };
  });
}

export function getDealOrder(participants: Participant[]): string[] {
  if (!participants.length) return [];
  const startIndex = Math.floor(Math.random() * participants.length);
  const ids = participants.map((p) => p.id);
  return [...ids.slice(startIndex), ...ids.slice(0, startIndex)];
}

export function getSpeakingOrder(participants: Participant[], dealOrderIds?: string[]): Participant[] {
  if (!participants.length) return participants;
  
  // Jika dealOrderIds diberikan, gunakan urutan circular dari deal order dengan start acak
  if (dealOrderIds && dealOrderIds.length === participants.length) {
    const startIndex = Math.floor(Math.random() * participants.length);
    const rotatedDealOrder = [...dealOrderIds.slice(startIndex), ...dealOrderIds.slice(0, startIndex)];
    return rotatedDealOrder.map((id) => participants.find((p) => p.id === id) as Participant);
  }
  
  // Fallback: random order (untuk backward compatibility)
  const startIndex = Math.floor(Math.random() * participants.length);
  return [...participants.slice(startIndex), ...participants.slice(0, startIndex)];
}

export function countActiveRoles(participants: Participant[]) {
  const active = participants.filter((participant) => participant.active);
  return {
    civillian: active.filter((participant) => participant.role === "civillian").length,
    undercover: active.filter((participant) => participant.role === "undercover").length,
    mrWhite: active.filter((participant) => participant.role === "mr.white").length,
    total: active.length,
  };
}

export function computeWinner(participants: Participant[]): Role | null {
  const active = participants.filter((participant) => participant.active);
  if (!active.length) return null;
  const civillian = active.filter((participant) => participant.role === "civillian").length;
  const undercover = active.filter((participant) => participant.role === "undercover").length;
  const mrWhite = active.filter((participant) => participant.role === "mr.white").length;

  if (active.every((participant) => participant.role === "civillian")) {
    return "civillian";
  }

  // Pengecualian: jika undercover hanya 1 orang dan tersisa 1 civillian + 1 undercover, undercover menang
  if (mrWhite === 0 && undercover === 1 && civillian === 1) {
    return "undercover";
  }

  if (mrWhite === 0 && undercover > civillian) {
    return "undercover";
  }

  return null;
}

export function isMrWhiteGuessCorrect(guess: string, pair: SinonimPair) {
  const normalized = guess.trim().toLowerCase();
  // Mr.White hanya menang jika tebakannya sama dengan kata civillian (kata_normal)
  // Jika tebakan sama dengan kata_white (undercover), maka Mr.White tidak menang
  return pair.kata_normal.toLowerCase() === normalized;
}

export function awardWinnerScores(participants: Participant[], winner: Role) {
  const points = winner === "civillian" ? 4 : winner === "undercover" ? 8 : 10;
  return participants.map((participant) => {
    if (participant.role !== winner) return participant;
    return {
      ...participant,
      score: participant.score + points,
    };
  });
}
