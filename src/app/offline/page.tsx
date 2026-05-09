"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  awardWinnerScores,
  buildParticipants,
  computeWinner,
  countActiveRoles,
  getDealOrder,
  getSpeakingOrder,
  isMrWhiteGuessCorrect,
  pickRandomPair,
  Role,
  SinonimPair,
  Participant,
} from "@/lib/game";

type GamePhase = "setup" | "deal" | "guess" | "finished";

const shuffle = <T,>(items: T[]) => [...items].sort(() => Math.random() - 0.5);

const getValidCombinations = (n: number): { civillian: number; undercover: number; mrWhite: number }[] => {
  const minDiff = n % 2 === 0 ? 2 : 1;
  const results: { civillian: number; undercover: number; mrWhite: number }[] = [];
  for (let u = 0; u <= n; u++) {
    for (let w = 0; w <= n - u; w++) {
      const c = n - u - w;
      if (c <= 0) continue;
      if (c <= u || c <= w) continue;
      if (c - u < minDiff) continue;
      if (c - w < minDiff) continue;
      results.push({ civillian: c, undercover: u, mrWhite: w });
    }
  }
  results.sort((a, b) => {
    const balanceA = Math.abs(a.undercover - a.mrWhite);
    const balanceB = Math.abs(b.undercover - b.mrWhite);
    if (balanceA !== balanceB) return balanceA - balanceB;
    return a.civillian - b.civillian;
  });
  return results;
};

const getRecommendedCounts = (playerCount: number) => {
  const counts: Record<number, { civillian: number; undercover: number; mrWhite: number }> = {
    3:  { civillian: 2,  undercover: 1, mrWhite: 0 },
    4:  { civillian: 3,  undercover: 1, mrWhite: 0 },
    5:  { civillian: 3,  undercover: 1, mrWhite: 1 },
    6:  { civillian: 4,  undercover: 1, mrWhite: 1 },
    7:  { civillian: 4,  undercover: 2, mrWhite: 1 },
    8:  { civillian: 5,  undercover: 2, mrWhite: 1 },
    9:  { civillian: 5,  undercover: 3, mrWhite: 1 },
    10: { civillian: 6,  undercover: 3, mrWhite: 1 },
    11: { civillian: 6,  undercover: 3, mrWhite: 2 },
    12: { civillian: 7,  undercover: 3, mrWhite: 2 },
    13: { civillian: 7,  undercover: 4, mrWhite: 2 },
    14: { civillian: 8,  undercover: 4, mrWhite: 2 },
    15: { civillian: 8,  undercover: 5, mrWhite: 2 },
    16: { civillian: 9,  undercover: 5, mrWhite: 2 },
    17: { civillian: 9,  undercover: 5, mrWhite: 3 },
    18: { civillian: 10, undercover: 5, mrWhite: 3 },
    19: { civillian: 10, undercover: 6, mrWhite: 3 },
    20: { civillian: 11, undercover: 6, mrWhite: 3 },
  };
  return counts[playerCount] ?? { civillian: Math.max(1, playerCount - 2), undercover: 1, mrWhite: 0 };
};


