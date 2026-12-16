/* Ambient TOAST scenes on the public Projects page. No audio or model loading. */
(function (root, factory) {
    "use strict";
    if (typeof module === "object" && module.exports) {
        module.exports = factory;
    } else {
        const start = () => {
            const page = root.document.querySelector(".projects-page");
            if (page) factory(page, root.ToastVisuals, root);
        };
        if (root.document.readyState === "loading") {
            root.document.addEventListener("DOMContentLoaded", start, { once: true });
        } else {
            start();
        }
    }
})(typeof globalThis !== "undefined" ? globalThis : this, function mountMotion(page, renderer, host) {
    "use strict";
    const doc = host.document;
    const toggle = page.querySelector("[data-projects-motion-toggle]");
    if (!toggle || !renderer || typeof renderer.makeScene !== "function" ||
        typeof host.IntersectionObserver !== "function" ||
        typeof host.requestAnimationFrame !== "function") return null;

    const startTimes = { harbour: 4, window: 2, gastown: 3, hastings: 5 };
    const scenes = Array.from(page.querySelectorAll("[data-toast-scene]"))
        .filter(frame => Object.hasOwn(startTimes, frame.dataset.toastScene))
        .map(frame => ({frame, scene: frame.dataset.toastScene, time: startTimes[frame.dataset.toastScene],
            visible: false, canvas: null, context: null, image: null, failed: false}));
    if (!scenes.length) return null;
    // Don't start automatically when the operating system requests less motion.
    const reduced = typeof host.matchMedia === "function" ?
        host.matchMedia("(prefers-reduced-motion: reduce)") : null;
    let enabled = !reduced?.matches;
    let request = null;
    let last = null;
    const frameInterval = 1000 / 12; // Same 12 fps as TOAST's visual engine.

    function active() {
        return enabled && !doc.hidden && scenes.some(s => s.visible && !s.failed);
    }
    function updateControl() {
        toggle.hidden = scenes.every(s => s.failed);
        toggle.textContent = enabled ? "Pause motion" : "Play motion";
    }
    function stop() {
        if (request !== null) host.cancelAnimationFrame(request);
        request = null;
        last = null;
    }
    function schedule() {
        if (!active()) {
            stop();
        } else if (request === null) {
            request = host.requestAnimationFrame(tick);
        }
    }
    function render(state, delta) {
        try {
            state.time += delta;
            const result = renderer.makeScene({scene: state.scene, time: state.time,
                format: "landscape", palette: "afterimage", seed: "Appliance Latent Space", tracks: []});
            if (!state.canvas) {
                const canvas = doc.createElement("canvas");
                canvas.width = result.width;
                canvas.height = result.height;
                canvas.className = "projects-art-motion";
                canvas.setAttribute("aria-hidden", "true");
                const context = canvas.getContext("2d", {alpha: false});
                if (!context) throw new Error("Canvas unavailable");
                state.image = context.createImageData(result.width, result.height);
                state.context = context;
                state.canvas = canvas;
            }
            // Keep the PNG in the accessibility tree and create the visual
            // overlay only after the first valid frame is ready.
            state.image.data.set(result.rgba);
            state.context.putImageData(state.image, 0, 0);
            if (!state.canvas.parentNode) state.frame.appendChild(state.canvas);
        } catch (error) {
            // A failure in one scene should not break the page or other scenes.
            state.canvas?.remove();
            state.failed = true;
            updateControl();
        }
    }
    function tick(now) {
        request = null;
        if (!active()) {
            stop();
            return;
        }
        if (last === null || now - last >= frameInterval - 1) {
            const delta = last === null ? 0 : Math.min((now - last) / 1000, 0.25);
            last = now;
            for (const state of scenes) {
                if (state.visible && !state.failed) render(state, delta);
            }
        }
        schedule();
    }
    const observer = new host.IntersectionObserver(entries => {
        for (const entry of entries) {
            const state = scenes.find(s => s.frame === entry.target);
            if (state) state.visible = entry.isIntersecting && entry.intersectionRatio > 0;
        }
        schedule();
    }, { threshold: 0 });
    for (const state of scenes) observer.observe(state.frame);

    function setEnabled(value) {
        enabled = value;
        updateControl();
        schedule();
    }
    function preferenceChanged(event) {
        // Respect changes made while the page is open. A visitor can still opt in.
        setEnabled(!event.matches);
    }
    function click() { setEnabled(!enabled); }
    toggle.addEventListener("click", click);
    doc.addEventListener("visibilitychange", schedule);
    if (reduced?.addEventListener) reduced.addEventListener("change", preferenceChanged);
    else if (reduced?.addListener) reduced.addListener(preferenceChanged);
    updateControl();
    schedule();
    return {
        destroy() {
            stop();
            observer.disconnect();
            toggle.removeEventListener("click", click);
            doc.removeEventListener("visibilitychange", schedule);
            if (reduced?.removeEventListener) reduced.removeEventListener("change", preferenceChanged);
            else if (reduced?.removeListener) reduced.removeListener(preferenceChanged);
            for (const state of scenes) state.canvas?.remove();
            toggle.hidden = true;
        }
    };
});
