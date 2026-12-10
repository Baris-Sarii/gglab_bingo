import { lazy, Suspense, useEffect, useState } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { auth, configured, isPanelUser } from "./firebase";
import { ensureUser, getRole, quickStart, cleanName, googleLogin, finishRedirect, adminLogin, panelName, takeTeamNotice } from "./game";
import { useSettings } from "./settings";
import Board from "./components/Board";
// Yonetim paneli ayri parcada: oyuncular indirmez
const Admin = lazy(() => import("./components/Admin"));
import { Logo, CutButton, Modal, ConfirmHost, askConfirm, JoinCard, TeamField, ConsentCheck } from "./components/ui";
import Intro, { introSeen } from "./components/Intro";
import Tower, { useTower } from "./components/Tower";
import Celebration, { CelebrateToggle } from "./components/Celebration";
import { usePrizes } from "./prizes";

export const ROLE_LABEL = { owner: "Ana yönetici", admin: "Yönetici", reviewer: "Görevli" };


function Setup() {
  return (
    <div className="screen center">
      <div className="panel narrow">
        <Logo />
        <h2>Kurulum gerekli</h2>
        <p className="muted">Firebase ayarları bulunamadı. <code>.env.example</code> dosyasını <code>.env</code> olarak kopyalayıp
          Firebase web uygulaması bilgilerini doldurun, sonra <code>npm run dev</code> ile yeniden başlatın. Ayrıntılar README'de.</p>
      </div>
    </div>
  );
}

export const authError = (e) => {
  const quiet = ["auth/cancelled-popup-request", "auth/popup-closed-by-user", "auth/user-cancelled"];
  if (quiet.includes(e.code)) return "";
  if (e.code === "auth/popup-blocked") return "Tarayıcı Google penceresini engelledi. Açılır pencerelere izin ver ya da sayfayı Chrome/Safari'de aç.";
  if (e.code === "auth/network-request-failed") return "Bağlantı hatası. İnternetini kontrol edip tekrar dene.";
  if (e.code === "auth/operation-not-allowed" || e.code === "auth/admin-restricted-operation") return "Bu giriş yöntemi kapalı. (Yöneticiler: Firebase'de Anonymous ve Google girişini açın.)";
  if (e.code === "auth/unauthorized-domain") return "Bu alan adı Firebase'de yetkili değil. (Authentication → Settings → Authorized domains)";
  return `Giriş yapılamadı (${e.code || e.message}).`;
};

// Instagram/WhatsApp gibi uygulama ici tarayicilar Google penceresini acamaz
const IN_APP = typeof navigator !== "undefined" && /FBAN|FBAV|Instagram|Line\/|Twitter|LinkedInApp|Snapchat|TikTok|WhatsApp|; wv\)/i.test(navigator.userAgent);
const inAppNote = "Instagram/WhatsApp içinden açtıysan Google girişi çalışmayabilir: sağ üstteki menüden “Tarayıcıda aç”ı seç.";

// Ad + ekip formu: QR'dan gelen oyuncu sifresiz baslar
function StartForm({ onStart, busy, cta = "Kartımı aç", settings }) {
  const [name, setName] = useState("");
  const [team, setTeam] = useState("");
  const [ok, setOk] = useState(false);
  return (
    <form className="start-form" onSubmit={(e) => { e.preventDefault(); if (ok) onStart(name, team); }}>
      <label className="field">
        <span>Adın soyadın</span>
        <input required minLength={2} maxLength={80} autoComplete="name" placeholder="Örn. Ayşe Yılmaz" value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <TeamField settings={settings} value={team} onChange={setTeam} />
      <ConsentCheck settings={settings} checked={ok} onChange={setOk} />
      <CutButton variant="light" disabled={busy || !ok || cleanName(name).length < 2}>
        {busy ? "Açılıyor…" : cta} <i>→</i>
      </CutButton>
    </form>
  );
}

