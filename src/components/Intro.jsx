import { useEffect, useState } from "react";
import { CelebrateSwitch } from "./Celebration";
import { WinCondition, ConsentCheck, Modal, CutButton, PersonFields, MissingNote } from "./ui";
import { profileMissing } from "../game";
import { Avatar, AvatarPicker, randomAvatar, validAvatar } from "./Avatar";

export const INTRO_SEEN = "ggj-intro-seen";
export const introSeen = () => { try { return localStorage.getItem(INTRO_SEEN) === "1"; } catch { return true; } };
export const markIntroSeen = () => { try { localStorage.setItem(INTRO_SEEN, "1"); } catch { /* yok */ } };

// 5x5 mini kart: gecerli hatlar sirayla yanip soner (sutunlar kapaliysa "sayilmaz" sutunu da gosterilir)
function RuleDemo({ columns }) {
  const shows = columns ? [
    { cells: [10, 11, 12, 13, 14], ok: true, label: "Yatay ✓ (soldan sağa ya da sağdan sola)" },
    { cells: [1, 6, 11, 16, 21], ok: true, label: "Dikey ✓ (yukarıdan aşağı ya da aşağıdan yukarı)" },
    { cells: [0, 6, 12, 18, 24], ok: true, label: "Çapraz ✓" },
    { cells: [4, 8, 12, 16, 20], ok: true, label: "Öbür çapraz ✓" },
    { cells: [3, 8, 13, 18, 23], ok: true, label: "Her sütun ve satır geçerli ✓" },
  ] : [
    { cells: [10, 11, 12, 13, 14], ok: true, label: "Soldan sağa düz ✓" },
    { cells: [0, 6, 12, 18, 24], ok: true, label: "Çapraz ✓" },
    { cells: [4, 8, 12, 16, 20], ok: true, label: "Öbür çapraz ✓" },
    { cells: [2, 7, 12, 17, 22], ok: false, label: "Dikey sayılmaz ✕" },
  ];
  const [k, setK] = useState(0);
  useEffect(() => { const t = setInterval(() => setK((x) => (x + 1) % shows.length), 1500); return () => clearInterval(t); }, [shows.length]);
  const s = shows[k];
  return (
    <div className="rule-demo">
      <div className="rd-grid">
        {Array.from({ length: 25 }, (_, i) => <i key={i} className={s.cells.includes(i) ? (s.ok ? "on" : "no") : ""} />)}
      </div>
      <p className={`rd-label ${s.ok ? "ok" : "bad"}`}>{s.label}</p>
    </div>
  );
}

// Kule: avatar katlari tirmaniyor
function TowerDemo() {
  const [f, setF] = useState(0);
  useEffect(() => { const t = setInterval(() => setF((x) => (x + 1) % 6), 900); return () => clearInterval(t); }, []);
  const [a] = useState(randomAvatar);
  return (
    <div className="tower-demo" aria-hidden="true">
      {[5, 4, 3, 2, 1, 0].map((n) => (
        <div key={n} className={`td-floor ${n === 5 ? "top" : ""}`}>
          <span>{n === 0 ? "Başlangıç" : `${n}. kat`}</span>
          {f === n && <Avatar a={a} size={30} />}
        </div>
      ))}
    </div>
  );
}

