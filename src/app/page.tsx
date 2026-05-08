import Link from "next/link";

export default function Home() {
  return (
    <div className="min-h-screen bg-zinc-950 text-white">
      <main className="mx-auto flex min-h-screen max-w-6xl flex-col justify-center px-4 py-16 sm:px-6 lg:px-8">
        <div className="rounded-4xl border border-white/10 bg-zinc-900/90 p-10 shadow-2xl shadow-black/30 backdrop-blur-xl">
          <div className="max-w-3xl space-y-8">
            <div>
              <p className="text-sm uppercase tracking-[0.24em] text-emerald-400">Undercover Game</p>
              <h1 className="mt-4 text-4xl font-semibold tracking-tight text-white sm:text-5xl">
                Situs permainan Mr.White &amp; Civillian.
              </h1>
            </div>
            <p className="text-zinc-300 leading-8">
              Mainkan mode offline untuk mengacak peran, kata, urutan bicara, dan voting. Bank kata akan terus diimprove secara berkala.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Link
                href="/offline"
                className="inline-flex items-center justify-center rounded-3xl bg-emerald-400 px-6 py-4 text-center text-sm font-semibold text-zinc-950 transition hover:bg-emerald-300"
              >
                Mulai Mode Offline
              </Link>
              <a
                href="#"
                className="inline-flex items-center justify-center rounded-3xl border border-zinc-700 px-6 py-4 text-center text-sm font-semibold text-white transition hover:border-white/30 hover:bg-white/5"
              >
                Mode Online, Coming Soon
              </a>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
