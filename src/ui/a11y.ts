// Keyboard and screen-reader helpers shared by the panel, dialogs and history mode.

/**
 * Make clickable non-button elements inside `root` reachable by Tab and announced as buttons.
 * Native buttons, inputs and real links are left alone; the elements keep their look.
 */
export function makeOperable(root: ParentNode, selector: string) {
  root.querySelectorAll<HTMLElement>(selector).forEach((el) => {
    if (el.matches("button, input, select, textarea, a[href]")) return;
    el.tabIndex = 0;
    if (!el.hasAttribute("role")) el.setAttribute("role", "button");
  });
}

/** Enter or Space on a focused element made operable above clicks it, like a native button. */
export function activateOnKey(root: HTMLElement) {
  root.addEventListener("keydown", (e) => {
    if (e.defaultPrevented || (e.key !== "Enter" && e.key !== " ")) return;
    const t = e.target as HTMLElement;
    if (t.getAttribute("role") !== "button" || t.matches("button, input, select, textarea, a[href]")) return;
    e.preventDefault(); t.click();
  });
}

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Keep keyboard focus in a modal while it is shown: focus its close button (.x) on open, wrap Tab and Shift+Tab
 * inside it, and give focus back to whatever had it before when it is hidden, however it closes
 * (close button, backdrop, Escape, or picking something inside).
 */
export function dialogFocus(modal: HTMLElement) {
  let opener: HTMLElement | null = null;
  new MutationObserver(() => {
    if (!modal.hidden) {
      if (modal.contains(document.activeElement)) return;
      opener = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
      modal.querySelector<HTMLElement>(".x")?.focus();
    } else {
      const back = opener; opener = null;
      const a = document.activeElement;
      if (back && back.isConnected && (!a || a === document.body || modal.contains(a))) back.focus();
    }
  }).observe(modal, { attributes: true, attributeFilter: ["hidden"] });
  modal.addEventListener("keydown", (e) => {
    if (e.key !== "Tab" || modal.hidden) return;
    const els = Array.from(modal.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.getClientRects().length > 0);
    if (!els.length) return;
    const first = els[0], last = els[els.length - 1], a = document.activeElement;
    if (e.shiftKey && (a === first || !modal.contains(a))) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (a === last || !modal.contains(a))) { e.preventDefault(); first.focus(); }
  });
}
