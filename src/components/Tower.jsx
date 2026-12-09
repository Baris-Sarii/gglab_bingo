import { useEffect, useMemo, useRef, useState } from "react";
import { collection, onSnapshot } from "firebase/firestore";
import { db } from "../firebase";
import { rankTower, towerFloors } from "../logic";
import { Avatar } from "./Avatar";

// Herkese acik kule kayitlari (board koleksiyonu) + kat cikma olaylari (canli bildirim icin)
export function useTower(uid) {
  const [entries, setEntries] = useState(null);
  const [events, setEvents] = useState([]);
  const prev = useRef(null);
  useEffect(() => {
    if (!uid) return undefined;
    prev.current = null;
    return onSnapshot(collection(db, "board"), (s) => {
      const list = s.docs.map((d) => ({ uid: d.id, ...d.data() }));
      const before = prev.current;
      if (before) {
        const ev = [];
        for (const e of list) {
          const was = before.get(e.uid) ?? 0;
          if ((e.lines || 0) > was) ev.push({ id: `${e.uid}-${e.lines}-${Date.now()}`, uid: e.uid, name: e.name, avatar: e.avatar, lines: e.lines, me: e.uid === uid });
        }
        if (ev.length) setEvents((x) => [...x, ...ev].slice(-4));
      }
      prev.current = new Map(list.map((e) => [e.uid, e.lines || 0]));
      setEntries(list);
    }, () => setEntries([]));
  }, [uid]);
  // bildirimler 6 sn sonra kaybolur
  useEffect(() => {
    if (!events.length) return undefined;
    const t = setTimeout(() => setEvents((x) => x.slice(1)), 6000);
    return () => clearTimeout(t);
  }, [events]);
  const ranked = useMemo(() => (entries ? rankTower(entries) : []), [entries]);
  const me = useMemo(() => {
    const i = ranked.findIndex((e) => e.uid === uid);
    return i < 0 ? null : { ...ranked[i], rank: i + 1 };
  }, [ranked, uid]);
  return { entries, ranked, me, events };
}

const fmtHM = (ms) => (ms ? new Date(ms).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }) : "—");
const medal = ["🥇", "🥈", "🥉"];

// Ekranin kosesinde: "Mert 2. kata cikti!"
export function TowerToasts({ events }) {
  if (!events.length) return null;
  return (
    <div className="tower-toasts" role="status" aria-live="polite">
      {events.map((e) => (
        <div key={e.id} className={`tt ${e.me ? "me" : ""}`}>
          <Avatar a={e.avatar} name={e.name} size={34} />
          <span>{e.me ? <><b>Bir kat tırmandın!</b> Artık {e.lines}. kattasın 🎉</> : <><b className="nocase">{e.name}</b> {e.lines}. kata çıktı!</>}</span>
        </div>
      ))}
    </div>
  );
}

function Floor({ n, top, people, meUid }) {
  const [all, setAll] = useState(false);
  const MAX = 24;
  const shown = all ? people : people.slice(0, MAX);
  return (
    <div className={`floor ${top ? "top" : ""} ${n === 0 ? "ground" : ""} ${people.some((p) => p.uid === meUid) ? "has-me" : ""}`} style={{ "--lvl": n }}>
      <div className="fl-label">
        <b>{n === 0 ? "Başlangıç" : `${n}. kat`}</b>
        <small>{n === 0 ? "henüz bingo yok" : top ? `${n} bingo · zirve 👑` : `${n} bingo`}{people.length ? ` · ${people.length} kişi` : ""}</small>
      </div>
      <div className="fl-people">
        {shown.map((p) => (
          <span key={p.uid} className="fl-p" tabIndex={0} aria-label={`${p.name}${p.team ? ", " + p.team : ""}, ${p.rank}. sırada`}>
            <Avatar a={p.avatar} name={p.name} size={p.uid === meUid ? 40 : 30} me={p.uid === meUid} title="" />
            {p.uid === meUid && <i className="you">SEN</i>}
            <span className="fl-tip" aria-hidden="true"><b>{p.name}</b>{p.team && <small>{p.team}</small>}<small>{p.rank}. sırada</small></span>
          </span>
        ))}
        {people.length > MAX && !all && <button className="fl-more" onClick={() => setAll(true)}>+{people.length - MAX}</button>}
        {top && !people.length && <span className="muted small">İlk zirveye kim çıkacak? 👑</span>}
      </div>
    </div>
  );
}

