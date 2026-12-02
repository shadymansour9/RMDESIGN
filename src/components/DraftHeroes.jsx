import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence, useInView, useReducedMotion, animate } from "framer-motion";
import "./DraftHeroes.css";

/**
 * "Drafting table" heroes — the same visual language as the home building and the
 * courses BIM model: dark grid, bronze hairlines, a workspace window, autoplay.
 *
 *   <ProjectsHero />  project covers cycle as numbered drawing sheets (A-101…)
 *   <AboutHero />     a render annotated with "light · proportion · material" + stats
 *   <AwardsHero />    the competition image turns from a line sketch into the render
 */

const ease = [0.22, 1, 0.36, 1];
const pad = (n) => String(n).padStart(2, "0");

export function scrollToSelector(selector) {
  const el = document.querySelector(selector);
  if (!el) return;
  const y = el.getBoundingClientRect().top + window.scrollY - 70;
  if (window.__lenis) window.__lenis.scrollTo(y, { duration: 1.2 });
  else window.scrollTo({ top: y, behavior: "smooth" });
}

/** setInterval-like stepper: calls next() every `ms` unless disabled. Restarts when `key` changes. */
function useAutoStep(ms, next, enabled, key) {
  const saved = useRef(next);
  saved.current = next;
  useEffect(() => {
    if (!enabled) return undefined;
    const id = setTimeout(() => saved.current(), ms);
    return () => clearTimeout(id);
  }, [ms, enabled, key]);
}

/* ---------------------------------------------------------------- shell */

function Shell({ className = "", label, copy, children }) {
  return (
    <section className={`rm-dh ${className}`} aria-label={label}>
      <div className="rm-dh__glow" aria-hidden />
      <div className="rm-dh__layout">
        <motion.div
          className="rm-dh__copy"
          initial="hidden"
          animate="show"
          variants={{ show: { transition: { staggerChildren: 0.09, delayChildren: 0.25 } } }}
        >
          {copy}
        </motion.div>
        <motion.div
          className="rm-dh__stage"
          initial={{ opacity: 0, y: 28 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1.1, ease, delay: 0.35 }}
        >
          {children}
        </motion.div>
      </div>
    </section>
  );
}

const item = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.8, ease } },
};

function Eyebrow({ children }) {
  return <motion.span variants={item} className="rm-dh__eyebrow">{children}</motion.span>;
}

function Title({ children }) {
  return <motion.h1 variants={item} className="rm-dh__title">{children}</motion.h1>;
}

function Cta({ children, onClick, lang }) {
  return (
    <motion.button variants={item} type="button" className="rm-dh__cta" onClick={onClick}>
      <span>{children}</span>
      <i aria-hidden>{lang === "he" ? "↙" : "↘"}</i>
    </motion.button>
  );
}

/** The workspace window: title bar with tabs, a canvas, and a status bar with a progress line. */
function Window({ file, tabs = [], active = -1, onTab, status = [], count, progressKey, progressMs, progress, children }) {
  return (
    <div className="rm-dh__ws" dir="ltr">
      <div className="rm-dh__bar">
        <span className="rm-dh__dots"><i /><i /><i /></span>
        <span className="rm-dh__file">{file}</span>
        {tabs.length > 0 && (
          <nav className="rm-dh__tabs">
            {tabs.map((t, i) => (
              <button
                key={t}
                type="button"
                className={i === active ? "is-active" : ""}
                onClick={() => onTab && onTab(i)}
                tabIndex={onTab ? 0 : -1}
              >
                <span dir="auto">{t}</span>
              </button>
            ))}
          </nav>
        )}
      </div>
      <div className="rm-dh__canvas">{children}</div>
      <div className="rm-dh__status">
        {status.map((s, i) => (
          <span key={i} className={i === status.length - 1 ? "is-hl" : ""}>{s}</span>
        ))}
        {count && <span className="rm-dh__count">{count}</span>}
        <span className="rm-dh__progress">
          {progressMs ? (
            <motion.i
              key={progressKey}
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: progressMs / 1000, ease: "linear" }}
            />
          ) : (
            <motion.i animate={{ scaleX: progress ?? 1 }} transition={{ duration: 0.8, ease }} />
          )}
        </span>
      </div>
    </div>
  );
}

/* ============================================================ PROJECTS */

const SHEET_MS = 4200;

