// Carousel (Projects)
// Any write-up with more than one picture shows them one at a time, with arrows and a count.
// The pictures can also be swiped; without JavaScript the row simply scrolls sideways.
(function () {
    // Moving thumbnails hold on their first picture for readers who prefer less motion
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        document.querySelectorAll("video[autoplay]").forEach(video => {
            video.removeAttribute("autoplay");
            video.pause();
            video.load();
            video.controls = true;
        });
    }

    document.querySelectorAll(".showcase").forEach(track => {
        const slides = track.children.length;
        if (slides < 2) {
            return;
        }

        const controls = document.createElement("div");
        controls.className = "carousel-controls";

        function button(label, text, step) {
            const element = document.createElement("button");
            element.type = "button";
            element.textContent = text;
            element.setAttribute("aria-label", label);
            // Past either end it comes round to the other one
            element.addEventListener("click", () => show(((aim ?? current()) + step + slides) % slides));
            return element;
        }

        const current = () => track.clientWidth ? Math.round(track.scrollLeft / track.clientWidth) : 0;
        // Where the arrows are heading, so quick clicks count even while it is still sliding
        let aim = null, settle;
        const show = index => {
            aim = index;
            clearTimeout(settle);
            settle = setTimeout(() => { aim = null; }, 700);
            track.scrollTo({ left: index * track.clientWidth, behavior: "smooth" });
        };

        const count = document.createElement("span");
        count.setAttribute("aria-live", "polite");
        const update = () => { count.textContent = `${current() + 1} / ${slides}`; };
        track.addEventListener("scroll", update, { passive: true });
        update();

        controls.append(button("Previous picture", "\u2190", -1), count, button("Next picture", "\u2192", 1));
        track.after(controls);
    });
})();
