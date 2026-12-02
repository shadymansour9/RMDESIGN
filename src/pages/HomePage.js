import React, { useRef } from "react";
import { Link } from "react-router-dom";
import { useTranslation, Trans } from "react-i18next";
import {
  motion,
  useScroll,
  useTransform,
  useReducedMotion,
} from "framer-motion";

import RevealText from "../components/RevealText";
import HomeHero from "../components/HomeHero";
import MagneticButton from "../components/MagneticButton";
import Stats from "../components/Stats";
import ImageMarquee from "../components/ImageMarquee";
import Process from "../components/Process";
import SEO from "../components/SEO";
import useProjects from "../hooks/useProjects";
import { pickLang } from "../data/projectsDefaults";
import { optimizedUrl } from "../cloudinary";

import "../styleSheets/HomePage.css";

const ease = [0.22, 1, 0.36, 1];

function HomePage() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.startsWith("he") ? "he" : "en";

  /* ---------- Showcase + stats ---------- */
  const { projects } = useProjects();
  // All projects that have a cover image (the admin order is kept).
  const showcase = projects
    .filter((p) => p.cover)
    .map((p) => ({
      id: p.id,
      title: pickLang(p.title, lang),
      caption: t(`projects.categories.${p.category}`),
      image: optimizedUrl(p.cover, 900),
      to: `/projects/${p.slug || p.id}`,
    }));

  const statsItems = [
    { value: 6, suffix: "+", label: t("home.statYearsLabel"), caption: t("home.statYearsCaption") },
    { value: 30, suffix: "+", label: t("home.statProjectsLabel"), caption: t("home.statProjectsCaption") },
    { value: 4, suffix: "", label: t("home.statDisciplinesLabel"), caption: t("home.statDisciplinesCaption") },
    { value: 100, suffix: "%", label: t("home.statHandcraftedLabel"), caption: t("home.statHandcraftedCaption") },
  ];

  const statsTitle = (
    <Trans i18nKey="home.statsTitle" components={{ em: <em /> }} />
  );

  return (
    <div className="rm-home">
      <SEO path="/" />
      {/* ============== HERO ============== */}
      <HomeHero />

      {/* ============== MANIFESTO ============== */}
      <section className="rm-section rm-manifesto">
        <div className="rm-container">
          <div className="rm-manifesto__grid">
            <motion.div
              className="rm-manifesto__label"
              initial={{ opacity: 0, x: -24 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, amount: 0.4 }}
              transition={{ duration: 0.9, ease }}
            >
              <span className="rm-eyebrow">{t("home.manifestoEyebrow")}</span>
              <p className="rm-manifesto__caption">{t("home.manifestoCaption")}</p>
            </motion.div>

            <h2 className="rm-manifesto__title">
              <RevealText mode="words" stagger={0.06}>
                {t("home.manifestoTitleText", {
                  defaultValue:
                    "Design is a connection between people, light and matter — where function meets emotion.",
                })}
              </RevealText>
            </h2>
          </div>
        </div>
      </section>

      {/* ============== PILLARS ============== */}
      <section className="rm-section rm-pillars">
        <div className="rm-container rm-pillars__grid">
          {[
            {
              num: "01",
              title: t("home.pillar1Title"),
              body: t("home.pillar1Body"),
              cta: t("home.pillar1Cta"),
              to: "/projects",
            },
            {
              num: "02",
              title: t("home.pillar2Title"),
              body: t("home.pillar2Body"),
              cta: t("home.pillar2Cta"),
              to: "/form",
            },
          ].map((p, i) => (
            <motion.article
              key={p.num}
              className="rm-pillar"
              initial={{ opacity: 0, y: 50 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.9, ease, delay: i * 0.1 }}
            >
              <span className="rm-pillar__num">{p.num}</span>
              <h3>{p.title}</h3>
              <p>{p.body}</p>
              <Link to={p.to} className="rm-link-arrow">
                {p.cta} <span>→</span>
              </Link>
            </motion.article>
          ))}
        </div>
      </section>

      {/* ============== STATS ============== */}
      <Stats
        eyebrow={t("home.statsEyebrow")}
        title={statsTitle}
        items={statsItems}
      />

      {/* ============== IMAGE MARQUEE SHOWCASE ============== */}
      {showcase.length > 0 && (
        <section className="rm-section rm-showcase">
          <div className="rm-container rm-showcase__head">
            <span className="rm-eyebrow">{t("home.showcaseEyebrow")}</span>
            <h2 className="rm-showcase__title">{t("home.showcaseTitle")}</h2>
          </div>
          <ImageMarquee items={showcase} speed={Math.max(40, showcase.length * 7)} />
        </section>
      )}

      {/* ============== PROCESS ============== */}
      <Process />

      {/* ============== CTA ============== */}
      <CtaSection t={t} />

      {/* ============== FOOTER ============== */}
      <footer className="rm-footer">
        <div className="rm-container rm-footer__inner">
          <div className="rm-footer__brand">
            <span className="rm-footer__mark">RM</span>
            <div>
              <h4>Rasha Mansour</h4>
              <p>{t("footer.founderRole")}</p>
            </div>
          </div>

          <div className="rm-footer__links">
            <Link to="/about">{t("footer.links.about")}</Link>
            <Link to="/projects">{t("footer.links.projects")}</Link>
            <Link to="/form">{t("footer.links.courses")}</Link>
            <Link to="/competition">{t("footer.links.competition")}</Link>
          </div>

          <div className="rm-footer__social">
            <a href="https://www.instagram.com/rm.career/" target="_blank" rel="noopener noreferrer">Instagram</a>
            <a href="https://www.linkedin.com/in/rasha-mansour-731184204" target="_blank" rel="noopener noreferrer">LinkedIn</a>
          </div>
        </div>
        <div className="rm-footer__base">
          <span>© {new Date().getFullYear()} {t("footer.rights")}</span>
          <span>{t("footer.location")}</span>
        </div>
      </footer>
    </div>
  );
}

function CtaSection({ t }) {
  const ref = useRef(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });
  const bgY = useTransform(scrollYProgress, [0, 1], ["-10%", reduced ? "-10%" : "12%"]);
  const bgScale = useTransform(scrollYProgress, [0, 1], [1.15, reduced ? 1.15 : 1]);

  return (
    <section ref={ref} className="rm-cta">
      <motion.div
        className="rm-cta__bg"
        style={{
          y: bgY,
          scale: bgScale,
          backgroundImage: "url('/images/cta-bg.jpg')",
        }}
      />
      <div className="rm-cta__veil" />
      <motion.div
        className="rm-container rm-cta__inner"
        initial={{ opacity: 0, y: 40 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.4 }}
        transition={{ duration: 1, ease }}
      >
        <span className="rm-eyebrow rm-cta__eyebrow">{t("home.ctaEyebrow")}</span>
        <h2>
          <RevealText>{t("home.ctaTitle1")}</RevealText>
          <br />
          <em>
            <RevealText delay={0.15}>{t("home.ctaTitle2")}</RevealText>
          </em>
        </h2>
        <p>{t("home.ctaBody")}</p>
        <div className="rm-cta__actions">
          <MagneticButton>
            <Link to="/form" className="rm-btn rm-btn--solid-light rm-btn--lg">
              {t("home.ctaBtn")}
            </Link>
          </MagneticButton>
        </div>
      </motion.div>
    </section>
  );
}

export default HomePage;