export function ProjectsHero({ lang, items = [], eyebrow, title1, title2, body, cta, onBrowse }) {
  const reduced = useReducedMotion();
  const sheets = items.filter((p) => p.image).slice(0, 6);
  const [idx, setIdx] = useState(0);
  const n = sheets.length;
  const cur = n ? sheets[Math.min(idx, n - 1)] : null;

  useAutoStep(SHEET_MS, () => setIdx((i) => (i + 1) % Math.max(n, 1)), !reduced && n > 1, idx);

  return (
    <Shell
      className="rm-dh--projects"
      label={`${title1} ${title2}`}
      copy={
        <>
          <Eyebrow>{eyebrow}</Eyebrow>
          <Title>
            <span>{title1}</span> <em>{title2}</em>
          </Title>
          <motion.p variants={item} className="rm-dh__sub">{body}</motion.p>
          {cur && (
            <motion.div variants={item} className="rm-dh__now" aria-live="polite">
              <span className="rm-dh__now-num">{pad(idx + 1)} / {pad(n)}</span>
              <AnimatePresence mode="wait">
                <motion.span
                  key={cur.id}
                  className="rm-dh__now-title"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.45, ease }}
                >
                  {cur.title}
                  <small>{[cur.category, cur.year].filter(Boolean).join(" · ")}</small>
                </motion.span>
              </AnimatePresence>
            </motion.div>
          )}
          {onBrowse && <Cta onClick={onBrowse} lang={lang}>{cta}</Cta>}
        </>
      }
    >
      <Window
        file="RM_Portfolio.sheets"
        tabs={sheets.map((_, i) => `A-1${pad(i + 1)}`)}
        active={idx}
        onTab={setIdx}
        status={["PORTFOLIO", "1 : 100", (cur?.categoryKey || "").toUpperCase()]}
        count={n ? `${pad(idx + 1)} / ${pad(n)}` : ""}
        progressKey={idx}
        progressMs={!reduced && n > 1 ? SHEET_MS : 0}
      >
        <div className="rm-dh-sheets">
          <span className="rm-dh-sheets__back rm-dh-sheets__back--2" aria-hidden />
          <span className="rm-dh-sheets__back rm-dh-sheets__back--1" aria-hidden />

          {cur ? (
            <Link to={`/projects/${cur.slug || cur.id}`} className="rm-dh-sheet" data-cursor="hover">
              <div className="rm-dh-sheet__img">
                <AnimatePresence initial={false}>
                  <motion.img
                    key={cur.id}
                    src={cur.image}
                    alt={cur.title}
                    initial={reduced ? false : { clipPath: "inset(0 100% 0 0)" }}
                    animate={{ clipPath: "inset(0 0% 0 0)" }}
                    exit={{ opacity: 0, transition: { duration: 0.6, delay: 0.9 } }}
                    transition={{ duration: 1.1, ease }}
                  />
                </AnimatePresence>
                <span className="rm-dh-sheet__crop rm-dh-sheet__crop--tl" />
                <span className="rm-dh-sheet__crop rm-dh-sheet__crop--br" />
              </div>

              <div className="rm-dh-sheet__block">
                <span>RM DESIGN STUDIO</span>
                <strong dir="auto">{cur.title}</strong>
                <span className="rm-dh-sheet__row">
                  <em dir="auto">{[cur.category, cur.year].filter(Boolean).join(" · ")}</em>
                  <b>A-1{pad(idx + 1)}</b>
                </span>
              </div>
              <span className="rm-dh-sheet__open">VIEW ↗</span>
            </Link>
          ) : (
            <div className="rm-dh-sheet rm-dh-sheet--empty" />
          )}

          <svg className="rm-dh-dims" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
            <path className="dl" d="M 4 3 H 80" />
            <path className="dl" d="M 4 1.6 V 4.4 M 80 1.6 V 4.4" />
            <path className="dl" d="M 1.6 8 V 84" />
            <path className="dl" d="M 0.6 8 H 2.6 M 0.6 84 H 2.6" />
          </svg>
          <span className="rm-dh-dims__label rm-dh-dims__label--top">12 000</span>
          <span className="rm-dh-dims__label rm-dh-dims__label--side">7 500</span>
        </div>
      </Window>
    </Shell>
  );
}

/* =============================================================== ABOUT */

const NOTE_MS = 2600;
const ABOUT_IMG = "/images/hero-bg1.jpg"; // 1600 × 900
const NOTES = [
  { key: "light", en: "Light", he: "אור", x: 1010, y: 115, lx: 1290, ly: 52 },
  { key: "proportion", en: "Proportion", he: "פרופורציה", x: 590, y: 400, lx: 300, ly: 250 },
  { key: "material", en: "Material", he: "חומר", x: 960, y: 615, lx: 1260, ly: 805 },
];

