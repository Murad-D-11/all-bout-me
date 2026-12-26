// Audio and video controls (Projects)
// Replaces the browser's own controls with a plain bar in the site's type: a word to press,
// one thin line to seek along, and the time. Without JavaScript the native controls stay.
(function () {
    const clock = seconds => isFinite(seconds)
        ? `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`
        : "-:--";

    document.querySelectorAll("video[controls], audio[controls]").forEach(media => {
        const video = media.tagName === "VIDEO";
        const name = media.getAttribute("aria-label")
            || media.closest("figure")?.querySelector("figcaption")?.textContent
            || (video ? "video" : "audio");

        const bar = document.createElement("div");
        bar.className = "player";
        bar.setAttribute("role", "group");
        bar.setAttribute("aria-label", "Controls: " + name);

        function button(text, action) {
            const element = document.createElement("button");
            element.type = "button";
            element.textContent = text;
            element.addEventListener("click", action);
            bar.appendChild(element);
            return element;
        }

        // Someone who paused a video means it: it stays paused when scrolled back to
        let held = false;
        const toggle = () => {
            held = !media.paused;
            if (media.paused) media.play();
            else media.pause();
        };
        const play = button("play", toggle);

        const seek = document.createElement("input");
        seek.type = "range";
        seek.min = 0;
        seek.max = 1000;
        seek.value = 0;
        seek.setAttribute("aria-label", "Position");
        seek.addEventListener("input", () => {
            if (isFinite(media.duration)) media.currentTime = seek.value / 1000 * media.duration;
        });
        bar.appendChild(seek);

        const time = document.createElement("span");
        time.className = "player-time";
        bar.appendChild(time);

        // Clips recorded without sound are marked data-silent, and get no sound button
        if (!media.hasAttribute("data-silent")) {
            const sound = button("", () => { media.muted = !media.muted; });
            sound.className = "player-sound";
            const label = () => { sound.textContent = media.muted ? "unmute" : "mute"; };

            const volume = document.createElement("input");
            volume.type = "range";
            volume.className = "player-volume";
            volume.min = 0;
            volume.max = 100;
            volume.setAttribute("aria-label", "Volume");
            volume.addEventListener("input", () => {
                media.volume = volume.value / 100;
                media.muted = media.volume === 0;
            });
            bar.appendChild(volume);

            const level = () => {
                label();
                const heard = media.muted ? 0 : Math.round(media.volume * 100);
                volume.value = heard;
                volume.style.setProperty("--done", heard + "%");
            };
            media.addEventListener("volumechange", level);
            level();
        }
        if (video && media.requestFullscreen) {
            button("full screen", () => media.requestFullscreen());
            // the full-screen picture has no bar under it, so it borrows the browser's own
            document.addEventListener("fullscreenchange", () => { media.controls = document.fullscreenElement === media; });
        }

        function update() {
            const done = media.duration ? media.currentTime / media.duration : 0;
            seek.value = Math.round(done * 1000);
            seek.style.setProperty("--done", done * 100 + "%");
            time.textContent = `${clock(media.currentTime)} / ${clock(media.duration)}`;
        }
        ["timeupdate", "loadedmetadata", "durationchange", "seeked"].forEach(type => media.addEventListener(type, update));
        // One thing at a time, but only for what can be heard: silent video leaves the music alone
        const soloIfHeard = () => {
            if (media.paused || media.muted || media.hasAttribute("data-silent")) return;
            document.querySelectorAll("video:not([autoplay]), audio").forEach(other => {
                if (other !== media && !other.muted && !other.hasAttribute("data-silent")) other.pause();
            });
        };
        media.addEventListener("play", () => { play.textContent = "pause"; soloIfHeard(); });
        media.addEventListener("volumechange", soloIfHeard);
        media.addEventListener("pause", () => { play.textContent = "play"; });
        if (video) media.addEventListener("click", toggle);

        // Videos start by themselves once most of them is on screen, and stop when they leave it.
        // Always muted: browsers allow nothing else, and nobody expects sound from scrolling.
        const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (video && !still && window.IntersectionObserver) {
            media.muted = true;
            media.loop = true;
            new IntersectionObserver(([entry]) => {
                if (document.fullscreenElement === media) return;
                if (entry.intersectionRatio >= 0.6) {
                    if (!held) media.play().catch(() => { /* the browser said no: the button still works */ });
                } else if (!media.paused) {
                    media.pause();
                }
            }, { threshold: [0, 0.6] }).observe(media);
        }

        media.controls = false;
        media.preload = "metadata";
        media.after(bar);
        update();
    });

    // The looping thumbnails have no controls, but they rest too while off screen
    if (window.IntersectionObserver && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        const resting = new IntersectionObserver(entries => entries.forEach(entry => {
            if (entry.intersectionRatio >= 0.6) entry.target.play().catch(() => {});
            else entry.target.pause();
        }), { threshold: [0, 0.6] });
        document.querySelectorAll("video[autoplay]").forEach(video => resting.observe(video));
    }
})();
