import { lazy, Suspense, useEffect, useState } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { auth, configured, isPanelUser } from "./firebase";
import { ensureUser, getRole, googleLogin, finishRedirect, adminLogin, panelName, takeTeamNotice, profileComplete } from "./game";
import { useSettings } from "./settings";
import Board from "./components/Board";
// Yonetim paneli ayri parcada: oyuncular indirmez
const Admin = lazy(() => import("./components/Admin"));
import { Logo, CutButton, Modal, ConfirmHost, JoinCard } from "./components/ui";
import Intro, { introSeen, JoinForm } from "./components/Intro";
import Tower, { useTower } from "./components/Tower";
import Celebration, { CelebrateToggle } from "./components/Celebration";
import Announcement from "./components/Announcement";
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
  if (e.code === "auth/operation-not-allowed" || e.code === "auth/admin-restricted-operation") return "Google girişi kapalı. (Yöneticiler: Firebase'de Google sağlayıcısını açın.)";
  if (e.code === "auth/unauthorized-domain") return "Bu alan adı Firebase'de yetkili değil. (Authentication → Settings → Authorized domains)";
  return `Giriş yapılamadı (${e.code || e.message}).`;
};

// Instagram/WhatsApp gibi uygulama ici tarayicilar Google penceresini acamaz
const IN_APP = typeof navigator !== "undefined" && /FBAN|FBAV|Instagram|Line\/|Twitter|LinkedInApp|Snapchat|TikTok|WhatsApp|; wv\)/i.test(navigator.userAgent);
const inAppNote = "Instagram/WhatsApp içinden açtıysan Google girişi çalışmayabilir: sağ üstteki menüden “Tarayıcıda aç”ı seç.";


