import { useEffect, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "../config/firebase";

// user is "online" if lastSeen was updated in the last 90 seconds
const ONLINE_WINDOW = 90 * 1000;

const usePeer = (uid) => {
  const [peer, setPeer] = useState(null);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (!uid) {
      setPeer(null);
      return;
    }

    const unSub = onSnapshot(
      doc(db, "users", uid),
      (snap) => setPeer(snap.exists() ? snap.data() : null),
      () => {}
    );

    return () => unSub();
  }, [uid]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  const isOnline = !!peer?.lastSeen && now - peer.lastSeen < ONLINE_WINDOW;

  return { peer, isOnline };
};

export default usePeer;