import React, { useEffect, useMemo, useRef, useState } from "react";
import emailjs from "emailjs-com";
import { useTranslation } from "react-i18next";
import { motion, AnimatePresence, LayoutGroup } from "framer-motion";
import MagneticButton from "../components/MagneticButton";
import SEO from "../components/SEO";
import CountdownTimer from "../components/CountdownTimer";
import BimJourney from "../components/BimJourney";
import useFormContent from "../hooks/useFormContent";
import { pickLocale } from "../data/formDefaults";
import "../styleSheets/FormPage.css";

const ease = [0.22, 1, 0.36, 1];

/* ---------- Floating-label inputs ---------- */
function FloatingField({ id, name, type = "text", required, lang, label, multiline = false, onChange }) {
  const [focused, setFocused] = useState(false);
  const [hasValue, setHasValue] = useState(false);
  const isFloating = focused || hasValue;

  const handleChange = (e) => {
    setHasValue(Boolean(e.target.value));
    if (onChange) onChange(e);
  };

  const Tag = multiline ? "textarea" : "input";
  return (
    <div className={`rm-field ${isFloating ? "is-floating" : ""}`}>
      <label htmlFor={id} className="rm-field__label">{label}</label>
      <Tag
        id={id}
        name={name}
        type={multiline ? undefined : type}
        rows={multiline ? 4 : undefined}
        required={required}
        className="rm-field__input"
        onFocus={() => setFocused(true)}
        onBlur={(e) => {
          setFocused(false);
          setHasValue(Boolean(e.target.value));
        }}
        onChange={handleChange}
        dir={lang === "he" ? "rtl" : "ltr"}
      />
      <span className="rm-field__line" />
    </div>
  );
}

function FloatingSelect({ id, name, value, onChange, options, label, lang }) {
  return (
    <div className="rm-field rm-field--select is-floating">
      <label htmlFor={id} className="rm-field__label">{label}</label>
      <select
        id={id}
        name={name}
        className="rm-field__input"
        value={value}
        onChange={onChange}
        required
        dir={lang === "he" ? "rtl" : "ltr"}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
      <span className="rm-field__line" />
      <span className="rm-field__caret" aria-hidden>↓</span>
    </div>
  );
}