function Login({ settings, onAdmin, busy, setBusy, error, setError, note }) {
  // Ilk ziyarette tanitim (kurallar + avatar) kendiliginden acilir
  const [intro, setIntro] = useState(() => !introSeen());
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
        </div>
        <Logo big />
        <p className="eyebrow">GG Lab · Global Game Jam</p>
        <h1>{settings.eventName}<span className="accent">.</span></h1>
        {settings.eventInfo && <p className="lead">{settings.eventInfo}</p>}
        <div className="divider" aria-hidden="true">=====</div>
        <button className="howto" onClick={() => setIntro(true)}>▶ Nasıl oynanır? <small>kurallar ve kule</small></button>

        <ol className="steps">
          <li><b>01</b><span><strong>Google hesabınla</strong> giriş yap, avatarını seç; 25 görevlik kartın açılsın. Kartın hesabında saklanır, telefon değişse de kaybolmaz.</span></li>
          <li><b>02</b><span>Görevi yap ve “Yaptım” de. Görev <strong>fotoğraf ya da video</strong> istiyorsa onu da ilgili kutuya yükle.</span></li>
          <li><b>03</b><span>Görevliler kontrol edip onaylar. {settings.columns
            ? <>5'li bir hattı <strong>yatay, dikey ya da çapraz</strong>, istediğin yönde onaylat, sürpriz ödülü kap! Her hatta her görev türünden biri ve en az 2 story görevi var.</>
            : <>Soldan sağa 5'li bir hattı <strong>düz veya çapraz</strong> onaylat, sürpriz ödülü kap!</>}</span></li>
        </ol>
        <p className="story-note"><i className="dot-story" /> <b>SARI</b> görevlerde Instagram'da <b>{settings.igTag}</b> etiketleyerek story paylaşma şartı vardır.</p>

        <div className="google-join">
          <button type="button" className="google-btn" onClick={google} disabled={busy}>
            <svg viewBox="0 0 48 48" width="22" height="22" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 38.2 44 33 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
            <span>{busy ? "Açılıyor…" : "Google ile katıl"}</span>
          </button>
          <small className="muted">Oyuna yalnızca Google hesabıyla katılınır. İlk girişte avatarını, adını ve ekibini seçeceksin.</small>
          {IN_APP && <small className="warn-note">{inAppNote}</small>}
          {import.meta.env.VITE_USE_EMULATOR === "true" && <small className="warn-note">🧪 Yerel test modu: gerçek Google yerine Firebase'in test penceresi açılır (orada “Add new account” ile sahte hesap oluşturulur). Yayındaki sitede Google'ın kendi hesap seçme ekranı çıkar.</small>}
        </div>
        {(error || note) && <p className="error">{error || note}</p>}
      </div>
      <JoinCard eventName={settings.eventName} />
      {intro && <Intro settings={settings} busy={busy} error={error} onGoogle={google} onClose={() => setIntro(false)} />}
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
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [redirErr, setRedirErr] = useState(""); // oturum degisince silinmesin diye ayri

  // Google yonlendirmesinden donus (pencere acilamadiginda kullanilir)
  useEffect(() => {
    if (!configured) return;
    finishRedirect().then((r) => {
      if (r?.error) setRedirErr(r.error);
    });
  }, []);

  useEffect(() => {
    if (!configured) return undefined;
    return onAuthStateChanged(auth, async (u) => {
      setUser(u); setProfile(null); setNeedName(false); setRole(null); setError(""); setNotice(""); setTab("board");
      setBusy(false); // giris/cikis sonrasi dugmeler kilitli kalmasin
      if (!u) return;
      // Eski (Google'siz) anonim oturumlar kapatilir: oyuna yalnizca Google ile katilinir
      if (u.isAnonymous) { setRedirErr("Oyuna artık yalnızca Google hesabıyla katılınıyor. Lütfen Google ile giriş yap."); signOut(auth); return; }
      setRedirErr("");
      try {
        // Ortak yonetim hesabinin oyuncu karti yok
        if (isPanelUser(u)) { setRole(await getRole(u)); setProfile({ name: "Yönetim" }); setTab("admin"); return; }
        const [p, r] = await Promise.all([ensureUser(u), getRole(u)]);
        setRole(r);
        if (r) setTab("admin");
        // Google hesapli gorevli: oyuncu karti olmadan panele girer; isterse Kartim'dan katilir
        if (p) setProfile(p); else if (r) setProfile({ name: u.displayName || "Görevli", staffOnly: true }); else setNeedName(true);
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

  const logout = () => signOut(auth);

  let body;
  if (!configured) body = <Setup />;
  else if (user === undefined) body = <div className="screen center"><div className="loader">YÜKLENİYOR</div></div>;
  else if (!user) body = <Login settings={settings} onAdmin={openAdmin} busy={busy} setBusy={setBusy} error={error} setError={setError} note={redirErr} />;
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
          <button className="tab-help" onClick={() => setHowto(true)} aria-label="Nasıl oynanır? Kuralları göster"><b>?</b><span>Nasıl oynanır</span></button>
        </nav>
        {error && <p className="error">{error}</p>}
        {notice && <p className="toast inline ok-note" onClick={() => setNotice("")}>{notice}</p>}
        {redirErr && <p className="error" onClick={() => setRedirErr("")}>{redirErr}</p>}
        {needName || (tab === "board" && profile?.staffOnly) || (profile && !profile.staffOnly && !panel && profile.name !== "Yönetim" && !profileComplete(profile)) ? (
          <div className="panel narrow center-panel join-panel">
            <p className="eyebrow">Hoş geldin{user.displayName ? `, ${user.displayName.split(" ")[0]}` : ""}!</p>
            <h2>{profile && !profile.staffOnly ? "Bilgilerini tamamla" : "Kartını aç"}</h2>
            <p className="muted">{profile && !profile.staffOnly
              ? "Oynamaya devam etmek için ad, soyad, takma ad ve ekip bilgilerini doldur."
              : "Avatarını seç; adını, soyadını, takma adını ve ekibini yaz. Kulede takma adın ve ekibin görünecek."}</p>
            <JoinForm settings={settings} initialName={user.displayName || ""} initial={profile?.staffOnly ? null : profile} initialAvatar={tower.me?.avatar}
              needConsent={!profile || !!profile.staffOnly} busy={busy} error={error} onStart={async (data) => {
              setBusy(true); setError("");
              try {
                const p = await ensureUser(user, data);
                if (p) { setProfile(p); setNeedName(false); const tn = takeTeamNotice(); if (tn) setNotice(tn); }
              } catch (e) { setError(e.message); }
              setBusy(false);
            }} />
          </div>
        ) : !profile ? <div className="center pad"><div className="loader">PROFİL HAZIRLANIYOR</div></div>
          : tab === "tower" ? <Tower uid={user.uid} settings={settings} tower={tower} prizes={prizes} />
          : (tab === "admin" || panel) && staff ? <Suspense fallback={<div className="center pad"><div className="loader">PANEL YÜKLENİYOR</div></div>}><Admin settings={settings} role={role} panel={panel} prizes={prizes} /></Suspense>
          : <Board user={user} profile={profile} setProfile={setProfile} settings={settings}
              tower={tower} onTower={() => setTab("tower")} prizes={prizes} />}
        <Celebration events={tower.events} />
        {!panel && <Announcement />}
        {howto && <Intro settings={settings} onClose={() => setHowto(false)} />}
        {tab === "board" && !howto && <button className="help-fab" onClick={() => setHowto(true)} aria-label="Yardım: nasıl oynanır?">?</button>}
        <footer className="site-foot">
          <a href="https://gglabakdeniz.com" target="_blank" rel="noreferrer">GG Lab · Oyun ve Oyunlaştırma Topluluğu</a>
          <span>{settings.eventInfo}</span>
        </footer>
      </div>
    );
  }
  return <>{body}{adminOpen && <AdminLogin onClose={() => setAdminOpen(false)} playerWarning={false} />}<ConfirmHost /></>;
}
