import { memo, useEffect, useMemo, useState } from "react";
import { AV_LIMITS, PALETTE, SKINS, SKIN_NAMES, HAIR_COLORS, HAIRS, EYES, MOUTHS, GLASSES, HATS, pixelRects } from "./pixelAvatar";

// Kulede oyuncuyu temsil eden piksel avatar. Veri: { v: 2, s, hs, hc, e, m, g, h, t, b }
// Eski (v1) emoji avatarlar { e: "🦊", c, h } da gosterilmeye devam eder.
const LEGACY_FACES = ["🦊", "🐱", "🐼", "🐸", "🐙", "🦉", "🐧", "🦄", "🐲", "🤖", "👾", "👽", "🐵", "🐯", "🐨", "🦖"];
const LEGACY_HATS = ["", "👑", "🎧", "🕶️", "🧢", "🎓", "🎩", "⭐", "🔥", "🪐"];
export const AV_COLORS = PALETTE;

const pick = (n) => Math.floor(Math.random() * n);
const KEYS = Object.keys(AV_LIMITS);
export const isPixel = (a) => !!a && a.v === 2 && KEYS.every((k) => Number.isInteger(a[k]) && a[k] >= 0 && a[k] < AV_LIMITS[k]);
const isLegacy = (a) => !!a && a.v !== 2 && LEGACY_FACES.includes(a.e) && a.c >= 0 && a.c < PALETTE.length && a.h >= 0 && a.h < LEGACY_HATS.length;
export const validAvatar = (a) => isPixel(a) || isLegacy(a);

// Rastgele ama hos gorunen: aksesuar/gozluk cogunlukla yok, uzayli ten nadir
export function randomAvatar() {
  const a = { v: 2 };
  for (const k of KEYS) a[k] = pick(AV_LIMITS[k]);
  a.s = Math.random() < 0.85 ? pick(6) : 6 + pick(2);
  if (Math.random() < 0.55) a.g = 0;
  if (Math.random() < 0.4) a.h = 0;
  if (a.b === a.t) a.b = (a.b + 3) % PALETTE.length;
  return a;
}

const PixelArt = memo(function PixelArt({ a }) {
  const rects = useMemo(() => pixelRects(a), [a.s, a.hs, a.hc, a.e, a.m, a.g, a.h, a.t]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <svg className="av-px" viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true">
      {rects.map((r, i) => <rect key={i} x={r.x} y={r.y} width={r.w} height="1" fill={r.c} />)}
    </svg>
  );
});

// Avatar yoksa ad bas harfi gosterilir
export function Avatar({ a, size = 44, name = "", me = false, title }) {
  const px = isPixel(a);
  const legacy = !px && isLegacy(a);
  const bg = px ? PALETTE[a.b] : legacy ? PALETTE[a.c] : "#24366e";
  return (
    <span className={`avatar ${px ? "pixel" : ""} ${me ? "me" : ""}`} style={{ "--av": `${size}px`, "--avbg": bg }} title={title ?? name} role="img" aria-label={name || "avatar"}>
      {px ? <PixelArt a={a} />
        : <span className="av-face">{legacy ? a.e : (name || "?").trim().charAt(0).toLocaleUpperCase("tr")}</span>}
      {legacy && LEGACY_HATS[a.h] && <span className={`av-hat ${a.h === 3 ? "eyes" : ""}`}>{LEGACY_HATS[a.h]}</span>}
    </span>
  );
}

// Olusturucu: kategori sekmeleri; her secenek kendi kucuk onizlemesiyle
const CATS = [
  { k: "hs", label: "Saç", names: HAIRS.map((x) => x[0]) },
  { k: "hc", label: "Saç rengi", colors: HAIR_COLORS },
  { k: "s", label: "Ten", colors: SKINS, names: SKIN_NAMES },
  { k: "e", label: "Gözler", names: EYES.map((x) => x[0]) },
  { k: "m", label: "Ağız", names: MOUTHS.map((x) => x[0]) },
  { k: "g", label: "Gözlük", names: GLASSES.map((x) => x[0]) },
  { k: "h", label: "Aksesuar", names: HATS.map((x) => x[0]) },
  { k: "t", label: "Tişört", colors: PALETTE },
  { k: "b", label: "Arka plan", colors: PALETTE },
];

export function AvatarPicker({ value, onChange }) {
  const [cat, setCat] = useState("hs");
  const [fallback] = useState(randomAvatar);
  const cur = isPixel(value) ? value : fallback;
  // eski (emoji) ya da bos avatar -> yeni piksel avatar
  useEffect(() => { if (!isPixel(value)) onChange(fallback); }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (k, v) => onChange({ ...cur, [k]: v });
  const c = CATS.find((x) => x.k === cat);
  return (
    <div className="av-picker">
      <div className="av-preview">
        <Avatar a={cur} size={104} />
        <button type="button" className="link" onClick={() => onChange(randomAvatar())}>🎲 Rastgele</button>
      </div>
      <div className="av-opts">
        <div className="av-cats" role="tablist">
          {CATS.map((x) => (
            <button type="button" key={x.k} role="tab" aria-selected={cat === x.k} className={cat === x.k ? "on" : ""} onClick={() => setCat(x.k)}>{x.label}</button>
          ))}
        </div>
        <div className={`av-row ${c.colors ? "colors" : "shapes"}`}>
          {Array.from({ length: AV_LIMITS[c.k] }, (_, i) => {
            const nm = c.names?.[i] || `${c.label} ${i + 1}`;
            return c.colors && c.k !== "s" ? (
              <button type="button" key={i} className={`sw ${cur[c.k] === i ? "on" : ""}`} style={{ background: c.colors[i] }}
                onClick={() => set(c.k, i)} aria-label={`${c.label} ${i + 1}`} title={nm} />
            ) : (
              <button type="button" key={i} className={`opt ${cur[c.k] === i ? "on" : ""}`} onClick={() => set(c.k, i)} aria-label={nm} title={nm}>
                <Avatar a={{ ...cur, [c.k]: i }} size={44} />
              </button>
            );
          })}
        </div>
        <p className="av-hint muted small">{c.names ? c.names[cur[c.k]] : `${c.label} ${cur[c.k] + 1}`}</p>
      </div>
    </div>
  );
}

// Kontrolsuz kullanim icin: ilk degeri rastgele uretir
export function useAvatarState(initial) {
  return useState(() => (isPixel(initial) ? initial : randomAvatar()));
}
