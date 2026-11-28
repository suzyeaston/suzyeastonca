/* A one-shot visual encounter when the section enters view; never fetches data. */
(function () {
  "use strict";
  function init() {
    document.querySelectorAll("[data-ascii-ocean]").forEach((ocean) => {
      const button = ocean.querySelector("[data-ocean-toggle]");
      if (!button || !window.matchMedia) return;
      const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
      let paused = false;
      function sync() {
        button.hidden = motion.matches;
        ocean.classList.toggle("is-flowing", !paused && !motion.matches);
        button.textContent = paused ? "Resume ocean" : "Pause ocean";
      }
      button.addEventListener("click", () => { paused = !paused; sync(); });
      if (motion.addEventListener) motion.addEventListener("change", sync);
      sync();
    });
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
        status.textContent = "CITY LOADED";
      }
      function scan() {
        if (observer) observer.disconnect();
        finish();
        if (motion.matches) return;
        panel.classList.remove("is-intercepting");
        // Force a style flush so replay restarts the finite CSS sequence.
        void panel.offsetWidth;
        status.textContent = "SURFACING...";
        panel.classList.add("is-intercepting");
        timer = window.setTimeout(finish, Math.max(2300, (items.length - 1) * 240 + 800));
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
        }, { threshold: 0.3 });
        observer.observe(panel);
      } else { scan(); }
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
