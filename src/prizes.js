import { useEffect, useState } from "react";
import { collection, onSnapshot } from "firebase/firestore";
import { db } from "./firebase";

// Verilen oduller (en fazla oyuncu sayisi kadar kucuk bir koleksiyon): { uid: {givenAt, byName} }
export function usePrizes(uid) {
  const [prizes, setPrizes] = useState({});
  useEffect(() => {
    if (!uid) return undefined;
    return onSnapshot(collection(db, "prizes"),
      (s) => setPrizes(Object.fromEntries(s.docs.map((d) => [d.id, d.data({ serverTimestamps: "estimate" })]))),
      () => setPrizes({}));
  }, [uid]);
  return prizes;
}

// Ilk bingo sirasi (kule kayitlarindan): ilk hattin zamani erken olan once
export function firstBingoOrder(entries = []) {
  return entries.filter((e) => (e.lines || 0) >= 1 && e.lineTimes?.length)
    .sort((a, b) => a.lineTimes[0] - b.lineTimes[0]);
}
