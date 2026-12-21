// Draws the LeetCode stats saved in data/leetcode.json (see scripts/fetch_leetcode.py).
// Until that file exists, the "coming soon" text in the HTML stays.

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

    function add(tag, className, text, parent = box) {
        const element = document.createElement(tag);
        element.className = className;
        element.textContent = text;
        parent.appendChild(element);
        return element;
    }

    function list(label, items) {
        if (items.length === 0) {
            return;
        }
        add("p", "contents-text stat-label", label);
        const ul = add("ul", "tags", "");
        items.forEach(item => add("li", "", item.name + " " + item.solved, ul));
    }

    box.textContent = "";

    const { all, easy, medium, hard } = stats.solved;
    add("p", "contents-text", `${all} problems solved: ${easy} easy, ${medium} medium, ${hard} hard.`);

    const facts = [];
    if (stats.acceptance !== null) facts.push(`Acceptance rate ${stats.acceptance}%`);
    if (stats.ranking) facts.push(`Global ranking ${stats.ranking.toLocaleString("en-US")}`);
    if (stats.contestRating) facts.push(`Contest rating ${stats.contestRating}`);
    add("p", "contents-text", facts.join(" \u00b7 "));

    list("Languages", stats.languages);
    list("Top topics", stats.topics);
    add("p", "contents-text stat-label", "Updated " + stats.updated);
})();