export default function OfflinePage() {
  const [playerCount, setPlayerCount] = useState(4);
  const [counts, setCounts] = useState(getRecommendedCounts(4));
  const [names, setNames] = useState<string[]>(["", "", "", ""]);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [pair, setPair] = useState<SinonimPair | null>(null);
  const [speakingOrder, setSpeakingOrder] = useState<Participant[]>([]);
  const [dealCards, setDealCards] = useState<{ assignedTo: string | null; open: boolean; eliminated: boolean }[]>([]);
  const [dealOrder, setDealOrder] = useState<string[]>([]);
  const [dealOrderIds, setDealOrderIds] = useState<string[]>([]);
  const [dealIndex, setDealIndex] = useState(0);
  const [pendingMrWhiteId, setPendingMrWhiteId] = useState<string | null>(null);
  const [guessText, setGuessText] = useState("");
  const [phase, setPhase] = useState<GamePhase>("setup");
  const [message, setMessage] = useState("");
  const [showCounts, setShowCounts] = useState(false);
  const [voteMode, setVoteMode] = useState(false);
  const [modal, setModal] = useState<{ type: "reveal" | "eliminate" | "mr-white-guess" | "show-payload" | "info"; cardIndex?: number; participantId?: string } | null>(null);

  const activeCounts = useMemo(() => countActiveRoles(participants), [participants]);
  const scoreBoard = useMemo(
    () => [...participants].sort((a, b) => b.score - a.score),
    [participants]
  );

  const activeSpeakingOrder = useMemo(
    () => speakingOrder.filter((participant) => participant.active),
    [speakingOrder]
  );

  const speakingIndexById = useMemo(
    () =>
      activeSpeakingOrder.reduce<Record<string, number>>((acc, participant, index) => {
        acc[participant.id] = index + 1;
        return acc;
      }, {}),
    [activeSpeakingOrder]
  );

  const totalCount = counts.civillian + counts.undercover + counts.mrWhite;
  const trimmedNames = names.map((name) => name.trim());
  const hasEmptyName = trimmedNames.some((name) => !name);
  const uniqueNames = new Set(trimmedNames).size === trimmedNames.length;
  const isSetupValid =
    totalCount === names.length && !hasEmptyName && uniqueNames && names.length >= 3;

  const updatePlayerCount = (value: number) => {
    const next = Math.max(3, Math.min(20, value));
    setPlayerCount(next);
    setNames((current) => {
      const copy = [...current];
      while (copy.length < next) copy.push("");
      return copy.slice(0, next);
    });

    const recommended = getRecommendedCounts(next);
    setCounts(recommended);
  };

  const handleNameChange = (index: number, value: string) => {
    setNames((current) => current.map((name, i) => (i === index ? value : name)));
  };

  const handleCountChange = (role: keyof typeof counts, value: number) => {
    const nextValue = Math.max(0, value);
    setCounts((current) => {
      if (role === "civillian") {
        const maxCIVILLIAN = Math.max(1, playerCount - current.undercover - current.mrWhite);
        return { ...current, civillian: Math.min(nextValue, maxCIVILLIAN) };
      }

      const next = { ...current, [role]: nextValue };
      const nextCIVILLIAN = Math.max(1, playerCount - next.undercover - next.mrWhite);
      return { ...next, civillian: nextCIVILLIAN };
    });
  };

  const startGame = () => {
    if (!isSetupValid) {
      setMessage("Periksa kembali jumlah dan nama peserta. Pastikan tidak ada nama kosong dan jumlah peran memenuhi total peserta.");
      return;
    }

    const nextPair = pickRandomPair();
    const scoreMap = participants.reduce<Record<string, number>>((acc, participant) => {
      acc[participant.name] = participant.score;
      return acc;
    }, {});

    const nextPlayers = buildParticipants(trimmedNames, counts, nextPair, scoreMap);
    const nextDealOrderIds = getDealOrder(nextPlayers);

    setParticipants(nextPlayers);
    setPair(nextPair);
    setDealCards(Array.from({ length: nextPlayers.length }, () => ({ assignedTo: null, open: false, eliminated: false })));
    setDealOrder(nextDealOrderIds);
    setDealOrderIds(nextDealOrderIds);
    setDealIndex(0);
    setSpeakingOrder(getSpeakingOrder(nextPlayers, nextDealOrderIds));
    setPendingMrWhiteId(null);
    setGuessText("");
    setPhase("deal");
    setVoteMode(false);
    setMessage("Klik kartu untuk membagikan kata kepada peserta yang sedang giliran.");
  };

  const startVoteSelection = () => {
    if (!allCardsAssigned) {
      setMessage("Semua kartu harus sudah dibagikan sebelum memilih untuk vote.");
      return;
    }

    setVoteMode(true);
    setMessage("Pilih salah satu kartu peserta untuk dikonfirmasi sebagai eliminasi.");
  };

  const currentDealParticipant = participants.find((participant) => participant.id === dealOrder[dealIndex]);
  const allCardsAssigned = dealCards.every((card) => card.assignedTo !== null);

  const handleDealCardClick = (cardIndex: number) => {
    if (phase !== "deal") return;

    const card = dealCards[cardIndex];
    const owner = card.assignedTo ? participants.find((participant) => participant.id === card.assignedTo) : null;

    if (voteMode) {
      if (!card.assignedTo || card.eliminated) return;
      setModal({ type: "eliminate", cardIndex });
      return;
    }

    if (card.assignedTo === null && currentDealParticipant) {
      // Assign kartu ke peserta sekaligus langsung tampilkan modal kata rahasia
      setDealCards((current) =>
        current.map((value, index) =>
          index === cardIndex ? { assignedTo: currentDealParticipant.id, open: false, eliminated: false } : value
        )
      );

      setModal({ type: "show-payload", cardIndex });

      setParticipants((current) =>
        current.map((participant) =>
          participant.id === currentDealParticipant.id ? { ...participant, revealed: true } : participant
        )
      );

      const nextIndex = dealIndex + 1;
      if (nextIndex >= dealOrder.length) {
        setDealIndex(nextIndex);
        setMessage("Semua kartu sudah dibagikan. Siap memilih eliminasi peserta.");
        return;
      }

      setDealIndex(nextIndex);
      setMessage(`Node dibuka. Giliran berikutnya: ${participants.find((p) => p.id === dealOrder[nextIndex])?.name ?? "..."}.`);
      return;
    }
  };

  const confirmEliminate = () => {
    if (modal?.type === "eliminate" && modal.cardIndex !== undefined) {
      const cardIndex = modal.cardIndex;
      const card = dealCards[cardIndex];
      const owner = participants.find((participant) => participant.id === card.assignedTo);

      const nextParticipants = participants.map((participant) =>
        participant.id === card.assignedTo ? { ...participant, active: false, eliminated: true } : participant
      );
      setDealCards((current) =>
        current.map((value, index) =>
          index === cardIndex ? { ...value, eliminated: true, open: false } : value
        )
      );

      const mrWhiteParticipant = nextParticipants.find((p) => p.role === "mr.white" && p.id === card.assignedTo);
      if (mrWhiteParticipant) {
        setPendingMrWhiteId(mrWhiteParticipant.id);
        setPhase("guess");
        setModal({ type: "mr-white-guess" });
        setMessage("MR.WHITE terpilih untuk di-eliminate. Masukkan tebakan kata sekarang.");
        return;
      }

      setVoteMode(false);
      const eliminatedId = card.assignedTo ?? undefined;
      if (!checkWinnerAfterElimination(nextParticipants, eliminatedId)) {
        setMessage(`Peserta ${owner?.name ?? "peserta ini"} telah dieliminasi.`);
      }
      setModal(null);
    }
  };


  const handleRevealRequest = (cardIndex: number) => {
    setModal({ type: "reveal", cardIndex });
  };

  const confirmReveal = () => {
    if (modal?.type === "reveal" && modal.cardIndex !== undefined) {
      setModal({ type: "show-payload", cardIndex: modal.cardIndex });
    }
  };

  const closePayloadModal = () => {
    if (modal?.type === "show-payload" && modal.cardIndex !== undefined) {
      const cardIndex = modal.cardIndex;
      setDealCards((current) =>
        current.map((value, index) =>
          index === cardIndex ? { ...value, open: false } : value
        )
      );
      setModal(null);
    }
  };


  const closeCard = (cardIndex: number) => {
    setDealCards((current) =>
      current.map((value, index) =>
        index === cardIndex ? { ...value, open: false } : value
      )
    );
  };

  const applyElimination = (id: string) => {
    setParticipants((current) =>
      current.map((participant) =>
        participant.id === id
          ? { ...participant, active: false, eliminated: true }
          : participant
      )
    );
  };

  const finishGame = (winner: Role) => {
    setParticipants((current) => awardWinnerScores(current, winner));
    setMessage(
      winner === "civillian"
        ? "CIVILLIAN menang! Semua civillian mendapatkan 4 poin."
        : winner === "undercover"
          ? "UNDERCOVER menang! Semua undercover mendapatkan 8 poin."
          : "MR.WHITE menang! Semua MR.WHITE mendapatkan 10 poin."
    );
    setPhase("finished");
    setVoteMode(false);
    setPendingMrWhiteId(null);
    setGuessText("");
  };

  const checkWinnerAfterElimination = (nextParticipants: Participant[], eliminatedId?: string) => {
    const winner = computeWinner(nextParticipants);
    if (winner) {
      setParticipants(nextParticipants);
      finishGame(winner);
      return true;
    }

    setParticipants(nextParticipants);

    // Jika ada orang yang dieliminasi, update speaking order dimulai dari orang setelahnya
    if (eliminatedId && speakingOrder.length > 0) {
      const eliminatedName = speakingOrder.find((p) => p.id === eliminatedId)?.name ?? eliminatedId;
      const eliminatedIndex = speakingOrder.findIndex((p) => p.id === eliminatedId);

      console.group(`[ELIMINATE] ${eliminatedName}`);
      console.log("speakingOrder SAAT INI (dari closure):", speakingOrder.map((p, i) => `${i}:${p.name}(${p.active ? "aktif" : "nonaktif"})`));
      console.log("eliminatedIndex:", eliminatedIndex);
      console.log("nextParticipants aktif:", nextParticipants.filter(p => p.active).map(p => p.name));

      if (eliminatedIndex !== -1) {
        const totalLength = speakingOrder.length;
        const circularOrder: typeof speakingOrder = [];
        for (let i = 1; i < totalLength; i++) {
          circularOrder.push(speakingOrder[(eliminatedIndex + i) % totalLength]);
        }

        console.log("circularOrder (sebelum filter):", circularOrder.map(p => p.name));

        const newSpeakingOrder = circularOrder.filter((p) =>
          nextParticipants.some((np) => np.id === p.id && np.active)
        );

        console.log("newSpeakingOrder (setelah filter):", newSpeakingOrder.map((p, i) => `${i + 1}:${p.name}`));
        console.log("=> Urutan ke-1 seharusnya:", newSpeakingOrder[0]?.name ?? "KOSONG ⚠️");
        console.groupEnd();
        
        setSpeakingOrder(newSpeakingOrder);
      } else {
        console.warn("eliminatedIndex tidak ditemukan di speakingOrder! ID:", eliminatedId);
        console.warn("Ini kemungkinan stale closure — speakingOrder sudah beda dari yang diharapkan.");
        console.groupEnd();
      }
    }
    
    return false;
  };


  const submitMrWhiteGuess = (skip = false) => {
    if (!pair || !pendingMrWhiteId) {
      setModal(null);
      return;
    }

    if (!skip && !guessText.trim()) {
      setMessage("Masukkan tebakan kata MR.WHITE sebelum melanjutkan.");
      return;
    }

    const mrWhitePlayer = participants.find((participant) => participant.id === pendingMrWhiteId);
    if (!mrWhitePlayer) {
      setModal(null);
      return;
    }

    if (!skip) {
      const correct = isMrWhiteGuessCorrect(guessText, pair);
      if (correct) {
        setModal(null);
        finishGame("mr.white");
        return;
      }
    }

    const nextParticipants = participants.map((participant) =>
      participant.id === pendingMrWhiteId
        ? { ...participant, active: false, eliminated: true }
        : participant
    );

    if (!checkWinnerAfterElimination(nextParticipants, pendingMrWhiteId)) {
      setPhase("deal");
      setVoteMode(false);
      setPendingMrWhiteId(null);
      setGuessText("");
      setMessage(skip ? "MR.WHITE melewatkan tebakan dan dieliminasi. Lanjutkan permainan." : "Tebakan salah. MR.WHITE dieliminasi, lanjutkan permainan.");
    }

    setModal(null);
  };

  const resetRound = () => {
    if (!participants.length) return;
    const nextPair = pickRandomPair();
    const scoreMap = participants.reduce<Record<string, number>>((acc, participant) => {
      acc[participant.name] = participant.score;
      return acc;
    }, {});
    const namesFromParticipants = participants.map((participant) => participant.name);
    const nextPlayers = buildParticipants(namesFromParticipants, counts, nextPair, scoreMap);
    const nextDealOrderIds = getDealOrder(nextPlayers);

    setParticipants(nextPlayers);
    setPair(nextPair);
    setDealCards(Array.from({ length: nextPlayers.length }, () => ({ assignedTo: null, open: false, eliminated: false })));
    setDealOrder(nextDealOrderIds);
    setDealOrderIds(nextDealOrderIds);
    setDealIndex(0);
    setSpeakingOrder(getSpeakingOrder(nextPlayers, nextDealOrderIds));
    setPhase("deal");
    setVoteMode(false);
    setPendingMrWhiteId(null);
    setGuessText("");
    setMessage("Permainan di-reset. Pilih kartu untuk membagikan kata baru.");
  };

  const editParticipants = () => {
    setPhase("setup");
    setVoteMode(false);
    setMessage("Edit peserta di bawah ini, kemudian mulai ulang permainan.");
  };

  return (
    <div className="min-h-[100dvh] md:min-h-screen font-mono bg-slate-950 px-3 py-3 md:px-4 md:py-10 text-white sm:px-6 lg:px-8 flex flex-col md:block">
      <div className="mx-auto w-full max-w-5xl overflow-y-auto md:overflow-hidden rounded-none border border-white/10 bg-slate-900/80 shadow-xl shadow-black/20 flex-1 flex flex-col md:block">
        <div className="px-8 py-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-3xl font-serif font-bold text-white uppercase tracking-[0.2em] drop-shadow-[0_0_10px_rgba(255,255,255,0.5)] tracking-tight">SYSTEM PROTOCOL — OFFLINE TERMINAL</h1>
                <button type="button" onClick={() => setModal({ type: "info" })} className="md:hidden flex h-8 w-8 items-center justify-center rounded-none border border-slate-700 bg-slate-900 text-slate-300">ℹ️</button>
              </div>
              <p className="hidden md:block mt-2 max-w-2xl text-sm leading-6 text-slate-300">
                Inisiasi koneksi ke node peserta. Sistem akan mengenkripsi peran, data payload, dan urutan sinkronisasi.
              </p>
            </div>
            <Link
              href="/"
              className="inline-flex items-center justify-center rounded-none border border-slate-700 border-l-2 border-l-lime-500/50 bg-white/5 px-4 py-2 text-sm font-semibold text-white transition hover:border-white/30 hover:bg-white/10"
            >
              Kembali ke Beranda
            </Link>
          </div>

          {message ? (
            <div className="rounded-none border border-lime-500/30 bg-lime-500 shadow-[0_0_10px_rgba(132,204,22,0.5)]/5 p-4 text-sm text-lime-200">
              {message}
            </div>
          ) : null}
        </div>

        {phase === "setup" ? (
          <section className="w-full space-y-6 bg-transparent px-8 pb-8 pt-0">
            <h2 className="text-xl font-serif font-bold text-lime-400 uppercase tracking-widest text-white text-center">Pengaturan Peserta</h2>
            <div className="space-y-4">
              <label className="space-y-3 text-sm text-slate-300">
                <div className="flex items-center justify-between gap-3">
                  <span>Jumlah pemain</span>
                  <span className="text-sm font-semibold text-white">{playerCount}</span>
                </div>
                <input
                  type="range"
                  min={3}
                  max={20}
                  value={playerCount}
                  onChange={(event) => updatePlayerCount(Number(event.target.value))}
                  className="w-full accent-lime-400"
                />
              </label>
              <p className="mt-4 text-xs md:text-sm text-slate-500 text-center">Pilih kombinasi atau sesuaikan dengan tombol +/−.</p>

              {(() => {
                const validCombos = getValidCombinations(playerCount);
                const canIncrUnder = validCombos.some(c => c.undercover === counts.undercover + 1 && c.mrWhite === counts.mrWhite);
                const canDecrUnder = validCombos.some(c => c.undercover === counts.undercover - 1 && c.mrWhite === counts.mrWhite);
                const canIncrWhite = validCombos.some(c => c.mrWhite === counts.mrWhite + 1 && c.undercover === counts.undercover);
                const canDecrWhite = validCombos.some(c => c.mrWhite === counts.mrWhite - 1 && c.undercover === counts.undercover);
                const isValidCombo = validCombos.some(c => c.civillian === counts.civillian && c.undercover === counts.undercover && c.mrWhite === counts.mrWhite);

                const btnBase = "w-7 h-7 flex items-center justify-center rounded-none border text-sm font-bold transition";
                const btnOn = `${btnBase} border-slate-600 bg-slate-800 text-white hover:bg-slate-700`;
                const btnOff = `${btnBase} border-slate-800 bg-transparent text-slate-700 cursor-not-allowed`;

                return (
                  <>
                    <div className="mt-2 grid grid-cols-3 gap-2 sm:gap-3">
                      {/* CIVILLIAN — read only, auto-calculated */}
                      <div className={`rounded-none border bg-slate-950 p-2 sm:p-4 text-center flex flex-col items-center gap-1 ${isValidCombo ? "border-slate-700 border-l-2 border-l-lime-500/50" : "border-red-800/60 border-l-2 border-l-red-500/50"}`}>
                        <span className="text-[10px] sm:text-xs uppercase tracking-widest sm:tracking-[0.18em] text-slate-400">
                          <span className="sm:hidden">CIV</span><span className="hidden sm:inline">CIVILLIAN</span>
                        </span>
                        <span className="mt-1 sm:mt-2 text-xl sm:text-3xl font-semibold text-lime-300">{counts.civillian}</span>
                        <span className="text-[10px] text-slate-600 mt-1">auto</span>
                      </div>

                      {/* UNDERCOVER */}
                      <div className="rounded-none border border-slate-700 border-l-2 border-l-cyan-500/50 bg-slate-950 p-2 sm:p-4 text-center flex flex-col items-center gap-1">
                        <span className="text-[10px] sm:text-xs uppercase tracking-widest sm:tracking-[0.18em] text-slate-400">
                          <span className="sm:hidden">UND</span><span className="hidden sm:inline">UNDERCOVER</span>
                        </span>
                        <span className="mt-1 sm:mt-2 text-xl sm:text-3xl font-semibold text-cyan-300">{counts.undercover}</span>
                        <div className="flex gap-2 mt-1">
                          <button
                            type="button"
                            onClick={() => canDecrUnder && setCounts(c => ({ undercover: c.undercover - 1, mrWhite: c.mrWhite, civillian: playerCount - (c.undercover - 1) - c.mrWhite }))}
                            className={canDecrUnder ? btnOn : btnOff}
                            disabled={!canDecrUnder}
                            aria-label="Kurangi undercover"
                          >−</button>
                          <button
                            type="button"
                            onClick={() => canIncrUnder && setCounts(c => ({ undercover: c.undercover + 1, mrWhite: c.mrWhite, civillian: playerCount - (c.undercover + 1) - c.mrWhite }))}
                            className={canIncrUnder ? btnOn : btnOff}
                            disabled={!canIncrUnder}
                            aria-label="Tambah undercover"
                          >+</button>
                        </div>
                      </div>

                      {/* MR.WHITE */}
                      <div className="rounded-none border border-slate-700 border-l-2 border-l-fuchsia-500/50 bg-slate-950 p-2 sm:p-4 text-center flex flex-col items-center gap-1">
                        <span className="text-[10px] sm:text-xs uppercase tracking-widest sm:tracking-[0.18em] text-slate-400">
                          <span className="sm:hidden">MRW</span><span className="hidden sm:inline">MR.WHITE</span>
                        </span>
                        <span className="mt-1 sm:mt-2 text-xl sm:text-3xl font-semibold text-fuchsia-300">{counts.mrWhite}</span>
                        <div className="flex gap-2 mt-1">
                          <button
                            type="button"
                            onClick={() => canDecrWhite && setCounts(c => ({ mrWhite: c.mrWhite - 1, undercover: c.undercover, civillian: playerCount - c.undercover - (c.mrWhite - 1) }))}
                            className={canDecrWhite ? btnOn : btnOff}
                            disabled={!canDecrWhite}
                            aria-label="Kurangi mr.white"
                          >−</button>
                          <button
                            type="button"
                            onClick={() => canIncrWhite && setCounts(c => ({ mrWhite: c.mrWhite + 1, undercover: c.undercover, civillian: playerCount - c.undercover - (c.mrWhite + 1) }))}
                            className={canIncrWhite ? btnOn : btnOff}
                            disabled={!canIncrWhite}
                            aria-label="Tambah mr.white"
                          >+</button>
                        </div>
                      </div>
                    </div>

                    {!isValidCombo && (
                      <p className="text-xs text-red-400 mt-1">Kombinasi ini tidak valid. Pilih dari daftar di atas.</p>
                    )}
                  </>
                );
              })()}
            </div>

            <div className="space-y-1">
              {!uniqueNames ? (
                <p className="text-sm text-red-400">Nama peserta harus unik.</p>
              ) : null}
            </div>

            <div className="grid gap-3">
              {names.map((name, index) => (
                <label key={index} className="space-y-2 text-sm text-slate-300">
                  <span>Nama peserta {index + 1}</span>
                  <input
                    type="text"
                    value={name}
                    placeholder={`Peserta ${index + 1}`}
                    onChange={(event) => handleNameChange(index, event.target.value)}
                    className="w-full rounded-none border border-slate-700 border-l-2 border-l-lime-500/50 bg-slate-950 px-4 py-3 text-white outline-none transition focus:border-white/50"
                  />
                </label>
              ))}
            </div>

            <button
              type="button"
              onClick={startGame}
              disabled={!isSetupValid}
              className="mt-4 inline-flex w-full items-center justify-center rounded-none bg-lime-500 shadow-[0_0_10px_rgba(132,204,22,0.5)] px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-lime-400 disabled:cursor-not-allowed disabled:bg-slate-700/40"
            >
              Initiate Protocol
            </button>
          </section>
        ) : phase === "deal" || phase === "guess" ? (
          <section className="w-full space-y-6 bg-transparent px-8 pb-8 pt-0">
            {/* DESKTOP: stacked center, MOBILE: row between */}
            <div className="flex flex-row items-center justify-between md:flex-col md:justify-center md:gap-4 md:text-center">

              {/* Title Area */}
              <div className="flex items-center gap-3 md:justify-center">
                <h2 className="text-xl font-serif font-bold text-lime-400 uppercase tracking-widest text-white">Decrypt Data</h2>
                <button type="button" onClick={() => setModal({ type: "info" })} className="md:hidden flex h-8 w-8 items-center justify-center rounded-none border border-slate-700 bg-slate-900 text-slate-300">ℹ️</button>
              </div>

              {/* Desktop Description */}
              <p className="hidden md:block text-sm leading-6 text-slate-400">Klik kartu kosong untuk membagikan kata. Setelah semua kartu terisi, aktifkan mode vote untuk memilih eliminasi.</p>

              {/* Buttons */}
              <div className="flex flex-row items-center gap-2 md:gap-3 md:justify-center">
                <button
                  type="button"
                  onClick={editParticipants}
                  className="hidden md:flex rounded-none border border-slate-700 border-l-2 border-l-lime-500/50 bg-white/5 px-4 py-2 text-sm font-semibold text-white transition hover:border-white/30 hover:bg-white/10"
                >
                  Reboot Node
                </button>
                <button
                  type="button"
                  onClick={editParticipants}
                  className="md:hidden flex items-center justify-center h-8 w-8 rounded-none border border-slate-700 border-l-2 border-l-lime-500/50 bg-white/5 text-sm transition hover:bg-white/10"
                >
                  🔧
                </button>

                <button
                  type="button"
                  onClick={resetRound}
                  className="hidden md:flex rounded-none bg-cyan-500 shadow-[0_0_10px_rgba(6,182,212,0.5)] px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400"
                >
                  Clear Cache
                </button>
                <button
                  type="button"
                  onClick={resetRound}
                  className="md:hidden flex items-center justify-center h-8 w-8 rounded-none bg-cyan-500 shadow-[0_0_10px_rgba(6,182,212,0.5)] text-sm transition hover:bg-cyan-400"
                >
                  🔄
                </button>
              </div>
            </div>

            {/* DESKTOP: flex-col, MOBILE: grid grid-cols-2 */}
            <div className="grid grid-cols-2 md:grid-cols-1 md:flex md:flex-col gap-4 rounded-none border border-slate-800 border-l-2 border-l-cyan-500/50 bg-slate-950/60 p-4">

              {/* ACTIVE NODES */}
              <div className="rounded-none bg-slate-900/80 p-3 md:p-4 flex flex-col justify-center">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs md:text-sm uppercase tracking-[0.1em] md:tracking-[0.18em] text-slate-500">Active Nodes</p>
                  <button
                    type="button"
                    onClick={() => setShowCounts((current) => !current)}
                    className="hidden md:inline-flex items-center gap-2 rounded-none border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-white transition hover:bg-white/10"
                  >
                    {showCounts ? "Sembunyikan" : "Tampilkan"}
                    <span>{showCounts ? "🔓" : "🙈"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowCounts((current) => !current)}
                    className="md:hidden inline-flex items-center justify-center h-6 w-6 rounded-none bg-white/5 text-xs transition hover:bg-white/10"
                  >
                    {showCounts ? "🔓" : "🙈"}
                  </button>
                </div>

                {/* DESKTOP LAYOUT */}
                <div className="hidden md:flex mt-3 flex-col gap-3 text-white sm:flex-row sm:justify-between">
                  <div className="rounded-none bg-white/5 px-4 py-3 text-center">
                    <p className="text-xs text-slate-400">CIVILLIAN</p>
                    <p className="text-2xl font-semibold text-lime-300">{showCounts ? activeCounts.civillian : "•••"}</p>
                  </div>
                  <div className="rounded-none bg-white/5 px-4 py-3 text-center">
                    <p className="text-xs text-slate-400">UNDERCOVER</p>
                    <p className="text-2xl font-semibold text-cyan-300">{showCounts ? activeCounts.undercover : "•••"}</p>
                  </div>
                  <div className="rounded-none bg-white/5 px-4 py-3 text-center">
                    <p className="text-xs text-slate-400">MR.WHITE</p>
                    <p className="text-2xl font-semibold text-fuchsia-300">{showCounts ? activeCounts.mrWhite : "•••"}</p>
                  </div>
                </div>

                {/* MOBILE COMPACT LAYOUT */}
                <div className="md:hidden mt-2 flex flex-col gap-1 text-white text-[10px] font-mono tracking-widest">
                  <div className="flex justify-between"><span className="text-lime-300">CIV:</span> <span>{showCounts ? activeCounts.civillian : "•••"}</span></div>
                  <div className="flex justify-between"><span className="text-cyan-300">UND:</span> <span>{showCounts ? activeCounts.undercover : "•••"}</span></div>
                  <div className="flex justify-between"><span className="text-fuchsia-300">MRW:</span> <span>{showCounts ? activeCounts.mrWhite : "•••"}</span></div>
                </div>
              </div>

              {/* ACTION MODULE */}
              <div className="rounded-none bg-slate-900/80 p-3 md:p-4 flex flex-col justify-center">
                <p className="text-xs md:text-sm uppercase tracking-[0.1em] md:tracking-[0.18em] text-slate-500">Action Module</p>
                <div className="mt-2 md:mt-3 space-y-3">
                  <div className="hidden md:block rounded-none bg-slate-950/70 p-3 text-sm text-slate-300">
                    {voteMode
                      ? "Mode vote aktif: klik kartu peserta untuk mengeliminasi."
                      : allCardsAssigned
                        ? "Semua kartu terisi. Tekan Terminate Node untuk memulai vote."
                        : "Bagikan kartu terlebih dahulu untuk setiap peserta."}
                  </div>
                  <button
                    type="button"
                    onClick={startVoteSelection}
                    disabled={!allCardsAssigned}
                    className="inline-flex w-full items-center justify-center rounded-none bg-rose-600 px-2 py-2 md:px-4 md:py-3 text-[10px] md:text-sm font-bold tracking-widest uppercase text-white transition hover:bg-rose-500 disabled:cursor-not-allowed disabled:bg-slate-700/40"
                  >
                    {voteMode ? "VOTE ACTIVE" : "TERMINATE NODE"}
                  </button>
                </div>
              </div>
            </div>

            {phase === "deal" && !allCardsAssigned ? (
              <div className="rounded-none border border-slate-800 border-l-2 border-l-cyan-500/50 bg-slate-950/90 p-4">
                <p className="text-sm text-slate-400">Giliran: <span className="font-semibold text-white">{currentDealParticipant?.name ?? "Selesai"}</span></p>
              </div>
            ) : null}

            {phase === "guess" ? (
              <div className="rounded-none border border-fuchsia-500/20 bg-fuchsia-500/5 p-4">
                <p className="text-sm font-semibold text-fuchsia-200">MR.WHITE terpilih untuk di-eliminate.</p>
                <p className="mt-2 text-sm text-slate-300">Masukkan tebakan kata pada modal yang muncul.</p>
              </div>
            ) : null}

            {/* DESKTOP GRID */}
            <div className="hidden md:grid gap-3 sm:grid-cols-3">
              {dealCards.map((card, index) => {
                const owner = card.assignedTo ? participants.find((participant) => participant.id === card.assignedTo) : null;
                const orderNumber = owner && owner.active ? speakingIndexById[owner.id] : undefined;
                const roleDot = owner
                  ? owner.role === "civillian"
                    ? "bg-lime-300"
                    : owner.role === "undercover"
                      ? "bg-cyan-300"
                      : "bg-fuchsia-300"
                  : "bg-transparent";

                return (
                  <div
                    key={index}
                    className={`relative rounded-none border p-5 text-left transition ${card.assignedTo ? "border-lime-500 bg-lime-500 shadow-[0_0_10px_rgba(132,204,22,0.5)]/10" : "border-slate-700 border-l-2 border-l-lime-500/50 bg-slate-950"} ${card.eliminated ? "border-rose-600 bg-rose-600/10" : ""}`}
                  >
                    {card.eliminated && owner ? (
                      <span className={`absolute right-4 top-4 h-3 w-3 rounded-none ${roleDot}`} />
                    ) : null}
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-semibold text-white">Node {index + 1}</span>
                      {owner ? (
                        <div className="flex flex-col items-end gap-2">
                          <span className="rounded-none bg-slate-900 px-2 py-1 text-[10px] uppercase tracking-[0.2em] text-lime-300">
                            {owner.name}
                          </span>
                          {orderNumber ? (
                            <span className="inline-flex rounded-none bg-fuchsia-600 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.2em] text-white">
                              {orderNumber}
                            </span>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                    <div className="mt-4 space-y-3">
                      {card.assignedTo ? (
                        <>
                          <div className="flex flex-wrap items-center gap-2">
                            {!card.open ? (
                              <button
                                type="button"
                                onClick={() => handleRevealRequest(index)}
                                className="rounded-none bg-white/10 px-3 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-white transition hover:bg-white/20"
                              >
                                Unlock
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => closeCard(index)}
                                className="rounded-none bg-slate-800 px-3 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-white transition hover:bg-slate-700"
                              >
                                Tutup
                              </button>
                            )}
                          </div>
                          {card.open ? (
                            <p className="rounded-none bg-slate-950/90 p-3 text-sm text-slate-200">
                              Kata: <span className="font-semibold text-white">{owner?.role === "mr.white" ? "MR.WHITE" : owner?.word}</span>
                            </p>
                          ) : null}
                          {card.eliminated ? (
                            <p className="rounded-none bg-rose-600/10 p-3 text-sm font-semibold text-rose-200">Node Terminated</p>
                          ) : null}
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleDealCardClick(index)}
                          className="inline-flex w-full items-center justify-center rounded-none border border-slate-700 border-l-2 border-l-lime-500/50 bg-slate-900 px-4 py-3 text-sm font-semibold text-white transition hover:border-white/30 hover:bg-white/5"
                        >
                          Assign Payload
                        </button>
                      )}
                    </div>
                    {voteMode && card.assignedTo && !card.eliminated ? (
                      <button
                        type="button"
                        onClick={() => handleDealCardClick(index)}
                        className="mt-4 inline-flex w-full items-center justify-center rounded-none bg-rose-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-rose-500"
                      >
                        Eliminasi Peserta
                      </button>
                    ) : null}
                  </div>
                );
              })}
            </div>

            {/* MOBILE GRID TERMINAL VIEW (OPTION A) */}
            <div className="md:hidden grid grid-cols-3 sm:grid-cols-4 gap-2 mt-4 pb-16">
              {dealCards.map((card, index) => {
                const owner = card.assignedTo ? participants.find((p) => p.id === card.assignedTo) : null;
                const orderNumber = owner && owner.active ? speakingIndexById[owner.id] : undefined;
                const roleDot = owner
                  ? owner.role === "civillian"
                    ? "bg-lime-400"
                    : owner.role === "undercover"
                      ? "bg-cyan-400"
                      : "bg-fuchsia-400"
                  : "bg-transparent";

                return (
                  <button
                    key={index}
                    type="button"
                    onClick={() => {
                      if (voteMode) {
                        handleDealCardClick(index);
                      } else {
                        if (!card.assignedTo) handleDealCardClick(index);
                        else if (!card.open) handleRevealRequest(index);
                        else closeCard(index);
                      }
                    }}
                    className={`relative flex aspect-[3/4] flex-col items-center justify-center border transition overflow-hidden ${card.assignedTo
                      ? "border-lime-500/50 bg-lime-500/10 shadow-[0_0_10px_rgba(132,204,22,0.15)]"
                      : "border-slate-700 bg-slate-900"
                      } ${card.eliminated ? "border-rose-600/50 bg-rose-900/20" : ""}`}
                  >
                    {card.eliminated && owner ? (
                      <span className={`absolute left-1 top-1 h-1.5 w-1.5 rounded-none ${roleDot}`} />
                    ) : null}

                    <span className="text-[9px] font-bold tracking-[0.2em] text-slate-500 uppercase z-10">
                      N-{index + 1}
                    </span>

                    {owner ? (
                      <span className="mt-1 text-2xl font-bold uppercase tracking-widest text-lime-300 z-10">
                        {owner.name.substring(0, 3)}
                      </span>
                    ) : (
                      <span className="mt-1 text-2xl font-bold text-slate-700 z-10">?</span>
                    )}

                    {orderNumber && !card.eliminated ? (
                      <span className="absolute bottom-1 left-1 inline-flex items-center justify-center rounded-none bg-fuchsia-600 px-1 py-0.5 text-[8px] font-bold text-white z-10">
                        S{orderNumber}
                      </span>
                    ) : null}

                    {card.open && !card.eliminated ? (
                      <span className="absolute bottom-1 right-1 text-[10px] z-10">🔓</span>
                    ) : null}

                    {card.eliminated ? (
                      <div className="absolute inset-0 flex items-center justify-center bg-slate-950/80 z-20">
                        <span className="text-3xl opacity-80">☠️</span>
                      </div>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </section>
        ) : phase === "finished" ? (
          <section className="w-full space-y-6 bg-transparent px-8 pb-8 pt-0">
            <h2 className="text-xl font-serif font-bold text-lime-400 uppercase tracking-widest text-white text-center">Session Ended</h2>
            <p className="text-sm leading-6 text-slate-400 text-center">Permainan telah selesai. Lihat leaderboard di bawah dan klik "New Session" untuk memulai kembali dengan nama yang sama.</p>
            <div className="flex justify-center">
              <button
                type="button"
                onClick={resetRound}
                className="rounded-none bg-cyan-500 shadow-[0_0_10px_rgba(6,182,212,0.5)] px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400"
              >
                New Session
              </button>
            </div>

            <div className="rounded-none border border-slate-800 border-l-2 border-l-cyan-500/50 bg-slate-950/60 p-4">
              <h3 className="text-lg font-serif font-bold text-cyan-400 uppercase tracking-widest text-white">Leaderboard</h3>
              {scoreBoard.length ? (
                <div className="mt-4 space-y-3">
                  {scoreBoard.map((player, index) => (
                    <div key={player.id} className="flex items-center justify-between rounded-none border border-slate-800 border-l-2 border-l-cyan-500/50 bg-slate-900 px-4 py-3 text-sm">
                      <span>{index + 1}. {player.name}</span>
                      <span className="font-semibold text-lime-300">{player.score} pts</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-4 text-sm leading-6 text-slate-400">Leaderboard akan muncul setelah permainan dimulai dan selesai.</p>
              )}
            </div>
          </section>
        ) : null}
      </div>

      {modal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4">
          {modal.type === "reveal" && modal.cardIndex !== undefined ? (
            <div className="w-full max-w-md rounded-none border border-lime-500/30 bg-slate-900 p-6 shadow-2xl">
              <h3 className="text-lg font-serif font-bold text-cyan-400 uppercase tracking-widest text-white">Confirm Unlock</h3>
              <p className="mt-2 text-sm text-slate-300">Apakah Anda yakin ingin melihat kata milik peserta ini?</p>
              <div className="mt-6 flex gap-3">
                <button
                  type="button"
                  onClick={() => setModal(null)}
                  className="flex-1 rounded-none border border-slate-700 border-l-2 border-l-lime-500/50 bg-slate-950 px-4 py-3 text-sm font-semibold text-white transition hover:border-white/30 hover:bg-white/5"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={confirmReveal}
                  className="flex-1 rounded-none bg-lime-500 shadow-[0_0_10px_rgba(132,204,22,0.5)] px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-lime-400"
                >
                  Lihat
                </button>
              </div>
            </div>
          ) : modal.type === "eliminate" && modal.cardIndex !== undefined ? (
            <div className="w-full max-w-md rounded-none border border-rose-600/30 bg-slate-900 p-6 shadow-2xl">
              <h3 className="text-lg font-serif font-bold text-cyan-400 uppercase tracking-widest text-white">Confirm Termination</h3>
              <p className="mt-2 text-sm text-slate-300">
                Apakah Anda yakin ingin mengeliminasi{" "}
                <span className="font-semibold text-white">
                  {participants.find((p) => p.id === dealCards[modal.cardIndex!]?.assignedTo)?.name}
                </span>
                ?
              </p>
              <div className="mt-6 flex gap-3">
                <button
                  type="button"
                  onClick={() => setModal(null)}
                  className="flex-1 rounded-none border border-slate-700 border-l-2 border-l-lime-500/50 bg-slate-950 px-4 py-3 text-sm font-semibold text-white transition hover:border-white/30 hover:bg-white/5"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={confirmEliminate}
                  className="flex-1 rounded-none bg-rose-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-rose-500"
                >
                  Eliminasi
                </button>
              </div>
            </div>
          ) : modal.type === "mr-white-guess" ? (
            <div className="w-full max-w-md rounded-none border border-fuchsia-500/30 bg-slate-900 p-6 shadow-2xl">
              <h3 className="text-lg font-serif font-bold text-cyan-400 uppercase tracking-widest text-white">Firewall Override</h3>
              <p className="mt-2 text-sm text-slate-300">MR.WHITE terpilih untuk di-eliminate. Masukkan tebakan kata untuk menang!</p>
              <input
                type="text"
                value={guessText}
                onChange={(event) => setGuessText(event.target.value)}
                placeholder="Masukkan tebakan kata..."
                className="mt-4 w-full rounded-none border border-slate-700 border-l-2 border-l-lime-500/50 bg-slate-950 px-4 py-3 text-white outline-none transition focus:border-white/50"
                onKeyDown={(e) => e.key === "Enter" && submitMrWhiteGuess()}
              />
              <div className="mt-6 flex gap-3">
                <button
                  type="button"
                  onClick={() => submitMrWhiteGuess(true)}
                  className="flex-1 rounded-none border border-slate-700 border-l-2 border-l-lime-500/50 bg-slate-950 px-4 py-3 text-sm font-semibold text-white transition hover:border-white/30 hover:bg-white/5"
                >
                  Lewati
                </button>
                <button
                  type="button"
                  onClick={() => submitMrWhiteGuess()}
                  disabled={!guessText.trim()}
                  className="flex-1 rounded-none bg-fuchsia-500 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-fuchsia-400 disabled:cursor-not-allowed disabled:bg-slate-700/40"
                >
                  Konfirmasi
                </button>
              </div>
            </div>
          ) : modal.type === "show-payload" && modal.cardIndex !== undefined ? (
            <div className="w-full max-w-md rounded-none border border-lime-500/30 bg-slate-900 p-8 shadow-2xl text-center">
              <h3 className="text-sm font-serif font-bold text-slate-400 uppercase tracking-widest">Node Payload</h3>
              {(() => {
                const owner = participants.find((p) => p.id === dealCards[modal.cardIndex!].assignedTo);
                return (
                  <div className="mt-6">
                    <p className="text-lg text-white font-mono tracking-widest">{owner?.name}</p>
                    <div className="my-6 border-y border-slate-700 py-6 bg-slate-950">
                      <span className="text-3xl font-bold text-lime-400 uppercase tracking-widest">
                        {owner?.role === "mr.white" ? "MR.WHITE" : owner?.word}
                      </span>
                    </div>
                  </div>
                );
              })()}
              <div className="mt-6 flex gap-3">
                <button
                  type="button"
                  onClick={closePayloadModal}
                  className="flex-1 rounded-none bg-lime-500 shadow-[0_0_10px_rgba(132,204,22,0.5)] px-4 py-4 text-sm font-bold uppercase tracking-widest text-slate-950 transition hover:bg-lime-400"
                >
                  Tutup & Kunci
                </button>
              </div>
            </div>
          ) : modal.type === "info" ? (
            <div className="w-full max-w-md rounded-none border border-cyan-500/30 bg-slate-900 p-6 shadow-2xl">
              <h3 className="text-lg font-serif font-bold text-cyan-400 uppercase tracking-widest text-white">System Info</h3>
              <div className="mt-4 space-y-4 text-sm text-slate-300">
                <p><strong>Setup Phase:</strong> Inisiasi koneksi ke node peserta. Sistem akan mengenkripsi peran, data payload, dan urutan sinkronisasi.</p>
                <p><strong>Deal Phase:</strong> Klik kartu kosong untuk membagikan kata. Setelah semua kartu terisi, aktifkan mode vote untuk memilih eliminasi.</p>
              </div>
              <div className="mt-6 flex gap-3">
                <button
                  type="button"
                  onClick={() => setModal(null)}
                  className="flex-1 rounded-none border border-slate-700 border-l-2 border-l-cyan-500/50 bg-slate-950 px-4 py-3 text-sm font-semibold text-white transition hover:border-white/30 hover:bg-white/5"
                >
                  Tutup
                </button>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}