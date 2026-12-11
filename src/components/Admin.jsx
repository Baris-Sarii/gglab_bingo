import { useEffect, useMemo, useRef, useState } from "react";
import {
  collection, collectionGroup, onSnapshot, doc, setDoc, deleteDoc, writeBatch, query, orderBy,
} from "firebase/firestore";
import { db } from "../firebase";
import QRCode from "qrcode";
import { reviewTask, setStaff, removeStaff, changePanelPassword, staffMarkDone, removeClaim, givePrize, revokePrize, prizeCode, normCode, purgeMedia, setBlocked, postAnnouncement, clearAnnouncement } from "../game";
import { auth, ADMIN_EMAILS, VIDEO_UPLOAD, VIDEO_MAX_MB, VIDEO_MAX_SEC } from "../firebase";
import { scoreboard, winners, toCsv, gridCols, isFilled, findBingos, reviewPriority } from "../logic";
import { DEFAULT_TASKS, KIND_LABEL, kindOf } from "../tasks";

const KIND_ICON_MINI = { none: "✋", photo: "📷", shot: "📱", video: "🎬" };
const MEDIA_ICON = { none: "✋", photo: "📷", video: "🎬", link: "🔗" };
const hasThumb = (c) => c.thumb ?? true; // eski kayitlarda hep vardi
import { DEFAULT_SETTINGS } from "../settings";
import { Modal, Evidence, Thumb, StatusTag, CutButton, msOf, fmtTime, askConfirm, fmtDuration } from "./ui";

// [anahtar, etiket, yalnizca yonetici mi]
const TABS = [
  ["review", "İnceleme", false],
  ["players", "Oyuncular", false],
  ["winners", "Kazananlar", false],
  ["tasks", "Görevler", true],
  ["settings", "Ayarlar & QR", true],
];
export const ROLE_NAMES = { admin: "Yönetici", reviewer: "Görevli" };

export default function Admin({ settings, role, panel, prizes = {} }) {
  const isAdmin = role === "owner" || role === "admin";
  const [tab, setTab] = useState("review");
  const [staff, setStaffList] = useState([]);
  const [users, setUsers] = useState([]);
  const [claims, setClaims] = useState([]); // [{uid, sq, ...data}]
  const [squares, setSquares] = useState([]);
  const [err, setErr] = useState("");

  useEffect(() => onSnapshot(collection(db, "users"),
    (s) => setUsers(s.docs.map((d) => ({ uid: d.id, ...d.data() }))), (e) => setErr(e.message)), []);
  useEffect(() => onSnapshot(collectionGroup(db, "claims"),
    (s) => setClaims(s.docs.map((d) => ({ uid: d.ref.parent.parent.id, sq: d.id, ...d.data({ serverTimestamps: "estimate" }) }))),
    (e) => setErr(e.message)), []);
  useEffect(() => onSnapshot(collection(db, "staff"),
    (s) => setStaffList(s.docs.map((d) => ({ email: d.id, ...d.data({ serverTimestamps: "estimate" }) }))), () => {}), []);
  useEffect(() => onSnapshot(query(collection(db, "squares"), orderBy("order")),
    (s) => setSquares(s.docs.map((d) => ({ id: d.id, ...d.data() })))), []);
  const [blockedList, setBlockedList] = useState([]);
  useEffect(() => onSnapshot(collection(db, "blocked"), (s) => setBlockedList(s.docs.map((d) => d.id)), () => {}), []);
  const blocked = useMemo(() => new Set(blockedList), [blockedList]);
  const toggleBlock = async (uid, name) => {
    const on = !blocked.has(uid);
    const ok = await askConfirm(on
      ? { title: "Oyuncu engellensin mi?", text: `${name || "Oyuncu"} yeni görev gönderemez ve kuleden gizlenir; kazananlar listesine ve ödül masasına girmez. Engeli istediğin zaman kaldırabilirsin.`, ok: "Engelle", danger: true }
      : { title: "Engel kaldırılsın mı?", text: `${name || "Oyuncu"} yeniden görev gönderebilir ve kulede görünür.`, ok: "Engeli kaldır" });
    if (!ok) return;
    try { await setBlocked(uid, on); } catch (e) { setErr(e.message); }
  };

  const byUser = useMemo(() => {
    const m = {};
    for (const c of claims) (m[c.uid] ||= {})[c.sq] = c;
    return m;
  }, [claims]);
  const userMap = useMemo(() => Object.fromEntries(users.map((u) => [u.uid, u])), [users]);
  const sqMap = useMemo(() => Object.fromEntries(squares.map((s, i) => [s.id, { ...s, index: i }])), [squares]);
  const opts = { columns: !!settings.columns };
  // Organizasyon ekibi oyuncu listesinde gorunmesin (kendi karti olsa bile)
  const staffEmails = useMemo(() => new Set([...ADMIN_EMAILS, ...staff.map((x) => x.email)]), [staff]);
  const players = useMemo(() => users.filter((u) => !u.email || !staffEmails.has(u.email.toLowerCase())), [users, staffEmails]);
  const rows = useMemo(() => scoreboard(players, byUser, squares, msOf, opts), [players, byUser, squares, settings.columns]); // eslint-disable-line react-hooks/exhaustive-deps
  const pendingCount = claims.filter((c) => c.status === "pending" && sqMap[c.sq]).length;
  // Bekleyenler: once bingo tamamlayanlar (ilk bingo en once), sonra en eski
  const prioOf = (c) => reviewPriority(c.sq, squares, byUser[c.uid], opts);
  const pendingSorted = useMemo(() => claims
    .filter((c) => c.status === "pending" && sqMap[c.sq])
    .map((c) => ({ c, p: prioOf(c) }))
    .sort((a, b) => b.p - a.p || (msOf(a.c) || 0) - (msOf(b.c) || 0)), [claims, squares, byUser, settings.columns]); // eslint-disable-line react-hooks/exhaustive-deps

  // Ayni fotograf baska gonderide de varsa gorevliyi uyar
  const dupsOf = (c) => (c?.hash ? claims.filter((x) => x.hash === c.hash && !(x.uid === c.uid && x.sq === c.sq))
    .map((x) => `${userMap[x.uid]?.nick || userMap[x.uid]?.name || "?"} · Görev ${String((sqMap[x.sq]?.index ?? 0) + 1).padStart(2, "0")}`) : []);

  // Inceleme penceresi (her sekmeden acilabilir)
  const [open, setOpen] = useState(null); // {uid, sq}

  return (
    <main className="admin">
      <nav className="subtabs">
        {TABS.filter(([, , adminOnly]) => isAdmin || !adminOnly).map(([k, label]) => (
          <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>
            {label}{k === "review" && pendingCount > 0 && <b className="count">{pendingCount}</b>}
          </button>
        ))}
      </nav>
      {err && <p className="error">Veri okunamadı: {err}. Kuralları yüklediniz mi ve hesabınıza rol atandı mı?</p>}
      {VIDEO_UPLOAD
        ? <p className="muted small">🎬 Oyuncular videoyu en fazla <b>{fmtDuration(VIDEO_MAX_SEC)}</b> ve <b>{VIDEO_MAX_MB} MB</b> yükleyebilir (yükleme alanında kendilerine de yazıyor).</p>
        : <p className="muted small">🎬 Video dosyası yüklenmiyor: video görevlerinde oyuncu bağlantı ekler ya da görevli yerinde kontrol eder.</p>}
      {!isAdmin && tab === "review" && <p className="muted small">Görevli olarak oyuncuların yüklediği fotoğrafları kontrol edip onaylıyorsun. Şüphelendiğin görevi oyuncudan yanında tekrar yapmasını isteyebilirsin.</p>}

      {tab === "review" && <ReviewQueue claims={claims} pendingSorted={pendingSorted} userMap={userMap} sqMap={sqMap} onOpen={setOpen} />}
      {tab === "players" && <Players rows={rows} squares={squares} byUser={byUser} opts={opts} onOpen={setOpen} blocked={blocked} onBlock={toggleBlock} />}
      {tab === "winners" && <><Winners rows={rows.filter((r) => !blocked.has(r.uid))} settings={settings} /><PrizeDesk rows={rows.filter((r) => !blocked.has(r.uid))} settings={settings} prizes={prizes} /></>}
      {tab === "team" && isAdmin && <Team staff={staff} />}
      {tab === "tasks" && isAdmin && <Tasks squares={squares} />}
      {tab === "settings" && isAdmin && <Settings settings={settings} />}
      {tab === "settings" && panel && <PanelPassword />}
      {tab === "settings" && isAdmin && <PurgeMedia claims={claims} />}

      {open && (
        <ReviewModal
          key={`${open.uid}/${open.sq}`}
          dups={dupsOf(byUser[open.uid]?.[open.sq])} isBlocked={blocked.has(open.uid)} onBlock={() => toggleBlock(open.uid, userMap[open.uid]?.name)}
          claim={byUser[open.uid]?.[open.sq]} user={userMap[open.uid]} square={sqMap[open.sq]}
          prio={reviewPriority(open.sq, squares, byUser[open.uid], opts)}
          next={() => {
            const n = pendingSorted.map((x) => x.c).find((c) => !(c.uid === open.uid && c.sq === open.sq));
            setOpen(n ? { uid: n.uid, sq: n.sq } : null);
          }}
          onClose={() => setOpen(null)}
        />
      )}
    </main>
  );
}

