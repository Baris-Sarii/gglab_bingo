import { useEffect, useMemo, useRef, useState } from "react";
import { collection, doc, onSnapshot, query, orderBy } from "firebase/firestore";
import { db } from "../firebase";
import { findBingos, cardsToBingo, gridCols, isGameOpen } from "../logic";
import Confetti from "./Confetti";
import TaskModal from "./TaskModal";
import { prizeCode, updateProfile, profileMissing } from "../game";
import { firstBingoOrder } from "../prizes";
import { Avatar, AvatarPicker, validAvatar, randomAvatar } from "./Avatar";
import { Modal, CutButton, WinCondition, PersonFields, MissingNote } from "./ui";
import { kindOf } from "../tasks";

const VIEW_KEY = "ggj-board-view";
const initialView = () => { try { const v = localStorage.getItem(VIEW_KEY); if (v === "list" || v === "grid") return v; } catch {} return typeof window !== "undefined" && window.innerWidth < 700 ? "list" : "grid"; };
const KIND_ICON = { none: "✋", photo: "📷", shot: "📱", video: "🎬" };
import { Thumb, STATUS, msOf } from "./ui";

// Avatar sec / degistir (kulede seni temsil eder)
function AvatarEdit({ uid, profile, setProfile, settings, entries, initial, first, onClose }) {
  const [a, setA] = useState(() => (validAvatar(initial) ? initial : randomAvatar()));
  const [person, setPerson] = useState({ firstName: profile.firstName || "", lastName: profile.lastName || "", nick: profile.nick || "", team: profile.team || "" });
  const miss = profileMissing(person);
  const counts = {};
  for (const e of entries || []) { const k = String(e.team || "").toLocaleLowerCase("tr"); if (k) counts[k] = (counts[k] || 0) + 1; }
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const save = async () => {
    if (miss.length) return;
    setBusy(true); setErr("");
    try {
      const p = await updateProfile(uid, profile, { ...person, avatar: a });
      setProfile?.(p);
      onClose();
    }
    catch (e) { setErr(e.message); setBusy(false); }
  };
  return (
    <Modal onClose={busy ? () => {} : onClose}>
      <p className="eyebrow">Bingo Kulesi</p>
      <h2 className="task-title">{first ? "Avatarını oluştur" : "Avatar ve bilgilerin"}</h2>
      {first && <p className="muted small">Her bingo yaptığında avatarın kulede bir kat tırmanır; herkes kimin nerede olduğunu canlı görür.</p>}
      <AvatarPicker value={a} onChange={setA} />
      <PersonFields value={person} onChange={setPerson} settings={settings} counts={entries ? counts : null} current={profile.team} showErr />
      {err && <p className="error">{err}</p>}
      <MissingNote items={miss} verb="Kaydetmek" />
      <CutButton variant="light" onClick={save} disabled={busy || miss.length > 0}>{busy ? "Kaydediliyor…" : "Kaydet"} <i>→</i></CutButton>
    </Modal>
  );
}

// Bingo yapan oyuncuya odul karti: masaya gel + kod; verildiyse teslim bilgisi
function PrizeCard({ uid, me, entries, prizes, settings }) {
  if (!me || (me.lines || 0) < 1) return null;
  const mine = prizes?.[uid];
  const limit = settings.prizeCount || 0;
  const order = firstBingoOrder(entries).findIndex((e) => e.uid === uid) + 1;
  const given = Object.keys(prizes || {}).length;
  if (mine) {
    const t = mine.givenAt?.toDate?.();
    return (
      <section className="prize-card done">
        <span className="pc-icon">🎁</span>
        <div><b>Sürpriz ödülünü aldın ✓</b><small>{t ? t.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }) : ""}{mine.byName ? ` · ${mine.byName}` : ""} · Kulede tırmanmaya devam!</small></div>
      </section>
    );
  }
  if (limit && order > limit) {
    return (
      <section className="prize-card out">
        <span className="pc-icon">🎉</span>
        <div><b>Bingo yaptın!</b><small>Sürpriz ödüller ilk {limit} kişiye; sen {order}. oldun. Kulede tırmanmaya devam, zirve seni bekliyor!</small></div>
      </section>
    );
  }
  return (
    <section className="prize-card">
      <span className="pc-icon">🏆</span>
      <div>
        <b>BİNGO! Sürpriz ödülünü almak için organizasyon masasına gel.</b>
        <small>Görevliye bu ekranı ve kodunu göster.{limit ? ` Kalan sürpriz ödül: ${Math.max(0, limit - given)}/${limit}` : ""}</small>
      </div>
      <span className="pc-code" aria-label="Ödül kodu">{prizeCode(uid)}</span>
    </section>
  );
}

