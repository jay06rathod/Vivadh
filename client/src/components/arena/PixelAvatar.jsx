import { useEffect, useState } from "react";

const PALETTES = {
  llama: {
    O: "#070907",
    S: "#e8d5b7",
    D: "#bfa786",
    P: "#22c55e",
    H: "#86efac",
    C: "#14301c",
    T: "#4ade80",
    E: "#0c140e",
  },
  gemma: {
    O: "#090706",
    S: "#f0d3b8",
    D: "#c99f7d",
    P: "#f97316",
    H: "#fdba74",
    C: "#38180a",
    T: "#fb923c",
    E: "#160a05",
  },
  mixtral: {
    O: "#09060a",
    S: "#e4d2e8",
    D: "#b89bbf",
    P: "#c026d3",
    H: "#f0abfc",
    C: "#2a1230",
    T: "#d946ef",
    E: "#140818",
  },
  deepseek: {
    O: "#06070c",
    S: "#d7dcf5",
    D: "#9ea7d1",
    P: "#6366f1",
    H: "#a5b4fc",
    C: "#141638",
    T: "#818cf8",
    E: "#0a0c21",
  },
  user: {
    O: "#080808",
    S: "#f0ece4",
    D: "#bdb5a6",
    P: "#52525b",
    H: "#f0ece4",
    C: "#1c1c1e",
    T: "#a1a1aa",
    E: "#0a0a0a",
  },
};

const SPRITES = {
  llama: [
    "......OOOO......",
    ".....OPHHPO.....",
    "....OPPPPPPO....",
    "...OPPPPPPPPO...",
    "...OPSSSSSSPO...",
    "...OPSSSSSSPO...",
    "...OPSESSESPO...",
    "...OPSSSSSSPO...",
    "...OPSSMMSSPO...",
    "....ODDDDDDO....",
    "...OOTTTTTTOO...",
    "..OCCHCCCCCHCO..",
    "..OCCCCCCCCCCO..",
    "..OCCTCCCCCTCO..",
    "..OCCCCCCCCCCO..",
    "...OOOOOOOOOO...",
  ],
  gemma: [
    "...OO......OO...",
    "..OPHO....OHPO..",
    "..OPPPO..OPPPO..",
    "...OPPPPPPPPO...",
    "..OPPPSSSSPPPO..",
    "...OPSSSSSSPO...",
    "...OPSESSESPO...",
    "...OPSSSSSSPO...",
    "...OPSSMMSSPO...",
    "...OOTTTTTTTOO..",
    "..OOTTTCCCTTTO..",
    "..OCCCCTTCCCCO..",
    "..OCCCCCCCCCCO..",
    "..OCCCOOOCCCCO..",
    "..OCCCCCCCCCCO..",
    "...OOOOOOOOOO...",
  ],
  mixtral: [
    "....OOOOOOOO....",
    "...OPPPPPPPPO...",
    "..OPPHHHHHHPPO..",
    ".OPPPDDDDDDPPPO.",
    ".OPPDSSSSSSDPPO.",
    ".OPPDSSSSSSDPPO.",
    ".OPPDSEHHESDPPO.",
    ".OPPDSSSSSSDPPO.",
    ".OPPDDSSMMDDPPO.",
    "..OPTTTTTTTTPO..",
    "..OCCCCCCCCCCO..",
    ".OCCCHCCCCCHCCO.",
    ".OCCCCCCCCCCCCO.",
    ".OCCCTTTTTTCCCO.",
    "..OCCCCCCCCCCO..",
    "...OOOOOOOOOO...",
  ],
  deepseek: [
    ".......OO.......",
    "......OHHO......",
    "....OOOPPPOO....",
    "...OPPPPPPPPO...",
    "..OPCCCCCCCCPO..",
    "..OPSSDDDDSSPO..",
    "..OPSESSSSESPO..",
    "..OPSSSSSSSSPO..",
    "..OPSSSMMMSSPO..",
    "..OOTTTTTTTTOO..",
    ".OCCCCCCCCCCCCO.",
    ".OCCHCCCCCCCHCO.",
    ".OCCTTTTTTTTCCO.",
    ".OCCCCCCCCCCCCO.",
    "..OCCCCCCCCCCO..",
    "...OOOOOOOOOO...",
  ],
  user: [
    "................",
    "....OOOOOOOO....",
    "...OPHHHHHHPO...",
    "...OPPPPPPPPO...",
    "...OPSSSSSSPO...",
    "...OPSESSESPO...",
    "...OPSSSSSSPO...",
    "...OPSSMMSSPO...",
    "....ODDDDDDO....",
    "...OOTTTTTTOO...",
    "..OCCCCCCCCCCO..",
    "..OCCHCCCCCHCO..",
    "..OCCCCCCCCCCO..",
    "..OCCCCCCCCCCO..",
    "...OOOOOOOOOO...",
    "................",
  ],
};