/* ---------- Main page ---------- */
function FormPage() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.startsWith("he") ? "he" : "en";
  const form = useRef();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState(null);
  const [registrantName, setRegistrantName] = useState("");

  const { content } = useFormContent();
  const courses = useMemo(
    () => (Array.isArray(content.courses) ? content.courses : []),
    [content.courses]
  );

  // Selected course id — kept in sync with the courses array.
  const [selectedId, setSelectedId] = useState(courses[0]?.id || "");

  useEffect(() => {
    if (courses.length === 0) {
      if (selectedId) setSelectedId("");
      return;
    }
    if (!courses.find((c) => c.id === selectedId)) {
      setSelectedId(courses[0].id);
    }
  }, [courses, selectedId]);

  const selectedCourse = courses.find((c) => c.id === selectedId) || null;
  const courseLabel = pickLocale(selectedCourse?.label, lang) || selectedId;
  const selectedSeats = getSeats(selectedCourse);
  const selectedIndex = courses.findIndex((c) => c.id === selectedId);

  // "Register for this course" inside a panel → bring the form into view and focus it.
  const formCardRef = useRef(null);
  const goToForm = () => {
    const el = formCardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const inView = rect.top >= 0 && rect.top < window.innerHeight * 0.6;
    if (!inView) {
      const y = rect.top + window.scrollY - 96;
      if (window.__lenis) window.__lenis.scrollTo(y);
      else window.scrollTo({ top: y, behavior: "smooth" });
    }
    setTimeout(() => document.getElementById("name")?.focus({ preventScroll: true }), inView ? 0 : 900);
  };

  const subjectLine = registrantName
    ? `🎓 הרשמה חדשה: ${registrantName} — ${courseLabel}`
    : `🎓 הרשמה חדשה לקורס: ${courseLabel}`;

  /* =========================================
     EmailJS + Google Apps Script — DO NOT MODIFY
     ========================================= */
  const sendEmail = (e) => {
    e.preventDefault();
    setIsSubmitting(true);

    emailjs
      .sendForm("service_9mrmmoh", "template_geaa5dw", form.current, "0-GZndZldpzAWnM2X")
      .then(() => {
        setSubmitStatus("success");
        emailjs.sendForm("service_9mrmmoh", "template_140wet8", form.current, "0-GZndZldpzAWnM2X");

        const formData = new FormData(form.current);
        fetch(
          "https://script.google.com/macros/s/AKfycbxzEmofjEwPOj0Zgll_Sfz7VNGQgjSxUQ2LANeS8InikL5FGoZJKvpyVWqJOMjnaYUXjw/exec",
          { method: "POST", mode: "no-cors", body: formData }
        );

        form.current.reset();
      })
      .catch((error) => {
        setSubmitStatus("error");
        console.error("Error:", error);
      })
      .finally(() => {
        setIsSubmitting(false);
        setTimeout(() => setSubmitStatus(null), 6000);
      });
  };
  /* ========================================= */

  return (
    <div className="rm-form-page">
      <SEO
        title={lang === "he" ? "קורסי Revit" : "Revit Courses"}
        path="/form"
      />

      {/* HERO — the Revit workflow model builds itself (title/subtitle from the admin) */}
      <BimJourney
        lang={lang}
        onBook={goToForm}
        hero={{
          eyebrow:
            pickLocale(content.hero?.title, lang) ||
            `Revit · ${lang === "he" ? "קורסים מקצועיים" : "Professional Courses"}`,
          sub: pickLocale(content.hero?.subtitle, lang),
        }}
      />

      {/* CONTENT */}
      <div className="rm-form__content">
        {/* COURSE INFO */}
        <div className="rm-course-info">
          <motion.div
            className="rm-course-info__head"
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.5 }}
            transition={{ duration: 0.8, ease }}
          >
            <span className="rm-eyebrow">
              {courses.length > 0
                ? (lang === "he" ? `${courses.length} מסלולים` : `${courses.length} tracks`)
                : (lang === "he" ? "מסלולים" : "Tracks")}
            </span>
            <h2>{pickLocale(content.infoHeading, lang)}</h2>
          </motion.div>

          {courses.length === 0 ? (
            <div className="rm-tab-panel">
              <p>
                {lang === "he"
                  ? "אין קורסים זמינים כרגע. ניצור איתך קשר כשהמחזור הבא ייפתח."
                  : "No courses available right now. We'll be in touch when the next cohort opens."}
              </p>
            </div>
          ) : (
            <>
              {/* Tabs — dynamic from courses array */}
              <LayoutGroup>
                <div className="rm-tabs" role="tablist">
                  {courses.map((c, i) => {
                    const active = selectedId === c.id;
                    const seats = getSeats(c);
                    const meta = pickLocale(c.sessions, lang);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setSelectedId(c.id)}
                        className={`rm-tab ${active ? "is-active" : ""}`}
                      >
                        <span className="rm-tab__top">
                          <span className="rm-tab__num">{pad2(i + 1)}</span>
                          {seats && (
                            <span className={`rm-tab__seats ${seatsTone(seats)}`}>
                              <i aria-hidden />
                              {seatsText(seats, lang, "short")}
                            </span>
                          )}
                        </span>
                        <span className="rm-tab__label">
                          {pickLocale(c.label, lang)}
                        </span>
                        {meta && <span className="rm-tab__meta">{meta}</span>}
                        <span className="rm-tab__arrow" aria-hidden>{lang === "he" ? "↖" : "↗"}</span>
                        {active && (
                          <motion.span
                            className="rm-tab__indicator"
                            layoutId="rm-tab-indicator"
                            transition={{ type: "spring", stiffness: 380, damping: 32 }}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </LayoutGroup>

              {/* Panel — generic renderer */}
              <AnimatePresence mode="wait">
                <motion.div
                  key={selectedId}
                  className="rm-tab-panel"
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.5, ease }}
                >
                  <CoursePanel
                    course={selectedCourse}
                    index={selectedIndex}
                    total={courses.length}
                    lang={lang}
                    onBook={goToForm}
                  />
                </motion.div>
              </AnimatePresence>
            </>
          )}
        </div>

        {/* FORM */}
        <motion.div
          ref={formCardRef}
          className="rm-form-card"
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.9, ease }}
        >
          <div className="rm-form-card__head">
            <span className="rm-form-card__step">01 / 01</span>
            <h3 className="rm-form-card__title">
              {lang === "he" ? "לקבלת כל הפרטים על הקורס " : "To receive all the details about the course"}
            </h3>
            <p className="rm-form-card__sub">
              {lang === "he"
                ? "ניצור איתך קשר תוך 24 שעות לתאום שיחה."
                : "We'll be in touch within 24 hours to set up a call."}
            </p>
          </div>

          <form ref={form} onSubmit={sendEmail} className="rm-form">
            {/* Hidden fields populated automatically — used by EmailJS template */}
            <input type="hidden" name="subject" value={subjectLine} />
            <input type="hidden" name="course_label" value={courseLabel} />
            <input type="hidden" name="title" value={subjectLine} />
            <input type="hidden" name="from_name" value={registrantName || "RM Studio Site"} />
            <input type="hidden" name="reply_to" value="" id="reply_to_hidden" />

            <FloatingField
              id="name"
              name="name"
              required
              label={t("form.labels.name")}
              lang={lang}
              onChange={(e) => setRegistrantName(e.target.value)}
            />
            <div className="rm-form__row">
              <FloatingField id="email" name="email" type="email" required label={t("form.labels.email")} lang={lang} />
              <FloatingField id="phone" name="phone" type="tel" required label={t("form.labels.phone")} lang={lang} />
            </div>
            {courses.length > 0 && (
              <FloatingSelect
                id="course"
                name="course"
                value={selectedId}
                onChange={(e) => setSelectedId(e.target.value)}
                label={t("form.labels.course")}
                lang={lang}
                options={courses.map((c) => ({
                  value: c.id,
                  label: pickLocale(c.label, lang),
                }))}
              />
            )}
            <FloatingField id="message" name="message" multiline label={t("form.labels.message")} lang={lang} />

            {selectedSeats && (
              <p className={`rm-form__seats ${seatsTone(selectedSeats)}`}>
                <i aria-hidden />
                <span>
                  {seatsText(selectedSeats, lang, "short")}
                  {" · "}
                  <b>{courseLabel}</b>
                </span>
              </p>
            )}

            <MagneticButton>
              <button type="submit" className="rm-form__submit" disabled={isSubmitting}>
                <span>{isSubmitting ? t("form.submitting") : t("form.submit")}</span>
                <i aria-hidden>{isSubmitting ? "" : "→"}</i>
              </button>
            </MagneticButton>

            <AnimatePresence>
              {submitStatus === "success" && (
                <motion.div
                  className="rm-form__status rm-form__status--success"
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                >
                  <SuccessCheck />
                  <span>{t("form.success")}</span>
                </motion.div>
              )}
              {submitStatus === "error" && (
                <motion.div
                  className="rm-form__status rm-form__status--error"
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                >
                  <span>✗</span>
                  <span>{t("form.error")}</span>
                </motion.div>
              )}
            </AnimatePresence>
          </form>
        </motion.div>
      </div>

      {/* FOOTER */}
      <div className="rm-form-page__footer">
        <div className="rm-container rm-form-page__footer-inner">
          <div className="rm-form-page__founder">
            <img src="/images/rasha.jpg" alt="Rasha Mansour" />
            <div>
              <h4>Rasha Mansour</h4>
              <p>{lang === "he" ? "מייסדת · RM Design Studio" : "Founder · RM Design Studio"}</p>
            </div>
          </div>
          <div className="rm-form-page__social">
            <a href="https://www.instagram.com/rasha_designstudio_?igsh=aW9kNHV0Z3RkajNu" target="_blank" rel="noopener noreferrer">Instagram ↗</a>
            <a href="https://www.linkedin.com/in/rasha-mansour-731184204" target="_blank" rel="noopener noreferrer">LinkedIn ↗</a>
          </div>
        </div>
      </div>
    </div>
  );
}

