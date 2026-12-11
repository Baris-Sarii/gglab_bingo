import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { loadThumb, loadProof, videoUrlOf } from "../game";
import { bytesToUrl } from "../image";

export function Logo({ big }) {
  return (
    <div className={`brand ${big ? "big" : ""}`}>
      <img src="/img/logo-yazisiz.png" alt="GG Lab" width={big ? 72 : 40} height={big ? 72 : 40} />
      <img className="ggj" src="/img/gamejam-logo.svg" alt="Akdeniz Game Jam" height={big ? 56 : 32} />
    </div>
  );
}

// Sitedeki kesik koseli HUD butonu
export function CutButton({ variant = "light", className = "", children, ...rest }) {
  return (
    <button className={`cut-btn cut-btn-${variant} ${className}`} {...rest}>
      <span>{children}</span>
    </button>
  );
}

// Pencere: body'ye tasinir (form icinden acilsa bile formu gondermez); ic ice acilirsa Esc yalnizca en ustekini kapatir
// 30 -> "30 saniye", 90 -> "1 dk 30 sn", 120 -> "2 dakika"
export const fmtDuration = (sec) => (sec >= 60 ? (sec % 60 ? `${Math.floor(sec / 60)} dk ${sec % 60} sn` : `${sec / 60} dakika`) : `${sec} saniye`);

export function Modal({ onClose, children, wide }) {
  const ref = useRef(null);
  useEffect(() => {
    const k = (e) => {
      if (e.key !== "Escape") return;
      const all = document.querySelectorAll(".modal");
      if (all[all.length - 1] === ref.current) onClose();
    };
    addEventListener("keydown", k);
    document.body.classList.add("noscroll");
    return () => {
      removeEventListener("keydown", k);
      if (document.querySelectorAll(".modal").length <= 1) document.body.classList.remove("noscroll");
    };
  }, [onClose]);
  return createPortal(
    <div ref={ref} className="modal" onClick={(e) => { e.stopPropagation(); onClose(); }} role="dialog" aria-modal="true">
      <div className={`sheet ${wide ? "wide" : ""}`} onClick={(e) => e.stopPropagation()}>
        <button type="button" className="x" onClick={onClose} aria-label="Kapat">×</button>
        {children}
      </div>
    </div>,
    document.body,
  );
}

export const STATUS = {
  pending: { label: "Onay bekliyor", short: "Bekliyor", icon: "⏳" },
  approved: { label: "Onaylandı", short: "Onaylı", icon: "✓" },
  rejected: { label: "Reddedildi", short: "Red", icon: "✕" },
};

export function StatusTag({ status }) {
  const s = STATUS[status] || STATUS.pending;
  return <span className={`tag st-${status}`}>{s.icon} {s.label}</span>;
}