function Login({ settings, onAdmin, busy, setBusy, error, setError }) {
  // Ilk ziyarette tanitim (kurallar + avatar) kendiliginden acilir
  const [intro, setIntro] = useState(() => !introSeen());
  const start = async (name, team, avatar = null) => {
    if (busy) return;
    setBusy(true); setError("");
    try { await quickStart(name, team, avatar); } catch (e) { setError(authError(e)); setBusy(false); }
  };
  const google = async () => {
    if (busy) return;
    setBusy(true); setError("");
    try { await googleLogin(); } catch (e) { setError(authError(e)); }
    setBusy(false);
  };

  return (
    <div className="screen login">
      <div className="login-wrap">
      <div className="login-hero">
        <div className="login-top">
          <button className="admin-entry" onClick={onAdmin} disabled={busy}>🔒 Yönetim</button>
          <div className="hud-chip"><span>SKOR</span><b>0000</b></div>
        </div>
        <Logo big />
        <p className="eyebrow">GG Lab · Global Game Jam</p>
        <h1>{settings.eventName}<span className="accent">.</span></h1>
        {settings.eventInfo && <p className="lead">{settings.eventInfo}</p>}
        <div className="divider" aria-hidden="true">=====</div>
        <button className="howto" onClick={() => setIntro(true)}>▶ Nasıl oynanır? <small>kurallar + avatarını oluştur</small></button>

        <ol className="steps">
          <li><b>01</b><span>Adını yaz, 25 görevlik kartın açılsın. Şifre yok, kartın bu telefonda saklanır.</span></li>
          <li><b>02</b><span>Görevi yap ve “Yaptım” de. Görev <strong>fotoğraf ya da video</strong> istiyorsa onu da ilgili kutuya yükle.</span></li>
          <li><b>03</b><span>Görevliler kontrol edip onaylar. Soldan sağa 5'li bir hattı <strong>düz veya çapraz</strong> onaylat, ödülü kap!</span></li>
        </ol>
        <p className="story-note"><i className="dot-story" /> <b>SARI</b> görevlerde Instagram'da <b>{settings.igTag}</b> etiketleyerek story paylaşma şartı vardır.</p>

        <StartForm onStart={start} busy={busy} settings={settings} />
        {error && <p className="error">{error}</p>}

        <div className="alt-login">
          <span>Kartını daha önce Google hesabına bağladıysan (ör. telefon değiştirdiysen):</span>
          <button className="link" onClick={google} disabled={busy}>Google ile kartıma dön →</button>
          {IN_APP && <small>{inAppNote}</small>}
        </div>
      </div>
      <JoinCard eventName={settings.eventName} />
      {intro && <Intro settings={settings} busy={busy} error={error} onStart={start} onClose={() => setIntro(false)} />}
      </div>
      <footer className="site-foot">
        <a href="https://gglabakdeniz.com" target="_blank" rel="noreferrer">gglabakdeniz.com</a>
        <span>Akdeniz Üniversitesi · Antalya</span>
      </footer>
    </div>
  );
}

// 🔒 Yonetim: ortak kullanici adi + sifre. Sifre Firebase Authentication'da saklanir, kodda yoktur.
function AdminLogin({ onClose, playerWarning }) {
  const [u, setU] = useState("");
  const [p, setP] = useState("");
  const [name, setName] = useState(panelName);
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setErr("");
    try { await adminLogin(u, p, name); onClose(); } catch (x) { setErr(x.friendly || x.message); setBusy(false); }
  };
  return (
    <Modal onClose={busy ? () => {} : onClose}>
      <form className="admin-login" onSubmit={submit}>
        <p className="eyebrow">🔒 Yönetim</p>
        <h2 className="task-title">Organizasyon girişi</h2>
        {playerWarning && <p className="warn small">Bu cihazdaki oyuncu kartından çıkılacak. Kart Google'a bağlı değilse ona geri dönülemez.</p>}
        <label className="field"><span>Kullanıcı adı</span>
          <input autoFocus required autoComplete="username" autoCapitalize="none" spellCheck={false} value={u} onChange={(e) => setU(e.target.value)} /></label>
        <label className="field"><span>Şifre</span>
          <span className="pw">
            <input required type={show ? "text" : "password"} autoComplete="current-password" value={p} onChange={(e) => setP(e.target.value)} />
            <button type="button" className="link" onClick={() => setShow(!show)}>{show ? "Gizle" : "Göster"}</button>
          </span></label>
        <label className="field"><span>Adın <em>(onaylarda “onaylayan” olarak görünür)</em></span>
          <input maxLength={80} autoComplete="name" placeholder="Örn. Ayşe" value={name} onChange={(e) => setName(e.target.value)} /></label>
        {err && <p className="error">{err}</p>}
        <CutButton variant="light" disabled={busy || !u || !p}>{busy ? "Giriliyor…" : "Giriş yap"} <i>→</i></CutButton>
      </form>
    </Modal>
  );
}