function SuccessCheck() {
  return (
    <motion.svg
      className="rm-form__check"
      viewBox="0 0 52 52"
      initial="hidden"
      animate="visible"
    >
      <motion.circle
        cx="26" cy="26" r="24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        variants={{ hidden: { pathLength: 0 }, visible: { pathLength: 1 } }}
        transition={{ duration: 0.7, ease }}
      />
      <motion.path
        d="M14 27 l8 8 l16 -16"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        variants={{ hidden: { pathLength: 0 }, visible: { pathLength: 1 } }}
        transition={{ duration: 0.5, ease, delay: 0.5 }}
      />
    </motion.svg>
  );
}

/* ---------- Generic course panel ---------- */
function CourseCountdown({ countdown, lang }) {
  if (!countdown) return null;
  return (
    <CountdownTimer
      variant="panel"
      enabled={Boolean(countdown.enabled)}
      targetISO={countdown.targetISO}
      label={pickLocale(countdown.label, lang)}
      lang={lang}
    />
  );
}

/* ---------- Seats left ("only 4 seats left") ---------- */
const pad2 = (n) => String(n).padStart(2, "0");

/** Normalised seats info for a course, or null when the admin left it empty. */
function getSeats(course) {
  const s = course?.seats;
  if (!s || s.left === "" || s.left == null) return null;
  const left = Number(s.left);
  if (!Number.isFinite(left) || left < 0) return null;
  const total = Number(s.total);
  const hasTotal = s.total !== "" && s.total != null && Number.isFinite(total) && total > 0 && total >= left;
  return { left, total: hasTotal ? total : null };
}

const seatsTone = (seats) =>
  seats.left === 0 ? "is-full" : seats.left <= 3 ? "is-low" : "";