// Bellek ici onbellek: ayni kucuk resim tekrar tekrar indirilmesin
const cache = new Map();
function useImage(kind, uid, sq, stamp) {
  const key = `${kind}/${uid}/${sq}/${stamp ?? ""}`;
  const [url, setUrl] = useState(() => cache.get(key) || null);
  useEffect(() => {
    if (!uid || !sq) return undefined;
    if (cache.has(key)) { setUrl(cache.get(key)); return undefined; }
    let alive = true;
    setUrl(null);
    (kind === "thumb" ? loadThumb : loadProof)(uid, sq).then((d) => {
      if (!d) return;
      const u = bytesToUrl(d.img, d.type);
      cache.set(key, u);
      if (alive) setUrl(u);
    }).catch(() => {});
    return () => { alive = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return url;
}

export function Thumb({ uid, sq, stamp, className = "", alt = "" }) {
  const url = useImage("thumb", uid, sq, stamp);
  return url ? <img className={className} src={url} alt={alt} /> : <span className={`${className} ph`} />;
}

export function Proof({ uid, sq, stamp }) {
  const url = useImage("proof", uid, sq, stamp);
  if (!url) return <div className="proof ph"><span className="loader">FOTOĞRAF YÜKLENİYOR</span></div>;
  return <a href={url} target="_blank" rel="noreferrer" className="proof"><img src={url} alt="Kanıt fotoğrafı" /></a>;
}

export const msOf = (c) => c?.createdAt?.toMillis?.() ?? null;
export const fmtTime = (ms) => (ms ? new Date(ms).toLocaleString("tr-TR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");

function VideoProof({ path }) {
  const [url, setUrl] = useState(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    let alive = true;
    videoUrlOf(path).then((u) => alive && setUrl(u)).catch(() => alive && setErr(true));
    return () => { alive = false; };
  }, [path]);
  if (err) return <div className="proof ph"><span className="muted">Video açılamadı.</span></div>;
  if (!url) return <div className="proof ph"><span className="loader">VİDEO YÜKLENİYOR</span></div>;
  return <div className="proof"><video src={url} controls playsInline preload="metadata" /></div>;
}

// Gorevin kaniti: fotograf, video, baglanti ya da (kanit istemeyen gorevde) yerinde kontrol notu
export function Evidence({ uid, sq, claim }) {
  const media = claim.media || "photo"; // eski kayitlar fotografli
  return (
    <>
      {media === "photo" && <Proof uid={uid} sq={sq} stamp={msOf(claim)} />}
      {media === "video" && claim.videoPath && <VideoProof path={claim.videoPath} />}
      {media === "none" && (
        <div className="no-proof">👀 Bu görev için dosya yüklenmedi. Görevli, görevin yapıldığını <b>yerinde</b> kontrol edip onaylar.</div>
      )}
      {claim.videoUrl && <p><a className="ext" href={claim.videoUrl} target="_blank" rel="noreferrer">▶ Video bağlantısı</a></p>}
    </>
  );
}

// Sitenin kendi onay penceresi. Tarayicinin confirm() penceresi Instagram/WhatsApp ici tarayicilarda ve
// bazi gomulu tarayicilarda engellenir (otomatik "Iptal" doner); bu yuzden kullanilmaz.
// Kullanim: if (!(await askConfirm({ text: "Emin misin?" }))) return;
let pushConfirm = null;
export function askConfirm({ title = "Emin misin?", text = "", ok = "Evet", cancel = "Vazgeç", danger = false }) {
  if (!pushConfirm) return Promise.resolve(false);
  return new Promise((resolve) => pushConfirm({ title, text, ok, cancel, danger, resolve }));
}

export function ConfirmHost() {
  const [q, setQ] = useState(null);
  useEffect(() => { pushConfirm = setQ; return () => { pushConfirm = null; }; }, []);
  if (!q) return null;
  const done = (v) => { q.resolve(v); setQ(null); };
  return (
    <div className="modal confirm-modal" onClick={() => done(false)} role="alertdialog" aria-modal="true">
      <div className="sheet confirm" onClick={(e) => e.stopPropagation()}>
        <h2 className="task-title">{q.title}</h2>
        {q.text && <p>{q.text}</p>}
        <div className="row">
          <CutButton variant="ghost" onClick={() => done(false)}>{q.cancel}</CutButton>
          <CutButton variant={q.danger ? "danger" : "light"} onClick={() => done(true)} autoFocus>{q.ok}</CutButton>
        </div>
      </div>
    </div>
  );
}

// QR gorseli (lacivert-beyaz). url degisince yeniden uretilir.
export function useQr(url, width = 640) {
  const [img, setImg] = useState("");
  useEffect(() => {
    let alive = true;
    import("qrcode").then(({ default: QRCode }) => QRCode.toDataURL(url || " ", {
      width, margin: 2, errorCorrectionLevel: "M", color: { dark: "#10214d", light: "#ffffff" },
    })).then((d) => alive && setImg(d)).catch(() => alive && setImg(""));
    return () => { alive = false; };
  }, [url, width]);
  return img;
}

// Sitenin adresi: QR bunu acar, bilgisayardan girenler bunu yazar
export const joinUrl = () => location.origin;
export const joinHost = () => location.host.replace(/^www\./, "");

// Giris sayfasi: telefonla okut + bilgisayardan kisa link
export function JoinCard({ eventName }) {
  const img = useQr(joinUrl(), 480);
  const [big, setBig] = useState(false);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!big) return undefined;
    const k = (e) => e.key === "Escape" && setBig(false);
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  }, [big]);
  const copy = async () => {
    try { await navigator.clipboard.writeText(joinUrl()); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* izin yok */ }
  };
  const bigView = big && (
    <div className="qr-big" onClick={() => setBig(false)} role="dialog" aria-modal="true" aria-label="Katılım QR kodu">
      <div onClick={(e) => e.stopPropagation()}>
        <p className="eyebrow">{eventName}</p>
        <h2>Okut, adını yaz, oyna!</h2>
        {img && <img src={img} alt="Katılım QR kodu" />}
        <p className="qr-host">{joinHost()}</p>
        <CutButton variant="ghost" onClick={() => setBig(false)}>Kapat</CutButton>
      </div>
    </div>
  );
  return (
    <>
      <aside className="join-card panel">
        <p className="eyebrow">Arkadaşların da katılsın</p>
        {img ? <img className="qr" src={img} alt="Katılım QR kodu" /> : <div className="qr ph" />}
        <p className="small"><b>📱 Telefonla:</b> kamerayla okut.</p>
        <p className="small"><b>💻 Bilgisayardan:</b> tarayıcıya yaz</p>
        <button className="join-host" onClick={copy} title="Linki kopyala">{joinHost()}<span>{copied ? "kopyalandı ✓" : "kopyala"}</span></button>
        <button className="link" onClick={() => setBig(true)}>⛶ Büyük ekranda göster</button>
      </aside>
      <button className="join-mobile link" onClick={() => setBig(true)}>📲 Arkadaşına QR'ı göster</button>
      {bigView}
    </>
  );
}

