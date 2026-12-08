"use client";

import type { CSSProperties } from "react";
import { useEffect, useState } from "react";
import {
  createInitialRainStickers,
  pickRandomSource,
  type RainSticker,
} from "@/lib/stickers/rain-config";
import styles from "./sticker-rain.module.css";

const DESKTOP_MQ = "(min-width: 900px)";

export function StickerRain() {
  const [isDesktop, setIsDesktop] = useState(false);
  const [isRainEnabled, setIsRainEnabled] = useState(true);
  const [rainStickers, setRainStickers] = useState<RainSticker[]>(() =>
    createInitialRainStickers(),
  );

  useEffect(() => {
    const media = window.matchMedia(DESKTOP_MQ);
    const sync = () => setIsDesktop(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  const leftStickers = rainStickers.filter((item) => item.side === "left");
  const rightStickers = rainStickers.filter((item) => item.side === "right");

  const handleStickerCycle = (stickerId: number) => {
    setRainStickers((prev) => {
      const usedSources = new Set(
        prev.filter((item) => item.id !== stickerId).map((item) => item.src),
      );
      const nextSource = pickRandomSource(usedSources);
      return prev.map((item) =>
        item.id === stickerId
          ? {
              ...item,
              src: nextSource,
              opacity: 0.16 + Math.random() * 0.18,
            }
          : item,
      );
    });
  };

  if (!isDesktop) return null;

  return (
    <>
      {isRainEnabled ? (
        <div className={styles.rainLayer} aria-hidden>
          <div className={styles.rainGutter}>
            {leftStickers.map((sticker) => (
              <RainStickerImage
                key={sticker.id}
                sticker={sticker}
                onCycle={handleStickerCycle}
              />
            ))}
          </div>
          <div className={styles.rainGutter}>
            {rightStickers.map((sticker) => (
              <RainStickerImage
                key={sticker.id}
                sticker={sticker}
                onCycle={handleStickerCycle}
              />
            ))}
          </div>
        </div>
      ) : null}

      <button
        type="button"
        onClick={() => setIsRainEnabled((prev) => !prev)}
        className={`${styles.rainToggle} ${isRainEnabled ? styles.rainToggleActive : ""}`}
        aria-pressed={isRainEnabled}
      >
        <span className={styles.rainToggleDot} aria-hidden />
        {isRainEnabled ? "스티커 비 끄기" : "스티커 비 켜기"}
      </button>
    </>
  );
}

function RainStickerImage({
  sticker,
  onCycle,
}: {
  sticker: RainSticker;
  onCycle: (id: number) => void;
}) {
  return (
    <img
      src={sticker.src}
      alt=""
      className={styles.rainSticker}
      onAnimationIteration={() => onCycle(sticker.id)}
      style={
        {
          left: `${sticker.left}%`,
          width: `${sticker.size}px`,
          animationDuration: `${sticker.duration}s`,
          animationDelay: `-${sticker.delay}s`,
          "--drift-x": `${sticker.drift}px`,
          "--spin": `${sticker.rotate}deg`,
          opacity: sticker.opacity,
        } as CSSProperties
      }
    />
  );
}