function seatsText(seats, lang, size = "long") {
  const he = lang === "he";
  const { left } = seats;
  if (size === "short") {
    if (left === 0) return he ? "המחזור מלא" : "Full";
    if (left === 1) return he ? "מקום אחרון" : "Last seat";
    return he ? `נשארו ${left} מקומות` : `${left} seats left`;
  }
  if (left === 0) {
    return he
      ? "המחזור הקרוב מלא — השאירו פרטים ונעדכן כשייפתח מקום או מחזור חדש"
      : "The next cohort is full — leave your details and we'll let you know when a seat opens";
  }
  if (left === 1) return he ? "נשאר מקום אחרון במחזור הקרוב" : "Only one seat left in the next cohort";
  if (left <= 3) return he ? `נשארו רק ${left} מקומות במחזור הקרוב` : `Only ${left} seats left in the next cohort`;
  return he ? `נשארו ${left} מקומות במחזור הקרוב` : `${left} seats left in the next cohort`;
}

function SeatsMeter({ seats, lang }) {
  if (!seats) return null;
  const taken = seats.total ? seats.total - seats.left : 0;
  return (
    <div className={`rm-seats ${seatsTone(seats)}`}>
      <div className="rm-seats__row">
        <span className="rm-seats__dot" aria-hidden />
        <span className="rm-seats__text">{seatsText(seats, lang)}</span>
        {seats.total && (
          <span className="rm-seats__count">
            <b>{taken}/{seats.total}</b> {lang === "he" ? "נתפסו" : "taken"}
          </span>
        )}
      </div>
      {seats.total && (
        <div
          className="rm-seats__bar"
          role="img"
          aria-label={lang === "he"
            ? `${taken} מתוך ${seats.total} מקומות נתפסו`
            : `${taken} of ${seats.total} seats taken`}
        >
          <motion.span
            initial={{ scaleX: 0 }}
            animate={{ scaleX: taken / seats.total }}
            transition={{ duration: 1.2, ease, delay: 0.25 }}
          />
        </div>
      )}
    </div>
  );
}

const IconCalendar = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden>
    <rect x="2" y="3" width="12" height="11" rx="1.5" />
    <path d="M2 6.5h12M5.5 1.5v3M10.5 1.5v3" strokeLinecap="round" />
  </svg>
);
const IconClock = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden>
    <circle cx="8" cy="8" r="6.2" />
    <path d="M8 4.6V8l2.3 1.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

function CoursePanel({ course, index, total, lang, onBook }) {
  if (!course) return null;

  const he = lang === "he";
  const pl = (v) => pickLocale(v, lang);
  const introText = pl(course.intro);
  const introParagraphs = introText
    ? introText.split(/\n\s*\n+/).map((s) => s.trim()).filter(Boolean)
    : [];

  const sessions = pl(course.sessions);
  const duration = pl(course.duration);
  const hasMeta = Boolean(sessions || duration);
  const seats = getSeats(course);
  const label = pl(course.label);

  const sections = (Array.isArray(course.sections) ? course.sections : [])
    .map((section) => ({
      heading: pl(section?.heading),
      items: Array.isArray(section?.items?.[lang])
        ? section.items[lang]
        : (Array.isArray(section?.items?.en) ? section.items.en : []),
    }))
    .filter((s) => s.heading || s.items.length > 0);

  return (
    <>
      {index >= 0 && total > 1 && (
        <div className="rm-course__kicker">
          <span>{he ? "מסלול" : "Track"}</span>
          <b>{pad2(index + 1)} / {pad2(total)}</b>
        </div>
      )}

      <h3>{pl(course.title)}</h3>

      {hasMeta && (
        <div className="rm-tab-panel__meta">
          {sessions && <span><IconCalendar />{sessions}</span>}
          {duration && <span><IconClock />{duration}</span>}
        </div>
      )}

      <SeatsMeter seats={seats} lang={lang} />
      <CourseCountdown countdown={course.countdown} lang={lang} />

      {introParagraphs.map((para, i) => (
        // HTML allowed in intro for inline emphasis (e.g. <strong>)
        // eslint-disable-next-line react/no-danger
        <p key={i} dangerouslySetInnerHTML={{ __html: para }} />
      ))}

      {sections.map((section, idx) => (
        <div className="rm-course__section" key={idx}>
          {section.heading && (
            <h4>
              <em>{pad2(idx + 1)}</em>
              {section.heading}
            </h4>
          )}
          {section.items.length > 0 && (
            <ul>
              {section.items.map((it, i) => <li key={i}>{it}</li>)}
            </ul>
          )}
        </div>
      ))}

      <button type="button" className="rm-course__cta" onClick={onBook}>
        <span>
          {seats?.left === 0
            ? (he ? "להצטרפות לרשימת ההמתנה" : "Join the waitlist")
            : (he ? `לפרטים והרשמה ל־${label}` : `Get details & register for ${label}`)}
        </span>
        <i aria-hidden>{he ? "←" : "→"}</i>
      </button>
    </>
  );
}

export default FormPage;
