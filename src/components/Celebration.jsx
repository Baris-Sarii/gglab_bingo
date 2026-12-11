import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { TOWER_TOP } from "../logic";
import { Avatar } from "./Avatar";
import Confetti from "./Confetti";

// ---- Ayar: baskalarinin kutlamalarini goster / gizle (bu cihazda saklanir) ----
const KEY = "ggj-celebrate";
const listeners = new Set();
const read = () => { try { return localStorage.getItem(KEY) !== "off"; } catch { return true; } };
export function setCelebrate(on) {
  try { localStorage.setItem(KEY, on ? "on" : "off"); } catch { /* gizli sekme */ }
  listeners.forEach((f) => f());
}
export function useCelebratePref() {
  return useSyncExternalStore((f) => { listeners.add(f); return () => listeners.delete(f); }, read, () => true);
}

// Ust bardaki ac/kapa dugmesi
export function CelebrateToggle() {
  const on = useCelebratePref();
  const [help, setHelp] = useState(false);
  const box = useRef(null);
  // disari tiklayinca ya da Esc ile kapanir
  useEffect(() => {
    if (!help) return undefined;
    const out = (e) => { if (!box.current?.contains(e.target)) setHelp(false); };
    const esc = (e) => { if (e.key === "Escape") setHelp(false); };
    document.addEventListener("pointerdown", out); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", out); document.removeEventListener("keydown", esc); };
  }, [help]);
  return (
    <span className="cel-wrap" ref={box}>
      <button type="button" className={`cel-toggle ${on ? "" : "off"}`} onClick={() => setCelebrate(!on)}
        title={on ? "Başkalarının bingo kutlamaları açık. Kapatmak için dokun." : "Başkalarının bingo kutlamaları kapalı. Açmak için dokun."}
        aria-pressed={on} aria-label={on ? "Kutlamaları kapat" : "Kutlamaları aç"}>
        <span aria-hidden="true">{on ? "🎉" : "🔕"}</span><small>{on ? "Kutlama açık" : "Kutlama kapalı"}</small>
      </button>
      <button type="button" className={`cel-help ${help ? "on" : ""}`} onClick={() => setHelp(!help)}
        aria-expanded={help} aria-controls="cel-help-pop" aria-label="Kutlama düğmesi ne işe yarar?">?</button>
      {help && (
        <div className="cel-pop" id="cel-help-pop" role="dialog" aria-label="Kutlamalar">
          <b>🎉 Bingo kutlamaları</b>
          <p>Biri bingo yapıp kulede bir kat çıkınca ekranında <b>konfeti, kısa bir fanfar sesi ve titreşimle</b> kutlama çıkar. Aynı anda birkaç kişi bingo yaparsa tek ekranda toplu gösterilir.</p>
          <ul>
            <li><b>Açık:</b> herkesin bingosunu görürsün.</li>
            <li><b>Kapalı:</b> başkalarının kutlamaları çıkmaz; ses ve titreşim olmaz.</li>
            <li><b>Kendi bingonu</b> her zaman görürsün.</li>
          </ul>
          <p className="muted small">Seçimin bu cihazda saklanır; düğmeye dokunarak istediğin zaman değiştirebilirsin.</p>
          <button type="button" className="link small" onClick={() => setHelp(false)}>Tamam</button>
        </div>
      )}
    </span>
  );
}

// Tanitimda ve ayarda kullanilan anahtar
export function CelebrateSwitch() {
  const on = useCelebratePref();
  return (
    <label className="cel-switch">
      <input type="checkbox" checked={on} onChange={(e) => setCelebrate(e.target.checked)} />
      <span className="sw-track" aria-hidden="true"><i /></span>
      <span><b>Başkalarının bingo kutlamalarını göster</b>
        <small>Biri bingo yapınca ekranında konfeti, ses ve titreşimle kutlama çıkar. İstemezsen kapat; üst köşedeki 🎉 düğmesiyle istediğin zaman değiştirebilirsin (yanındaki ? ne işe yaradığını anlatır). Kendi bingonu her zaman görürsün.</small></span>
    </label>
  );
}

// ---- Ses: dosyasiz, tarayicinin urettigi kisa fanfar ----
let ctx = null;
function audio() {
  if (!ctx) {
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return null;
    ctx = new A();
  }
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}
// iOS / Chrome: ses ancak kullanici bir kez dokunduktan sonra calar
if (typeof window !== "undefined") {
  const unlock = () => { audio(); window.removeEventListener("pointerdown", unlock); window.removeEventListener("keydown", unlock); };
  window.addEventListener("pointerdown", unlock);
  window.addEventListener("keydown", unlock);
}
function playFanfare(big) {
  const c = audio();
  if (!c || c.state !== "running") return;
  const notes = big
    ? [[523.25, 0, 0.12], [659.25, 0.12, 0.12], [783.99, 0.24, 0.12], [1046.5, 0.36, 0.45], [783.99, 0.36, 0.45], [659.25, 0.36, 0.45]]
    : [[783.99, 0, 0.1], [1046.5, 0.1, 0.25]];
  const t0 = c.currentTime + 0.02;
  for (const [f, at, dur] of notes) {
    const o = c.createOscillator(); const g = c.createGain();
    o.type = "square"; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t0 + at);
    g.gain.exponentialRampToValueAtTime(big ? 0.06 : 0.045, t0 + at + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur);
    o.connect(g).connect(c.destination);
    o.start(t0 + at); o.stop(t0 + at + dur + 0.05);
  }
}
const vibrate = (big) => { try { navigator.vibrate?.(big ? [90, 50, 90, 50, 220] : [60]); } catch { /* desteklenmiyor (iPhone) */ } };