export default function Tower({ uid, settings, squareCount = 25, tower, prizes = {} }) {
  const prizeLeft = settings.prizeCount ? Math.max(0, settings.prizeCount - Object.keys(prizes).length) : null;
  const { ranked, me, entries } = tower;
  const wrap = useRef(null);
  const floors = Math.max(1, towerFloors(squareCount, { columns: !!settings.columns }));
  const withRank = useMemo(() => ranked.map((e, i) => ({ ...e, rank: i + 1 })), [ranked]);
  const byFloor = useMemo(() => {
    const m = Array.from({ length: floors + 1 }, () => []);
    for (const e of withRank) m[Math.min(floors, Math.max(0, e.lines || 0))].push(e);
    return m;
  }, [withRank, floors]);
  const teams = useMemo(() => {
    const m = new Map();
    for (const e of withRank) {
      const k = (e.team || "").trim();
      if (!k) continue;
      const t = m.get(k.toLocaleLowerCase("tr")) || { name: k, lines: 0, n: 0, last: 0 };
      t.lines += e.lines || 0; t.n += 1; t.last = Math.max(t.last, e.lines ? e.lineTimes?.[e.lines - 1] || 0 : 0);
      m.set(k.toLocaleLowerCase("tr"), t);
    }
    return [...m.values()].sort((a, b) => b.lines - a.lines || (a.last || Infinity) - (b.last || Infinity) || a.name.localeCompare(b.name, "tr"));
  }, [withRank]);
  const full = () => {
    const el = wrap.current;
    if (!el) return;
    if (document.fullscreenElement) document.exitFullscreen?.(); else el.requestFullscreen?.();
  };

  if (!entries) return <div className="center pad"><div className="loader">KULE YÜKLENİYOR</div></div>;

  return (
    <main className="tower-page" ref={wrap}>
      <div className="tower-head">
        <div>
          <p className="eyebrow">Canlı · {entries.length} oyuncu</p>
          <h2>Bingo Kulesi</h2>
          <p className="muted small">Her onaylı bingo = bir kat. Aynı kattakiler arasında oraya ilk çıkan önde.</p>
        </div>
        {me && (
          <div className="me-card">
            <Avatar a={me.avatar} name={me.name} size={52} me />
            <div><b>{me.rank}. sıradasın</b><small>{me.lines ? `${me.lines}. kat · ${me.lines} bingo` : "Başlangıçtasın · ilk bingoyu yap!"}</small></div>
          </div>
        )}
        {prizeLeft != null && <div className={`prize-left ${prizeLeft ? "" : "none"}`}><b>{prizeLeft}</b><small>{prizeLeft ? "ödül kaldı 🎁" : "ödüller bitti"}</small></div>}
        <button className="link small" onClick={full}>⛶ Tam ekran</button>
      </div>

      <div className="tower-layout">
        <section className="tower" aria-label="Kule">
          <div className="tower-roof" aria-hidden="true">🏰</div>
          {byFloor.map((people, n) => ({ people, n })).reverse().map(({ people, n }) => (
            <Floor key={n} n={n} top={n === floors} people={people} meUid={uid} />
          ))}
        </section>

        <aside className="ranking">
          <h3>Sıralama</h3>
          {withRank.length === 0 && <p className="muted small">Henüz kimse yok.</p>}
          <ol className="rank-list">
            {withRank.map((e) => (
              <li key={e.uid} className={`${e.uid === uid ? "me" : ""} ${e.rank <= 3 && e.lines ? "podium" : ""}`}>
                <span className="rk">{e.lines && e.rank <= 3 ? medal[e.rank - 1] : e.rank}</span>
                <Avatar a={e.avatar} name={e.name} size={30} />
                <span className="rn"><b className="nocase">{e.name}</b>{e.team && <small className="nocase">{e.team}</small>}</span>
                <span className="rl"><b>{e.lines || 0}</b><small>{e.lines ? fmtHM(e.lineTimes?.[e.lines - 1]) : "bingo"}</small></span>
              </li>
            ))}
          </ol>
          {teams.length > 0 && (
            <>
              <h3>Ekipler</h3>
              <ol className="rank-list teams">
                {teams.slice(0, 12).map((t, i) => (
                  <li key={t.name}>
                    <span className="rk">{t.lines && i < 3 ? medal[i] : i + 1}</span>
                    <span className="rn"><b className="nocase">{t.name}</b><small>{t.n} kişi</small></span>
                    <span className="rl"><b>{t.lines}</b><small>bingo</small></span>
                  </li>
                ))}
              </ol>
            </>
          )}
        </aside>
      </div>
    </main>
  );
}