function Counter({ value, suffix = "", run }) {
  const [v, setV] = useState(run ? 0 : value);
  useEffect(() => {
    if (!run) { setV(value); return undefined; }
    const c = animate(0, value, { duration: 1.8, ease, delay: 0.9, onUpdate: (x) => setV(Math.round(x)) });
    return () => c.stop();
  }, [value, run]);
  return <>{v}{suffix}</>;
}

export function AboutHero({ lang, eyebrow, title1, titleEm, title2, quote, stats = [] }) {
  const reduced = useReducedMotion();
  const [note, setNote] = useState(-1);
  const [lit, setLit] = useState(!!reduced);
  const ref = useRef(null);
  const inView = useInView(ref, { once: true });

  useEffect(() => {
    if (reduced) return undefined;
    const id = setTimeout(() => setLit(true), 700);
    return () => clearTimeout(id);
  }, [reduced]);

  useAutoStep(note < 0 ? 1500 : NOTE_MS, () => setNote((i) => (i + 1) % NOTES.length), !reduced, note);

  const shown = reduced ? -2 : note; // -2 → all notes visible
  const labels = NOTES.map((nt) => nt[lang === "he" ? "he" : "en"]);

  return (
    <Shell
      className="rm-dh--about"
      label={`${title1} ${titleEm} ${title2}`}
      copy={
        <>
          <Eyebrow>{eyebrow}</Eyebrow>
          <Title>
            <span>{title1} <em>{titleEm}</em></span>
            <span>{title2}</span>
          </Title>
          {quote && <motion.p variants={item} className="rm-dh__quote">{quote}</motion.p>}
          {stats.length > 0 && (
            <motion.dl variants={item} className="rm-dh__stats" ref={ref}>
              {stats.map((s) => (
                <div key={s.label}>
                  <dt dir="ltr"><Counter value={s.value} suffix={s.suffix} run={inView && !reduced} /></dt>
                  <dd>{s.label}</dd>
                </div>
              ))}
            </motion.dl>
          )}
        </>
      }
    >
      <Window
        file="RM_Studio · Haifa"
        tabs={labels}
        active={note}
        onTab={(i) => setNote(i)}
        status={["ELEVATION", "1 : 50", note >= 0 ? NOTES[note].en.toUpperCase() : "STUDIO"]}
        count={`${pad(Math.max(note, 0) + 1)} / ${pad(NOTES.length)}`}
        progressKey={note}
        progressMs={!reduced && note >= 0 ? NOTE_MS : 0}
        progress={1}
      >
        <div className="rm-dh-elev">
          <div className={`rm-dh-elev__img ${lit ? "is-lit" : ""}`}>
            <img src={ABOUT_IMG} alt="" />
            <svg viewBox="0 0 1600 900" className="rm-dh-elev__svg" aria-hidden>
              {NOTES.map((nt, i) => {
                const on = shown === -2 || shown === i;
                return (
                  <g key={nt.key} className={`rm-dh-note ${on ? "is-on" : ""}`}>
                    <circle cx={nt.x} cy={nt.y} r="34" className="ring" />
                    <circle cx={nt.x} cy={nt.y} r="9" className="dot" />
                    <path d={`M ${nt.x} ${nt.y} L ${nt.lx} ${nt.ly}`} className="lead" pathLength="1" />
                  </g>
                );
              })}
            </svg>
            {NOTES.map((nt, i) => {
              const on = shown === -2 || shown === i;
              return (
                <span
                  key={nt.key}
                  className={`rm-dh-note__chip ${on ? "is-on" : ""}`}
                  style={{ left: `${(nt.lx / 1600) * 100}%`, top: `${(nt.ly / 900) * 100}%` }}
                >
                  <i>{pad(i + 1)}</i>
                  <span dir="auto">{labels[i]}</span>
                </span>
              );
            })}
          </div>

          <svg className="rm-dh-dims" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
            <path className="dl" d="M 6 3 H 100" />
            <path className="dl" d="M 6 1.6 V 4.4 M 100 1.6 V 4.4" />
            <path className="dl" d="M 2 9 V 100" />
            <path className="dl" d="M 0.8 9 H 3.2 M 0.8 100 H 3.2" />
          </svg>
          <span className="rm-dh-dims__label rm-dh-dims__label--top">16 000</span>
          <span className="rm-dh-dims__label rm-dh-dims__label--side">9 000</span>
        </div>
      </Window>
    </Shell>
  );
}

/* ============================================================== AWARDS */

const AWARD_IMG = "/images/zak1.jpg"; // 600 × 337
const PHASE_MS = { sketch: 2800, render: 6500 };

