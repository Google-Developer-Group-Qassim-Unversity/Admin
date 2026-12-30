"use client";

import * as React from "react";

const SHOWN = { hover: "hover", active: "press", "focus-visible": "focus" } as const;

/**
 * Lets a specimen hold a state that normally needs a pointer or a keyboard:
 * anything inside `data-show="hover"` (or `press`, `focus`) looks hovered. It
 * copies the page's own rules for those states onto the attribute, so what is
 * shown is what the part really does.
 */
export function ShowStates() {
  React.useEffect(() => {
    const out: string[] = [];
    for (const sheet of document.styleSheets) {
      let rules: CSSRuleList;
      try {
        rules = sheet.cssRules;
      } catch {
        continue; // Another site's stylesheet.
      }
      for (const rule of rules) {
        const css = rule.cssText;
        if (/(?<!\\|\(hover):(hover|active|focus-visible)\b/.test(css)) {
          out.push(css.replace(/(?<!\\|\(hover):(hover|active|focus-visible)\b(?!:)/g, (_, state: keyof typeof SHOWN) => `:is([data-show="${SHOWN[state]}"] *)`));
        }
      }
    }
    const style = document.createElement("style");
    style.textContent = out.join("\n");
    document.head.append(style);
    return () => style.remove();
  }, []);
  return null;
}
