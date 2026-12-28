# All 'bout Me

My personal website: **[dashdamirovmurad.com](https://dashdamirovmurad.com)**

**[Portfolio write-up](https://dashdamirovmurad.com/projects.html#all_bout_me)** on my website.

A static site in plain HTML, CSS and JavaScript, styled like a code editor, with no framework or build step. It is hosted on GitHub Pages.

## What's on it

- **Home:** introduction, tech stack and my story, with code blocks you can collapse
- **Projects:** write-ups with videos in custom players
- **Achievements:** hackathons, contests and LeetCode statistics
- **Blogs:** posts that can be filtered by tag

A few things are hidden in the home page story.

## Run it locally

```bash
python -m http.server 8000
```

Then open <http://localhost:8000>. Add `?intro` to the address to replay the opening animation.

## Layout

| Path | Contents |
|---|---|
| `*.html` | One file per page |
| `posts/` | Blog posts; copy `_template.html` to write a new one |
| `css/styles.css` | All styling |
| `engines/` | Scripts: animations, media player, tag filter, interactive demos |
| `data/`, `scripts/` | LeetCode statistics and the script that fetches them |
| `.github/workflows/` | The scheduled job that refreshes those statistics |
| `images/`, `videos/`, `audio/`, `sounds/`, `fonts/` | Assets |
