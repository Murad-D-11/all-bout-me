// Tag filter (Blogs)
// The buttons come from the tags written on the posts, so a new tag needs no other change.
// blogs.html#career opens the list already filtered.

(function () {
    const bar = document.querySelector(".tag-filter");
    if (!bar) {
        return;
    }

    const posts = [...document.querySelectorAll(".post-list .post")].map(element => ({
        element,
        tags: element.querySelector(".post-tags").textContent.match(/#[\w-]+/g) || []
    }));
    const tags = [...new Set(posts.flatMap(post => post.tags))].sort();

    const buttons = ["all", ...tags].map(tag => {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = tag;
        button.addEventListener("click", () => {
            history.replaceState(null, "", tag === "all" ? location.pathname + location.search : tag);
            show(tag);
        });
        bar.appendChild(button);
        return button;
    });

    function show(tag) {
        const chosen = tags.includes(tag) ? tag : "all";
        buttons.forEach(button => button.setAttribute("aria-pressed", String(button.textContent === chosen)));
        posts.forEach(post => {
            post.element.hidden = chosen !== "all" && !post.tags.includes(chosen);
        });
    }

    window.addEventListener("hashchange", () => show(location.hash));
    show(location.hash);
})();