export default function App() {
  const [user, setUser] = useState(undefined);
  const settings = useSettings(user?.uid ?? null);
  const [profile, setProfile] = useState(null);
  const [needName, setNeedName] = useState(false);
  const [role, setRole] = useState(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("board");
  const [score, setScore] = useState(0);
  const [busy, setBusy] = useState(false);
  const [, setLinkTick] = useState(0); // Google'a baglaninca yeniden ciz
  const [notice, setNotice] = useState("");
  const [redirErr, setRedirErr] = useState(""); // oturum degisince silinmesin diye ayri

  // Google yonlendirmesinden donus (pencere acilamadiginda kullanilir)
  useEffect(() => {
    if (!configured) return;
    finishRedirect().then((r) => {
      if (r?.error) setRedirErr(r.error);
      if (r?.linked != null) {
        setNotice(`Kartın ${r.linked ? r.linked + " hesabına" : "Google hesabına"} bağlandı ✓ Başka cihazda “Google ile kartıma dön” diyerek açabilirsin.`);
        setProfile((p) => (p ? { ...p, email: r.linked } : p));
        setLinkTick((x) => x + 1);
      }
    });
  }, []);

  useEffect(() => {
    if (!configured) return undefined;
    return onAuthStateChanged(auth, async (u) => {
      setUser(u); setProfile(null); setNeedName(false); setRole(null); setError(""); setNotice(""); setScore(0); setTab("board");
      setBusy(false); // giris/cikis sonrasi dugmeler kilitli kalmasin
      if (!u) return;
      try {
        // Ortak yonetim hesabinin oyuncu karti yok
        if (isPanelUser(u)) { setRole(await getRole(u)); setProfile({ name: "Yönetim" }); setTab("admin"); return; }
        const [p, r] = await Promise.all([ensureUser(u), getRole(u)]);
        setRole(r);
        if (r) setTab("admin");
        if (p) setProfile(p); else setNeedName(true);
        const tn = takeTeamNotice(); if (tn) setNotice(tn);
      } catch (e) { setError(`Profil oluşturulamadı: ${e.message}`); }
    });
  }, []);

  // 🔒 Yonetim: her zaman gorunur; kullanici adi + sifre penceresi acar. Yetkiyi kurallar denetler.
  const [adminOpen, setAdminOpen] = useState(false);
  const [howto, setHowto] = useState(false);
  const tower = useTower(user?.uid);
  const prizes = usePrizes(user?.uid);
  const openAdmin = () => { if (role) setTab("admin"); else setAdminOpen(true); };

  const logout = async () => {
    if (user?.isAnonymous) {
      const ok = await askConfirm({
        title: "Çıkış yapılsın mı?",
        text: "Kartın bu cihazda saklanıyor. Kartını Google'a bağlamadan çıkarsan ona geri dönemezsin.",
        ok: "Yine de çık", danger: true,
      });
      if (!ok) return;
    }
    await signOut(auth);
  };

  let body;
  if (!configured) body = <Setup />;
  else if (user === undefined) body = <div className="screen center"><div className="loader">YÜKLENİYOR</div></div>;
  else if (!user) body = <Login settings={settings} onAdmin={openAdmin} busy={busy} setBusy={setBusy} error={error} setError={setError} />;
  else {
    const staff = !!role;
    const panel = isPanelUser(user);
    body = (
      <div className={`app ${tab === "admin" && staff ? "wide" : ""}`}>
        <header className="hud">
          <div className="hud-logo">
            <img src="/img/logo-yazisiz.png" alt="" width="34" height="34" />
            <span className="hud-logo-text">GG<span className="us">_</span>LAB <small>BINGO</small></span>
          </div>
          <div className="hud-chip" title="Onaylı görev 100, bekleyen 50 puan"><span>SKOR</span><b>{String(score).padStart(4, "0")}</b></div>
          <div className="who">
            <CelebrateToggle />
            {role ? <span className="tag st-role">{panel ? `Yönetim${panelName() ? " · " + panelName() : ""}` : ROLE_LABEL[role]}</span>
              : <button className="admin-entry" onClick={openAdmin} disabled={busy}>🔒 Yönetim</button>}
            {user.photoURL && <img src={user.photoURL} alt="" referrerPolicy="no-referrer" />}
            <button className="link" onClick={logout}>Çıkış</button>
          </div>
        </header>
        <nav className="tabs">
          {staff && <button className={tab === "admin" ? "on" : ""} onClick={() => setTab("admin")}>{role === "reviewer" ? "Görevli paneli" : "Yönetim"}</button>}
          {!panel && <button className={tab === "board" ? "on" : ""} onClick={() => setTab("board")}>Kartım</button>}
          <button className={tab === "tower" ? "on" : ""} onClick={() => setTab("tower")}>🏰 Kule{tower.me ? <small className="tab-sub">{tower.me.rank}.</small> : null}</button>
          <button className="tab-help" onClick={() => setHowto(true)} aria-label="Nasıl oynanır">?</button>
        </nav>
        {error && <p className="error">{error}</p>}
        {notice && <p className="toast inline ok-note" onClick={() => setNotice("")}>{notice}</p>}
        {redirErr && <p className="error" onClick={() => setRedirErr("")}>{redirErr}</p>}
        {needName ? (
          <div className="panel narrow center-panel">
            <h2>Adını yaz</h2>
            <p className="muted">Kartında ve kazananlar listesinde bu ad görünecek.</p>
            <StartForm busy={busy} cta="Devam et" settings={settings} onStart={async (name, team) => {
              setBusy(true);
              try { const p = await ensureUser(user, { name, team }); if (p) { setProfile(p); setNeedName(false); } }
              catch (e) { setError(e.message); }
              setBusy(false);
            }} />
          </div>
        ) : !profile ? <div className="center pad"><div className="loader">PROFİL HAZIRLANIYOR</div></div>
          : tab === "tower" ? <Tower uid={user.uid} settings={settings} tower={tower} prizes={prizes} />
          : (tab === "admin" || panel) && staff ? <Suspense fallback={<div className="center pad"><div className="loader">PANEL YÜKLENİYOR</div></div>}><Admin settings={settings} role={role} panel={panel} prizes={prizes} /></Suspense>
          : <Board user={user} profile={profile} setProfile={setProfile} settings={settings} onScore={setScore} onLinked={() => setLinkTick((x) => x + 1)}
              tower={tower} onTower={() => setTab("tower")} prizes={prizes} />}
        <Celebration events={tower.events} />
        {howto && <Intro settings={settings} play={false} onClose={() => setHowto(false)} />}
        <footer className="site-foot">
          <a href="https://gglabakdeniz.com" target="_blank" rel="noreferrer">GG Lab · Oyun ve Oyunlaştırma Topluluğu</a>
          <span>{settings.eventInfo}</span>
        </footer>
      </div>
    );
  }
  return <>{body}{adminOpen && <AdminLogin onClose={() => setAdminOpen(false)} playerWarning={!!user?.isAnonymous} />}<ConfirmHost /></>;
}