// Kazanma kosulu: tanitimda ve kartta ayni cumle
export function WinCondition({ columns = false, compact = false }) {
  return (
    <div className={`win-cond ${compact ? "compact" : ""}`} role="note">
      <span className="wc-icon" aria-hidden="true">🏆</span>
      <p>
        {columns ? <>
          <b>5'li bir hattı yatay, dikey ya da çapraz tamamla, sürpriz ödülü kazan!</b>
          <small>Her yön geçerli: soldan sağa, sağdan sola, yukarıdan aşağı, aşağıdan yukarı ya da çapraz (5 satır, 5 sütun, 2 çapraz; toplam 12 hat).{" "}
            {!compact && <>Kart, <strong>her hatta 5 kategorinin (Kodsal, Ekipsel, Icebreaker, Video Challenge, Sosyal Medya) her birinden</strong> tam bir görev ve en az <strong>2 SARI Instagram story görevi</strong> olacak şekilde dizildi. </>}
            Hattaki 5 görevin hepsi onaylanınca bingo olur.</small>
        </> : <>
          <b>Soldan sağa 5'li bir hattı düz veya çapraz olarak tamamla, sürpriz ödülü kazan!</b>
          <small>Dikey sütunlar sayılmaz. Hattaki 5 görevin hepsi onaylanınca bingo olur.</small>
        </>}
      </p>
    </div>
  );
}

// Ekip alani: yonetim ekip listesi girdiyse listeden secilir (dolu ekipler kapali), yoksa serbest yazilir.
// counts: { "ekip adi (kucuk harf)": kisi } — yalnizca giris yapilmisken bilinir.
export function TeamField({ settings, value, onChange, counts = null, current = "", required = false, bad = false }) {
  const teams = settings?.teams || [];
  const max = settings?.teamMax || 5;
  if (!teams.length) {
    return (
      <label className={`field ${bad ? "bad" : ""}`}><span>Ekibin / takım adın {required ? <b className="req">*</b> : <em>(isteğe bağlı)</em>}</span>
        <input required={required} maxLength={60} placeholder="Örn. Pixel Pirates" value={value} onChange={(e) => onChange(e.target.value)} /></label>
    );
  }
  const key = (t) => String(t || "").toLocaleLowerCase("tr");
  return (
    <label className={`field ${bad ? "bad" : ""}`}><span>Ekibin {required && <b className="req">*</b>} <em>(en fazla {max} kişi)</em></span>
      <select required={required} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{required ? "— Ekibini seç —" : "— Ekibim yok / sonra seçerim —"}</option>
        {teams.map((t) => {
          const n = counts ? (counts[key(t)] || 0) - (key(t) === key(current) ? 1 : 0) : null;
          const full = n != null && n >= max;
          return <option key={t} value={t} disabled={full}>{t}{n != null ? ` (${n}/${max}${full ? " · dolu" : ""})` : ""}</option>;
        })}
      </select>
    </label>
  );
}

