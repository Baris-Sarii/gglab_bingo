import { useEffect, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "./firebase";

export const DEFAULT_SETTINGS = {
  eventName: "Akdeniz GGJ BINGO",
  eventInfo: "Global Game Jam · Akdeniz Üniversitesi",
  igTag: "@akdenizgamejam",
  gameOpen: true, openAt: 0, closeAt: 0, columns: false, winnersCount: 10,
  prizeCount: 0, // 0 = sinirsiz (her bingo yapana odul)
  teams: [],     // bossa ekip adi serbest yazilir
  teamMax: 5,
};

export function useSettings(uid = null) {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  useEffect(() => onSnapshot(doc(db, "config", "settings"),
    (d) => setSettings({ ...DEFAULT_SETTINGS, ...(d.data() || {}) }),
    () => setSettings(DEFAULT_SETTINGS)), [uid]);
  useEffect(() => { document.title = settings.eventName || "GGJ Bingo"; }, [settings.eventName]);
  return settings;
}
