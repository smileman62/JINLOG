export const rainStickerSources = [
  "/apple.png",
  "/BT.png",
  "/corn.png",
  "/diamondSword.png",
  "/fineMeal.png",
  "/gojo.png",
  "/helldivers1.png",
  "/helldivers2.png",
  "/ironPickaxe.png",
  "/LavishMeal.png",
  "/mariomushroom.png",
  "/Muffalo.png",
  "/naruto.png",
  "/narutoTomo.png",
  "/potato.png",
  "/react.png",
  "/simpleMeal.png",
  "/steve.png",
  "/typescript.png",
];

export type RainSticker = {
  id: number;
  src: string;
  left: number;
  size: number;
  duration: number;
  delay: number;
  drift: number;
  rotate: number;
  opacity: number;
  side: "left" | "right";
};

export function shuffle<T>(items: T[]) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function createRainSticker(
  id: number,
  src: string,
  side: "left" | "right",
): RainSticker {
  return {
    id,
    src,
    side,
    // 거터 가장자리에서만 살짝 안쪽으로 (기존 8~78% → 12~72%)
    left: 12 + Math.random() * 60,
    size: 48 + Math.random() * 20,
    duration: 20 + Math.random() * 50,
    delay: Math.random() * 12,
    drift: -8 + Math.random() * 16,
    rotate: -10 + Math.random() * 20,
    opacity: 0.16 + Math.random() * 0.18,
  };
}

export function pickRandomSource(excluding: Set<string>) {
  const available = rainStickerSources.filter((src) => !excluding.has(src));
  const pool = available.length > 0 ? available : rainStickerSources;
  return pool[Math.floor(Math.random() * pool.length)];
}

export function createInitialRainStickers(countPerSide = 5) {
  const shuffledSources = shuffle(rainStickerSources);
  const stickers: RainSticker[] = [];

  for (let i = 0; i < countPerSide; i += 1) {
    stickers.push(
      createRainSticker(i, shuffledSources[i % shuffledSources.length], "left"),
    );
    stickers.push(
      createRainSticker(
        i + countPerSide,
        shuffledSources[(i + countPerSide) % shuffledSources.length],
        "right",
      ),
    );
  }

  return stickers;
}