const PRIO_TAG = { 2: "🏆 İlk bingo!", 1: "⚡ Bingo yaptırır" };

function ReviewQueue({ claims, pendingSorted, userMap, sqMap, onOpen }) {
  const [filter, setFilter] = useState("pending");
  const [limit, setLimit] = useState(30);
  const prio = new Map(pendingSorted.map((x) => [x.c, x.p]));
  const list = filter === "pending" ? pendingSorted.map((x) => x.c) : claims
    .filter((c) => sqMap[c.sq] && (filter === "all" || c.status === filter))
    .sort((a, b) => (msOf(b) || 0) - (msOf(a) || 0));
  const hot = pendingSorted.filter((x) => x.p > 0).length;
  const counts = { pending: 0, approved: 0, rejected: 0 };
  claims.forEach((c) => { if (sqMap[c.sq] && counts[c.status] != null) counts[c.status]++; });

  return (
    <section>
      <div className="filters">
        {[["pending", `Bekleyen (${counts.pending})`], ["approved", `Onaylı (${counts.approved})`], ["rejected", `Red (${counts.rejected})`], ["all", "Tümü"]].map(([k, l]) => (
          <button key={k} className={filter === k ? "on" : ""} onClick={() => { setFilter(k); setLimit(30); }}>{l}</button>
        ))}
      </div>
      {filter === "pending" && list.length > 0 && <p className="muted small queue-hint">{hot ? <><b className="ok">{hot}</b> gönderi onaylanınca bingo tamamlanıyor; en üstte onlar var. </> : ""}Sonra en eski gönderi gelir. İncelemede kısayollar: <kbd>O</kbd> onayla · <kbd>R</kbd> reddet · <kbd>→</kbd> atla.</p>}
      {list.length === 0 && <p className="empty">{filter === "pending" ? "Bekleyen fotoğraf yok. 🎉" : "Kayıt yok."}</p>}
      <div className="queue">
        {list.slice(0, limit).map((c) => {
          const s = sqMap[c.sq];
          return (
            <button key={`${c.uid}/${c.sq}`} className={`qcard st-${c.status} ${prio.get(c) ? "hot p" + prio.get(c) : ""}`} onClick={() => onOpen({ uid: c.uid, sq: c.sq })}>
              {prio.get(c) ? <span className="qprio">{PRIO_TAG[prio.get(c)]}</span> : null}
              {hasThumb(c) ? <Thumb uid={c.uid} sq={c.sq} stamp={msOf(c)} className="qimg" />
                : <span className="qimg qicon">{MEDIA_ICON[c.media || "photo"]}</span>}
              <span className="qbody">
                <b>{userMap[c.uid]?.name || "?"}{userMap[c.uid]?.nick && <em className="team"> “{userMap[c.uid].nick}”</em>}{userMap[c.uid]?.team && <em className="team"> · {userMap[c.uid].team}</em>}</b>
                <span>{String(s.index + 1).padStart(2, "0")} · {s.icon} {s.title}</span>
                <small>{fmtTime(msOf(c))}{s.story && " · IG"}{c.videoUrl && " · ▶"}{c.status !== "pending" && c.reviewerName && ` · ${c.reviewerName}`}</small>
              </span>
            </button>
          );
        })}
      </div>
      {list.length > limit && <button className="more" onClick={() => setLimit((l) => l + 30)}>Daha fazla göster ({list.length - limit})</button>}
    </section>
  );
}