export default function Board({ user, profile, setProfile, settings, tower, onTower, prizes }) {
  const me = tower?.me;
  const [avEdit, setAvEdit] = useState(false);
  const needAvatar = !!tower?.entries && !validAvatar(me?.avatar);
  const [squares, setSquares] = useState(null);
  const [claims, setClaims] = useState({});
  const [active, setActive] = useState(null);
  const [toast, setToast] = useState("");
  const [view, setView] = useState(initialView);
  const chooseView = (v) => { setView(v); try { localStorage.setItem(VIEW_KEY, v); } catch {} };
  const [confetti, setConfetti] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [blocked, setBlocked] = useState(false); // gorevli oyuncuyu askiya aldiysa
  useEffect(() => onSnapshot(doc(db, "blocked", user.uid), (d) => setBlocked(d.exists()), () => setBlocked(false)), [user.uid]);

  useEffect(() => { const i = setInterval(() => setNow(Date.now()), 15000); return () => clearInterval(i); }, []);
  useEffect(() => onSnapshot(query(collection(db, "squares"), orderBy("order")),
    (s) => setSquares(s.docs.map((d) => ({ id: d.id, ...d.data() }))),
    () => setSquares([])), []);
  useEffect(() => onSnapshot(collection(db, "users", user.uid, "claims"),
    (s) => setClaims(Object.fromEntries(s.docs.map((d) => [d.id, d.data({ serverTimestamps: "estimate" })])))),
  [user.uid]);

  const list = squares || [];
  const opts = { columns: !!settings.columns };
  const open = isGameOpen(settings, now);
  const bingos = useMemo(() => findBingos(list, claims, opts), [list, claims, settings.columns]); // eslint-disable-line react-hooks/exhaustive-deps
  const verified = useMemo(() => findBingos(list, claims, { ...opts, approvedOnly: true }), [list, claims, settings.columns]); // eslint-disable-line react-hooks/exhaustive-deps
  const bingoCells = new Set(bingos.flat());
  const vals = list.map((s) => claims[s.id]).filter(Boolean);
  const approved = vals.filter((c) => c.status === "approved").length;
  const pending = vals.filter((c) => c.status === "pending").length;
  const rejected = vals.filter((c) => c.status === "rejected").length;
  const filled = approved + pending;
  const left = cardsToBingo(list, claims, opts);


  // Yeni bingo ya da onay gelince konfeti (sayfa ilk acilisinda calmaz)
  const prev = useRef(null);
  useEffect(() => {
    if (squares === null) return;
    const cur = { b: bingos.length, v: verified.length };
    // gonderilen hat tamamlaninca kucuk konfeti; onaylanan bingonun buyuk kutlamasi Celebration'da
    if (prev.current && cur.b > prev.current.b) setConfetti((c) => c + 1);
    prev.current = cur;
  }, [bingos.length, verified.length, squares]);

  const notice = !settings.gameOpen ? "Oyun şu an kapalı. Yöneticiler açtığında görev yükleyebilirsin."
    : settings.openAt && now < settings.openAt ? `Oyun ${new Date(settings.openAt).toLocaleString("tr-TR", { dateStyle: "medium", timeStyle: "short" })} itibarıyla başlayacak.`
    : settings.closeAt && now >= settings.closeAt ? "Süre doldu! Yeni görev yüklenemez." : "";

  const flash = (m) => { setToast(m); setTimeout(() => setToast(""), 3500); };
  const cols = gridCols(list.length || 25);

  return (
    <main className="board">
      <Confetti run={confetti} />
      <PrizeCard uid={user.uid} me={me} entries={tower?.entries || []} prizes={prizes} settings={settings} />

      <section className="panel status-panel">
        <div className="tower-chip">
          <button className="av-btn" onClick={() => setAvEdit(true)} title="Avatarını ve bilgilerini değiştir"><Avatar a={me?.avatar} name={profile.name} size={46} me /></button>
          <button className="tc-info" onClick={onTower}>
            <b>🏰 {me?.lines ? `${me.lines}. kat` : "Başlangıç"}</b>
            <small>{me ? `${me.rank}. / ${tower.ranked.length} · Kuleye bak →` : "Kuleye bak →"}</small>
          </button>
        </div>
        <div className="level">
          <p className="eyebrow">Oyuncu · <span className="nocase">{profile.nick || profile.name}{profile.team && ` · ${profile.team}`}</span></p>
          <h2>
            {verified.length > 0 ? "BINGO ONAYLANDI!" : bingos.length > 0 ? "BINGO! Onay bekleniyor" : left != null ? `Bingoya ${left} görev kaldı` : "Kart hazırlanıyor"}
          </h2>
        </div>
        <dl className="level-stats">
          <div><dt>{filled}</dt><dd>Yüklenen</dd></div>
          <div><dt className="ok">{approved}</dt><dd>Onaylı</dd></div>
          <div><dt className="wait">{pending}</dt><dd>Bekleyen</dd></div>
          <div><dt>{bingos.length}</dt><dd>Hat</dd></div>
        </dl>
        <div className="bar" aria-label={`${filled} / ${list.length} görev`}>
          <i className="b-ok" style={{ width: `${(approved / (list.length || 25)) * 100}%` }} />
          <i className="b-wait" style={{ width: `${(pending / (list.length || 25)) * 100}%` }} />
        </div>
        {rejected > 0 && <p className="warn">✕ {rejected} görevin reddedildi. Kutuya dokunup sebebini gör ve yeniden yükle.</p>}
      </section>

      {verified.length > 0 && (
        <div className="banner win">
          <b>🏆 Tebrikler!</b> Hattın yöneticiler tarafından onaylandı. Ödülünü almak için organizasyon masasına uğra.
        </div>
      )}
      {verified.length === 0 && bingos.length > 0 && (
        <div className="banner">
          <b>🎉 Hattı tamamladın!</b> Fotoğrafların onaylandığında bingon kesinleşecek. Reddedilen olursa yerine başka görev yapabilirsin.
        </div>
      )}
      {notice && <div className="closed">{notice}</div>}

      {blocked && <p className="blocked-note" role="alert">🚫 Hesabın bir görevli tarafından askıya alındı: yeni görev gönderemezsin ve kulede görünmezsin.
        Bir yanlışlık olduğunu düşünüyorsan organizasyon masasına başvur.</p>}
      <WinCondition columns={!!settings.columns} />

      <div className="view-bar">
        <span className="view-hint"><i className="dot-story" /> Sarı görevlerde story paylaşımı gerekir</span>
        <div className="view-toggle" role="group" aria-label="Kart görünümü">
          <button className={view === "list" ? "on" : ""} onClick={() => chooseView("list")} aria-pressed={view === "list"}>☰ Liste</button>
          <button className={view === "grid" ? "on" : ""} onClick={() => chooseView("grid")} aria-pressed={view === "grid"}>▦ Kart</button>
        </div>
      </div>

      {squares === null && <div className="center pad"><div className="loader">KART YÜKLENİYOR</div></div>}
      {squares !== null && list.length === 0 && <p className="empty">Görevler henüz eklenmedi. Yöneticiler kartı hazırladığında burada görünecek.</p>}

      <div className={`grid ${view === "list" ? "as-list" : ""}`} style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
        {list.map((s, i) => {
          const c = claims[s.id];
          const st = c?.status;
          return (
            <button key={s.id}
              className={`cell ${s.story ? "story" : ""} ${st ? `has st-${st}` : ""} ${bingoCells.has(i) ? "bingo" : ""}`}
              onClick={() => setActive(s)}
              aria-label={`${i + 1}. ${s.title}${st ? ` — ${STATUS[st].label}` : ""}`}>
              {c && st !== "rejected" && (c.thumb ?? true) && <Thumb className="cell-img" uid={user.uid} sq={s.id} stamp={msOf(c)} />}
              <i className="kind" aria-hidden="true">{KIND_ICON[kindOf(s)]}</i>
              <i className="num">{String(i + 1).padStart(2, "0")}</i>
              {s.story && <i className="ig" title="Story şartı">IG</i>}
              <span className="ico" aria-hidden="true">{s.icon || "🎯"}</span>
              <span className="ttl">{s.title || s.text}</span>
              <span className="full">{s.text}</span>
              <span className="row-state">{st ? STATUS[st].label : s.story ? "Story gerekli" : "Başla"}</span>
              {st && <span className={`badge st-${st}`}>{STATUS[st].icon}</span>}
            </button>
          );
        })}
      </div>
      {toast && <p className="toast" role="status">{toast}</p>}
      {(avEdit || needAvatar) && <AvatarEdit uid={user.uid} profile={profile} setProfile={setProfile} settings={settings} entries={tower?.entries} initial={me?.avatar} first={needAvatar} onClose={() => setAvEdit(false)} />}

      {active && (
        <TaskModal
          square={active}
          index={list.findIndex((s) => s.id === active.id)}
          claim={claims[active.id]}
          user={user} profile={profile} setProfile={setProfile}
          settings={settings} open={open && !blocked} blocked={blocked}
          onClose={() => setActive(null)}
          onDone={(m) => { setActive(null); flash(m); }}
        />
      )}
    </main>
  );
}
