import { useState } from "react";

// Kulede oyuncuyu temsil eden avatar: karakter + renk + aksesuar. Veri: { e, c, h }
export const AV_FACES = ["🦊", "🐱", "🐼", "🐸", "🐙", "🦉", "🐧", "🦄", "🐲", "🤖", "👾", "👽", "🐵", "🐯", "🐨", "🦖"];
export const AV_COLORS = ["#f47c20", "#ffa24d", "#4d7cff", "#8b5cf6", "#22c55e", "#ef4444", "#06b6d4", "#ec4899", "#eab308", "#14b8a6", "#64748b", "#10214d"];
export const AV_HATS = ["", "👑", "🎧", "🕶️", "🧢", "🎓", "🎩", "⭐", "🔥", "🪐"];
export const AV_HAT_NAMES = ["Yok", "Taç", "Kulaklık", "Gözlük", "Şapka", "Kep", "Silindir", "Yıldız", "Ateş", "Gezegen"];

const pick = (n) => Math.floor(Math.random() * n);
export const randomAvatar = () => ({ e: AV_FACES[pick(AV_FACES.length)], c: pick(AV_COLORS.length), h: pick(AV_HATS.length) });
export const validAvatar = (a) => !!a && AV_FACES.includes(a.e) && a.c >= 0 && a.c < AV_COLORS.length && a.h >= 0 && a.h < AV_HATS.length;

// Avatar yoksa ad bas harfi gosterilir
export function Avatar({ a, size = 44, name = "", me = false, title }) {
  const ok = validAvatar(a);
  const bg = ok ? AV_COLORS[a.c] : "#24366e";
  const hat = ok ? AV_HATS[a.h] : "";
  return (
    <span className={`avatar ${me ? "me" : ""}`} style={{ "--av": `${size}px`, "--avbg": bg }} title={title ?? name} role="img" aria-label={name || "avatar"}>
      <span className="av-face">{ok ? a.e : (name || "?").trim().charAt(0).toLocaleUpperCase("tr")}</span>
      {hat && <span className={`av-hat ${a.h === 3 ? "eyes" : ""}`}>{hat}</span>}
    </span>
  );
}

export function AvatarPicker({ value, onChange }) {
  const a = validAvatar(value) ? value : randomAvatar();
  const set = (k, v) => onChange({ ...a, [k]: v });
  return (
    <div className="av-picker">
      <div className="av-preview">
        <Avatar a={a} size={96} />
        <button type="button" className="link" onClick={() => onChange(randomAvatar())}>🎲 Rastgele</button>
      </div>
      <div className="av-opts">
        <p className="av-label">Karakter</p>
        <div className="av-row">{AV_FACES.map((f) => (
          <button type="button" key={f} className={a.e === f ? "on" : ""} onClick={() => set("e", f)} aria-label={`Karakter ${f}`}>{f}</button>
        ))}</div>
        <p className="av-label">Renk</p>
        <div className="av-row">{AV_COLORS.map((c, i) => (
          <button type="button" key={c} className={`sw ${a.c === i ? "on" : ""}`} style={{ background: c }} onClick={() => set("c", i)} aria-label={`Renk ${i + 1}`} />
        ))}</div>
        <p className="av-label">Aksesuar</p>
        <div className="av-row">{AV_HATS.map((h, i) => (
          <button type="button" key={i} className={a.h === i ? "on" : ""} onClick={() => set("h", i)} title={AV_HAT_NAMES[i]} aria-label={AV_HAT_NAMES[i]}>{h || "∅"}</button>
        ))}</div>
      </div>
    </div>
  );
}

// Kontrolsuz kullanim icin: ilk degeri rastgele uretir
export function useAvatarState(initial) {
  return useState(() => (validAvatar(initial) ? initial : randomAvatar()));
}
