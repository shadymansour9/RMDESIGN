import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { motion, AnimatePresence, LayoutGroup } from "framer-motion";
import RevealText from "../components/RevealText";
import { ProjectsHero, scrollToSelector } from "../components/DraftHeroes";
import MagneticButton from "../components/MagneticButton";
import SEO from "../components/SEO";
import useProjects from "../hooks/useProjects";
import { pickLang } from "../data/projectsDefaults";
import { optimizedUrl } from "../cloudinary";
import "../styleSheets/Projects.css";

const ease = [0.22, 1, 0.36, 1];
const PAGE_SIZE = 9; // 3 rows on desktop

function ProjectsPage() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.startsWith("he") ? "he" : "en";

  const { projects: source } = useProjects();
  const projects = useMemo(() => source.map((p) => ({
    id: p.id,
    slug: p.slug,
    title: pickLang(p.title, lang),
    categoryKey: p.category,
    year: p.year,
    image: optimizedUrl(p.cover, 1200),
  })), [source, lang]);

  const [filter, setFilter] = useState("all");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const chooseFilter = (key) => {
    setFilter(key);
    setVisibleCount(PAGE_SIZE);
  };

  const categories = [
    { key: "all", label: lang === "he" ? "הכל" : "All" },
    { key: "residential", label: t("projects.categories.residential") },
    { key: "office", label: t("projects.categories.office") },
    { key: "commercial", label: t("projects.categories.commercial") },
    { key: "hospitality", label: t("projects.categories.hospitality") },
  ];

  const counts = useMemo(() => {
    const out = { all: projects.length };
    projects.forEach((p) => {
      out[p.categoryKey] = (out[p.categoryKey] || 0) + 1;
    });
    return out;
  }, [projects]);

  const filtered = filter === "all"
    ? projects
    : projects.filter((p) => p.categoryKey === filter);
  const visible = filtered.slice(0, visibleCount);
  const remaining = filtered.length - visible.length;

  const categoryLabel = (key) => {
    const map = {
      residential: t("projects.categories.residential"),
      office: t("projects.categories.office"),
      commercial: t("projects.categories.commercial"),
      hospitality: t("projects.categories.hospitality"),
    };
    return map[key] || key || "";
  };

  /* "Selected Works · 2022 — 2024" — the years come from the projects themselves */
  const heroEyebrow = useMemo(() => {
    const base = t("projects.heroEyebrow");
    const years = source
      .map((p) => parseInt(String(p.year || "").match(/\d{4}/)?.[0], 10))
      .filter((y) => y > 1990 && y < 2100);
    if (!years.length) return base;
    const min = Math.min(...years);
    const max = Math.max(...years);
    const range = min === max ? String(min) : `${min} — ${max}`;
    return /\d{4}\s*[—–-]\s*\d{4}/.test(base)
      ? base.replace(/\d{4}\s*[—–-]\s*\d{4}/, range)
      : `${base} · ${range}`;
  }, [source, t]);

  /* Re-run reveal observers as filter changes the rendered set */
  useEffect(() => {
    const fadeElements = document.querySelectorAll(".fade-in");
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) entry.target.classList.add("visible");
        });
      },
      { threshold: 0.1 }
    );
    fadeElements.forEach((el) => observer.observe(el));
    return () => fadeElements.forEach((el) => observer.unobserve(el));
  }, [filter, projects, visibleCount]);

  return (
    <div className="rm-projects">
      <SEO
        title={lang === "he" ? "פרויקטים" : "Projects"}
        path="/projects"
      />

      {/* HERO — project covers cycle as numbered drawing sheets */}
      <ProjectsHero
        lang={lang}
        items={projects.map((p) => ({ ...p, category: categoryLabel(p.categoryKey) }))}
        eyebrow={heroEyebrow}
        title1={t("projects.heroTitle1")}
        title2={t("projects.heroTitle2")}
        body={t("projects.heroBody")}
        cta={lang === "he" ? "לכל הפרויקטים" : "Browse all projects"}
        onBrowse={() => scrollToSelector(".rm-projects__filter-wrap")}
      />

      {/* FILTER BAR */}
      <section className="rm-projects__filter-wrap">
        <div className="rm-container">
          <LayoutGroup>
            <div className="rm-filter">
              {categories.map((c) => {
                const active = filter === c.key;
                const n = counts[c.key] || 0;
                return (
                  <button
                    key={c.key}
                    onClick={() => chooseFilter(c.key)}
                    className={`rm-filter__btn ${active ? "is-active" : ""}`}
                    type="button"
                  >
                    <span className="rm-filter__label">{c.label}</span>
                    <span className="rm-filter__count">{String(n).padStart(2, "0")}</span>
                    {active && (
                      <motion.span
                        className="rm-filter__indicator"
                        layoutId="rm-filter-indicator"
                        transition={{ type: "spring", stiffness: 380, damping: 32 }}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </LayoutGroup>
        </div>
      </section>

      {/* GRID */}
      <section className="rm-projects__list">
        <div className="rm-container">
          {filtered.length === 0 ? (
            <div className="rm-projects__state">
              <p>{lang === "he" ? "אין פרויקטים בקטגוריה הזאת." : "No projects in this category."}</p>
            </div>
          ) : (
            <LayoutGroup>
              <motion.div className="rm-projects__grid" layout>
                <AnimatePresence mode="popLayout">
                  {visible.map((p, i) => (
                    <motion.div
                      layout
                      key={p.id}
                      initial={{ opacity: 0, y: 50 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -20 }}
                      transition={{ duration: 0.7, ease, delay: (i % PAGE_SIZE) * 0.06 }}
                      className="rm-project-wrap"
                    >
                      <Link
                        to={`/projects/${p.slug || p.id}`}
                        className="rm-project"
                        data-cursor="hover"
                      >
                        <div className="rm-project__media">
                          {p.image ? (
                            <img src={p.image} alt={p.title} loading="lazy" />
                          ) : (
                            <div className="rm-project__placeholder" />
                          )}
                          <div className="rm-project__hover-info">
                            <span className="rm-project__hover-cat">
                              {categoryLabel(p.categoryKey)}
                            </span>
                            <span className="rm-project__hover-cta">
                              {t("projects.viewProject")} <i aria-hidden>↗</i>
                            </span>
                          </div>
                        </div>
                        <div className="rm-project__meta">
                          <div className="rm-project__head">
                            <h3>{p.title}</h3>
                            <span className="rm-project__num">
                              {String(i + 1).padStart(2, "0")}
                            </span>
                          </div>
                          <div className="rm-project__sub">
                            <span>{categoryLabel(p.categoryKey)}</span>
                            {p.year && (
                              <>
                                <span className="rm-project__dot" />
                                <span>{p.year}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </Link>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </motion.div>
            </LayoutGroup>
          )}

          {remaining > 0 && (
            <div className="rm-projects__more">
              <span className="rm-projects__more-count">
                {lang === "he"
                  ? `מוצגים ${visible.length} מתוך ${filtered.length}`
                  : `Showing ${visible.length} of ${filtered.length}`}
              </span>
              <MagneticButton>
                <button
                  type="button"
                  className="rm-btn rm-btn--ghost-dark"
                  onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
                  data-cursor="hover"
                >
                  {lang === "he" ? "עוד פרויקטים" : "More projects"}
                </button>
              </MagneticButton>
            </div>
          )}
        </div>
      </section>

      {/* CTA */}
      <section className="rm-projects__cta">
        <div className="rm-container rm-projects__cta-inner">
          <span className="rm-eyebrow">{t("projects.ctaEyebrow")}</span>
          <h2>
            <RevealText>{t("projects.ctaTitle1")}</RevealText>{" "}
            <em>
              <RevealText delay={0.15}>{t("projects.ctaTitle2")}</RevealText>
            </em>
          </h2>
          <MagneticButton>
            <Link to="/form" className="rm-btn rm-btn--solid-dark rm-btn--lg">
              {t("projects.ctaBtn")}
            </Link>
          </MagneticButton>
        </div>
      </section>
    </div>
  );
}

export default ProjectsPage;
