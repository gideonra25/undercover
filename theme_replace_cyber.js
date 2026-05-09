const fs = require('fs');
const path = require('path');

const filePaths = [
  path.join(__dirname, 'src', 'app', 'offline', 'page.tsx'),
  path.join(__dirname, 'src', 'components', 'ParticipantCard.tsx')
];

filePaths.forEach(file => {
  if (!fs.existsSync(file)) return;
  
  let content = fs.readFileSync(file, 'utf8');

  // Colors mapping for generic containers
  content = content.replace(/zinc-/g, 'slate-');

  // Role colors mapping
  // Civillian: emerald -> lime
  content = content.replace(/emerald-/g, 'lime-');

  // Undercover: sky -> cyan
  content = content.replace(/sky-/g, 'cyan-');

  // Mr.White: amber -> fuchsia
  content = content.replace(/amber-/g, 'fuchsia-');

  // General Action Colors
  content = content.replace(/rose-500/g, 'rose-600');
  content = content.replace(/rose-400/g, 'rose-500');
  content = content.replace(/violet-600/g, 'fuchsia-600'); // Order number

  // Fonts & styling for Cyberpunk
  content = content.replace(/rounded-3xl/g, 'rounded-none'); 
  content = content.replace(/rounded-2xl/g, 'rounded-none');
  content = content.replace(/rounded-full/g, 'rounded-none'); 

  // Add some border effects for cyberpunk
  content = content.replace(/border-slate-700/g, 'border-slate-700 border-l-2 border-l-lime-500/50');
  content = content.replace(/border-slate-800/g, 'border-slate-800 border-l-2 border-l-cyan-500/50');

  // JSX text updates
  content = content.replace(/Undercover Mr\.White — Mode Offline/g, 'SYSTEM PROTOCOL — OFFLINE TERMINAL');
  content = content.replace(/Siapkan jumlah peserta, input nama, lalu mulai permainan. Sistem akan mengacak peran, kata, dan urutan bicara./g, 'Inisiasi koneksi ke node peserta. Sistem akan mengenkripsi peran, data payload, dan urutan sinkronisasi.');
  content = content.replace(/Edit Peserta/g, 'Reboot Node');
  content = content.replace(/Reset Permainan/g, 'Clear Cache');
  content = content.replace(/Mulai Game Offline/g, 'Initiate Protocol');
  content = content.replace(/>Bagikan Kartu</g, '>Decrypt Data<');
  content = content.replace(/Pilih Eliminasi/g, 'Terminate Node');
  content = content.replace(/Kartu /g, 'Node ');
  content = content.replace(/"👁️"/g, '"🔓"');
  content = content.replace(/👁️ Lihat/g, 'Unlock');
  content = content.replace(/>Tutup</g, '>Lock<');
  content = content.replace(/Peserta ini tereliminasi/g, 'Node Terminated');
  content = content.replace(/Bagikan Kata/g, 'Assign Payload');
  content = content.replace(/>Eliminasi Peserta</g, '>Execute Termination<');
  content = content.replace(/Game Selesai/g, 'Session Ended');
  content = content.replace(/Game Baru/g, 'New Session');
  content = content.replace(/Sisa peserta aktif/g, 'Active Nodes');
  content = content.replace(/Mode aksi/g, 'Action Module');
  content = content.replace(/Tebakan Mr\.White/g, 'Firewall Override');
  content = content.replace(/Konfirmasi Eliminasi/g, 'Confirm Termination');
  content = content.replace(/Konfirmasi Lihat Kata/g, 'Confirm Unlock');
  content = content.replace(/Civillian/g, 'CIVILLIAN');
  content = content.replace(/Undercover/g, 'UNDERCOVER');
  content = content.replace(/Mr\.White/g, 'MR.WHITE');

  content = content.replace(/<h1 className="text-3xl font-semibold/g, '<h1 className="text-3xl font-serif font-bold text-white uppercase tracking-[0.2em] drop-shadow-[0_0_10px_rgba(255,255,255,0.5)]');
  content = content.replace(/<h2 className="text-xl font-semibold/g, '<h2 className="text-xl font-serif font-bold text-lime-400 uppercase tracking-widest');
  content = content.replace(/<h3 className="text-lg font-semibold/g, '<h3 className="text-lg font-serif font-bold text-cyan-400 uppercase tracking-widest');

  // Wrap in a font-mono
  content = content.replace(/className="min-h-screen/g, 'className="min-h-screen font-mono');

  // Add glowing effects to buttons if they have bg-lime-500
  content = content.replace(/bg-lime-500/g, 'bg-lime-500 shadow-[0_0_10px_rgba(132,204,22,0.5)]');
  content = content.replace(/bg-cyan-500/g, 'bg-cyan-500 shadow-[0_0_10px_rgba(6,182,212,0.5)]');

  fs.writeFileSync(file, content, 'utf8');
  console.log(`Updated ${file}`);
});
