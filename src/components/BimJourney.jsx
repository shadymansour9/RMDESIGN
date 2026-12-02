import React, { useEffect, useRef, useState } from "react";
import {
  motion,
  useScroll,
  useMotionValueEvent,
  useInView,
  useReducedMotion,
} from "framer-motion";
import "./BimJourney.css";

/**
 * "The Revit workflow" — a scroll-driven section for the courses page.
 * An isometric apartment model is drawn in code and assembled stage by stage
 * (grids → walls → casework → annotation → sheets → render) as the visitor scrolls,
 * inside a stylised BIM workspace. Purely illustrative: no external assets.
 */

const STAGES = 6;

/* ---------- Isometric geometry ---------- */
const K = 24;
const C = 0.8660254;
const P = (x, y, z = 0) => [(x - y) * C * K, (x + y) * 0.5 * K - z * K];
const fmt = (p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`;
const poly = (pts) => `M${pts.map((q) => fmt(P(...q))).join("L")}Z`;
const seg = (a, b) => `M${fmt(P(...a))}L${fmt(P(...b))}`;

function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `rgb(${ch((n >> 16) & 255)},${ch((n >> 8) & 255)},${ch(n & 255)})`;
}

/** Axis-aligned box → its three faces visible from the viewer (+x, +y, top). */
function box(stage, [x, y, z], [dx, dy, dz], color, extra = {}) {
  const x1 = x + dx;
  const y1 = y + dy;
  const z1 = z + dz;
  return {
    stage,
    faces: [
      { d: poly([[x1, y, z], [x1, y1, z], [x1, y1, z1], [x1, y, z1]]), c: shade(color, 0.74), w: "r" },
      { d: poly([[x, y1, z], [x1, y1, z], [x1, y1, z1], [x, y1, z1]]), c: shade(color, 0.88), w: "f" },
      { d: poly([[x, y, z1], [x1, y, z1], [x1, y1, z1], [x, y1, z1]]), c: shade(color, 1.06), w: "t", ...extra.top },
    ],
  };
}
const flat = (stage, pts, color, cls) => ({ stage, faces: [{ d: poly(pts), c: color, w: "t", cls }] });

const PLASTER = "#E9E1D5";
const OAK = "#C7A27A";
const WALNUT = "#5A4636";
const LINEN = "#D9CDBD";

/* Painter's order: back to front. */
const MODEL = [
  box(2, [-0.25, -0.25, -0.4], [10.5, 8.5, 0.4], OAK), // slab, top = floor
  box(2, [-0.25, -0.25, 0], [0.25, 8.25, 3], PLASTER), // wall along x = 0
  box(2, [0, -0.25, 0], [10, 0.25, 3], PLASTER), // wall along y = 0
  flat(2, [[1.4, 0, 0.9], [4, 0, 0.9], [4, 0, 2.5], [1.4, 0, 2.5]], "#F3DAAE", "glass"),
  flat(2, [[7.2, 0, 0.9], [9.2, 0, 0.9], [9.2, 0, 2.5], [7.2, 0, 2.5]], "#F3DAAE", "glass"),
  flat(2, [[0, 1.2, 0.2], [0, 3.6, 0.2], [0, 3.6, 2.5], [0, 1.2, 2.5]], "#F3DAAE", "glass"),
  flat(3, [[0.8, 0.9, 0.01], [4.8, 0.9, 0.01], [4.8, 4.3, 0.01], [0.8, 4.3, 0.01]], LINEN, "rug"),
  box(3, [1, 1.0, 0], [3.4, 0.35, 0.9], "#8E8477"), // sofa back
  box(3, [1, 1.0, 0], [0.3, 1.2, 0.62], "#8E8477"),
  box(3, [1.3, 1.35, 0], [2.8, 0.85, 0.42], "#A69C8E"), // seat
  box(3, [4.1, 1.0, 0], [0.3, 1.2, 0.62], "#8E8477"),
  box(3, [2, 2.9, 0], [1.4, 0.8, 0.36], WALNUT), // coffee table
  box(3, [0, 4.4, 0], [0.7, 3.4, 0.9], "#E6DED2"), // kitchen base
  box(3, [0, 4.35, 0.9], [0.76, 3.5, 0.06], "#2E2B28"), // worktop
  box(3, [0, 4.4, 1.7], [0.4, 3.4, 0.75], "#E6DED2"), // upper cabinets
  box(2, [6, 0, 0], [0.15, 3.4, 3], PLASTER), // partition
  box(3, [6.9, 0.05, 0], [2.6, 0.2, 1.1], "#6B5A48"), // headboard
  box(3, [6.3, 0.15, 0], [0.5, 0.45, 0.5], WALNUT),
  box(3, [7, 0.25, 0], [2.4, 2.3, 0.32], "#6B5A48"), // bed frame
  box(3, [7.05, 0.3, 0.32], [2.3, 2.15, 0.22], "#F2EEE8"), // mattress
  box(3, [7.05, 1.2, 0.54], [2.3, 1.25, 0.06], "#CDBBA3"), // throw
  box(3, [9.55, 0.15, 0], [0.4, 0.45, 0.5], WALNUT),
  box(3, [2.1, 5.3, 0], [2.4, 1, 0.92], WALNUT), // island
  box(3, [2.05, 5.25, 0.92], [2.5, 1.1, 0.06], "#EEE8DF"),
  box(3, [3.1, 5.6, 2.0], [0.4, 0.4, 0.22], "#B08856"), // pendant
  box(3, [7.1, 4.1, 0], [2.7, 0.6, 2.3], "#D8CEC1"), // wardrobe (casework)
  box(2, [0, 8, 0], [10, 0.25, 0.55], PLASTER, { top: { cls: "cut" } }), // cut walls (section)
  box(2, [10, -0.25, 0], [0.25, 8.5, 0.55], PLASTER, { top: { cls: "cut" } }),
];

const GRID_X = [[0, "1"], [6, "2"], [10, "3"]];
const GRID_Y = [[0, "A"], [4, "B"], [8, "C"]];

const TABS = ["Grid", "Model", "Casework", "Annotate", "Sheets", "Render"];
const TOOLS = ["Grid", "Wall", "Component", "Dimension", "Sheet", "Render"];
const CURSOR = [
  [26, 70], [56, 30], [38, 60], [66, 80], [84, 84], [52, 44],
];

const COPY = {
  he: {
    eyebrow: "ככה עובדים במשרד",
    title: ["מקו הרשת הראשון —", "לסט תוכניות מלא."],
    sub: "בקורסים של RM לומדים לבנות פרויקט כמו שבונים אותו במשרד אדריכלים: שלב אחרי שלב, במודל אחד מדויק.",
    cta: "השאירו פרטים לקורס",
    steps: [
      ["רשת ומפלסים", "שלד מדויק שכל הפרויקט נשען עליו — צירים, מפלסים ונקודות ייחוס."],
      ["קירות, רצפות ופתחים", "בונים את המעטפת בשכבות אמיתיות, עם חלונות ודלתות במקום הנכון."],
      ["נגרות וריהוט", "מטבחים, ארונות וריהוט כמשפחות פרמטריות — מהמודל ועד הייצור."],
      ["מידות ותיוג", "מידות, תיוג חללים ושטחים — המודל מתחיל לדבר בשפה של משרד."],
      ["גיליונות ותיעוד", "סט תוכניות מסודר עם כותרות, קנה מידה ומספור — מוכן להגשה."],
      ["הדמיה ותיק עבודות", "אור, חומרים והדמיה — ופרויקט שאפשר להציג בגאווה בראיון עבודה."],
    ],
  },
  en: {
    eyebrow: "How studios really work",
    title: ["From the first grid line —", "to a full set of drawings."],
    sub: "In RM's courses you learn to build a project the way architecture studios do: stage by stage, in one precise model.",
    cta: "Get the course details",
    steps: [
      ["Grids & levels", "The precise skeleton the whole project rests on — axes, levels and reference points."],
      ["Walls, floors & openings", "Build the envelope in real layered assemblies, with windows and doors in the right place."],
      ["Casework & furniture", "Kitchens, wardrobes and furniture as parametric families — from model to fabrication."],
      ["Dimensions & tags", "Dimensions, room tags and areas — the model starts speaking studio language."],
      ["Sheets & documentation", "An organised drawing set with title blocks, scales and numbering — ready to submit."],
      ["Render & portfolio", "Light, materials and rendering — a project you can proudly present at an interview."],
    ],
  },
};

const pad = (n) => String(n).padStart(2, "0");

/**
 * hero: when set, the section is the top of the page — no scroll pinning; the six
 * stages play by themselves (and loop) and clicking a step jumps to it.
 * hero = { eyebrow?, sub? } overrides those texts (e.g. from the admin).
 */
export default function BimJourney({ lang = "en", onBook, hero = null }) {
  const copy = COPY[lang === "he" ? "he" : "en"];
  const isHero = !!hero;
  const eyebrow = (isHero && hero.eyebrow) || copy.eyebrow;
  const sub = (isHero && hero.sub) || copy.sub;
  const reduced = useReducedMotion();
  const ref = useRef(null);
  const inView = useInView(ref, { amount: 0.12 });
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });

  const [scrollStage, setScrollStage] = useState(0);
  useMotionValueEvent(scrollYProgress, "change", (p) => {
    if (isHero) return;
    const s = Math.min(STAGES, Math.max(1, Math.floor((p / 0.92) * STAGES) + 1));
    setScrollStage(s);
  });

  // Hero: autoplay through the stages, hold the render, then start over.
  const [autoStage, setAutoStage] = useState(0);
  const [autoplay, setAutoplay] = useState(true);
  useEffect(() => {
    if (!isHero || reduced || !autoplay) return undefined;
    const delay = autoStage === 0 ? 700 : autoStage >= STAGES ? 5200 : 2300;
    const id = setTimeout(() => setAutoStage((s) => (s >= STAGES ? 1 : s + 1)), delay);
    return () => clearTimeout(id);
  }, [isHero, reduced, autoplay, autoStage]);

  const stage = reduced
    ? STAGES
    : isHero
      ? autoStage
      : Math.max(scrollStage, inView ? 1 : 0);
  const active = Math.max(stage, 1);
  const onClasses = Array.from({ length: stage }, (_, i) => `on-${i + 1}`).join(" ");

  const goToStage = (n) => {
    if (isHero) {
      setAutoplay(false);
      setAutoStage(n);
      return;
    }
    const el = ref.current;
    if (!el || reduced) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const span = el.offsetHeight - window.innerHeight;
    const y = top + span * 0.92 * ((n - 0.5) / STAGES);
    if (window.__lenis) window.__lenis.scrollTo(y, { duration: 1.1 });
    else window.scrollTo({ top: y, behavior: "smooth" });
  };

  const TitleTag = isHero ? "h1" : "h2";

  // Stagger the draw-in of elements within the same stage.
  const perStage = {};
  const delayOf = (s) => {
    perStage[s] = (perStage[s] || 0) + 1;
    return `${(perStage[s] - 1) * 45}ms`;
  };

  return (
    <section
      ref={ref}
      className={`rm-bim ${isHero ? "rm-bim--hero" : ""} ${reduced ? "is-static" : ""}`}
      aria-label={copy.title.join(" ")}
    >
      <div className="rm-bim__sticky">
        <div className="rm-bim__glow" aria-hidden />
        <div className="rm-bim__layout">
          {/* ---------- Copy + steps ---------- */}
          <div className="rm-bim__copy">
            <span className="rm-bim__eyebrow">{eyebrow}</span>
            <TitleTag className="rm-bim__title">
              <span>{copy.title[0]}</span>
              <em>{copy.title[1]}</em>
            </TitleTag>
            <p className="rm-bim__sub">{sub}</p>

            <ol className="rm-bim__steps">
              {copy.steps.map(([title, body], i) => {
                const n = i + 1;
                const state = n === active ? "is-active" : n < active ? "is-done" : "";
                return (
                  <li key={n} className={`rm-bim__step ${state}`}>
                    <button type="button" onClick={() => goToStage(n)} aria-current={n === active ? "step" : undefined}>
                      <span className="rm-bim__step-num">{pad(n)}</span>
                      <span className="rm-bim__step-title">{title}</span>
                    </button>
                    <div className="rm-bim__step-body">
                      <p>{body}</p>
                    </div>
                  </li>
                );
              })}
            </ol>

            {/* Mobile: only the active step is shown under the model */}
            <div className="rm-bim__mobile-step" aria-live="polite">
              <span className="rm-bim__step-num">{pad(active)} / {pad(STAGES)}</span>
              <strong>{copy.steps[active - 1][0]}</strong>
              <p>{copy.steps[active - 1][1]}</p>
            </div>

            {onBook && (
              <button type="button" className="rm-bim__cta" onClick={onBook}>
                <span>{copy.cta}</span>
                <i aria-hidden>{lang === "he" ? "←" : "→"}</i>
              </button>
            )}
          </div>

          {/* ---------- Workspace ---------- */}
          <div className={`rm-bim__ws ${onClasses}`} dir="ltr" aria-hidden>
            <div className="rm-bim__bar">
              <span className="rm-bim__dots"><i /><i /><i /></span>
              <span className="rm-bim__file">RM_Apartment_Model.rvt</span>
              <nav className="rm-bim__tabs">
                {TABS.map((t, i) => (
                  <span key={t} className={i + 1 === active ? "is-active" : i + 1 < active ? "is-done" : ""}>{t}</span>
                ))}
              </nav>
            </div>

            <div className="rm-bim__canvas">
              <svg className="rm-bim__svg" viewBox="-262 -122 564 404" preserveAspectRatio="xMidYMid meet">
                <defs>
                  <pattern id="rm-bim-hatch" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                    <line x1="0" y1="0" x2="0" y2="5" stroke="#B08856" strokeWidth="1" />
                  </pattern>
                  <radialGradient id="rm-bim-lamp">
                    <stop offset="0" stopColor="#FFD9A0" stopOpacity="0.85" />
                    <stop offset="1" stopColor="#FFD9A0" stopOpacity="0" />
                  </radialGradient>
                  <radialGradient id="rm-bim-sun">
                    <stop offset="0" stopColor="#FFE7BF" stopOpacity="0.55" />
                    <stop offset="1" stopColor="#FFE7BF" stopOpacity="0" />
                  </radialGradient>
                </defs>

                {/* Stage 1 — grids & levels */}
                <g className="rm-bim__el rm-bim__grid s1">
                  {GRID_X.map(([x, label]) => {
                    const end = P(x, -1.7);
                    return (
                      <g key={label}>
                        <path className="ln" d={seg([x, -1.3], [x, 9.6])} pathLength="1" style={{ transitionDelay: delayOf(1) }} />
                        <circle cx={end[0]} cy={end[1]} r="8.5" />
                        <text x={end[0]} y={end[1] + 3.2}>{label}</text>
                      </g>
                    );
                  })}
                  {GRID_Y.map(([y, label]) => {
                    const end = P(-1.7, y);
                    return (
                      <g key={label}>
                        <path className="ln" d={seg([-1.3, y], [11.6, y])} pathLength="1" style={{ transitionDelay: delayOf(1) }} />
                        <circle cx={end[0]} cy={end[1]} r="8.5" />
                        <text x={end[0]} y={end[1] + 3.2}>{label}</text>
                      </g>
                    );
                  })}
                  <g className="rm-bim__level">
                    <path d={`M${fmt(P(-0.25, -0.25, 3))}h-46`} />
                    <text x={P(-0.25, -0.25, 3)[0] - 48} y={P(-0.25, -0.25, 3)[1] - 4}>LEVEL 2 · +3.00</text>
                    <path d={`M${fmt(P(-0.25, 8, 0))}h-30`} />
                    <text x={P(-0.25, 8, 0)[0] - 32} y={P(-0.25, 8, 0)[1] - 4}>LEVEL 1 · ±0.00</text>
                  </g>
                </g>

                {/* Stages 2–3 — the model itself */}
                {MODEL.map((el, i) => (
                  <g key={i} className={`rm-bim__el s${el.stage}`} style={{ "--d": delayOf(el.stage) }}>
                    {el.faces.map((f, j) => (
                      <path
                        key={j}
                        d={f.d}
                        pathLength="1"
                        className={`rm-bim__face ln w-${f.w} ${f.cls || ""}`}
                        style={{ "--c": f.c }}
                      />
                    ))}
                  </g>
                ))}
                <g className="rm-bim__el s3">
                  <path className="rm-bim__wire ln" d={seg([3.3, 5.8, 3], [3.3, 5.8, 2.22])} pathLength="1" />
                </g>

                {/* Stage 6 — light */}
                <g className="rm-bim__light s6">
                  <ellipse cx={P(3.3, 5.8, 1.2)[0]} cy={P(3.3, 5.8, 1.2)[1]} rx="62" ry="44" fill="url(#rm-bim-lamp)" />
                  <ellipse cx={P(2.7, 1.6, 0)[0]} cy={P(2.7, 1.6, 0)[1]} rx="96" ry="44" fill="url(#rm-bim-sun)" />
                  <ellipse cx={P(8.2, 1.6, 0)[0]} cy={P(8.2, 1.6, 0)[1]} rx="70" ry="34" fill="url(#rm-bim-sun)" />
                </g>

                {/* Stage 4 — annotation */}
                <g className="rm-bim__el rm-bim__anno s4">
                  {[0, 6, 10].map((x) => (
                    <path key={`ex${x}`} d={seg([x, 8.4], [x, 9.35])} />
                  ))}
                  <path d={seg([0, 9.1], [10, 9.1])} />
                  {[0, 6, 10].map((x) => (
                    <path key={`tk${x}`} d={seg([x - 0.18, 9.1 - 0.18], [x + 0.18, 9.1 + 0.18])} className="tick" />
                  ))}
                  {[[3, "6000"], [8, "4000"]].map(([x, t]) => {
                    const p = P(x, 9.55);
                    return <text key={t} transform={`translate(${p[0].toFixed(1)},${p[1].toFixed(1)}) rotate(30)`}>{t}</text>;
                  })}
                  {[0, 8].map((y) => (
                    <path key={`ey${y}`} d={seg([10.4, y], [11.35, y])} />
                  ))}
                  <path d={seg([11.1, 0], [11.1, 8])} />
                  {[0, 8].map((y) => (
                    <path key={`ty${y}`} d={seg([11.1 - 0.18, y + 0.18], [11.1 + 0.18, y - 0.18])} className="tick" />
                  ))}
                  {(() => {
                    const p = P(11.55, 4);
                    return <text transform={`translate(${p[0].toFixed(1)},${p[1].toFixed(1)}) rotate(-30)`}>8000</text>;
                  })()}
                  <RoomTag at={P(4.3, 7.2, 0)} name="LIVING · KITCHEN" area="46.5 m²" />
                  <RoomTag at={P(8.3, 3.1, 0)} name="BEDROOM" area="15.6 m²" />
                  {(() => {
                    const a = P(5, -1.2);
                    const b = P(5, 9.4);
                    return (
                      <g className="rm-bim__section">
                        <path d={`M${fmt(a)}L${fmt(b)}`} />
                        <circle cx={b[0]} cy={b[1]} r="9" />
                        <text x={b[0]} y={b[1] + 3}>A</text>
                      </g>
                    );
                  })()}
                </g>

                {/* Stage 5 — sheet */}
                <g className="rm-bim__el rm-bim__sheet s5">
                  <rect x="-252" y="-113" width="544" height="386" />
                  <rect x="-246" y="-107" width="532" height="374" className="inner" />
                  <g transform="translate(166 208)">
                    <rect width="120" height="59" className="tb" />
                    <path d="M0 20h120M0 40h120M70 40v19" />
                    <text x="8" y="13" className="tb-studio">RM DESIGN STUDIO</text>
                    <text x="8" y="33">APARTMENT · PLAN</text>
                    <text x="8" y="53">SCALE 1:50</text>
                    <text x="78" y="54" className="tb-num">A-101</text>
                  </g>
                  <g transform="translate(262 -84)" className="rm-bim__north">
                    <circle r="11" />
                    <path d="M0 -9L4 6L0 3L-4 6Z" />
                    <text y="-14">N</text>
                  </g>
                </g>
              </svg>

              <span
                className="rm-bim__cursor"
                style={{ left: `${CURSOR[active - 1][0]}%`, top: `${CURSOR[active - 1][1]}%` }}
              >
                <i />
                <b>{TOOLS[active - 1]}</b>
              </span>
            </div>

            <div className="rm-bim__status">
              <span>LEVEL 1</span>
              <span>1 : 50</span>
              <span className="rm-bim__status-stage">{TABS[active - 1].toUpperCase()}</span>
              <span className="rm-bim__status-count">{pad(active)} / {pad(STAGES)}</span>
              <span className="rm-bim__progress">
                <motion.i animate={{ scaleX: active / STAGES }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }} />
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function RoomTag({ at, name, area }) {
  const w = Math.max(name.length, area.length) * 4.6 + 14;
  return (
    <g className="rm-bim__tag" transform={`translate(${at[0].toFixed(1)} ${at[1].toFixed(1)})`}>
      <rect x={-w / 2} y="-13" width={w} height="26" rx="3" />
      <text y="-2">{name}</text>
      <text y="9" className="area">{area}</text>
    </g>
  );
}