export function AwardsHero({ lang, badge, title, subtitle, meta = [], cta, onWatch, stampText }) {
  const reduced = useReducedMotion();
  const [phase, setPhase] = useState(reduced ? "render" : "sketch");
  const [stamped, setStamped] = useState(!!reduced);

  useAutoStep(
    PHASE_MS[phase],
    () => setPhase((p) => (p === "sketch" ? "render" : "sketch")),
    !reduced,
    phase
  );

  useEffect(() => {
    if (phase === "render" && !stamped) {
      const id = setTimeout(() => setStamped(true), 1900);
      return () => clearTimeout(id);
    }
    return undefined;
  }, [phase, stamped]);

  const ring = stampText || "2ND PLACE · INTERNATIONAL DESIGN COMPETITION · ";

  return (
    <Shell
      className="rm-dh--awards"
      label={title}
      copy={
        <>
          <motion.span variants={item} className="rm-dh__badge">{badge}</motion.span>
          <Title><span>{title}</span></Title>
          <motion.p variants={item} className="rm-dh__sub">{subtitle}</motion.p>
          {meta.length > 0 && (
            <motion.dl variants={item} className="rm-dh__meta">
              {meta.map((m) => (
                <div key={m.label}>
                  <dt>{m.label}</dt>
                  <dd>{m.value}</dd>
                </div>
              ))}
            </motion.dl>
          )}
          {onWatch && <Cta onClick={onWatch} lang={lang}>{cta}</Cta>}
        </>
      }
    >
      <Window
        file="Zakriyat_Al-Nasrah · Competition board"
        tabs={["Sketch", "Render"]}
        active={phase === "sketch" ? 0 : 1}
        onTab={(i) => setPhase(i === 0 ? "sketch" : "render")}
        status={["NAZARETH", "2021", phase.toUpperCase()]}
        count={phase === "sketch" ? "01 / 02" : "02 / 02"}
        progressKey={phase}
        progressMs={reduced ? 0 : PHASE_MS[phase]}
      >
        <div className={`rm-dh-board is-${phase} ${stamped ? "is-stamped" : ""}`}>
          <div className="rm-dh-board__img">
            {/* line sketch made from the render itself (edge-detect filter) */}
            <svg viewBox="0 0 600 337" className="rm-dh-board__sketch" aria-hidden>
              <defs>
                <filter id="rm-dh-sketch" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
                  <feColorMatrix type="saturate" values="0" result="g" />
                  <feConvolveMatrix
                    in="g"
                    order="3"
                    kernelMatrix="-1 -1 -1 -1 8 -1 -1 -1 -1"
                    divisor="1"
                    preserveAlpha="true"
                  />
                  <feComponentTransfer>
                    <feFuncR type="linear" slope="3.4" intercept="-0.04" />
                    <feFuncG type="linear" slope="3.4" intercept="-0.04" />
                    <feFuncB type="linear" slope="3.4" intercept="-0.04" />
                  </feComponentTransfer>
                  <feColorMatrix
                    type="matrix"
                    values="0 0 0 0 0.85  0 0 0 0 0.72  0 0 0 0 0.53  0.33 0.33 0.34 0 0"
                  />
                </filter>
              </defs>
              <image href={AWARD_IMG} width="600" height="337" filter="url(#rm-dh-sketch)" />
            </svg>
            <img src={AWARD_IMG} alt={title} className="rm-dh-board__render" />
            <span className="rm-dh-board__scan" aria-hidden />
          </div>

          <svg viewBox="0 0 120 120" className="rm-dh-stamp" aria-hidden>
            <defs>
              <path id="rm-dh-stamp-ring" d="M 60 60 m -46 0 a 46 46 0 1 1 92 0 a 46 46 0 1 1 -92 0" />
            </defs>
            <circle cx="60" cy="60" r="56" className="o" />
            <circle cx="60" cy="60" r="36" className="i" />
            <text className="ring"><textPath href="#rm-dh-stamp-ring">{ring}</textPath></text>
            <text x="60" y="58" textAnchor="middle" className="big">2</text>
            <text x="60" y="76" textAnchor="middle" className="small">ND PLACE</text>
          </svg>

          <div className="rm-dh-sheet__block rm-dh-board__block">
            <span>RM DESIGN STUDIO</span>
            <strong>ZAKRIYAT AL-NASRAH</strong>
            <span className="rm-dh-sheet__row">
              <em>NAZARETH · 850 m²</em>
              <b>C-01</b>
            </span>
          </div>
        </div>
      </Window>
    </Shell>
  );
}
