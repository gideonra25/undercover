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
  content = content.replace(/zinc-950/g, 'stone-950');
  content = content.replace(/zinc-900/g, 'stone-900');
  content = content.replace(/zinc-800/g, 'stone-800');
  content = content.replace(/zinc-700/g, 'stone-700');
  content = content.replace(/zinc-600/g, 'stone-600');
  content = content.replace(/zinc-500/g, 'stone-500');
  content = content.replace(/zinc-400/g, 'stone-400');
  content = content.replace(/zinc-300/g, 'stone-300');
  content = content.replace(/zinc-200/g, 'stone-200');
  content = content.replace(/zinc-100/g, 'stone-100');
  content = content.replace(/zinc-50/g, 'stone-50');

  // Role colors mapping
  // Civillian: emerald -> amber (Gold/Brass)
  content = content.replace(/emerald-500/g, 'amber-700');
  content = content.replace(/emerald-400/g, 'amber-600');
  content = content.replace(/emerald-300/g, 'amber-500');
  content = content.replace(/emerald-200/g, 'amber-400');
  content = content.replace(/emerald-100/g, 'amber-200');
  content = content.replace(/emerald-50/g, 'amber-50');

  // Undercover: sky -> stone (Darker/Neutral contrast)
  content = content.replace(/sky-500/g, 'stone-700');
  content = content.replace(/sky-400/g, 'stone-600');
  content = content.replace(/sky-300/g, 'stone-400');

  // Mr.White: amber -> red (Blood red)
  content = content.replace(/amber-500/g, 'red-900');
  content = content.replace(/amber-400/g, 'red-800');
  content = content.replace(/amber-300/g, 'red-700');
  content = content.replace(/amber-200/g, 'red-600');

  // General Action Colors
  content = content.replace(/rose-500/g, 'red-800');
  content = content.replace(/rose-400/g, 'red-700');
  content = content.replace(/rose-300/g, 'red-600');
  content = content.replace(/rose-200/g, 'red-500');

  content = content.replace(/violet-600/g, 'red-900'); // Order number

  // Fonts & styling for Noir
  content = content.replace(/rounded-3xl/g, 'rounded-sm'); // sharper edges for files/folders
  content = content.replace(/rounded-2xl/g, 'rounded-sm');
  content = content.replace(/rounded-full/g, 'rounded-md'); // buttons

  // JSX text updates
  content = content.replace(/Undercover Mr\.White — Mode Offline/g, 'Ruang Interogasi — Berkas Offline');
  content = content.replace(/Siapkan jumlah peserta, input nama, lalu mulai permainan. Sistem akan mengacak peran, kata, dan urutan bicara./g, 'Siapkan daftar subjek interogasi. Sistem akan mengacak peran rahasia dan alur investigasi.');
  content = content.replace(/Edit Peserta/g, 'Ubah Subjek');
  content = content.replace(/Reset Permainan/g, 'Buka Kasus Baru');
  content = content.replace(/Mulai Game Offline/g, 'Mulai Investigasi');
  content = content.replace(/Bagikan Kartu/g, 'Distribusikan Berkas');
  content = content.replace(/Pilih Eliminasi/g, 'Vonis Eksekusi');
  content = content.replace(/Kartu /g, 'Berkas ');
  content = content.replace(/"👁️"/g, '"🔍"');
  content = content.replace(/👁️ Lihat/g, '🔍 Buka Berkas');
  content = content.replace(/>Tutup</g, '>Tutup Berkas<');
  content = content.replace(/Peserta ini tereliminasi/g, 'Subjek telah dieksekusi');
  content = content.replace(/Bagikan Kata/g, 'Berikan Petunjuk');
  content = content.replace(/>Eliminasi Peserta</g, '>Eksekusi Subjek<');
  content = content.replace(/Game Selesai/g, 'Kasus Ditutup');
  content = content.replace(/Game Baru/g, 'Kasus Baru');

  content = content.replace(/<h1 className="text-3xl font-semibold/g, '<h1 className="text-3xl font-serif font-bold text-amber-500');
  content = content.replace(/<h2 className="text-xl font-semibold/g, '<h2 className="text-2xl font-serif font-semibold text-amber-600');
  content = content.replace(/<h3 className="text-lg font-semibold/g, '<h3 className="text-xl font-serif font-semibold text-amber-500');

  // Icons and imports
  if (!content.includes('@heroicons/react')) {
    content = content.replace(/import Link from "next\/link";/, 'import Link from "next/link";\nimport { DocumentMagnifyingGlassIcon, UserIcon, ShieldCheckIcon, HandThumbDownIcon } from "@heroicons/react/24/outline";');
  }

  fs.writeFileSync(file, content, 'utf8');
  console.log(`Updated ${file}`);
});
