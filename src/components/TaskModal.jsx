import { useEffect, useRef, useState } from "react";
import { submitTask, withdrawTask, saveInstagram } from "../game";
import { compressPhoto, videoThumb, videoDuration } from "../image";
import { cleanInstagram } from "../logic";
import { KIND_LABEL, kindOf } from "../tasks";
import { VIDEO_UPLOAD, VIDEO_MAX_MB, VIDEO_MAX_SEC } from "../firebase";
import { Modal, Evidence, StatusTag, CutButton, msOf, fmtTime, askConfirm, MissingNote, fmtDuration } from "./ui";

export default function TaskModal({ square, index, claim, user, profile, setProfile, settings, open, blocked = false, onClose, onDone }) {
  const kind = kindOf(square);
  const wantsPhoto = kind === "photo" || kind === "shot";
  const wantsVideo = kind === "video";

  const [photo, setPhoto] = useState(null);
  const [video, setVideo] = useState(null); // { file, preview, thumb }
  const [prep, setPrep] = useState(false);
  const [progress, setProgress] = useState(null);
  const [videoUrl, setVideoUrl] = useState("");
  const [note, setNote] = useState("");
  const [story, setStory] = useState(false);
  const [ig, setIg] = useState(profile.instagram || "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const fileRef = useRef(null);

  useEffect(() => () => { if (photo?.preview) URL.revokeObjectURL(photo.preview); }, [photo]);
  useEffect(() => () => { if (video?.preview) URL.revokeObjectURL(video.preview); }, [video]);

  const pickPhoto = async (f) => {
    setPrep(true);
    try { setPhoto(await compressPhoto(f)); }
    catch (x) {
      setErr(x.message === "notImage" ? "Lütfen bir fotoğraf ya da ekran görüntüsü seç."
        : x.message === "tooBig" ? "Fotoğraf küçültülemedi, başka bir fotoğraf dene."
          : "Fotoğraf okunamadı. (iPhone'da HEIC ise “En Uyumlu” formatı ya da ekran görüntüsünü dene.)");
    }
    setPrep(false);
  };
  const pickVideo = async (f) => {
    if (!/^video\//.test(f.type || "")) { setErr("Lütfen bir video seç."); return; }
    if (f.size > VIDEO_MAX_MB * 1024 * 1024) { setErr(`Video ${Math.round(f.size / 1048576)} MB; en fazla ${VIDEO_MAX_MB} MB olabilir. Daha kısa çek ya da kırp.`); return; }
    setPrep(true);
    const sec = await videoDuration(f);
    if (sec > VIDEO_MAX_SEC + 1) { setPrep(false); setErr(`Video ${Math.round(sec)} saniye; en fazla ${fmtDuration(VIDEO_MAX_SEC)} olabilir. Telefonda kırpıp tekrar seç.`); return; }
    const thumb = await videoThumb(f);
    setVideo({ file: f, preview: URL.createObjectURL(f), thumb });
    setPrep(false);
  };
  const pick = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setErr("");
    if (wantsVideo) await pickVideo(f); else await pickPhoto(f);
  };

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setErr(""); setProgress(null);
    try {
      if (square.story && cleanInstagram(ig) !== (profile.instagram || "")) {
        const v = await saveInstagram(user.uid, ig);
        setProfile({ ...profile, instagram: v });
      }
      if (missList.length) throw new Error("eksik");
      await submitTask({
        uid: user.uid, square, photo, video: video?.file, videoThumbBytes: video?.thumb,
        videoUrl, note, storyShared: story, open, onProgress: setProgress,
      });
      onDone("Gönderildi! Görevli kontrol edip onaylayacak ⏳");
    } catch (x) { setErr(x.friendly || "Gönderilemedi, tekrar dene."); }
    setBusy(false); setProgress(null);
  };

  const withdraw = async () => {
    const sure = await askConfirm(claim.status === "rejected"
      ? { title: "Yeniden gönder", text: "Reddedilen görev kaldırılacak, sonra yeniden gönderebilirsin.", ok: "Kaldır" }
      : { title: "Görevi geri al?", text: "Gönderdiğin görev geri alınacak, yüklediğin dosya silinir.", ok: "Geri al", danger: true });
    if (!sure) return;
    setBusy(true); setErr("");
    try { await withdrawTask(user.uid, square.id, claim); }
    catch { setErr("Geri alınamadı. Oyun kapalı ya da görev onaylanmış olabilir."); }
    setBusy(false);
  };

  const head = (
    <>
      <p className="eyebrow">
        Görev {String(index + 1).padStart(2, "0")} · {KIND_LABEL[kind]}
        {square.story && <span className="tag st-story">SARI · Story şartı</span>}
      </p>
      <h2 className="task-title"><span aria-hidden="true">{square.icon}</span> {square.title}</h2>
      <p className="task-text">{square.text}</p>
    </>
  );

  // Gorev daha once gonderildiyse: durum + kanit
  if (claim) {
    return (
      <Modal onClose={onClose}>
        {head}
        <div className="claim-head">
          <StatusTag status={claim.status} />
          <small className="muted">{fmtTime(msOf(claim))}</small>
        </div>
        {claim.status === "pending" && <p className="muted small">Görevliler kontrol edip onaylayacak. Gerekirse görevi yanlarında tekrar yapmanı isteyebilirler.</p>}
        {claim.status !== "pending" && claim.reviewerName && <p className="muted small">İnceleyen görevli: {claim.reviewerName}</p>}
        {claim.status === "rejected" && claim.reviewNote && <p className="error">Sebep: {claim.reviewNote}</p>}
        {claim.status === "approved" && claim.reviewNote && <p className="muted">Not: {claim.reviewNote}</p>}
        <Evidence uid={user.uid} sq={square.id} claim={claim} />
        {claim.note && <p className="muted">“{claim.note}”</p>}
        {err && <p className="error">{err}</p>}
        <div className="row">
          {claim.status !== "approved" && open && (
            <CutButton variant="ghost" onClick={withdraw} disabled={busy}>
              {claim.status === "rejected" ? "Yeniden gönder" : "Geri al"}
            </CutButton>
          )}
          <CutButton variant="light" onClick={onClose}>Tamam</CutButton>
        </div>
      </Modal>
    );
  }

  const videoFileMode = wantsVideo && VIDEO_UPLOAD;
  const missing = (wantsPhoto && !photo) || (videoFileMode && !video);
  const storyMissing = square.story && (!story || !cleanInstagram(ig));
  const missList = [
    wantsPhoto && !photo && (kind === "shot" ? "ekran görüntüsü" : "fotoğraf"),
    videoFileMode && !video && "video",
    square.story && !cleanInstagram(ig) && "Instagram kullanıcı adın",
    square.story && !story && "story paylaştım onayı",
  ].filter(Boolean);

  return (
    <Modal onClose={onClose}>
      <form onSubmit={submit}>
        {head}
        {!open ? <p className="closed">{blocked ? "Hesabın askıya alındığı için görev gönderemezsin. Bir yanlışlık olduğunu düşünüyorsan organizasyon masasına başvur." : "Oyun şu an kapalı, görev gönderilemez."}</p> : (
          <>
            {kind === "none" && (
              <div className="no-proof">✋ Bu görev için <b>fotoğraf ya da video gerekmiyor</b>. Görevi yap, “Yaptım” de;
                görevli yanına gelip ya da gördüğüyle kontrol edip onaylayacak.</div>
            )}

            {videoFileMode && (
              <p className="limit-note">🎬 Video en fazla <b>{fmtDuration(VIDEO_MAX_SEC)}</b> ve <b>{VIDEO_MAX_MB} MB</b> olabilir.
                Daha uzunsa telefonunda kırpıp tekrar seç.</p>
            )}
            {(wantsPhoto || videoFileMode) && (
              <>
                <input ref={fileRef} type="file" accept={wantsVideo ? "video/*" : "image/*"} hidden onChange={pick} />
                <button type="button" className={`drop ${photo || video ? "has" : ""}`} onClick={() => fileRef.current?.click()} disabled={prep || busy}>
                  {photo ? <img src={photo.preview} alt="Seçilen fotoğraf" />
                    : video ? <video src={video.preview} muted playsInline controls onClick={(e) => e.preventDefault()} />
                      : <span>{prep ? "Hazırlanıyor…" : wantsVideo
                        ? <>🎬 <b>Video ekle</b><small>Kamerayla çek ya da galeriden seç · en fazla {fmtDuration(VIDEO_MAX_SEC)} / {VIDEO_MAX_MB} MB</small></>
                        : <>📷 <b>{kind === "shot" ? "Ekran görüntüsü ekle" : "Fotoğraf ekle"}</b><small>Kamerayla çek ya da galeriden seç</small></>}</span>}
                </button>
                {(photo || video) && <button type="button" className="link small" disabled={busy} onClick={() => fileRef.current?.click()}>{wantsVideo ? "Videoyu değiştir" : "Fotoğrafı değiştir"}</button>}
                {progress != null && <div className="upbar" aria-label="Yükleniyor"><i style={{ width: `${Math.round(progress * 100)}%` }} /></div>}
              </>
            )}

            {wantsVideo && !VIDEO_UPLOAD && (
              <label className="field">
                <span>Video bağlantısı <em>(isteğe bağlı)</em></span>
                <input type="url" inputMode="url" placeholder="https://… (Drive, YouTube, Instagram)" value={videoUrl}
                  onChange={(e) => setVideoUrl(e.target.value)} />
                <small className="muted">Bağlantı yoksa “Yaptım” de, görevli videoyu senden yerinde ister.</small>
              </label>
            )}

            <label className="field">
              <span>Not <em>(isteğe bağlı)</em></span>
              <input maxLength={280} placeholder="Masa numarası, kimlerle yaptın…" value={note} onChange={(e) => setNote(e.target.value)} />
            </label>

            {square.story && (
              <div className="story-box">
                <label className="field">
                  <span>Instagram kullanıcı adın <b className="req">*</b></span>
                  <input placeholder="kullaniciadi" value={ig} autoCapitalize="none" autoComplete="off"
                    onChange={(e) => setIg(e.target.value)} />
                </label>
                <label className="check">
                  <input type="checkbox" checked={story} onChange={(e) => setStory(e.target.checked)} />
                  <span>Bu görevi Instagram'da <b>{settings.igTag}</b> etiketleyerek story olarak paylaştım.</span>
                </label>
              </div>
            )}
          </>
        )}
        {err && <p className="error">{err}</p>}
        {open && <MissingNote items={missList} />}
        <div className="row">
          <CutButton type="button" variant="ghost" onClick={onClose} disabled={busy}>Vazgeç</CutButton>
          {open && (
            <CutButton variant="light" disabled={busy || prep || missing || storyMissing}>
              {busy ? (progress != null ? `Yükleniyor %${Math.round(progress * 100)}` : "Gönderiliyor…") : "Yaptım! Onaya gönder"} <i>→</i>
            </CutButton>
          )}
        </div>
      </form>
    </Modal>
  );
}
