// Draws the LeetCode stats saved in data/leetcode.json (see scripts/fetch_leetcode.py)
// in the site's own type: figures, one bar, the year's activity and a short list of topics.
// If the file can't be loaded, the "coming soon" text in the HTML stays.

(async function () {
    const box = document.getElementById("leetcode");
    if (!box) {
        return;
    }

    let stats;
    try {
        const response = await fetch("data/leetcode.json", { cache: "no-cache" });
        if (!response.ok) {
            return;
        }
        stats = await response.json();
    } catch (e) {
        return;
    }

    const PROFILE = "https://leetcode.com/u/MuradWaterlooSWE/";
    const LEVELS = [["easy", "easy"], ["medium", "medium"], ["hard", "hard"]];
    const number = value => value.toLocaleString("en-US");

    function add(parent, tag, className, text) {
        const element = document.createElement(tag);
        if (className) element.className = className;
        if (text !== undefined) element.textContent = text;
        parent.appendChild(element);
        return element;
    }

    box.textContent = "";
    box.classList.add("lc");

    // The headline figures
    const day = 86400;
    const today = Math.floor(Date.now() / 1000 / day) * day;
    const figures = add(box, "dl", "lc-figures");
    [
        [stats.solved.all, "problems solved"],
        [stats.streak, "day best streak"],
        [stats.activeDays, "active days"],
        [stats.acceptance === null ? null : stats.acceptance + "%", "acceptance"]
    ].forEach(([value, label]) => {
        if (value === null || value === undefined) return;
        const figure = add(figures, "div", "");
        add(figure, "dt", "", label);
        add(figure, "dd", "", String(value));
    });

    // One bar: how the solved problems split by difficulty
    const bar = add(box, "div", "lc-bar");
    bar.setAttribute("aria-hidden", "true");
    const legend = add(box, "p", "lc-legend");
    LEVELS.forEach(([level, label]) => {
        add(bar, "span", "lc-" + level).style.flexGrow = stats.solved[level];
        const entry = add(legend, "span", "lc-" + level);
        add(entry, "b", "", String(stats.solved[level]));
        entry.append(" " + label);
    });

    // Activity: one column per week, ending today
    let first = today - 364 * day;
    first -= new Date(first * 1000).getUTCDay() * day;    // back to a Sunday

    let submissions = 0;
    Object.entries(stats.calendar).forEach(([time, n]) => {
        if (Number(time) >= today - 364 * day) submissions += n;
    });

    const scroller = add(box, "div", "lc-scroll");
    const grid = add(scroller, "div", "lc-heatmap");
    grid.setAttribute("role", "img");
    grid.setAttribute("aria-label", `${submissions} submissions in the past year`);
    for (let time = first; time <= today; time += day) {
        const n = stats.calendar[time] || 0;
        const heat = n === 0 ? 0 : n < 3 ? 1 : n < 6 ? 2 : n < 10 ? 3 : 4;
        const cell = add(grid, "span", "lc-day lc-heat-" + heat);
        cell.title = `${n} submissions on ${new Date(time * 1000).toISOString().slice(0, 10)}`;
    }
    add(box, "p", "lc-caption", `${number(submissions)} submissions in the past year`);

    // What was practised, and in which language
    const topics = add(box, "dl", "lc-topics");
    const line = (label, items) => {
        if (items.length === 0) return;
        add(topics, "dt", "", label);
        const list = add(topics, "dd", "");
        items.forEach(item => {
            const entry = add(list, "span", "", item.name + " ");
            add(entry, "small", "", String(item.solved));
        });
    };
    line("Languages", stats.languages);
    [["advanced", "Advanced"], ["intermediate", "Intermediate"], ["fundamental", "Fundamental"]]
        .forEach(([level, label]) => line(label, stats.skills[level] || []));

    const foot = add(box, "p", "lc-caption");
    const link = add(foot, "a", "text-link", "Full profile");
    link.href = PROFILE;
    foot.append((stats.ranking ? ` \u00b7 rank ${number(stats.ranking)}` : "") + ` \u00b7 updated ${stats.updated}`);

    scroller.scrollLeft = scroller.scrollWidth;    // newest weeks visible on narrow screens
})();