function useReducedMotion() {
  const [reduced, setReduced] = useState(() =>
    typeof window !== "undefined" && window.matchMedia
      ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
      : false
  );

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = (e) => setReduced(e.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  return reduced;
}

export default function PixelAvatar({
  modelId = "llama",
  state = "idle", // "idle" | "thinking" | "speaking" | "listening" | "reacting" | "waiting"
  mouthOpen = false,
  reaction = null,
  size = 64,
  className = "",
}) {
  const reducedMotion = useReducedMotion();
  const palette = PALETTES[modelId] || PALETTES.llama;
  const grid = SPRITES[modelId] || SPRITES.llama;

  const [blink, setBlink] = useState(false);
  const [autoMouth, setAutoMouth] = useState(false);

  // Periodic natural blink in non-speaking states
  useEffect(() => {
    if (reducedMotion || state === "thinking") return;
    let resetTimer;
    const interval = setInterval(() => {
      setBlink(true);
      resetTimer = setTimeout(() => setBlink(false), 140);
    }, 3400);
    return () => {
      clearInterval(interval);
      clearTimeout(resetTimer);
    };
  }, [reducedMotion, state]);

  // Fallback mouth animation when speaking without audio boundary ticks
  useEffect(() => {
    if (reducedMotion || state !== "speaking") return;
    const interval = setInterval(() => {
      setAutoMouth((prev) => !prev);
    }, 150);
    return () => clearInterval(interval);
  }, [reducedMotion, state]);

  const isMouthOpen = state === "speaking" && !reducedMotion && (mouthOpen || autoMouth);
  const isBlinking = blink && !reducedMotion;

  const motionClass =
    reducedMotion
      ? ""
      : state === "speaking"
      ? "animate-pixel-speak"
      : state === "reacting"
      ? "animate-pixel-react"
      : state === "idle" || state === "listening"
      ? "animate-pixel-bob"
      : "";

  return (
    <div
      className={`relative inline-flex items-center justify-center select-none ${motionClass} ${className}`}
      style={{ width: size, height: size }}
    >
      {/* Thinking Dots */}
      {state === "thinking" && (
        <div
          className="absolute -top-3 right-0 flex items-center gap-0.5 px-1.5 py-0.5 bg-[#111] border border-[#2a2a2a] rounded"
          aria-hidden="true"
        >
          <span className="w-1 h-1 bg-[#f0ece4] animate-pixel-dot-1" />
          <span className="w-1 h-1 bg-[#f0ece4] animate-pixel-dot-2" />
          <span className="w-1 h-1 bg-[#f0ece4] animate-pixel-dot-3" />
        </div>
      )}

      {/* Reaction Pop-in */}
      {reaction && (
        <div
          className="absolute -top-3 -right-1 px-1.5 py-0.5 bg-[#151518] border font-pixel text-[9px] font-bold leading-none rounded"
          style={{ borderColor: palette.P, color: palette.H }}
          aria-hidden="true"
        >
          {reaction}
        </div>
      )}

      <svg
        width={size}
        height={size}
        viewBox="0 0 16 16"
        shapeRendering="crispEdges"
        className="pixel-sprite"
        role="img"
        aria-label={`${modelId} character avatar (${state})`}
      >
        {grid.map((row, y) =>
          Array.from(row).map((cell, x) => {
            if (cell === ".") return null;

            let fill = palette[cell];
            if (cell === "E") {
              if (isBlinking) {
                fill = palette.S;
              } else if (state === "thinking") {
                fill = palette.H;
              }
            }
            if (cell === "M") {
              fill = isMouthOpen ? palette.O : palette.D;
            }

            return <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={fill} />;
          })
        )}

        {/* Inner mouth highlight pixel when speaking */}
        {isMouthOpen && (
          <rect x={7} y={8} width={1} height={1} fill={palette.H} opacity="0.55" />
        )}
      </svg>
    </div>
  );
}
