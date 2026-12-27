// Intro animation (Home)
// Types each line as HTML source, then "renders" it: the tags disappear and the text
// takes on the style a browser would give that element.
// Plays once per browser tab session. Add ?intro to the URL to replay it.

(function () {
    const root = document.documentElement;

    // index.html decides whether to play, so the page never flashes before the overlay
    if (!root.classList.contains("intro-pending")) {
        return;
    }

    // Edit these to change what the intro says
    const LINES = [
        { tag: "h1", cls: "introduction", text: "Hi, I'm Murad." },
        { tag: "p", cls: "studies", text: window.study && window.study.graduated
            ? "I studied Software Engineering at the University of Waterloo."
            : "I study Software Engineering at the University of Waterloo." },
        { tag: "p", cls: "builds", text: "I build physics engines, games, web apps, Minecraft mods and more!" }
    ];

    const TAG_DELAY = 10;    // ms per character of markup
    const TEXT_DELAY = 20;   // ms per character of text

    const overlay = document.createElement("div");
    overlay.className = "intro";

    const stage = document.createElement("div");
    stage.className = "intro-stage";
    stage.setAttribute("aria-hidden", "true");

    const skip = document.createElement("button");
    skip.type = "button";
    skip.className = "intro-skip";
    skip.textContent = "skip intro";

    overlay.append(stage, skip);
    document.body.appendChild(overlay);
    root.classList.replace("intro-pending", "intro-playing");

    const cursor = document.createElement("span");
    cursor.className = "cursor";

    let finished = false;

    const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

    function span(className, parent) {
        const element = document.createElement("span");
        element.className = className;
        parent.appendChild(element);
        return element;
    }

    async function type(element, text, delay) {
        for (const char of text) {
            if (finished) {
                return;
            }
            element.textContent += char;
            element.after(cursor);
            await wait(delay);
        }
    }

    async function playLine({ tag, cls, text }) {
        const line = document.createElement("div");
        line.className = "intro-line intro-" + tag;
        stage.appendChild(line);

        const open = span("intro-tag", line);
        const body = span("intro-text", line);
        const close = span("intro-tag", line);

        // Markup is coloured like an editor: <tag class="name">
        await type(span("tok-punct", open), "<", TAG_DELAY);
        await type(span("tok-var", open), tag, TAG_DELAY);
        await type(span("tok-num", open), " class", TAG_DELAY);
        await type(span("tok-punct", open), "=", TAG_DELAY);
        await type(span("tok-str", open), '"' + cls + '"', TAG_DELAY);
        await type(span("tok-punct", open), ">", TAG_DELAY);
        await type(body, text, TEXT_DELAY);
        await type(span("tok-punct", close), "</", TAG_DELAY);
        await type(span("tok-var", close), tag, TAG_DELAY);
        await type(span("tok-punct", close), ">", TAG_DELAY);

        await wait(200);
        line.classList.add("rendering");     // tags fade out
        await wait(180);
        open.remove();
        close.remove();
        line.classList.add("rendered");      // text takes its page style
        await wait(180);
    }

    function finish() {
        if (finished) {
            return;
        }
        finished = true;

        try {
            sessionStorage.setItem("introSeen", "1");
        } catch (e) { /* storage blocked: the intro just plays again next visit */ }

        overlay.classList.add("leaving");    // slides up into the navbar
        root.classList.remove("intro-playing");
        document.removeEventListener("keydown", onKey);
        document.dispatchEvent(new Event("intro:done"));
        setTimeout(() => overlay.remove(), 700);
    }

    function onKey(event) {
        if (event.key === "Escape") {
            finish();
        }
    }

    skip.addEventListener("click", finish);
    document.addEventListener("keydown", onKey);

    (async function () {
        await wait(150);
        for (const line of LINES) {
            if (finished) {
                return;
            }
            await playLine(line);
        }
        await wait(2000);      // time to read the finished lines
        finish();
    })();
})();
