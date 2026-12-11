import { useEffect, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "../firebase";
import { Modal, CutButton } from "./ui";

const KEY = "ggj-ann-seen";

// Yonetimin yolladigi duyuru: acik olan tum cihazlarda (telefon, bilgisayar) pop-up olarak cikar.
// Her duyuru bir cihazda yalnizca bir kez gosterilir ("Tamam" denince ya da kapatilinca).
export default function Announcement() {
  const [a, setA] = useState(null);
  const [seen, setSeen] = useState(() => { try { return localStorage.getItem(KEY) || ""; } catch { return ""; } });

  useEffect(() => onSnapshot(doc(db, "config", "announce"),
    (d) => setA(d.exists() ? d.data({ serverTimestamps: "estimate" }) : null),
    () => setA(null)), []);

  const at = a?.at?.toMillis?.() ?? 0;
  const show = !!(a?.active && a.text && at && String(at) !== seen);

  // Yeni duyuru gelince cihaz kisaca titrer (destekleyen telefonlarda)
  useEffect(() => { if (show) { try { navigator.vibrate?.([120, 60, 120]); } catch { /* yok */ } } }, [show, at]);

  if (!show) return null;
  const close = () => {
    setSeen(String(at));
    try { localStorage.setItem(KEY, String(at)); } catch { /* yok */ }
  };
  return (
    <Modal onClose={close}>
      <p className="eyebrow">📢 Duyuru</p>
      <p className="announce-text">{a.text}</p>
      <div className="row"><CutButton variant="light" onClick={close}>Tamam</CutButton></div>
    </Modal>
  );
}
