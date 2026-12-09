// Tarayicida fotograf sikistirma: Firebase Storage (Blaze plan) gerekmesin diye
// fotograflar kucultulup Firestore'a bayt dizisi olarak yazilir.
// Tam boy: en uzun kenar 1080 px, < 400 KB.  Kucuk resim: 240 px kare, < 35 KB.
// 70 oyuncu x 14 fotografli gorev = 980 fotograf -> en kotu ~430 MB (Firestore ucretsiz kota 1 GB).

const FULL_MAX = 1080;
const FULL_BYTES = 400_000;
const THUMB = 240;
const THUMB_BYTES = 35_000;

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("unreadable")); };
    img.src = url;
  });
}

function canvasBlob(canvas, quality) {
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
}

async function encode(canvas, maxBytes) {
  for (const q of [0.82, 0.72, 0.62, 0.5, 0.4]) {
    const blob = await canvasBlob(canvas, q);
    if (blob && blob.size <= maxBytes) return new Uint8Array(await blob.arrayBuffer());
  }
  return null;
}

function draw(img, w, h, crop) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#10214d";
  ctx.fillRect(0, 0, w, h);
  if (crop) {
    const s = Math.min(img.naturalWidth, img.naturalHeight);
    ctx.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, w, h);
  } else {
    ctx.drawImage(img, 0, 0, w, h);
  }
  return c;
}

// file -> { full: Uint8Array, thumb: Uint8Array, type, preview: objectURL }
export async function compressPhoto(file) {
  if (!file || !/^image\//.test(file.type || "image/")) throw new Error("notImage");
  const img = await loadImage(file);
  let scale = Math.min(1, FULL_MAX / Math.max(img.naturalWidth, img.naturalHeight));
  let full = null;
  for (let i = 0; i < 3 && !full; i++, scale *= 0.75) {
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    full = await encode(draw(img, w, h, false), FULL_BYTES);
  }
  const thumb = await encode(draw(img, THUMB, THUMB, true), THUMB_BYTES);
  if (!full || !thumb) throw new Error("tooBig");
  return {
    full, thumb, type: "image/jpeg",
    preview: URL.createObjectURL(new Blob([full], { type: "image/jpeg" })),
  };
}

// Firestore Bytes -> goruntulenebilir URL
export function bytesToUrl(bytes, type = "image/jpeg") {
  const arr = typeof bytes?.toUint8Array === "function" ? bytes.toUint8Array() : bytes;
  return URL.createObjectURL(new Blob([arr], { type }));
}

// Videodan kucuk resim (kartta gorunsun diye). Basarisiz olursa null; video yine yuklenir.
export function videoThumb(file) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement("video");
    let done = false;
    const finish = (val) => { if (done) return; done = true; URL.revokeObjectURL(url); resolve(val); };
    const timer = setTimeout(() => finish(null), 6000);
    v.muted = true; v.playsInline = true; v.preload = "auto"; v.src = url;
    v.onloadedmetadata = () => { v.currentTime = Math.min(0.5, (v.duration || 1) / 2); };
    v.onseeked = async () => {
      try {
        const c = document.createElement("canvas");
        c.width = THUMB; c.height = THUMB;
        const s = Math.min(v.videoWidth, v.videoHeight);
        if (!s) { clearTimeout(timer); finish(null); return; }
        c.getContext("2d").drawImage(v, (v.videoWidth - s) / 2, (v.videoHeight - s) / 2, s, s, 0, 0, THUMB, THUMB);
        const thumb = await encode(c, THUMB_BYTES);
        clearTimeout(timer); finish(thumb);
      } catch { clearTimeout(timer); finish(null); }
    };
    v.onerror = () => { clearTimeout(timer); finish(null); };
  });
}

// Videonun suresi (sn). Okunamazsa 0 (sinir kontrolu atlanir, boyut siniri yine gecerli).
export function videoDuration(file) {
  return new Promise((resolve) => {
    const v = document.createElement("video");
    const url = URL.createObjectURL(file);
    const done = (d) => { URL.revokeObjectURL(url); resolve(Number.isFinite(d) ? d : 0); };
    const t = setTimeout(() => done(0), 5000);
    v.preload = "metadata"; v.muted = true;
    v.onloadedmetadata = () => { clearTimeout(t); done(v.duration); };
    v.onerror = () => { clearTimeout(t); done(0); };
    v.src = url;
  });
}
