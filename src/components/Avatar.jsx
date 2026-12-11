import { useState } from "react";
import { ACC_SVG } from "./accessories";
import { AV_FACES, AV_BGS, AV_HATS, AV_HAT_NAMES, AV_FRAMES, AV_BADGES, bgCss, frameClip, randomAvatar, validAvatar } from "./avatarData";

export { AV_FACES, AV_BGS, AV_HATS, randomAvatar, validAvatar };
export const AV_COLORS = AV_BGS;

// Kulede oyuncuyu temsil eden avatar. Avatar yoksa ad bas harfi gosterilir.
export function Avatar({ a, size = 44, name = "", me = false, title }) {
  const ok = validAvatar(a);
  const f = ok ? a.f || 0 : 0;
  const hat = ok ? AV_HATS[a.h] : "";
  const badge = ok && a.r ? AV_BADGES[a.r] : "";
  return (
    <span className={`avatar fr${f} ${me ? "me" : ""}`} style={{ "--av": `${size}px`, "--avbg": ok ? bgCss(AV_BGS[a.c]) : "#24366e", "--clip": frameClip(f) }}
      title={title ?? name} role="img" aria-label={name || "avatar"}>
      <span className="av-bg" aria-hidden="true" />
      <span className="av-face">{ok ? a.e : (name || "?").trim().charAt(0).toLocaleUpperCase("tr")}</span>
      {hat && <svg className="av-acc" viewBox="0 0 100 100" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ACC_SVG[a.h] }} />}
      {badge && size >= 28 && <span className="av-badge">{badge}</span>}
    </span>
  );
}

const CATS = [
  { k: "e", label: "Karakter" },
  { k: "c", label: "Renk" },
  { k: "h", label: "Aksesuar" },
  { k: "f", label: "Çerçeve" },
  { k: "r", label: "Rozet" },
];

export function AvatarPicker({ value, onChange }) {
  const [cat, setCat] = useState("e");
  const [fallback] = useState(randomAvatar);
  const a = validAvatar(value) ? { f: 0, r: 0, ...value } : fallback;
  const set = (k, v) => onChange({ ...a, [k]: v });
  let opts;
  if (cat === "e") opts = AV_FACES.map((x) => ({ v: x, el: x, nm: x }));
  else if (cat === "c") opts = AV_BGS.map((b, i) => ({ v: i, sw: bgCss(b), nm: `Renk ${i + 1}` }));
  else if (cat === "h") opts = AV_HATS.map((x, i) => ({ v: i, nm: AV_HAT_NAMES[i], el: <Avatar a={{ ...a, h: i, r: 0 }} size={30} /> }));
  else if (cat === "f") opts = AV_FRAMES.map((x, i) => ({ v: i, el: <Avatar a={{ ...a, f: i, h: 0, r: 0 }} size={30} />, nm: x }));
  else opts = AV_BADGES.map((x, i) => ({ v: i, el: x || "∅", nm: i ? `Rozet ${x}` : "Yok" }));
  return (
    <div className="av-picker">
      <div className="av-preview">
        <Avatar a={a} size={92} />
        <button type="button" className="link" onClick={() => onChange(randomAvatar())}>🎲 Rastgele</button>
      </div>
      <div className="av-opts">
        <div className="av-cats" role="tablist">
          {CATS.map((x) => (
            <button type="button" key={x.k} role="tab" aria-selected={cat === x.k} className={cat === x.k ? "on" : ""} onClick={() => setCat(x.k)}>{x.label}</button>
          ))}
        </div>
        <div className="av-row">
          {opts.map((o) => (
            <button type="button" key={String(o.v)} className={`${o.sw ? "sw" : ""} ${(a[cat] ?? 0) === o.v ? "on" : ""}`}
              style={o.sw ? { background: o.sw } : undefined} onClick={() => set(cat, o.v)} aria-label={o.nm} title={o.nm}>{o.el}</button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function useAvatarState(initial) {
  return useState(() => (validAvatar(initial) ? initial : randomAvatar()));
}