// Ilk giris tanitimi. play=true: son adimda ad/ekip/avatar alip karti acar. play=false: yalnizca kurallar.
// onGoogle verilirse (giris sayfasi) son adimda "Google ile katil" dugmesi cikar.
export default function Intro({ settings, onGoogle, busy, error, onClose }) {
  const [step, setStep] = useState(0);
  const steps = [
    {
      title: "Hoş geldin!",
      body: (
        <>
          <p className="lead-s"><b>{settings.eventName}</b>: jam boyunca <b>25 eğlenceli görev</b> seni bekliyor. Görevleri yap, kartındaki kutuları doldur, <b>bingo</b> yap!</p>
          <WinCondition columns={!!settings.columns} />
          <ul className="intro-list">
            <li>🎯 Kartta 25 görev var; istediğin sırayla yapabilirsin.</li>
            <li>✅ Yaptığın görevi organizasyon ekibi kontrol edip onaylar.</li>
            <li>🏰 Her bingo seni <b>Bingo Kulesi</b>'nde bir kat yukarı taşır.</li>
          </ul>
        </>
      ),
    },
    {
      title: "Bingo nasıl yapılır?",
      body: (
        <>
          <WinCondition columns={!!settings.columns} compact />
          <RuleDemo columns={!!settings.columns} />
          {settings.columns && <p className="muted small">💡 Hangi hattı seçersen seç, içinde 5 kategorinin (Kodsal, Ekipsel, Icebreaker, Video Challenge, Sosyal Medya) her birinden tam bir görev ve en az 2 <b>SARI</b> story görevi var. Yani her bingo biraz kod, biraz ekip, biraz tanışma, biraz hareket ve Instagram paylaşımı demek.</p>}
          <p className="muted small">Her bingo kulede bir kat demek: ne kadar çok hat, o kadar yüksek kat!</p>
        </>
      ),
    },
    {
      title: "Görevi yap, “Yaptım” de",
      body: (
        <>
          <ul className="intro-list kinds">
            <li><b>✋</b><span><b>Görevli kontrolü:</b> dosya yok. “Yaptım” de, görevli yerinde bakıp onaylar.</span></li>
            <li><b>📷</b><span><b>Fotoğraf / ekran görüntüsü:</b> görevin fotoğrafını yükle.</span></li>
            <li><b>🎬</b><span><b>Video:</b> en fazla 30 saniyelik videoyu yükle.</span></li>
            <li><b className="ys">IG</b><span><b>SARI</b> görevlerde ayrıca Instagram'da <b>{settings.igTag}</b> etiketli story paylaş.</span></li>
          </ul>
          <p className="muted small">Görev reddedilirse sebebini görürsün ve yeniden gönderebilirsin.</p>
        </>
      ),
    },
    {
      title: "Bingo Kulesi",
      body: (
        <div className="intro-tower">
          <TowerDemo />
          <div>
            <p className="lead-s">Her onaylı bingo avatarını <b>bir kat yukarı</b> çıkarır.</p>
            <ul className="intro-list">
              <li>👀 Kimin hangi katta olduğunu herkes <b>canlı</b> görür.</li>
              <li>🥇 Aynı kattakiler arasında oraya <b>ilk çıkan</b> önde.</li>
              <li>🧊 Kule sekmesinde <b>3D</b>'ye dokun: kuleyi parmağınla çevir, kendini bul.</li>
              <li>🎉 Biri bingo yapınca herkesin ekranında kutlama olur.</li>
            </ul>
          </div>
          <CelebrateSwitch />
        </div>
      ),
    },
  ];
  const last = step === steps.length - 1;
  const close = () => { markIntroSeen(); onClose(); };
  const cur = steps[step];

  return (
    <Modal onClose={busy ? () => {} : close}>
      <div className="intro">
        <p className="eyebrow">Nasıl oynanır · {step + 1}/{steps.length}</p>
        <h2 className="task-title">{cur.title}</h2>
        <div className="intro-body" key={step}>{cur.body}</div>
        <div className="intro-nav">
          <div className="dots">{steps.map((_, i) => <button key={i} className={i === step ? "on" : ""} onClick={() => setStep(i)} aria-label={`Adım ${i + 1}`} />)}</div>
          <div className="row">
            {step > 0 && <CutButton variant="ghost" type="button" onClick={() => setStep(step - 1)} disabled={busy}>Geri</CutButton>}
            {!last && <CutButton variant="light" type="button" onClick={() => setStep(step + 1)}>İleri <i>→</i></CutButton>}
            {last && onGoogle && <CutButton variant="light" type="button" disabled={busy} onClick={() => { markIntroSeen(); onGoogle(); }}>{busy ? "Açılıyor…" : "Google ile katıl"} <i>→</i></CutButton>}
            {last && !onGoogle && <CutButton variant="light" type="button" onClick={close}>Anladım</CutButton>}
          </div>
        </div>
        {!last && onGoogle && <button className="link small skip" onClick={() => setStep(steps.length - 1)}>Atla →</button>}
        {last && error && <p className="error">{error}</p>}
      </div>
    </Modal>
  );
}

// Google ile ilk giristen sonra: avatar, ad (Google'dan dolu gelir), ekip ve KVKK onayi
// Google adindan ad / soyad tahmini (son kelime soyad)
export function splitName(full) {
  const w = String(full || "").trim().split(/\s+/).filter(Boolean);
  if (w.length < 2) return { firstName: w[0] || "", lastName: "" };
  return { firstName: w.slice(0, -1).join(" "), lastName: w[w.length - 1] };
}

// Ilk giris formu: avatar + ad, soyad, takma ad, ekip (zorunlu) + KVKK onayi.
// initial: varsa eski profil (eksik alanlari tamamlamak icin)
export function JoinForm({ settings, initialName = "", initial = null, initialAvatar = null, busy, error, onStart, needConsent = true }) {
  const [person, setPerson] = useState(() => ({
    ...splitName(initialName), nick: "", team: "",
    ...Object.fromEntries(["firstName", "lastName", "nick", "team"].filter((k) => initial?.[k]).map((k) => [k, initial[k]])),
  }));
  const [consent, setConsent] = useState(!needConsent);
  const [avatar, setAvatar] = useState(() => (validAvatar(initialAvatar) ? initialAvatar : randomAvatar()));
  const [avTouched, setAvTouched] = useState(false);
  // kayitli avatar (kule verisi) sonradan gelirse, oyuncu degistirmediyse onu kullan
  useEffect(() => { if (!avTouched && validAvatar(initialAvatar)) setAvatar(initialAvatar); }, [initialAvatar, avTouched]);
  const [tried, setTried] = useState(false);
  const miss = [...profileMissing(person), ...(consent ? [] : ["KVKK onayı"])];
  return (
    <form className="intro-start join-form" noValidate onSubmit={(e) => { e.preventDefault(); setTried(true); if (!miss.length) onStart({ ...person, avatar }); }}>
      <AvatarPicker value={avatar} onChange={(v) => { setAvTouched(true); setAvatar(v); }} />
      <PersonFields value={person} onChange={setPerson} settings={settings} showErr={tried} />
      {needConsent && <ConsentCheck settings={settings} checked={consent} onChange={setConsent} />}
      {error && <p className="error">{error}</p>}
      {tried && <MissingNote items={miss} verb="Devam etmek" />}
      <CutButton variant="light" disabled={busy || (tried && miss.length > 0)}>{busy ? "Açılıyor…" : "Kartımı aç"} <i>→</i></CutButton>
    </form>
  );
}
