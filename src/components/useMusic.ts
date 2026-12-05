"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const SRC = "/music/track.mp3";
const VOLUME = 0.5;
const FADE_MS = 800;
const KEY = "wrapped-music";

/**
 * Música de fondo en bucle. Empieza apagada: los navegadores bloquean el audio hasta que el
 * usuario toca algo, y la preferencia se recuerda para la próxima vez.
 */
export function useMusic() {
  const audio = useRef<HTMLAudioElement | null>(null);
  const fade = useRef(0);
  const [on, setOn] = useState(false);

  const ramp = useCallback((to: number, then?: () => void) => {
    const a = audio.current;
    if (!a) return;
    cancelAnimationFrame(fade.current);
    const from = a.volume;
    const start = performance.now();
    const step = (now: number) => {
      const p = Math.min((now - start) / FADE_MS, 1);
      a.volume = from + (to - from) * p;
      if (p < 1) fade.current = requestAnimationFrame(step);
      else then?.();
    };
    fade.current = requestAnimationFrame(step);
  }, []);

  const play = useCallback(async () => {
    audio.current ??= Object.assign(new Audio(SRC), { loop: true, volume: 0 });
    try {
      await audio.current.play();
      ramp(VOLUME);
      setOn(true);
      localStorage.setItem(KEY, "1");
    } catch {
      setOn(false); // sin permiso de autoplay o sin archivo
    }
  }, [ramp]);

  const stop = useCallback(() => {
    setOn(false);
    localStorage.setItem(KEY, "0");
    ramp(0, () => audio.current?.pause());
  }, [ramp]);

  // Si la última vez estaba encendida, se intenta reanudar (falla en silencio si el navegador no deja).
  useEffect(() => {
    // play() cambia el estado después de un await, no durante el efecto.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (localStorage.getItem(KEY) === "1") void play();
    return () => {
      cancelAnimationFrame(fade.current);
      audio.current?.pause();
    };
  }, [play]);

  return { on, toggle: on ? stop : play };
}