const REASONS = ["Uygunsuz içerik", "Aynı fotoğraf başka yerde kullanılmış", "Görevle ilgisiz", "Bulanık / okunmuyor", "Story paylaşımı görünmüyor", "Görevi yanımda tekrar yap"];

function ReviewModal({ claim, user, square, next, onClose, prio = 0, dups = [], isBlocked = false, onBlock }) {
  const [note, setNote] = useState(claim?.reviewNote || "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const actRef = useRef(null);
  // Klavye: O = onayla, R = reddet, sag ok = atla (yazi alanindayken calismaz)
  useEffect(() => {
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || "")) return;
      const k = e.key.toLocaleLowerCase("tr");
      if (k === "o") { e.preventDefault(); actRef.current?.("approved"); }
      else if (k === "r") { e.preventDefault(); actRef.current?.("rejected"); }
      else if (e.key === "ArrowRight") { e.preventDefault(); next(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next]);
  if (!square) return null;
  if (!claim) return <NotSubmitted uid={user?.uid} user={user} square={square} onClose={onClose} />;

  const act = async (status) => {
    if (status === "rejected" && !note.trim() && !(await askConfirm({ title: "Sebepsiz reddet?", text: "Oyuncu neden reddedildiğini göremeyecek.", ok: "Yine de reddet", danger: true }))) return;
    setBusy(true); setErr("");
    try {
      await reviewTask(claim.uid, claim.sq, status, note.trim());
      if (status !== "pending") next(); else onClose();
    } catch (e) { setErr(e.message); setBusy(false); }
  };
  actRef.current = busy || claim.byStaff ? null : act;

  return (
    <Modal onClose={onClose} wide>
      <div className="review">
        <div><Evidence uid={claim.uid} sq={claim.sq} claim={claim} /></div>
        <div className="review-side">
          <p className="eyebrow">Görev {String(square.index + 1).padStart(2, "0")} · {KIND_LABEL[kindOf(square)]}
            {square.story && <span className="tag st-story">SARI</span>}</p>
          <h2 className="task-title">{square.icon} {square.title}</h2>
          {claim.status === "pending" && prio > 0 && <p className="prio-note">{prio === 2 ? "🏆 Onaylarsan bu oyuncu İLK bingosunu yapar." : "⚡ Onaylarsan bu oyuncu bir bingo daha yapar."}</p>}
          <p className="task-text">{square.text}</p>
          {dups.length > 0 && <p className="dup-note" role="alert">⚠️ Bu fotoğraf başka bir gönderide de var: <b>{dups.slice(0, 3).join(" · ")}</b>{dups.length > 3 ? ` +${dups.length - 3}` : ""}. Aynı fotoğrafı farklı görevde kullanmak kural dışıdır.</p>}
          {isBlocked && <p className="dup-note" role="alert">🚫 Bu oyuncu engelli.</p>}
          <dl className="meta">
            <dt>Oyuncu</dt><dd>{user?.name || "?"}{user?.nick && ` “${user.nick}”`} <small className="muted">{user?.team || user?.email}</small></dd>
            <dt>{claim.byStaff ? "İşaretlenme" : "Yüklenme"}</dt><dd>{fmtTime(msOf(claim))}{claim.byStaff && <small className="muted block">Oyuncu göndermedi; görevli yerinde görüp onayladı.</small>}</dd>
            <dt>Durum</dt><dd><StatusTag status={claim.status} />
              {claim.status !== "pending" && claim.reviewerName && <small className="muted block">{claim.reviewerName} · {fmtTime(claim.reviewedAt?.toMillis?.())}</small>}</dd>
            {square.story && <><dt>Story</dt><dd>{claim.storyShared ? "Paylaştığını beyan etti" : "—"}
              {user?.instagram && <> · <a className="ext" href={`https://instagram.com/${user.instagram}`} target="_blank" rel="noreferrer">@{user.instagram}</a></>}</dd></>}
            {claim.videoUrl && <><dt>Video</dt><dd><a className="ext" href={claim.videoUrl} target="_blank" rel="noreferrer">Bağlantıyı aç ▶</a></dd></>}
            {claim.note && <><dt>Not</dt><dd>“{claim.note}”</dd></>}
          </dl>
          <label className="field">
            <span>Oyuncuya not / ret sebebi</span>
            <input maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Örn. fotoğrafta bardak sayısı 10'dan az" />
          </label>
          <div className="chips" aria-label="Hazır ret sebepleri">
            {REASONS.map((r) => <button type="button" key={r} className="chip" onClick={() => setNote(r)}>{r}</button>)}
          </div>
          {err && <p className="error">{err}</p>}
          <div className="row">
            <CutButton variant="danger" onClick={() => act("rejected")} disabled={busy}>✕ Reddet</CutButton>
            <CutButton variant="ok" onClick={() => act("approved")} disabled={busy}>✓ Onayla</CutButton>
          </div>
          {onBlock && <button type="button" className="link small" onClick={onBlock} disabled={busy}>{isBlocked ? "Engeli kaldır" : "🚫 Oyuncuyu engelle (uygunsuz içerik / hile)"}</button>}
          {claim.status === "pending" && <p className="muted small kbd-hint"><kbd>O</kbd> onayla · <kbd>R</kbd> reddet · <kbd>→</kbd> sonrakine atla</p>}
          {claim.byStaff
            ? <button className="link small" onClick={async () => {
                if (!(await askConfirm({ title: "Yerinde onay kaldırılsın mı?", text: "Görev oyuncunun kartında yeniden boş görünür.", ok: "Kaldır", danger: true }))) return;
                setBusy(true); try { await removeClaim(claim.uid, claim.sq); onClose(); } catch (e) { setErr(e.message); setBusy(false); }
              }} disabled={busy}>Yerinde onayı kaldır</button>
            : claim.status !== "pending" && <button className="link small" onClick={() => act("pending")} disabled={busy}>Beklemeye geri al</button>}
        </div>
      </div>
    </Modal>
  );
}

function Players({ rows, squares, byUser, opts, onOpen, blocked, onBlock }) {
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(null);
  const shown = rows.filter((r) => !q || `${r.name} ${r.nick || ""} ${r.team} ${r.email} ${r.instagram}`.toLocaleLowerCase("tr").includes(q.toLocaleLowerCase("tr")));

  const csv = () => {
    const data = [["Sıra", "Ad Soyad", "Takma ad", "Ekip", "E-posta", "Instagram", "Onaylı", "Bekleyen", "Red", "Bingo (yüklenen)", "Bingo (onaylı)"],
      ...rows.map((r, i) => [i + 1, r.name, r.nick || "", r.team || "", r.email || "", r.instagram ? `@${r.instagram}` : "", r.approved, r.pending, r.rejected,
        r.bingoAt ? new Date(r.bingoAt).toLocaleString("tr-TR") : "", r.verifiedAt ? new Date(r.verifiedAt).toLocaleString("tr-TR") : ""])];
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([toCsv(data)], { type: "text/csv;charset=utf-8" }));
    a.download = `ggj-bingo-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  return (
    <section>
      <div className="filters">
        <input className="search" placeholder="Ara: ad, takma ad, ekip, instagram" value={q} onChange={(e) => setQ(e.target.value)} />
        <button onClick={csv}>CSV indir</button>
      </div>
      <p className="muted small">{rows.length} oyuncu · Sıralama: onaylı bingo zamanı, sonra yüklenen bingo zamanı, sonra onaylı görev sayısı.</p>
      <div className="table-wrap">
        <table className="tbl">
          <thead><tr><th>#</th><th>Oyuncu</th><th>✓</th><th>⏳</th><th>✕</th><th>Bingo</th><th>Onaylı bingo</th></tr></thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.uid} className={sel === r.uid ? "sel" : ""}>
                <td>{rows.indexOf(r) + 1}</td>
                <td>{blocked.has(r.uid) && <span title="Engelli">🚫 </span>}<button className="link" onClick={() => setSel(sel === r.uid ? null : r.uid)}>{r.name}</button>{r.nick && <small className="muted"> “{r.nick}”</small>}
                  <small className="muted block">{[r.team, r.instagram && `@${r.instagram}`].filter(Boolean).join(" · ") || (r.email ? "Google'a bağlı" : "Bu cihazda")}</small></td>
                <td className="ok">{r.approved}</td><td className="wait">{r.pending}</td><td className="bad">{r.rejected}</td>
                <td>{fmtTime(r.bingoAt)}</td>
                <td>{r.verifiedAt ? <b className="ok">{fmtTime(r.verifiedAt)}</b> : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {sel && <MiniBoard uid={sel} name={rows.find((r) => r.uid === sel)?.name} squares={squares} claims={byUser[sel] || {}} opts={opts} onOpen={onOpen}
        isBlocked={blocked.has(sel)} onBlock={() => onBlock(sel, rows.find((r) => r.uid === sel)?.name)} />}
    </section>
  );
}

function MiniBoard({ uid, name, squares, claims, opts, onOpen, isBlocked, onBlock }) {
  const lines = new Set(findBingos(squares, claims, opts).flat());
  return (
    <div className="panel mini">
      <h3>{name} · kart {isBlocked && <span className="tag st-rejected">🚫 Engelli</span>}</h3>
      <div className="row"><button type="button" className="link small" onClick={onBlock}>{isBlocked ? "Engeli kaldır" : "🚫 Oyuncuyu engelle (uygunsuz içerik / hile)"}</button></div>
      <p className="muted small">Kutuya tıkla: gönderilmiş görevi incele/onayla. Gönderilmemiş ✋ görevleri (fotoğraf/video istemeyenler)
        yerinde gördüysen buradan onaylayabilirsin. Fotoğraf/video isteyen görevlerde oyuncunun yüklemesi beklenir.
        {Object.keys(claims).length === 0 && <b className="block">Bu oyuncu henüz hiçbir görevi göndermedi.</b>}</p>
      <div className="grid small" style={{ gridTemplateColumns: `repeat(${gridCols(squares.length)}, minmax(0,1fr))` }}>
        {squares.map((s, i) => {
          const c = claims[s.id];
          return (
            <button key={s.id} className={`cell ${s.story ? "story" : ""} ${c ? `has st-${c.status}` : ""} ${lines.has(i) ? "bingo" : ""}`}
              onClick={() => onOpen({ uid, sq: s.id })} title={s.text}>
              {c && isFilled(c) && hasThumb(c) && <Thumb className="cell-img" uid={uid} sq={s.id} stamp={msOf(c)} />}
              <i className="num">{String(i + 1).padStart(2, "0")}</i>
              <i className="kind" aria-hidden="true">{KIND_ICON_MINI[kindOf(s)]}</i>
              <span className="ico">{s.icon}</span>
              <span className="mttl">{s.title}</span>
              {c && <span className={`badge st-${c.status}`}>{c.status === "approved" ? "✓" : c.status === "rejected" ? "✕" : "⏳"}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// Odul masasi: bingo yapanlar ilk bingo sirasiyla; kodla ara, odulu ver / geri al
function PrizeDesk({ rows, settings, prizes }) {
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const limit = settings.prizeCount || 0;
  const all = rows.filter((r) => r.verifiedAt != null).sort((a, b) => a.verifiedAt - b.verifiedAt);
  const given = Object.keys(prizes).length;
  const needle = q.trim().toLocaleLowerCase("tr");
  const list = needle ? all.filter((r) => prizeCode(r.uid) === normCode(q)
    || `${r.name} ${r.team || ""}`.toLocaleLowerCase("tr").includes(needle)) : all;
  const act = async (r) => {
    setErr("");
    const has = !!prizes[r.uid];
    if (has && !(await askConfirm({ title: "Ödül geri alınsın mı?", text: `${r.name} için teslim kaydı silinir.`, ok: "Geri al", danger: true }))) return;
    if (!has && limit && given >= limit && !(await askConfirm({ title: "Ödüller bitti", text: `${limit} ödülün hepsi verilmiş görünüyor. Yine de ${r.name} için kaydedilsin mi?`, ok: "Yine de ver" }))) return;
    setBusy(r.uid);
    try { await (has ? revokePrize(r.uid) : givePrize(r.uid)); }
    catch (e) { setErr(e.message); }
    setBusy("");
  };
  return (
    <section className="panel prize-desk">
      <div className="pd-head">
        <div><h3>🎁 Ödül masası</h3><p className="muted small">Oyuncu ekranındaki 4 haneli kodu yaz ya da adını ara. Sıra ilk bingo zamanına göre.</p></div>
        <div className="pd-count"><b>{given}{limit ? ` / ${limit}` : ""}</b><small>{limit ? "ödül verildi" : "ödül verildi (sınırsız)"}</small></div>
      </div>
      <input className="search" placeholder="Kod (ör. 7K2Q) ya da ad" value={q} onChange={(e) => setQ(e.target.value)} />
      {err && <p className="error">{err}</p>}
      {list.length === 0 ? <p className="empty">{all.length ? "Eşleşen oyuncu yok." : "Henüz onaylı bingo yok."}</p> : (
        <ul className="pd-list">
          {list.map((r) => {
            const i = all.indexOf(r) + 1;
            const p = prizes[r.uid];
            const outOfRange = limit && i > limit;
            return (
              <li key={r.uid} className={p ? "given" : outOfRange ? "out" : ""}>
                <span className="pd-rank">{i}.</span>
                <span className="pd-name"><b>{r.name}</b><small>{[r.team, fmtTime(r.verifiedAt)].filter(Boolean).join(" · ")}</small></span>
                <code className="pd-code">{prizeCode(r.uid)}</code>
                <span className="pd-state">{p ? <>✓ Verildi<small>{p.byName}</small></> : outOfRange ? <>Sıra dışı<small>ilk {limit} kişi</small></> : "Bekliyor"}</span>
                <button className={p ? "link" : "cut-mini"} disabled={busy === r.uid} onClick={() => act(r)}>{p ? "Geri al" : "🎁 Ödülü ver"}</button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function Winners({ rows, settings }) {
  const [n, setN] = useState(settings.winnersCount || 10);
  const list = winners(rows, n);
  const medal = ["🥇", "🥈", "🥉"];
  return (
    <section className="winners">
      <div className="filters">
        <label>Gösterilecek kişi: <input type="number" min={1} max={100} value={n} onChange={(e) => setN(Math.max(1, Math.min(100, +e.target.value || 1)))} /></label>
        <button onClick={() => document.querySelector(".winners-board")?.requestFullscreen?.()}>Tam ekran</button>
      </div>
      <div className="winners-board">
        <p className="eyebrow">GG Lab · {settings.eventName}</p>
        <h2>KAZANANLAR<span className="accent">.</span></h2>
        {list.length === 0 ? <p className="empty">Henüz onaylı bingo yok. Fotoğrafları onayladıkça burada görünecek.</p> : (
          <ol>
            {list.map((r, i) => (
              <li key={r.uid} className={i < 3 ? `top top${i + 1}` : ""}>
                <span className="rank">{medal[i] || String(i + 1).padStart(2, "0")}</span>
                <span className="wname">{r.name}{(r.team || r.instagram) && <small>{[r.team, r.instagram && `@${r.instagram}`].filter(Boolean).join(" · ")}</small>}</span>
                <span className="wtime">{new Date(r.verifiedAt).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}

function Team({ staff }) {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState("reviewer");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const me = (auth.currentUser?.email || "").toLowerCase();

  const add = async (e) => {
    e.preventDefault(); setBusy(true); setMsg("");
    try {
      await setStaff(email, role, name);
      setMsg(`${email.trim().toLowerCase()} → ${ROLE_NAMES[role]} olarak eklendi.`);
      setEmail(""); setName("");
    } catch (x) { setMsg(x.friendly || `Eklenemedi: ${x.message}`); }
    setBusy(false);
  };
  const change = async (s, r) => { try { await setStaff(s.email, r, s.name); } catch (x) { setMsg(x.message); } };
  const remove = async (s) => {
    if (!(await askConfirm({ title: "Rol kaldırılsın mı?", text: `${s.name || s.email} artık fotoğrafları göremez ve onaylayamaz.`, ok: "Kaldır", danger: true }))) return;
    try { await removeStaff(s.email); } catch (x) { setMsg(x.message); }
  };

  return (
    <section>
      <div className="panel">
        <h3>Ekip üyesine rol ver</h3>
        <p className="muted small">Kişi siteye <b>Google ile giriş</b> yapmalı; aşağıya o Google hesabının e-postasını yazın.
          <b> Görevli</b>: fotoğrafları görür, onaylar / reddeder, skorları ve kazananları görür.
          <b> Yönetici</b>: ek olarak rol verir, görevleri ve ayarları değiştirir.</p>
        <form className="team-form" onSubmit={add}>
          <input type="email" required placeholder="ornek@gmail.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          <input maxLength={80} placeholder="Ad (isteğe bağlı)" value={name} onChange={(e) => setName(e.target.value)} />
          <select value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="reviewer">Görevli</option>
            <option value="admin">Yönetici</option>
          </select>
          <CutButton variant="light" disabled={busy}>Rol ver</CutButton>
        </form>
        {msg && <p className="toast inline">{msg}</p>}
      </div>

      <div className="table-wrap" style={{ marginTop: 14 }}>
        <table className="tbl">
          <thead><tr><th>Kişi</th><th>Rol</th><th>Ekleyen</th><th /></tr></thead>
          <tbody>
            {ADMIN_EMAILS.map((e) => (
              <tr key={e}><td>{e}</td><td><span className="tag st-role">Ana yönetici</span></td><td className="muted">.env / kurallar</td><td /></tr>
            ))}
            {staff.filter((s) => !ADMIN_EMAILS.includes(s.email)).sort((a, b) => a.email.localeCompare(b.email)).map((s) => (
              <tr key={s.email}>
                <td>{s.name && <b className="block">{s.name}</b>}<small className="muted">{s.email}</small></td>
                <td>
                  <select value={s.role} disabled={s.email === me} onChange={(e) => change(s, e.target.value)}>
                    <option value="reviewer">Görevli</option>
                    <option value="admin">Yönetici</option>
                  </select>
                </td>
                <td className="muted">{s.addedByName || "—"}<small className="block">{fmtTime(s.addedAt?.toMillis?.())}</small></td>
                <td>{s.email !== me && <button className="link bad" onClick={() => remove(s)}>Kaldır</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {staff.length === 0 && <p className="empty">Henüz rol verilmiş ekip üyesi yok.</p>}
    </section>
  );
}

function QrCard() {
  const [url, setUrl] = useState(() => location.origin);
  const [img, setImg] = useState("");
  useEffect(() => {
    let alive = true;
    QRCode.toDataURL(url || " ", { width: 640, margin: 2, errorCorrectionLevel: "M", color: { dark: "#10214d", light: "#ffffff" } })
      .then((d) => alive && setImg(d)).catch(() => setImg(""));
    return () => { alive = false; };
  }, [url]);
  const print = () => {
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.write(`<!doctype html><title>GGJ Bingo QR</title><body style="margin:0;display:grid;place-items:center;min-height:100vh;font-family:sans-serif;text-align:center">
      <div><h1 style="font-size:42px;margin:0 0 8px">Akdeniz GGJ BINGO</h1><p style="font-size:20px;margin:0 0 18px">Okut, adını yaz, görevleri yap, ödülü kap!</p>
      <img src="${img}" style="width:70vmin;max-width:520px"><p style="font-size:18px">${url.replace(/[<>&"]/g, "")}</p></div>
      <script>onload=()=>print()<\/script>`);
    w.document.close();
  };
  return (
    <div className="panel qr-card">
      <div>
        <h3>Giriş QR kodu</h3>
        <p className="muted small">Masalara / duvara asın. Okutan kişi adını yazıp kartını açar; giriş yapması gerekmez.</p>
        <label className="field"><span>QR'ın açacağı adres</span><input value={url} onChange={(e) => setUrl(e.target.value.trim())} /></label>
        <div className="row start">
          <CutButton variant="light" type="button" onClick={print} disabled={!img}>Yazdır</CutButton>
          {img && <a className="cut-btn cut-btn-ghost" href={img} download="ggj-bingo-qr.png"><span>PNG indir</span></a>}
        </div>
      </div>
      {img && <img className="qr" src={img} alt="Giriş QR kodu" />}
    </div>
  );
}

function Tasks({ squares }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [edit, setEdit] = useState(null);

  const loadDefaults = async () => {
    if (squares.length && !(await askConfirm({ title: "Varsayılan kart yüklensin mi?", text: "Aynı kimlikli görevlerin üzerine varsayılan 25 görev yazılır.", ok: "Yükle" }))) return;
    setBusy(true);
    const b = writeBatch(db);
    for (const t of DEFAULT_TASKS) {
      const { id, ...data } = t;
      b.set(doc(db, "squares", id), data);
    }
    await b.commit();
    setBusy(false); setMsg("Akdeniz GGJ kartının 25 görevi yüklendi.");
  };

  const save = async (e) => {
    e.preventDefault();
    const { id, index, ...data } = edit; // eslint-disable-line no-unused-vars
    const newId = id || `c${Date.now().toString(36)}`;
    await setDoc(doc(db, "squares", newId), { ...data, order: Number(data.order) || 0 });
    setEdit(null); setMsg("Kaydedildi.");
  };
  const remove = async (s) => {
    if (!(await askConfirm({ title: `“${s.title}” silinsin mi?`, text: "Bu göreve gönderilmiş kayıtlar sayılmaz hale gelir.", ok: "Sil", danger: true }))) return;
    await deleteDoc(doc(db, "squares", s.id));
  };

  return (
    <section>
      <div className="filters">
        <CutButton variant="light" onClick={loadDefaults} disabled={busy}>{squares.length ? "Varsayılan kartı yeniden yükle" : "Akdeniz GGJ kartını yükle (25 görev)"}</CutButton>
        <button onClick={() => setEdit({ icon: "🎯", title: "", text: "", story: false, kind: "none", order: squares.length })}>+ Görev ekle</button>
      </div>
      {msg && <p className="toast inline">{msg}</p>}
      <p className="muted small">{squares.length} görev. Bingo hatları için 25 görev (5×5) önerilir. Sıra numarası kartta soldan sağa, yukarıdan aşağı yerleşimi belirler.</p>
      <div className="task-list">
        {squares.map((s, i) => (
          <div key={s.id} className={`trow ${s.story ? "story" : ""}`}>
            <span className="num">{String(i + 1).padStart(2, "0")}</span>
            <span className="ico">{s.icon}</span>
            <span className="tbody"><b>{s.title}</b><small>{s.text}</small></span>
            <span className="tags">{s.story && <span className="tag st-story">SARI</span>}<span className="tag">{KIND_LABEL[kindOf(s)]}</span></span>
            <span className="tact">
              <button className="link" onClick={() => setEdit({ ...s })}>Düzenle</button>
              <button className="link bad" onClick={() => remove(s)}>Sil</button>
            </span>
          </div>
        ))}
      </div>
      {edit && (
        <Modal onClose={() => setEdit(null)}>
          <form onSubmit={save} className="form">
            <h2>{edit.id ? "Görevi düzenle" : "Yeni görev"}</h2>
            <div className="two">
              <label className="field narrowf"><span>Simge</span><input value={edit.icon} maxLength={4} onChange={(e) => setEdit({ ...edit, icon: e.target.value })} /></label>
              <label className="field"><span>Kısa ad (kartta görünür)</span><input required maxLength={28} value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} /></label>
            </div>
            <label className="field"><span>Görev metni</span><textarea required rows={3} maxLength={300} value={edit.text} onChange={(e) => setEdit({ ...edit, text: e.target.value })} /></label>
            <div className="two">
              <label className="field"><span>Kanıt türü</span>
                <select value={edit.kind} onChange={(e) => setEdit({ ...edit, kind: e.target.value })}>
                  {Object.entries(KIND_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                </select></label>
              <label className="field narrowf"><span>Sıra</span><input type="number" value={edit.order} onChange={(e) => setEdit({ ...edit, order: e.target.value })} /></label>
            </div>
            <label className="check"><input type="checkbox" checked={!!edit.story} onChange={(e) => setEdit({ ...edit, story: e.target.checked })} />
              <span>SARI görev: Instagram story paylaşımı şart</span></label>
            <div className="row">
              <CutButton type="button" variant="ghost" onClick={() => setEdit(null)}>Vazgeç</CutButton>
              <CutButton variant="light">Kaydet</CutButton>
            </div>
          </form>
        </Modal>
      )}
    </section>
  );
}

const toLocal = (ms) => (ms ? new Date(ms - new Date(ms).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "");
const fromLocal = (v) => (v ? new Date(v).getTime() : 0);

// Ekip listesi: satir satir, bosluklari temizle, tekrarlari (buyuk/kucuk harf duyarsiz) at, en fazla 60
function parseTeams(text) {
  const seen = new Set(); const out = [];
  for (const raw of String(text || "").split(/\r?\n/)) {
    const t = raw.replace(/\s+/g, " ").trim().slice(0, 60);
    const k = t.toLocaleLowerCase("tr");
    if (t && !seen.has(k)) { seen.add(k); out.push(t); }
  }
  return out.slice(0, 60);
}

function Settings({ settings }) {
  const [f, setF] = useState(() => ({ ...DEFAULT_SETTINGS, ...settings }));
  const [msg, setMsg] = useState("");
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });

  const save = async (e) => {
    e.preventDefault(); setMsg("");
    try {
      await setDoc(doc(db, "config", "settings"), {
        eventName: f.eventName.slice(0, 60), eventInfo: (f.eventInfo || "").slice(0, 120), igTag: (f.igTag || "").slice(0, 40),
        gameOpen: !!f.gameOpen, openAt: Math.round(Number(f.openAt) || 0), closeAt: Math.round(Number(f.closeAt) || 0),
        columns: !!f.columns, winnersCount: Math.max(1, Math.min(100, Math.round(Number(f.winnersCount) || 10))),
        prizeCount: Math.max(0, Math.min(500, Math.round(Number(f.prizeCount) || 0))),
        teamMax: Math.max(1, Math.min(20, Math.round(Number(f.teamMax) || 5))),
        teams: parseTeams(f.teamsText ?? (f.teams || []).join("\n")),
      });
      setMsg("Ayarlar kaydedildi.");
    } catch (x) { setMsg(`Kaydedilemedi: ${x.message}`); }
  };

  return (
    <>
    <AnnounceBox />
    <section className="panel form" style={{ marginTop: 14 }}>
      <h3>🎬 Video yükleme sınırı</h3>
      <p className="muted small">{VIDEO_UPLOAD
        ? <>Açık: oyuncular en fazla <b>{fmtDuration(VIDEO_MAX_SEC)}</b> ve <b>{VIDEO_MAX_MB} MB</b> video yükleyebilir. Bu sınır video yükleme alanında oyunculara da gösterilir.</>
        : <>Kapalı: video dosyası yüklenmez; video görevlerinde oyuncu bağlantı (Drive, YouTube, Instagram) ekler ya da görevli yerinde kontrol eder.</>}
        {" "}Sınırı değiştirmek için <code>src/firebase.js</code> (VIDEO_MAX_SEC, VIDEO_MAX_MB) ve <code>VITE_VIDEO_UPLOAD</code> ayarına bakın.</p>
    </section>
    <QrCard />
    <form className="panel form" onSubmit={save} style={{ marginTop: 14 }}>
      <label className="check big"><input type="checkbox" checked={f.gameOpen} onChange={set("gameOpen")} /><span>Oyun açık (kapalıyken kimse görev yükleyemez)</span></label>
      <label className="field"><span>Etkinlik adı</span><input maxLength={60} value={f.eventName} onChange={set("eventName")} /></label>
      <label className="field"><span>Alt bilgi</span><input maxLength={120} value={f.eventInfo} onChange={set("eventInfo")} /></label>
      <label className="field"><span>Story etiketi</span><input maxLength={40} value={f.igTag} onChange={set("igTag")} /></label>
      <div className="two">
        <label className="field"><span>Başlangıç (isteğe bağlı)</span><input type="datetime-local" value={toLocal(f.openAt)} onChange={(e) => setF({ ...f, openAt: fromLocal(e.target.value) })} /></label>
        <label className="field"><span>Bitiş (isteğe bağlı)</span><input type="datetime-local" value={toLocal(f.closeAt)} onChange={(e) => setF({ ...f, closeAt: fromLocal(e.target.value) })} /></label>
      </div>
      <label className="check"><input type="checkbox" checked={f.columns} onChange={set("columns")} /><span>Dikey sütunlar da bingo sayılsın (varsayılan: açık. Varsayılan görev dizilimi her satır, sütun ve çaprazda 5 kategorinin her biri ve en az 2 story olacak şekilde ayarlı; kapatılırsa yalnızca yatay ve çapraz sayılır)</span></label>
      <div className="two">
        <label className="field"><span>Kazananlar ekranında kişi</span><input type="number" min={1} max={100} value={f.winnersCount} onChange={set("winnersCount")} /></label>
        <label className="field"><span>Ödül sayısı (0 = her bingo yapana)</span><input type="number" min={0} max={500} value={f.prizeCount} onChange={set("prizeCount")} /></label>
      </div>
      <label className="field"><span>Ekipler (her satıra bir ekip; boş bırakılırsa oyuncu ekip adını kendisi yazar)</span>
        <textarea rows={6} placeholder={"Pixel Pirates\nBug Hunters\n…"} value={f.teamsText ?? (f.teams || []).join("\n")} onChange={(e) => setF({ ...f, teamsText: e.target.value })} />
      </label>
      <label className="field narrowf"><span>Ekip başına en fazla kişi</span><input type="number" min={1} max={20} value={f.teamMax} onChange={set("teamMax")} /></label>
      {msg && <p className="toast inline">{msg}</p>}
      <div className="row"><CutButton variant="light">Kaydet</CutButton></div>
    </form>
    </>
  );
}

// Duyuru: yazilan metin oyuncularin acik olan tum cihazlarinda pencere olarak cikar
function AnnounceBox() {
  const [cur, setCur] = useState(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  useEffect(() => onSnapshot(doc(db, "config", "announce"), (d) => setCur(d.exists() ? d.data({ serverTimestamps: "estimate" }) : null), () => {}), []);
  const send = async () => {
    if (!(await askConfirm({ title: "Duyuru gönderilsin mi?", text: "Açık olan tüm telefon ve bilgisayarlarda hemen pencere olarak çıkar.", ok: "Herkese gönder" }))) return;
    setBusy(true); setMsg("");
    try { await postAnnouncement(text); setText(""); setMsg("Duyuru gönderildi."); } catch (e) { setMsg(e.message); }
    setBusy(false);
  };
  const clear = async () => { setBusy(true); try { await clearAnnouncement(); setMsg("Duyuru kaldırıldı."); } catch (e) { setMsg(e.message); } setBusy(false); };
  return (
    <section className="panel form" style={{ marginTop: 14 }}>
      <h3>📢 Duyuru</h3>
      <p className="muted small">Yazdığın mesaj, siteyi açık tutan tüm oyuncularda pop-up olarak çıkar (kapatana kadar bir kez). Sonradan girenler de görür.</p>
      {cur?.active && cur.text && <p className="announce-live"><b>Şu an yayında:</b> “{cur.text}”</p>}
      <label className="field"><span>Mesaj ({text.length}/300)</span>
        <textarea rows={3} maxLength={300} value={text} onChange={(e) => setText(e.target.value)} placeholder="Örn. Sürpriz ödül masası 17.00'de açılacak." /></label>
      {msg && <p className="toast inline">{msg}</p>}
      <div className="row">
        {cur?.active && <CutButton type="button" variant="ghost" onClick={clear} disabled={busy}>Yayındaki duyuruyu kaldır</CutButton>}
        <CutButton type="button" variant="light" onClick={send} disabled={busy || !text.trim()}>Herkese gönder</CutButton>
      </div>
    </section>
  );
}

// Ortak yonetim sifresini degistir. Yeni sifreyi tum ekibe iletmek gerekir.
// Etkinlik sonrasi: tum fotograf ve videolari sil (KVKK, depolama maliyeti)
function PurgeMedia({ claims }) {
  const [txt, setTxt] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const withMedia = claims.filter((c) => c.media && c.media !== "none" && c.media !== "link" || c.videoPath);
  const videos = withMedia.filter((c) => c.videoPath).length;
  const run = async () => {
    if (!(await askConfirm({ title: "Tüm dosyalar silinsin mi?", text: `${withMedia.length} gönderinin fotoğraf/videosu kalıcı olarak silinir. Görev durumları, kule ve kazananlar listesi kalır. Bu işlem geri alınamaz.`, ok: "Kalıcı olarak sil", danger: true }))) return;
    setBusy(true); setMsg("");
    try {
      const r = await purgeMedia(claims, (d, t) => setMsg(`Siliniyor… ${d}/${t}`));
      setMsg(`Bitti: ${r.done} gönderinin dosyaları silindi.${r.failed ? ` ${r.failed} video silinemedi, tekrar deneyin.` : ""}`);
      setTxt("");
    } catch (e) { setMsg(`Hata: ${e.message}`); }
    setBusy(false);
  };
  return (
    <section className="panel form danger-zone" style={{ marginTop: 14 }}>
      <h3>🧹 Etkinlik sonrası temizlik</h3>
      <p className="muted small">Aydınlatma metninde söz verildiği gibi, etkinlik bittikten sonra en geç 60 gün içinde fotoğraf ve videoları silin.
        Görev durumları, kule, kazananlar ve CSV kalır; yalnızca dosyalar gider. Önce gerekirse Kazananlar sekmesinden CSV alın.</p>
      <p><b>{withMedia.length}</b> gönderide dosya var ({videos} video).</p>
      <label className="field narrowf"><span>Onaylamak için <b>SİL</b> yazın</span><input value={txt} onChange={(e) => setTxt(e.target.value)} /></label>
      {msg && <p className="toast inline">{msg}</p>}
      <div className="row"><CutButton variant="danger" type="button" onClick={run} disabled={busy || txt.trim().toLocaleUpperCase("tr") !== "SİL" || !withMedia.length}>Tüm fotoğraf ve videoları sil</CutButton></div>
    </section>
  );
}

function PanelPassword() {
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const save = async (e) => {
    e.preventDefault(); setMsg("");
    if (next !== again) { setMsg("Yeni şifreler aynı değil."); return; }
    setBusy(true);
    try { await changePanelPassword(cur, next); setCur(""); setNext(""); setAgain(""); setMsg("Şifre değişti ✓ Yeni şifreyi ekibe ilet; diğer cihazlar en geç 1 saat içinde yeniden giriş ister."); }
    catch (x) { setMsg(x.friendly || x.message); }
    setBusy(false);
  };
  return (
    <form className="panel form" onSubmit={save} style={{ marginTop: 14 }}>
      <h3>Yönetim şifresini değiştir</h3>
      <p className="muted small">Bütün organizasyon ekibi aynı kullanıcı adı ve şifreyle girer. Şifre sızarsa ya da ekipten biri ayrılırsa buradan değiştir.</p>
      <label className="field"><span>Mevcut şifre</span><input type="password" required autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} /></label>
      <div className="two">
        <label className="field"><span>Yeni şifre (en az 8)</span><input type="password" required minLength={8} autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} /></label>
        <label className="field"><span>Yeni şifre (tekrar)</span><input type="password" required minLength={8} autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} /></label>
      </div>
      {msg && <p className={msg.includes("✓") ? "ok-note" : "error"}>{msg}</p>}
      <CutButton variant="light" disabled={busy}>{busy ? "Değiştiriliyor…" : "Şifreyi değiştir"}</CutButton>
    </form>
  );
}

// Oyuncunun henuz gondermedigi gorev: durum + (kanitsiz gorevde) yerinde onay
function NotSubmitted({ user, square, onClose }) {
  const kind = kindOf(square);
  const [storySeen, setStorySeen] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const mark = async () => {
    setBusy(true); setErr("");
    try { await staffMarkDone(user.uid, square, { storySeen, note: note.trim() }); onClose(); }
    catch (e) { setErr(e.message); setBusy(false); }
  };
  return (
    <Modal onClose={onClose}>
      <p className="eyebrow">Görev {String(square.index + 1).padStart(2, "0")} · {KIND_LABEL[kind]}
        {square.story && <span className="tag st-story">SARI</span>}</p>
      <h2 className="task-title">{square.icon} {square.title}</h2>
      <p className="task-text">{square.text}</p>
      <dl className="meta">
        <dt>Oyuncu</dt><dd>{user?.name || "?"}{user?.nick && ` “${user.nick}”`} <small className="muted">{user?.team}</small></dd>
        <dt>Durum</dt><dd>Henüz gönderilmedi</dd>
      </dl>
      {kind === "none" ? (
        <div className="mark-box">
          <p className="small">Bu görev fotoğraf/video istemiyor. Oyuncunun görevi yaptığını <b>yerinde gördüysen</b> buradan onaylayabilirsin.</p>
          {square.story && <label className="check"><input type="checkbox" checked={storySeen} onChange={(e) => setStorySeen(e.target.checked)} />
            <span>@akdenizgamejam etiketli story'yi de gördüm</span></label>}
          <label className="field"><span>Not (isteğe bağlı)</span><input maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} /></label>
          {err && <p className="error">{err}</p>}
          <CutButton variant="ok" onClick={mark} disabled={busy || (square.story && !storySeen)}>✓ Yerinde gördüm, onayla</CutButton>
        </div>
      ) : (
        <p className="no-proof">Bu görev {kind === "video" ? "video" : kind === "shot" ? "ekran görüntüsü" : "fotoğraf"} istiyor.
          Oyuncu “Yaptım” deyip yükleyince <b>İnceleme</b> sekmesine düşer, onayı oradan (ya da bu karttan) verirsin.</p>
      )}
    </Modal>
  );
}
