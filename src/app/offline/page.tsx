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

const initialCounts = {
  civillian: 2,
  undercover: 1,
  mrWhite: 1,
};

const shuffle = <T,>(items: T[]) => [...items].sort(() => Math.random() - 0.5);

export default function OfflinePage() {
  const [playerCount, setPlayerCount] = useState(4);
  const [counts, setCounts] = useState(initialCounts);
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
  const [modal, setModal] = useState<{ type: "reveal" | "eliminate" | "mr-white-guess"; cardIndex?: number; participantId?: string } | null>(null);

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
    const next = Math.max(3, Math.min(12, value));
    setPlayerCount(next);
    setNames((current) => {
      const copy = [...current];
      while (copy.length < next) copy.push("");
      return copy.slice(0, next);
    });

    if (counts.civillian + counts.undercover + counts.mrWhite !== next) {
      setCounts({ civillian: Math.max(1, next - 2), undercover: 1, mrWhite: 1 });
    }
  };

  const handleNameChange = (index: number, value: string) => {
    setNames((current) => current.map((name, i) => (i === index ? value : name)));
  };

  const handleCountChange = (role: keyof typeof counts, value: number) => {
    const nextValue = Math.max(1, value);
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
      setDealCards((current) =>
        current.map((value, index) =>
          index === cardIndex ? { assignedTo: currentDealParticipant.id, open: true, eliminated: false } : value
        )
      );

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
      const cardIndex = modal.cardIndex;
      setDealCards((current) =>
        current.map((value, index) =>
          index === cardIndex ? { ...value, open: true } : value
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
      const eliminatedIndex = speakingOrder.findIndex((p) => p.id === eliminatedId);
      
      if (eliminatedIndex !== -1) {
        // Urutan bicara berikutnya dimulai dari orang setelah yang dieliminasi (circular)
        const startIndex = (eliminatedIndex + 1) % speakingOrder.length;
        const newSpeakingOrder = [
          ...speakingOrder.slice(startIndex),
          ...speakingOrder.slice(0, startIndex),
        ].filter((p) => p.active);
        
        setSpeakingOrder(newSpeakingOrder);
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
    <div className="min-h-screen font-mono bg-slate-950 px-4 py-10 text-white sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl overflow-hidden rounded-none border border-white/10 bg-slate-900/80 shadow-xl shadow-black/20">
        <div className="px-8 py-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-3xl font-serif font-bold text-white uppercase tracking-[0.2em] drop-shadow-[0_0_10px_rgba(255,255,255,0.5)] tracking-tight text-white">SYSTEM PROTOCOL — OFFLINE TERMINAL</h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">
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
                    max={12}
                    value={playerCount}
                    onChange={(event) => updatePlayerCount(Number(event.target.value))}
                    className="w-full accent-lime-400"
                  />
                </label>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-none border border-slate-700 border-l-2 border-l-lime-500/50 bg-slate-950 p-4 text-center">
                    <p className="text-xs uppercase tracking-[0.18em] text-slate-400">CIVILLIAN</p>
                    <p className="mt-2 text-3xl font-semibold text-lime-300">{counts.civillian}</p>
                  </div>
                  <div className="rounded-none border border-slate-700 border-l-2 border-l-lime-500/50 bg-slate-950 p-4 text-center">
                    <p className="text-xs uppercase tracking-[0.18em] text-slate-400">UNDERCOVER</p>
                    <p className="mt-2 text-3xl font-semibold text-cyan-300">{counts.undercover}</p>
                  </div>
                  <div className="rounded-none border border-slate-700 border-l-2 border-l-lime-500/50 bg-slate-950 p-4 text-center">
                    <p className="text-xs uppercase tracking-[0.18em] text-slate-400">MR.WHITE</p>
                    <p className="mt-2 text-3xl font-semibold text-fuchsia-300">{counts.mrWhite}</p>
                  </div>
                </div>
              </div>

              <div className="rounded-none border border-slate-800 border-l-2 border-l-cyan-500/50 bg-slate-950/60 p-4">
                <p className="text-sm text-slate-400">Sesuaikan jumlah peran agar totalnya sama dengan jumlah peserta.</p>
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  <label className="space-y-2 text-sm text-slate-300">
                    <span>CIVILLIAN</span>
                    <input
                      type="number"
                      min={1}
                      max={Math.max(1, playerCount - 2)}
                      value={counts.civillian}
                      onChange={(event) => handleCountChange("civillian", Number(event.target.value))}
                      className="w-full rounded-none border border-slate-700 border-l-2 border-l-lime-500/50 bg-slate-950 px-4 py-3 text-white outline-none transition focus:border-white/50"
                    />
                  </label>
                  <label className="space-y-2 text-sm text-slate-300">
                    <span>UNDERCOVER</span>
                    <input
                      type="number"
                      min={1}
                      max={Math.max(1, playerCount - 2)}
                      value={counts.undercover}
                      onChange={(event) => handleCountChange("undercover", Number(event.target.value))}
                      className="w-full rounded-none border border-slate-700 border-l-2 border-l-lime-500/50 bg-slate-950 px-4 py-3 text-white outline-none transition focus:border-white/50"
                    />
                  </label>
                  <label className="space-y-2 text-sm text-slate-300">
                    <span>MR.WHITE</span>
                    <input
                      type="number"
                      min={1}
                      max={Math.max(1, playerCount - 2)}
                      value={counts.mrWhite}
                      onChange={(event) => handleCountChange("mrWhite", Number(event.target.value))}
                      className="w-full rounded-none border border-slate-700 border-l-2 border-l-lime-500/50 bg-slate-950 px-4 py-3 text-white outline-none transition focus:border-white/50"
                    />
                  </label>
                </div>
              </div>

              <div className="space-y-4">
                <p className="text-sm text-slate-400">Total peran: {totalCount}. Pastikan sama dengan jumlah peserta.</p>
                {totalCount !== playerCount ? (
                  <p className="text-sm text-red-400">Jumlah peran harus sama dengan jumlah peserta.</p>
                ) : null}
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
              <div className="space-y-4 text-center">
                <h2 className="text-xl font-serif font-bold text-lime-400 uppercase tracking-widest text-white">Decrypt Data</h2>
                <p className="text-sm leading-6 text-slate-400">Klik kartu kosong untuk membagikan kata. Setelah semua kartu terisi, aktifkan mode vote untuk memilih eliminasi.</p>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
                <button
                  type="button"
                  onClick={editParticipants}
                  className="rounded-none border border-slate-700 border-l-2 border-l-lime-500/50 bg-white/5 px-4 py-2 text-sm font-semibold text-white transition hover:border-white/30 hover:bg-white/10"
                >
                  Reboot Node
                </button>
                <button
                  type="button"
                  onClick={resetRound}
                  className="rounded-none bg-cyan-500 shadow-[0_0_10px_rgba(6,182,212,0.5)] px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400"
                >
                  Clear Cache
                </button>
              </div>

              <div className="grid gap-4 rounded-none border border-slate-800 border-l-2 border-l-cyan-500/50 bg-slate-950/60 p-4">
                <div className="rounded-none bg-slate-900/80 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm uppercase tracking-[0.18em] text-slate-500">Active Nodes</p>
                    <button
                      type="button"
                      onClick={() => setShowCounts((current) => !current)}
                      className="inline-flex items-center gap-2 rounded-none border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-white transition hover:bg-white/10"
                    >
                      {showCounts ? "Sembunyikan" : "Tampilkan"}
                      <span>{showCounts ? "🔓" : "🙈"}</span>
                    </button>
                  </div>
                  <div className="mt-3 flex flex-col gap-3 text-white sm:flex-row sm:justify-between">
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
                </div>

                <div className="rounded-none bg-slate-900/80 p-4">
                  <p className="text-sm uppercase tracking-[0.18em] text-slate-500">Action Module</p>
                  <div className="mt-3 space-y-3">
                    <div className="rounded-none bg-slate-950/70 p-3 text-sm text-slate-300">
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
                      className="inline-flex w-full items-center justify-center rounded-none bg-rose-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-rose-500 disabled:cursor-not-allowed disabled:bg-slate-700/40"
                    >
                      Terminate Node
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

              <div className="grid gap-3 sm:grid-cols-3">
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
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