// Oyuncu kimligi: ad, soyad, takma ad ve ekip (hepsi zorunlu). value: {firstName,lastName,nick,team}
// showErr: bos alanlar kirmizi isaretlenir (oyuncu gondermeye calisinca)
export function PersonFields({ value, onChange, settings, counts = null, current = "", showErr = false }) {
  const set = (k) => (e) => onChange({ ...value, [k]: typeof e === "string" ? e : e.target.value });
  const bad = (k, min = 1) => showErr && String(value[k] || "").trim().length < min;
  return (
    <div className="person">
      <div className="two">
        <label className={`field ${bad("firstName") ? "bad" : ""}`}><span>Adın <b className="req">*</b></span>
          <input required maxLength={40} autoComplete="given-name" placeholder="Örn. Ayşe" value={value.firstName} onChange={set("firstName")} /></label>
        <label className={`field ${bad("lastName") ? "bad" : ""}`}><span>Soyadın <b className="req">*</b></span>
          <input required maxLength={40} autoComplete="family-name" placeholder="Örn. Yılmaz" value={value.lastName} onChange={set("lastName")} /></label>
      </div>
      <div className="two">
        <label className={`field ${bad("nick", 2) ? "bad" : ""}`}><span>Takma adın <b className="req">*</b> <em>(kulede herkes bunu görür)</em></span>
          <input required minLength={2} maxLength={24} autoComplete="nickname" placeholder="Örn. PixelAyşe" value={value.nick} onChange={set("nick")} /></label>
        <TeamField settings={settings} value={value.team} onChange={set("team")} counts={counts} current={current} required bad={bad("team")} />
      </div>
      <small className="muted">Ad ve soyadını yalnızca görevliler görür (ödül teslimi için).</small>
    </div>
  );
}
// Eksik alanlarin okunur listesi (gonder dugmesinin altinda gosterilir)
export function MissingNote({ items, verb = "Göndermek" }) {
  if (!items?.length) return null;
  return <p className="missing-note">{verb} için eksik: <b>{items.join(", ")}</b></p>;
}

// KVKK aydinlatma metni (kisa, etkinlige ozel). Metni organizasyon kendi hukuki metniyle degistirebilir.
export function PrivacyText({ settings }) {
  return (
    <div className="privacy">
      <p><b>{settings?.eventName || "Etkinlik"}</b> bingo oyunu için GG Lab (Akdeniz Üniversitesi oyun ve oyunlaştırma topluluğu) aşağıdaki verileri işler:</p>
      <ul>
        <li><b>Ne:</b> yazdığın ad, ekip, seçtiğin avatar; görevler için yüklediğin fotoğraf ve videolar, görev notların; giriş yaptığın Google hesabının adı, e-posta adresi ve profil fotoğrafı.</li>
        <li><b>Neden:</b> oyunu yürütmek, görevleri kontrol edip onaylamak, Bingo Kulesi'ni ve kazananları göstermek, ödülleri teslim etmek.</li>
        <li><b>Kim görür:</b> adın, ekibin, avatarın ve bingo sayın kuledeki tüm katılımcılara görünür. Fotoğraf ve videolarını yalnızca sen ve organizasyon ekibi görür; izin almadan paylaşılmaz.</li>
        <li><b>Nerede:</b> Google Firebase (bulut) üzerinde saklanır.</li>
        <li><b>Ne kadar:</b> fotoğraf ve videolar etkinlik bittikten sonra en geç 60 gün içinde silinir. Ad ve sonuç listesi etkinlik kaydı olarak tutulabilir.</li>
        <li><b>Hakların:</b> KVKK 11. madde kapsamında verilerine erişme, düzeltilmesini ya da silinmesini isteme hakkın var. Görevlilere ya da GG Lab'e (gglabakdeniz.com) ulaşman yeterli.</li>
      </ul>
      <p className="muted small">Fotoğraflarda başka kişiler varsa onların da iznini alarak çek.</p>
    </div>
  );
}

export function ConsentCheck({ settings, checked, onChange }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <label className="check consent">
        <input type="checkbox" required checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span><button type="button" className="link inline" onClick={() => setOpen(true)}>Aydınlatma metnini</button> okudum; adımın ve avatarımın kulede görünmesini, yüklediğim fotoğraf/videoların organizasyon ekibince incelenmesini kabul ediyorum.</span>
      </label>
      {open && (
        <Modal onClose={() => setOpen(false)}>
          <p className="eyebrow">KVKK</p>
          <h2 className="task-title">Aydınlatma metni</h2>
          <PrivacyText settings={settings} />
          <CutButton variant="light" type="button" onClick={() => { onChange(true); setOpen(false); }}>Okudum, kabul ediyorum <i>→</i></CutButton>
        </Modal>
      )}
    </>
  );
}
