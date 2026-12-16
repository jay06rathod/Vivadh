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
    "..OCCCCTTTCCCO..",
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

const EXPRESSION_BADGE = {
  smug: "¬‿¬",
  angry: "!!",
  confused: "?",
  eyeroll: "🙄",
  facepalm: "🤦",
  laughing: "HA",
  shock: "?!",
  frustrated: "💢",
  suspicious: "👀",
  distracted: "📱",
  excited: "⚡",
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
  expression = null, // "smug" | "angry" | "confused" | "eyeroll" | "facepalm" | "laughing" | "shock" | "frustrated" | "suspicious"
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

  // Periodic natural blink in non-thinking states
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
  const isBlinking = blink && !reducedMotion && !expression;

  const isShakeExpression = expression === "angry" || expression === "frustrated" || expression === "shock" || expression === "excited";
  const motionClass =
    reducedMotion
      ? ""
      : state === "speaking"
      ? "animate-pixel-speak"
      : state === "reacting" && isShakeExpression
      ? "animate-pixel-shake"
      : state === "reacting"
      ? "animate-pixel-react"
      : state === "idle" || state === "listening"
      ? "animate-pixel-bob"
      : "";

  const badgeText = reaction || (state === "reacting" && expression ? EXPRESSION_BADGE[expression] : null);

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

      {/* Reaction / Expression Pop-in */}
      {badgeText && (
        <div
          className="absolute -top-3 -right-1 px-1.5 py-0.5 bg-[#151518] border font-pixel text-[9px] font-bold leading-none rounded"
          style={{ borderColor: palette.P, color: palette.H }}
          aria-hidden="true"
        >
          {badgeText}
        </div>
      )}

      <svg
        width={size}
        height={size}
        viewBox="0 0 16 16"
        shapeRendering="crispEdges"
        className="pixel-sprite"
        role="img"
        aria-label={`${modelId} character avatar (${state}${expression ? `, ${expression}` : ""})`}
      >
        {grid.map((row, y) =>
          Array.from(row).map((cell, x) => {
            if (cell === ".") return null;

            let fill = palette[cell];
            if (cell === "E") {
              if (isBlinking || expression === "eyeroll" || expression === "laughing" || expression === "distracted") {
                fill = expression === "laughing" ? palette.D : palette.S;
              } else if (state === "thinking") {
                fill = palette.H;
              } else if (expression === "shock" || expression === "excited") {
                fill = "#ffffff";
              }
            }
            if (cell === "M") {
              if (isMouthOpen || expression === "laughing" || expression === "shock" || expression === "excited") {
                fill = palette.O;
              } else {
                fill = palette.D;
              }
            }

            return <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={fill} />;
          })
        )}

        {/* Inner mouth highlight pixel when speaking, laughing, or excited */}
        {(isMouthOpen || expression === "laughing" || expression === "excited") && (
          <rect x={7} y={8} width={1} height={1} fill={palette.H} opacity="0.55" />
        )}

        {/* Lightweight expression pixel overlays */}
        {expression === "smug" && (
          <>
            <rect x={6} y={5} width={1} height={1} fill={palette.D} />
            <rect x={9} y={5} width={1} height={1} fill={palette.D} />
            <rect x={9} y={7} width={1} height={1} fill={palette.O} />
          </>
        )}

        {(expression === "angry" || expression === "frustrated") && (
          <>
            <rect x={6} y={5} width={1} height={1} fill="#ef4444" />
            <rect x={9} y={5} width={1} height={1} fill="#ef4444" />
            {expression === "frustrated" && (
              <rect x={11} y={4} width={1} height={1} fill="#fb923c" />
            )}
          </>
        )}

        {expression === "eyeroll" && (
          <>
            <rect x={6} y={5} width={1} height={1} fill={palette.E} />
            <rect x={9} y={5} width={1} height={1} fill={palette.E} />
          </>
        )}

        {expression === "suspicious" && (
          <>
            <rect x={7} y={6} width={1} height={1} fill={palette.E} />
            <rect x={10} y={6} width={1} height={1} fill={palette.E} />
            <rect x={6} y={5} width={2} height={1} fill={palette.D} />
            <rect x={9} y={5} width={2} height={1} fill={palette.D} />
          </>
        )}

        {expression === "confused" && (
          <>
            <rect x={6} y={5} width={1} height={1} fill={palette.H} />
            <rect x={9} y={6} width={1} height={1} fill={palette.E} />
            <rect x={8} y={8} width={1} height={1} fill={palette.S} />
          </>
        )}

        {expression === "shock" && (
          <>
            <rect x={6} y={5} width={1} height={1} fill="#ffffff" />
            <rect x={9} y={5} width={1} height={1} fill="#ffffff" />
          </>
        )}

        {expression === "facepalm" && (
          <>
            <rect x={5} y={5} width={3} height={3} fill={palette.D} />
            <rect x={5} y={6} width={2} height={2} fill={palette.S} />
          </>
        )}

        {expression === "excited" && (
          <>
            <rect x={6} y={5} width={1} height={1} fill={palette.H} />
            <rect x={9} y={5} width={1} height={1} fill={palette.H} />
            <rect x={12} y={3} width={1} height={1} fill="#fde047" />
          </>
        )}

        {expression === "distracted" && (
          <>
            {/* Eyes looking down at phone */}
            <rect x={6} y={7} width={1} height={1} fill={palette.E} />
            <rect x={9} y={7} width={1} height={1} fill={palette.E} />
            {/* Pixel-art smartphone with bright scrolling feed */}
            <rect x={12} y={9} width={3} height={5} fill="#09090b" />
            <rect x={13} y={10} width={1} height={3} fill="#38bdf8" />
            <rect x={13} y={11} width={1} height={1} fill="#f0ece4" />
          </>
        )}
      </svg>
    </div>
  );
}
