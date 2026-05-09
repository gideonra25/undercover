import Link from "next/link";
import { CpuChipIcon, BoltIcon } from "@heroicons/react/24/outline";

export default function Home() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-300 relative z-0 overflow-hidden font-mono">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-fuchsia-950/20 via-slate-950 to-slate-950 -z-10"></div>
      
      <main className="mx-auto flex min-h-screen max-w-6xl flex-col justify-center px-4 py-16 sm:px-6 lg:px-8">
        <div className="rounded-none border-l-4 border-lime-400 bg-slate-900/80 p-8 sm:p-12 shadow-[0_0_20px_rgba(163,230,53,0.1)] backdrop-blur-md relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-fuchsia-900/10 rounded-full blur-3xl -z-10 transform translate-x-1/2 -translate-y-1/2"></div>
          
          <div className="max-w-3xl space-y-8">
            <div>
              <p className="text-xs uppercase tracking-[0.4em] text-lime-400 font-bold flex items-center gap-2">
                <CpuChipIcon className="w-5 h-5 text-cyan-400" />
                Undercover // Cyber Protocol
              </p>
              <h1 className="mt-6 font-serif text-5xl font-bold tracking-tight text-white sm:text-6xl drop-shadow-[0_0_15px_rgba(255,255,255,0.3)]">
                SYSTEM<span className="text-lime-400">.</span>BREACH
              </h1>
            </div>
            <p className="text-slate-400 leading-8 text-lg border-l-2 border-fuchsia-500/50 pl-4">
              <span className="text-cyan-400 font-bold">{'>'}</span> Akses simulasi deduksi identitas. Deteksi anomali di antara node peserta, ekstrak peran rahasia, atau hindari firewall sistem sebelum sesi berakhir.
            </p>
            <div className="grid gap-5 sm:grid-cols-2 pt-4">
              <Link
                href="/offline"
                className="group relative inline-flex items-center justify-center gap-3 overflow-hidden rounded-none border border-lime-400 bg-lime-400/10 px-6 py-4 text-center text-sm font-semibold text-lime-400 shadow-[0_0_15px_rgba(163,230,53,0.2)] transition hover:bg-lime-400 hover:text-slate-950"
              >
                <BoltIcon className="w-5 h-5 group-hover:text-slate-950 transition-colors" />
                <span className="uppercase tracking-widest">INITIATE_OFFLINE</span>
              </Link>
              <a
                href="#"
                className="inline-flex items-center justify-center gap-2 rounded-none border border-slate-800 bg-slate-950/50 px-6 py-4 text-center text-sm font-semibold text-slate-500 transition hover:border-cyan-500/30 hover:bg-cyan-950/30 hover:text-cyan-400 uppercase tracking-widest"
              >
                <span className="w-2 h-2 bg-slate-700 animate-pulse"></span>
                NETWORK_ERR
              </a>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
