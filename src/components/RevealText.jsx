import { motion } from "framer-motion";
import "./RevealText.css";

/**
 * Mask-reveal heading: each word/line slides up from below a clipping mask.
 * Pass `mode="words"` (default) or `mode="lines"`.
 */
export default function RevealText({
  children,
  delay = 0,
  stagger = 0.08,
  mode = "words",
  as: Tag = "span",
  className = "",
}) {
  const text = String(children);
  const tokens = mode === "lines" ? text.split("\n") : text.split(" ");

  return (
    <Tag className={`rm-reveal ${className}`}>
      {tokens.map((tok, i) => (
        /* The in-view trigger sits on the (always visible) mask. On the inner span it
           never fires: that span starts translated out of the mask's overflow clip,
           so the browser reports it as never intersecting the viewport. */
        <motion.span
          className="rm-reveal__mask"
          key={i}
          initial="hidden"
          whileInView="shown"
          viewport={{ once: true, amount: 0.5 }}
        >
          <motion.span
            className="rm-reveal__inner"
            variants={{ hidden: { y: "110%" }, shown: { y: "0%" } }}
            transition={{
              duration: 0.9,
              ease: [0.22, 1, 0.36, 1],
              delay: delay + i * stagger,
            }}
          >
            {tok}
          </motion.span>
          {i < tokens.length - 1 && mode === "words" ? " " : ""}
        </motion.span>
      ))}
    </Tag>
  );
}
