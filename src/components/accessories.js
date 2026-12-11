// Avatar aksesuarlari: emoji yerine elle cizilmis vektorler (her cihazda ayni gorunur, yere tam oturur).
// Koordinatlar avatar kutusuna gore 0..100. Karakter emojisi kutunun ortasinda:
// kafa ustu (kulaklar) y≈20-24, gozler y≈48, yuz kenarlari x≈22 ve x≈78.
const O = 'stroke="#1b1b2b" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"';

function star(cx, cy, R, r, n = 5) {
  const p = [];
  for (let i = 0; i < n * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / n;
    const rad = i % 2 ? r : R;
    p.push(`${(cx + Math.cos(a) * rad).toFixed(1)},${(cy + Math.sin(a) * rad).toFixed(1)}`);
  }
  return p.join(" ");
}
const petals = (cx, cy, d, r, fill) => Array.from({ length: 5 }, (_, i) => {
  const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
  return `<circle cx="${(cx + Math.cos(a) * d).toFixed(1)}" cy="${(cy + Math.sin(a) * d).toFixed(1)}" r="${r}" fill="${fill}" ${O}/>`;
}).join("");

export const ACC_SVG = [
  "",
  // 1 Taç
  `<path d="M31 31 L28 12 L40 21 L50 7 L60 21 L72 12 L69 31 Z" fill="#ffd23f" ${O}/>
   <rect x="30" y="27" width="40" height="7" rx="2" fill="#f5b700" ${O}/>
   <circle cx="50" cy="19" r="3.2" fill="#e5484d"/><circle cx="39" cy="30.5" r="2" fill="#3b82f6"/><circle cx="50" cy="30.5" r="2" fill="#22c55e"/><circle cx="61" cy="30.5" r="2" fill="#3b82f6"/>`,
  // 2 Kulaklık: bant kafanin ustunden, kulakliklar yuzun iki yaninda
  `<path d="M19 54 C19 14 81 14 81 54" fill="none" stroke="#1b1b2b" stroke-width="8" stroke-linecap="round"/>
   <path d="M19 54 C19 14 81 14 81 54" fill="none" stroke="#3a3f5c" stroke-width="4" stroke-linecap="round"/>
   <rect x="9" y="42" width="16" height="25" rx="7" fill="#f97316" ${O}/><rect x="75" y="42" width="16" height="25" rx="7" fill="#f97316" ${O}/>
   <rect x="13" y="47" width="5" height="15" rx="2.5" fill="#fdba74"/><rect x="82" y="47" width="5" height="15" rx="2.5" fill="#fdba74"/>`,
  // 3 Gözlük
  `<path d="M28 46 L19 42 M72 46 L81 42 M46 47 Q50 43 54 47" fill="none" stroke="#1b1b2b" stroke-width="2.5" stroke-linecap="round"/>
   <rect x="27" y="40" width="19" height="15" rx="6" fill="#16161f" stroke="#1b1b2b" stroke-width="2.5"/>
   <rect x="54" y="40" width="19" height="15" rx="6" fill="#16161f" stroke="#1b1b2b" stroke-width="2.5"/>
   <path d="M31 44 L36 44 M58 44 L63 44" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".7"/>`,
  // 4 Şapka (kasket, siperlik yana)
  `<path d="M64 29 Q82 27 91 34 Q80 37 62 34 Z" fill="#1d4ed8" ${O}/>
   <path d="M27 32 C27 9 73 9 73 32 Z" fill="#3b82f6" ${O}/>
   <path d="M50 11 L50 32 M38 14 Q36 22 37 32 M62 14 Q64 22 63 32" fill="none" stroke="#1d4ed8" stroke-width="1.5"/>
   <circle cx="50" cy="11" r="2.5" fill="#1d4ed8"/>`,
  // 5 Kep (mezuniyet)
  `<path d="M32 22 L32 33 Q50 39 68 33 L68 22 Z" fill="#111827" ${O}/>
   <polygon points="50,6 87,18 50,30 13,18" fill="#1f2937" ${O}/>
   <path d="M50 18 L78 23 L78 37" fill="none" stroke="#facc15" stroke-width="2"/><circle cx="78" cy="39" r="3" fill="#facc15"/>
   <circle cx="50" cy="18" r="2" fill="#facc15"/>`,
  // 6 Silindir
  `<rect x="35" y="3" width="30" height="27" rx="2" fill="#1f1f2a" ${O}/>
   <rect x="35" y="21" width="30" height="5" fill="#e5484d"/>
   <ellipse cx="50" cy="30" rx="25" ry="4.5" fill="#15151d" ${O}/>`,
  // 7 Yıldız (sag ust)
  `<polygon points="${star(82, 16, 11, 5)}" fill="#ffd23f" stroke="#b45309" stroke-width="2" stroke-linejoin="round"/>
   <polygon points="${star(82, 16, 4, 2)}" fill="#fff7cc"/>`,
  // 8 Ateş (kafanin ustunde alev)
  `<path d="M50 1 C59 9 66 15 62 24 C60 29 55 31 50 31 C43 31 37 27 38 20 C39 15 43 13 44 8 C46 12 47 14 49 15 C52 10 52 5 50 1 Z" fill="#f97316" stroke="#c2410c" stroke-width="2" stroke-linejoin="round"/>
   <path d="M50 12 C55 17 58 21 56 26 C54 29 46 29 44 25 C43 21 46 19 47 16 C48 18 49 19 50 19 C51 17 51 15 50 12 Z" fill="#fde047"/>`,
  // 9 Gezegen (sag ust)
  `<circle cx="82" cy="16" r="8" fill="#a855f7" ${O}/>
   <ellipse cx="82" cy="16" rx="15" ry="4.5" fill="none" stroke="#fde68a" stroke-width="2.5" transform="rotate(-18 82 16)"/>
   <path d="M76 12 Q80 9 85 10" fill="none" stroke="#e9d5ff" stroke-width="1.5" stroke-linecap="round"/>`,
  // 10 Çiçek (sag kulak ustu)
  `${petals(75, 23, 6, 4.8, "#f472b6")}<circle cx="75" cy="23" r="4" fill="#fde047" ${O}/>`,
  // 11 Kurdele (sag ust)
  `<path d="M73 23 L60 14 Q57 23 60 32 Z" fill="#ef4444" ${O}/><path d="M73 23 L86 14 Q89 23 86 32 Z" fill="#ef4444" ${O}/>
   <circle cx="73" cy="23" r="4" fill="#b91c1c" ${O}/>`,
  // 12 Miğfer
  `<path d="M23 37 C23 8 77 8 77 37 Z" fill="#4d7c0f" ${O}/>
   <path d="M34 16 Q40 12 47 12" fill="none" stroke="#84cc16" stroke-width="2.5" stroke-linecap="round"/>
   <rect x="19" y="33" width="62" height="7" rx="3.5" fill="#3f6212" ${O}/>`,
  // 13 Hasır şapka (genis kenarli)
  `<ellipse cx="50" cy="30" rx="36" ry="7.5" fill="#f2c96b" ${O}/>
   <path d="M33 30 C33 11 67 11 67 30 Z" fill="#f5d58a" ${O}/>
   <path d="M33 25 Q50 29 67 25 L67 30 Q50 33 33 30 Z" fill="#ef4444"/>`,
  // 14 Yonca (sol kulak ustu)
  `<path d="M26 24 Q22 34 28 40" fill="none" stroke="#166534" stroke-width="2.5" stroke-linecap="round"/>
   <circle cx="26" cy="17" r="5.5" fill="#22c55e" ${O}/><circle cx="20" cy="25" r="5.5" fill="#22c55e" ${O}/><circle cx="32" cy="25" r="5.5" fill="#22c55e" ${O}/>
   <circle cx="26" cy="23" r="2" fill="#166534"/>`,
  // 15 Balon (sag ust, ipi kafaya bagli)
  `<path d="M86 23 Q82 32 76 34 Q72 36 72 40" fill="none" stroke="#e5e7eb" stroke-width="1.5"/>
   <ellipse cx="86" cy="12" rx="8.5" ry="10.5" fill="#ef4444" ${O}/>
   <path d="M84 22 L86 25 L88 22 Z" fill="#b91c1c"/><path d="M82 7 Q84 5 87 5" fill="none" stroke="#fecaca" stroke-width="2" stroke-linecap="round"/>`,
  // 16 Gökkuşağı (kafanin ustunde yatay kavis, uclarda bulut)
  `<g fill="none" stroke-width="4.2" stroke-linecap="butt">
     <path d="M17 33 A33 33 0 0 1 83 33" stroke="#ef4444"/><path d="M21 33 A29 29 0 0 1 79 33" stroke="#f97316"/>
     <path d="M25 33 A25 25 0 0 1 75 33" stroke="#facc15"/><path d="M29 33 A21 21 0 0 1 71 33" stroke="#22c55e"/>
     <path d="M33 33 A17 17 0 0 1 67 33" stroke="#3b82f6"/></g>
   <g fill="#fff" stroke="#cbd5e1" stroke-width="1.5"><circle cx="14" cy="33" r="5"/><circle cx="21" cy="35" r="5"/><circle cx="86" cy="33" r="5"/><circle cx="79" cy="35" r="5"/></g>`,
  // 17 Fikir (kafanin ustunde ampul)
  `<path d="M38 8 L34 5 M62 8 L66 5 M50 -2 L50 -5 M36 16 L32 17 M64 16 L68 17" stroke="#facc15" stroke-width="2" stroke-linecap="round"/>
   <circle cx="50" cy="12" r="9" fill="#fde047" stroke="#a16207" stroke-width="2"/>
   <rect x="45.5" y="19.5" width="9" height="6" rx="1.5" fill="#9ca3af" ${O}/>
   <path d="M47 9 Q50 6 53 9" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/>`,
  // 18 Mantar (sapka gibi)
  `<path d="M24 32 C24 6 76 6 76 32 Z" fill="#e5484d" ${O}/>
   <circle cx="39" cy="17" r="4.5" fill="#fff"/><circle cx="56" cy="13" r="3.5" fill="#fff"/><circle cx="64" cy="24" r="4" fill="#fff"/><circle cx="33" cy="27" r="2.5" fill="#fff"/>`,
  // 19 Tüy (sag yana takili)
  `<path d="M68 35 C70 22 80 9 93 3 C92 15 84 28 70 36 Z" fill="#f59e0b" stroke="#92400e" stroke-width="2" stroke-linejoin="round"/>
   <path d="M69 36 C76 26 84 15 92 5" fill="none" stroke="#92400e" stroke-width="1.5"/>
   <path d="M76 26 L82 24 M80 20 L86 19 M73 31 L79 30" stroke="#92400e" stroke-width="1"/>`,
];

export const accSvgDoc = (i, size = 100) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -6 100 106" width="${size}" height="${Math.round(size * 1.06)}" overflow="visible">${ACC_SVG[i] || ""}</svg>`;
