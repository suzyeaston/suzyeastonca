/* Local GIF posters: progressive enhancement, independently pausable,
 * no animation download for reduced-motion visitors until they opt in. */
(function (root, factory) {
    "use strict";
    if (typeof module === "object" && module.exports) module.exports = factory;
    else {
        const start = () => factory(root.document, root);
        if (root.document.readyState === "loading") root.document.addEventListener("DOMContentLoaded", start, {once:true});
        else start();
    }
})(typeof globalThis !== "undefined" ? globalThis : this, function mountHomePixelMotion(doc, host) {
    "use strict";
    if (typeof host.IntersectionObserver !== "function") return null;
    const preference = typeof host.matchMedia === "function" ? host.matchMedia("(prefers-reduced-motion: reduce)") : null;
    const states = Array.from(doc.querySelectorAll("[data-home-motion]")).map(frame => {
        const img = frame.querySelector("img[data-motion-src]");
        const toggle = frame.querySelector("[data-home-motion-toggle]");
        if (!img || !toggle || !img.dataset.motionSrc || !img.getAttribute("src")) return null;
        return {frame, img, toggle, still:img.getAttribute("src"), motion:img.dataset.motionSrc,
            label:toggle.getAttribute("aria-label")?.replace(/^Pause /, "") || "animation",
            enabled:!preference?.matches, visible:false, failed:false};
    }).filter(Boolean);
    if (!states.length) return null;

    function update(state) {
        const play = state.enabled && state.visible && !doc.hidden && !state.failed;
        const desired = play ? state.motion : state.still;
        if (state.img.getAttribute("src") !== desired) state.img.setAttribute("src", desired);
        const action = state.enabled ? "Pause" : "Play";
        state.toggle.textContent = action + " animation";
        state.toggle.setAttribute("aria-label", action + " " + state.label);
        state.toggle.hidden = state.failed;
    }
    const observer = new host.IntersectionObserver(entries => {
        for (const entry of entries) {
            const state = states.find(s => s.frame === entry.target);
            if (!state) continue;
            state.visible = entry.isIntersecting && entry.intersectionRatio > 0;
            update(state);
        }
    }, {threshold:0});
    const refresh = () => states.forEach(update);
    const preferenceChanged = event => {
        for (const state of states) state.enabled = !event.matches;
        refresh();
    };
    for (const state of states) {
        state.toggle.addEventListener("click", () => {
            state.enabled = !state.enabled;
            update(state);
        });
        state.img.addEventListener("error", () => {
            if (state.img.getAttribute("src") !== state.motion) return;
            state.failed = true;
            update(state);
        });
        observer.observe(state.frame);
        update(state);
    }
    doc.addEventListener("visibilitychange", refresh);
    if (preference?.addEventListener) preference.addEventListener("change", preferenceChanged);
    else if (preference?.addListener) preference.addListener(preferenceChanged);
    return {states};
});
