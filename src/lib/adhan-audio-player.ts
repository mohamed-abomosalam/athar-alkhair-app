"use client";

import { useEffect, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { NativeAdhan } from "@/lib/prayer-notifications";

let sharedAudio: HTMLAudioElement | null = null;
let currentTrackId: string | null = null;
let listenersInitialized = false;
const subscribers = new Set<(trackId: string | null) => void>();

function notifySubscribers() {
  for (const cb of subscribers) {
    cb(currentTrackId);
  }
}

export function stopAdhanPreview(dispatchDua = true) {
  const wasPlaying = currentTrackId !== null;
  if (typeof window !== "undefined" && Capacitor.isNativePlatform()) {
    NativeAdhan.stopPreview({ notify: false }).catch(() => undefined);
  }
  if (sharedAudio) {
    try {
      sharedAudio.pause();
      sharedAudio.currentTime = 0;
    } catch {
      // ignore
    }
    sharedAudio = null;
  }
  currentTrackId = null;
  notifySubscribers();
  if (wasPlaying && dispatchDua && typeof window !== "undefined") {
    window.dispatchEvent(new Event("athar:adhan-stopped"));
  }
}

export async function playAdhanPreview(src: string, trackId: string): Promise<boolean> {
  if (typeof window === "undefined") return false;
  stopAdhanPreview(false);

  if (Capacitor.isNativePlatform() && src.includes("adhan-adel-katib")) {
    try {
      const isFajr = src.includes("fajr");
      await NativeAdhan.playPreview({ isFajr });
      currentTrackId = trackId;
      notifySubscribers();
      return true;
    } catch {
      stopAdhanPreview(false);
      return false;
    }
  }

  try {
    const audio = new Audio(src);
    sharedAudio = audio;
    currentTrackId = trackId;
    notifySubscribers();

    audio.onended = () => {
      stopAdhanPreview(true);
    };
    audio.onerror = () => {
      stopAdhanPreview(false);
    };

    await audio.play();
    return true;
  } catch {
    stopAdhanPreview(false);
    return false;
  }
}

function ensureGlobalStopListeners() {
  if (listenersInitialized || typeof window === "undefined") return;
  listenersInitialized = true;

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      stopAdhanPreview(false);
    }
  });

  window.addEventListener("pagehide", () => {
    stopAdhanPreview(false);
  });

  window.addEventListener("athar:adhan-stopped", () => {
    if (sharedAudio) {
      stopAdhanPreview(false);
    }
  });

  if (Capacitor.isNativePlatform()) {
    import("@capacitor/app")
      .then(({ App }) =>
        App.addListener("appStateChange", ({ isActive }) => {
          if (!isActive) {
            stopAdhanPreview(false);
          }
        })
      )
      .catch(() => undefined);
  }
}

export function useAdhanPreview() {
  const [playingTrackId, setPlayingTrackId] = useState<string | null>(currentTrackId);

  useEffect(() => {
    ensureGlobalStopListeners();
    subscribers.add(setPlayingTrackId);
    setPlayingTrackId(currentTrackId);
    return () => {
      subscribers.delete(setPlayingTrackId);
    };
  }, []);

  return {
    playingTrackId,
    isPlaying: playingTrackId !== null,
    playAdhanPreview,
    stopAdhanPreview,
  };
}
