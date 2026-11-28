/* A one-shot visual encounter when the section enters view; never fetches data. */
(function () {
  "use strict";
  function init() {
    document.querySelectorAll("[data-event-encounter]").forEach((panel) => {
      const items = Array.from(panel.querySelectorAll("[data-encounter-item]"));
      const status = panel.querySelector("[data-encounter-state]");
      const replay = panel.querySelector("[data-encounter-replay]");
      if (!items.length || !status || !replay || !window.matchMedia) return;
      const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
      let timer = 0;
      let observer;
      function finish() {
        window.clearTimeout(timer);
        panel.classList.remove("is-intercepting");
        status.textContent = "SIGNALS ACQUIRED";
      }
      function scan() {
        if (observer) observer.disconnect();
        finish();
        if (motion.matches) return;
        panel.classList.remove("is-intercepting");
        // Force a style flush so replay restarts the finite CSS sequence.
        void panel.offsetWidth;
        status.textContent = "INTERCEPTING...";
        panel.classList.add("is-intercepting");
        timer = window.setTimeout(finish, Math.max(1400, (items.length - 1) * 135 + 520));
      }
      function motionChanged() {
        replay.hidden = motion.matches;
        if (motion.matches) { if (observer) observer.disconnect(); finish(); }
      }
      replay.addEventListener("click", scan);
      if (motion.addEventListener) motion.addEventListener("change", motionChanged);
      motionChanged();
      if (motion.matches) return;
      if ("IntersectionObserver" in window) {
        observer = new IntersectionObserver((entries) => {
          if (entries.some((entry) => entry.isIntersecting)) scan();
        }, { threshold: 0.12 });
        observer.observe(panel);
      } else { scan(); }
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
