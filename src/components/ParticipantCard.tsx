"use client";

import { Participant } from "@/lib/game";

type ParticipantCardProps = {
  participant: Participant;
  selected: boolean;
  onToggleReveal: (id: string) => void;
  onSelectVote: (id: string) => void;
};

export default function ParticipantCard({
  participant,
  selected,
  onToggleReveal,
  onSelectVote,
}: ParticipantCardProps) {
  return (
    <div
      className={`rounded-3xl border p-4 shadow-sm transition ${
        participant.eliminated
          ? "border-red-300 bg-red-50 text-red-900"
          : selected
          ? "border-blue-500 bg-blue-50"
          : "border-zinc-200 bg-white"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-zinc-700">{participant.name}</p>
        </div>
        <span className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-medium uppercase tracking-[0.18em] text-zinc-600">
          {participant.eliminated ? "Eliminasi" : "Aktif"}
        </span>
      </div>

      <div className="mt-4 space-y-3">
        <div className="rounded-2xl bg-zinc-50 p-3 text-sm leading-6 text-zinc-700">
          {participant.revealed ? (
            <>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">Kata rahasia</p>
              <p className="mt-2 text-base font-medium text-zinc-900">
                {participant.word ?? "Tidak mendapatkan kata"}
              </p>
            </>
          ) : (
            <p className="text-sm text-zinc-600">Klik tombol di bawah untuk melihat kata Anda secara rahasia.</p>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onToggleReveal(participant.id)}
            className="rounded-full bg-zinc-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-zinc-700"
          >
            {participant.revealed ? "Sembunyikan kata" : "Lihat kata"}
          </button>
          {!participant.eliminated && (
            <button
              type="button"
              onClick={() => onSelectVote(participant.id)}
              className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                selected ? "bg-red-600 text-white hover:bg-red-700" : "bg-red-100 text-red-800 hover:bg-red-200"
              }`}
            >
              {selected ? "Akan divoting" : "Pilih untuk vote"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
