// Draws the LeetCode stats saved in data/leetcode.json (see scripts/fetch_leetcode.py)
// as cards modelled on a LeetCode profile page.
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
    const LEVELS = [["easy", "Easy"], ["medium", "Med."], ["hard", "Hard"]];
    const number = value => value.toLocaleString("en-US");

    function add(parent, tag, className, text) {
        const element = document.createElement(tag);
        if (className) element.className = className;
        if (text !== undefined) element.textContent = text;
        parent.appendChild(element);
        return element;
    }

    function svg(parent, tag, attributes) {
        const element = document.createElementNS("http://www.w3.org/2000/svg", tag);
        Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value));
        parent.appendChild(element);
        return element;
    }

    box.textContent = "";
    box.classList.add("lc");

    // Header: handle and rank
    const header = add(box, "div", "lc-card lc-header");
    const handle = add(header, "a", "lc-handle", "MuradWaterlooSWE");
    handle.href = PROFILE;
    if (stats.ranking) {
        const rank = add(header, "span", "lc-muted", "Rank ");
        add(rank, "b", "", number(stats.ranking));
    }

    // Solved ring: a 270 degree track split by how many questions each difficulty has
    const solved = add(box, "div", "lc-card lc-solved");
    const ring = add(solved, "div", "lc-ring");
    const picture = svg(ring, "svg", { viewBox: "0 0 120 120", "aria-hidden": "true" });
    const radius = 52;
    const length = 2 * Math.PI * radius;
    const sweep = length * 0.75;
    const gap = 4;
    let start = 0;

    LEVELS.forEach(([level]) => {
        const share = sweep * stats.total[level] / stats.total.all;
        const track = share - gap;
        const done = Math.max(3, track * stats.solved[level] / stats.total[level]);
        [[track, "lc-track"], [done, "lc-arc"]].forEach(([size, kind]) => {
            svg(picture, "circle", {
                cx: 60, cy: 60, r: radius,
                class: kind + " lc-" + level,
                "stroke-dasharray": size + " " + length,
                "stroke-dashoffset": -start,
                transform: "rotate(135 60 60)"
            });
        });
        start += share;
    });

    const centre = add(ring, "div", "lc-centre");
    const count = add(centre, "div", "lc-count", String(stats.solved.all));
    add(count, "small", "", "/" + number(stats.total.all));
    add(centre, "div", "lc-check", "Solved");

    const tiles = add(solved, "div", "lc-tiles");
    LEVELS.forEach(([level, label]) => {
        const tile = add(tiles, "div", "lc-tile");
        add(tile, "div", "lc-label lc-" + level, label);
        add(tile, "div", "lc-value", stats.solved[level] + "/" + number(stats.total[level]));
    });

    if (stats.acceptance !== null) {
        const facts = add(solved, "div", "lc-facts lc-muted", "Acceptance ");
        add(facts, "b", "", stats.acceptance + "%");
    }

    // Activity heatmap: one column per week, ending today
    const activity = add(box, "div", "lc-card lc-activity");
    const day = 86400;
    const today = Math.floor(Date.now() / 1000 / day) * day;
    let first = today - 364 * day;
    first -= new Date(first * 1000).getUTCDay() * day;    // back to a Sunday

    let submissions = 0;
    Object.entries(stats.calendar).forEach(([time, n]) => {
        if (Number(time) >= today - 364 * day) submissions += n;
    });

    const summary = add(activity, "div", "lc-activity-head");
    const total = add(summary, "span", "");
    add(total, "b", "", number(submissions));
    total.append(" submissions in the past one year");
    add(summary, "span", "lc-muted", `Total active days: ${stats.activeDays} \u00b7 Max streak: ${stats.streak}`);

    const scroller = add(activity, "div", "lc-scroll");
    const grid = add(scroller, "div", "lc-heatmap");
    grid.setAttribute("role", "img");
    grid.setAttribute("aria-label", `${submissions} submissions in the past year`);
    for (let time = first; time <= today; time += day) {
        const n = stats.calendar[time] || 0;
        const heat = n === 0 ? 0 : n < 3 ? 1 : n < 6 ? 2 : n < 10 ? 3 : 4;
        const cell = add(grid, "span", "lc-day lc-heat-" + heat);
        cell.title = `${n} submissions on ${new Date(time * 1000).toISOString().slice(0, 10)}`;
    }
    scroller.scrollLeft = scroller.scrollWidth;    // newest weeks visible on narrow screens

    // Languages and skills
    const bottom = add(box, "div", "lc-columns");

    const languages = add(bottom, "div", "lc-card");
    add(languages, "h3", "lc-title", "Languages");
    stats.languages.forEach(item => {
        const row = add(languages, "div", "lc-row");
        add(row, "span", "lc-pill", item.name);
        const amount = add(row, "span", "lc-muted");
        add(amount, "b", "", String(item.solved));
        amount.append(item.solved === 1 ? " problem solved" : " problems solved");
    });

    const skills = add(bottom, "div", "lc-card");
    add(skills, "h3", "lc-title", "Skills");
    [["advanced", "Advanced"], ["intermediate", "Intermediate"], ["fundamental", "Fundamental"]].forEach(([level, label]) => {
        const items = stats.skills[level] || [];
        if (items.length === 0) return;
        add(skills, "div", "lc-group lc-group-" + level, label);
        const list = add(skills, "div", "lc-tags");
        items.forEach(item => {
            const tag = add(list, "span", "lc-tag");
            add(tag, "span", "lc-pill", item.name);
            add(tag, "span", "lc-muted", "x" + item.solved);
        });
    });

    add(box, "p", "lc-updated lc-muted", "Updated " + stats.updated);
})();
