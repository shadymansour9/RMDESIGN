import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { motion, useScroll, useTransform, useReducedMotion } from "framer-motion";

import RevealText from "./RevealText";
import MagneticButton from "./MagneticButton";
import useProjects from "../hooks/useProjects";
import { pickLang } from "../data/projectsDefaults";
import { optimizedUrl } from "../cloudinary";
import "./HomeHero.css";

const ease = [0.22, 1, 0.36, 1];
const MAX_ROOMS = 8;
const FLOOR_HEIGHT_M = 3.2;

/**
 * Home hero — "the building": an architectural section of a building whose rooms are
 * the studio's projects (live from /admin, those marked "show on home page").
 * The building rises floor by floor, then the lights come on room by room;
 * hovering a room switches its light fully on, clicking steps inside the project.
 */
export default function HomeHero() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.startsWith("he") ? "he" : "en";
  const reduced = useReducedMotion();
  const { projects } = useProjects();

  // First visit of the session: wait for the brand loader (≈2.2s) before building.
  const [startDelay] = useState(() => {
    try { return sessionStorage.getItem("rm-intro-shown") ? 0.2 : 2.4; } catch { return 0.2; }
  });

  /* ---------- Build → lights-on sequence ---------- */
  const [phase, setPhase] = useState(reduced ? "lit" : "idle");
  useEffect(() => {
    if (reduced) { setPhase("lit"); return undefined; }
    const t1 = setTimeout(() => setPhase("built"), startDelay * 1000 + 300);
    const t2 = setTimeout(() => setPhase("lit"), startDelay * 1000 + 1700);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [reduced, startDelay]);

  /* ---------- Scroll fade (as before) ---------- */
  const heroRef = useRef(null);
  const { scrollYProgress } = useScroll({ target: heroRef, offset: ["start start", "end start"] });
  const fade = useTransform(scrollYProgress, [0, 1], [1, 0.35]);
  const lift = useTransform(scrollYProgress, [0, 1], ["0%", reduced ? "0%" : "-6%"]);

  /* ---------- Rooms from projects: top floor first, two rooms per floor ---------- */
  const floors = useMemo(() => {
    const rooms = projects
      .filter((p) => p.showOnHome && p.cover)
      .slice(0, MAX_ROOMS)
      .map((p, i) => ({
        n: i + 1,
        to: `/projects/${p.slug || p.id}`,
        title: pickLang(p.title, lang),
        category: p.category,
        meta: [t(`projects.categories.${p.category}`), p.year].filter(Boolean).join(" · "),
        image: optimizedUrl(p.cover, 900),
      }));
    const out = [];
    for (let i = 0; i < rooms.length; i += 2) out.push(rooms.slice(i, i + 2));
    return out;
  }, [projects, lang, t]);

  const roomCount = floors.reduce((s, f) => s + f.length, 0);
  // Lights come on in a gentle scattered order rather than strictly top-to-bottom.
  const lightOrder = (n) => ((n - 1) * 3) % Math.max(roomCount, 1);
  const pad = (n) => String(n).padStart(2, "0");
  const level = (k) => (k === 0 ? "±0.00" : `+${(k * FLOOR_HEIGHT_M).toFixed(2)}`);

  return (
    <section ref={heroRef} className="rm-hero rm-hero--bldg">
      <div className="rm-hero__grid-bg" aria-hidden />
      <div className="rm-hero__glow" aria-hidden />

      <div className="rm-hero__layout">
        {/* ---------- Copy ---------- */}
        <motion.div className="rm-hero__copy" style={{ opacity: fade }}>
          <motion.span
            className="rm-hero__eyebrow"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease, delay: startDelay + 0.2 }}
          >
            {t("home.heroEyebrow")}
          </motion.span>

          <h1 className="rm-hero__title">
            <RevealText delay={startDelay + 0.35} stagger={0.1}>{t("home.heroTitle1")}</RevealText>
            <RevealText as="span" className="is-italic" delay={startDelay + 0.5} stagger={0.1}>
              {t("home.heroTitle2")}
            </RevealText>
            <RevealText delay={startDelay + 0.65} stagger={0.1}>{t("home.heroTitle3")}</RevealText>
          </h1>

          <motion.p
            className="rm-hero__sub"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1, ease, delay: startDelay + 0.9 }}
          >
            {t("home.heroSubtitle")}
          </motion.p>

          <motion.div
            className="rm-hero__actions"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease, delay: startDelay + 1.1 }}
          >
            <MagneticButton>
              <Link to="/projects" className="rm-btn rm-btn--ghost-light">
                <span>{t("home.heroProjectsBtn")}</span>
                <i aria-hidden>↗</i>
              </Link>
            </MagneticButton>
            <MagneticButton>
              <Link to="/form" className="rm-btn rm-btn--solid-light">
                <span>{t("home.heroBookBtn")}</span>
              </Link>
            </MagneticButton>
          </motion.div>

          <motion.p
            className="rm-hero__hint"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 1, delay: startDelay + 2.6 }}
          >
            <span className="rm-hero__hint-mouse">
              {lang === "he"
                ? "כל חלון בבניין הוא פרויקט — רחפו כדי להדליק את האור, לחצו כדי להיכנס."
                : "Every window is a project — hover to switch on the lights, click to step inside."}
            </span>
            <span className="rm-hero__hint-touch">
              {lang === "he"
                ? "כל חלון בבניין הוא פרויקט — הקישו על חדר כדי להיכנס."
                : "Every window is a project — tap a room to step inside."}
            </span>
          </motion.p>
        </motion.div>

        {/* ---------- The building ---------- */}
        <motion.div className="rm-hero__stage" style={{ y: lift }}>
          <div
            className={`rm-bldg is-${phase}`}
            style={{ "--floors": Math.max(floors.length, 1) }}
          >
            <div className="rm-bldg__sign" aria-hidden>
              <span>RM</span> Design Studio
            </div>
            <div className="rm-bldg__roof" aria-hidden>
              <i className="rm-bldg__level">
                <b>▽</b> {level(floors.length + 1)}
              </i>
            </div>

            {floors.map((floor, f) => {
              const fromBottom = floors.length - f; // 1 = first floor above the lobby
              const wide = f % 2 === 0;
              return (
                <div
                  key={f}
                  className={`rm-floor ${floor.length === 1 ? "is-single" : ""} ${wide ? "is-wide-first" : "is-wide-last"}`}
                  style={{ "--f": fromBottom }}
                >
                  {floor.map((room) => (
                    <Link
                      key={room.to}
                      to={room.to}
                      className={`rm-room rm-room--${room.category}`}
                      style={{ "--i": lightOrder(room.n) }}
                      data-cursor="hover"
                      aria-label={`${room.title} — ${room.meta}`}
                    >
                      <img src={room.image} alt="" loading="lazy" decoding="async" />
                      <span className="rm-room__dim" aria-hidden />
                      <span className="rm-room__night" aria-hidden />
                      <span className="rm-room__lamp" aria-hidden><i /></span>
                      <RoomSketch category={room.category} />
                      <span className="rm-room__caption">
                        <em>{pad(room.n)}</em>
                        <strong>{room.title}</strong>
                        <small>{room.meta}</small>
                      </span>
                      <span className="rm-room__go" aria-hidden>↗</span>
                    </Link>
                  ))}
                  <i className="rm-bldg__level" aria-hidden>
                    <b>▽</b> {level(fromBottom)}
                  </i>
                </div>
              );
            })}

            {/* Lobby: the way in is a meeting */}
            <Link to="/form" className="rm-bldg__lobby" style={{ "--f": 0 }} data-cursor="hover">
              <span className="rm-bldg__doors" aria-hidden><i /><i /></span>
              <span className="rm-bldg__lobby-text">
                {lang === "he" ? "הלובי · קביעת פגישה" : "Lobby · Book a meeting"} <b aria-hidden>↗</b>
              </span>
              <i className="rm-bldg__level" aria-hidden>
                <b>▽</b> {level(0)}
              </i>
            </Link>

            <div className="rm-bldg__ground" aria-hidden>
              <span>32°49′ N · 34°59′ E — Haifa</span>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