// ---- Kutlama: kule olaylarini (kat cikma = onayli bingo) siraya alir ----
// Buyuk: ilk bingo, zirve ve kendi bingon. Kucuk serit: 2.-4. bingolar. Birden fazla kisi birikirse: tek toplu ekran.
const BIG_MS = 4200, SMALL_MS = 3200;
export default function Celebration({ events }) {
  const on = useCelebratePref();
  const seen = useRef(new Set());
  const [queue, setQueue] = useState([]);
  const [show, setShow] = useState(null); // {kind: big|small|group, items}
  const [boom, setBoom] = useState(0);

  useEffect(() => {
    const fresh = events.filter((e) => !seen.current.has(e.id));
    fresh.forEach((e) => seen.current.add(e.id));
    if (typeof document !== "undefined" && document.visibilityState === "hidden") return; // arka plandayken birikmesin
    const take = fresh.filter((e) => e.me || on);
    if (take.length) setQueue((q) => [...q, ...take]);
  }, [events, on]);

  // Yeni olay gelince ~0,7 sn bekle: ayni anda onaylananlar tek ekranda toplansin
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (show || !queue.length || ready) return undefined;
    const t = setTimeout(() => setReady(true), 700);
    return () => clearTimeout(t);
  }, [queue, show, ready]);

  useEffect(() => {
    if (show || !queue.length || !ready) return;
    setReady(false);
    const mine = queue.find((e) => e.me);
    let next;
    if (mine) next = { kind: "big", items: [mine], rest: queue.filter((e) => e !== mine) };
    else if (queue.length >= 2) next = { kind: "group", items: queue, rest: [] }; // birikenler tek ekranda
    else {
      const e = queue[0];
      const big = e.lines === 1 || e.lines >= TOWER_TOP;
      next = { kind: big ? "big" : "small", items: [e], rest: [] };
    }
    setQueue(next.rest);
    setShow(next);
    const big = next.kind !== "small";
    if (big) setBoom((b) => b + 1);
    playFanfare(big);
    vibrate(big);
  }, [queue, show, ready]);

  useEffect(() => {
    if (!show) return undefined;
    const t = setTimeout(() => setShow(null), show.kind === "small" ? SMALL_MS : BIG_MS);
    return () => clearTimeout(t);
  }, [show]);

  const close = () => setShow(null);
  return (
    <>
      <Confetti run={boom} />
      {show?.kind === "small" && (
        <div className="cel-banner" role="status" onClick={close}>
          <Avatar a={show.items[0].avatar} name={show.items[0].name} size={40} />
          <span><b className="nocase">{show.items[0].name}</b> bingo yaptı! <em>{show.items[0].lines}. kata çıktı 🎉</em></span>
        </div>
      )}
      {show && show.kind !== "small" && (
        <div className="cel-overlay" role="alertdialog" aria-label="Bingo kutlaması" onClick={close}>
          <div className="cel-card" onClick={(e) => e.stopPropagation()}>
            {show.kind === "group" ? (
              <>
                <div className="cel-avatars">{show.items.slice(0, 6).map((e) => <Avatar key={e.id} a={e.avatar} name={e.name} size={64} />)}</div>
                <p className="cel-big">BİNGO!</p>
                <p className="cel-name">{show.items.length} kişi bingo yaptı!</p>
                <p className="cel-sub nocase">{show.items.slice(0, 4).map((e) => e.name).join(", ")}{show.items.length > 4 ? " ve diğerleri" : ""}</p>
              </>
            ) : (() => {
              const e = show.items[0];
              const top = e.lines >= TOWER_TOP;
              return (
                <>
                  <div className="cel-avatars one"><Avatar a={e.avatar} name={e.name} size={120} me={e.me} /></div>
                  <p className="cel-big">{top ? "ZİRVE!" : "BİNGO!"}</p>
                  <p className="cel-name nocase">{e.me ? "Sen bingo yaptın!" : e.name}</p>
                  <p className="cel-sub">{e.me
                    ? (top ? "Kulenin zirvesine çıktın 👑" : `${e.lines}. kata çıktın. ${e.lines === 1 ? "Ödülün için kartına bak 🏆" : "Tırmanmaya devam!"}`)
                    : (top ? "Kulenin zirvesine ulaştı 👑" : e.lines === 1 ? "İlk bingosunu yaptı, 1. kata çıktı!" : `${e.lines}. kata çıktı!`)}</p>
                </>
              );
            })()}
            <button type="button" className="link small" onClick={close}>Kapat</button>
          </div>
        </div>
      )}
    </>
  );
}