/* Fine gold line-drawing of the room's furniture, by project category —
   visible while the room is "dark", fading as its light comes on. */
function RoomSketch({ category }) {
  const common = {
    className: "rm-room__sketch",
    viewBox: "0 0 120 60",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.1,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": true,
  };
  if (category === "office") {
    return (
      <svg {...common}>
        <path d="M20 34h62M24 34v20M78 34v20" />
        <rect x="40" y="16" width="24" height="15" rx="1" />
        <path d="M52 31v3" />
        <path d="M92 54V40h14v14M92 40c0-5 14-5 14 0M99 54v-6" />
      </svg>
    );
  }
  if (category === "hospitality") {
    return (
      <svg {...common}>
        <path d="M60 2v10" />
        <path d="M52 18c0-5 16-5 16 0z" />
        <ellipse cx="60" cy="38" rx="20" ry="4" />
        <path d="M60 42v12M52 54h16" />
        <path d="M28 54V34c0-4 8-4 8 0v8M28 44h12v10" />
        <path d="M92 54V34c0-4-8-4-8 0v8M92 44H80v10" />
      </svg>
    );
  }
  if (category === "commercial") {
    return (
      <svg {...common}>
        <path d="M18 54V30h52v24M18 38h52" />
        <path d="M80 54V12h24v42M80 26h24M80 40h24" />
        <path d="M86 20h6M88 34h8M85 48h10" />
        <path d="M30 22h28" strokeDasharray="2 3" />
      </svg>
    );
  }
  // residential (default): sofa, side table, floor lamp
  return (
    <svg {...common}>
      <path d="M26 54V40c0-3 2-5 5-5h46c3 0 5 2 5 5v14" />
      <path d="M22 54V44c0-2 1.5-3.5 3.5-3.5S29 42 29 44v4h50v-4c0-2 1.5-3.5 3.5-3.5S86 42 86 44v10" />
      <path d="M22 54h64" />
      <path d="M96 54V20M90 20h12l-3-8h-6z" />
      <path d="M8 46h10M13 46v8" />
    </svg>
  );
}
