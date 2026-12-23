// The "secret" word in my story: it charges up, my platformer character warps in from a portal
// and parkours all over the page while words and tiles come loose around them, then presses FIN,
// says bye-bye and leaves, and everything goes back. Every run takes a different route.
// Sprites, sounds and font come from github.com/Murad-D-11/platformer. Escape ends it early.

(function () {
    const trigger = document.getElementById("secret");
    if (!trigger || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        return;                 // the word stays ordinary text
    }

    const sheet = new Image();
    sheet.src = "images/platformer_sprites.png";
    const portalSheet = new Image();    // 12 frames, 40x48
    portalSheet.src = "images/portal.png";
    const fireSheet = new Image();      // 8 frames, 16x24
    fireSheet.src = "images/fire.png";
    const SPRITES = {
        trampoline: [0, 0], brick: [32, 0], chain: [64, 0], fin: [96, 0], orb: [0, 32], ladder: [32, 32],
        pebbles: [64, 32], platform: [96, 32], spike: [32, 96],
        idle: [0, 64], fall: [32, 64], jump: [64, 64], walk1: [96, 64], walk2: [0, 96]
    };
    const T = 32;                       // one tile, the game's own size
    const GRAVITY = 0.45;
    const CHARGE = 1800;                // ms, matches the CSS animation

    const font = new FontFace("8bit Wonder", "url('fonts/8bit-wonder.ttf')");
    font.load().then(face => document.fonts.add(face)).catch(() => { /* falls back to monospace */ });

    const sounds = {};
    ["jump", "win", "scroll", "select"].forEach(name => {
        sounds[name] = new Audio("sounds/" + name + ".wav");
        sounds[name].preload = "auto";
    });

    function sfx(name) {
        const copy = sounds[name].cloneNode();
        copy.volume = 0.3;
        copy.play().catch(() => { /* the browser refused: stay silent */ });
    }

    const random = (from, to) => from + Math.random() * (to - from);
    const whole = (from, to) => Math.floor(random(from, to + 1));
    const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

    trigger.disabled = false;
    trigger.classList.add("ready");

    trigger.addEventListener("click", () => {
        trigger.disabled = true;
        trigger.classList.add("charging");
        sfx("scroll");
        const ticking = setInterval(() => sfx("scroll"), 300);
        setTimeout(() => {
            clearInterval(ticking);
            trigger.classList.remove("charging");
            play();
        }, CHARGE);
    });

    // Wrap the words of the story in spans, so single words can be taken away
    function splitWords(root) {
        const undo = [];
        root.querySelectorAll(".contents-text, .comment-head").forEach(block => {
            const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
            const nodes = [];
            while (walker.nextNode()) {
                if (!walker.currentNode.parentElement.closest("button")) nodes.push(walker.currentNode);
            }
            nodes.forEach(node => {
                const pieces = node.textContent.split(/(\s+)/).filter(Boolean).map(text => {
                    if (!text.trim()) return document.createTextNode(text);
                    const span = document.createElement("span");
                    span.className = "word";
                    span.textContent = text;
                    return span;
                });
                node.replaceWith(...pieces);
                undo.push(() => {
                    pieces[0].before(node);
                    pieces.forEach(piece => piece.remove());
                });
            });
        });
        return () => undo.forEach(restore => restore());
    }

    // A jump as real projectile motion from one point to another, peaking `clearance` above the higher one
    function arc(from, to, clearance, ceiling) {
        const apex = Math.min(Math.max(ceiling, Math.min(from.y, to.y) - clearance), from.y, to.y);
        const up = Math.sqrt(2 * (from.y - apex) / GRAVITY);
        const down = Math.sqrt(2 * (to.y - apex) / GRAVITY);
        const frames = Math.max(1, Math.round(up + down));
        return {
            frames,
            at(frame) {
                const fall = frame - up;
                return {
                    x: from.x + (to.x - from.x) * frame / frames,
                    y: frame >= frames ? to.y : apex + GRAVITY / 2 * fall * fall,
                    rising: fall < 0
                };
            }
        };
    }

    function play() {
        const restoreWords = splitWords(document.querySelector(".center-container"));

        // The whole page is the level. The canvas covers the window and draws in page coordinates,
        // so everything stays put on the page while it scrolls.
        const canvas = document.createElement("canvas");
        canvas.className = "secret-stage";
        canvas.setAttribute("aria-hidden", "true");
        document.body.appendChild(canvas);
        const ctx = canvas.getContext("2d");
        const ratio = Math.min(2, window.devicePixelRatio || 1);
        const W = document.documentElement.clientWidth;
        const viewHeight = () => document.documentElement.clientHeight;

        function position(element) {
            const box = element.getBoundingClientRect();
            return { x: box.left + window.scrollX, y: box.top + window.scrollY, w: box.width, h: box.height };
        }

        const floor = position(document.querySelector("footer")).y;
        const home = position(trigger);
        const top = 140;                                    // clear of the navbar
        const story = position(trigger.closest(".fn-body"));

        const pool = [...document.querySelectorAll(".word")].map(element => ({ element, box: position(element), font: getComputedStyle(element).font }));
        const used = new Set();

        // ---- A random route across the page, sweeping from side to side ----
        const leftSide = () => random(30, W * 0.18);
        const rightSide = () => random(W * 0.82, W - 30);
        const sides = Math.random() < 0.5 ? [leftSide, rightSide] : [rightSide, leftSide];
        const lava = floor - 12;                            // the lake's surface
        const deck = floor - T - 8;                         // top of the platform standing in it
        const goal = { x: Math.round(random(W * 0.2, W * 0.8)), y: deck - T + 2 };
        const bottom = document.documentElement.scrollHeight;
        const waypoints = [
            { x: sides[0](), y: clamp(story.y + random(0, 120), top, floor - 200) },
            { x: sides[1](), y: clamp(home.y + random(-160, 0), top, floor - 160) },
            { x: sides[0](), y: clamp(home.y + random(160, 320), top, floor - 90) },
            goal
        ];

        const stops = [{ x: home.x + home.w / 2, y: home.y + 3 }];
        const crowding = (a, b) => Math.abs(a.x - b.x) < 80 && Math.abs(a.y - b.y) < 64;
        waypoints.forEach((mark, leg) => {
            let at = stops[stops.length - 1];
            while (Math.hypot(mark.x - at.x, mark.y - at.y) > 1) {
                const distance = Math.hypot(mark.x - at.x, mark.y - at.y);
                const hop = random(170, 270);
                const arrived = distance <= hop * 1.2;
                let next = arrived ? { x: mark.x, y: mark.y } : {
                    x: clamp(at.x + (mark.x - at.x) / distance * hop, 24, W - 24),
                    y: clamp(at.y + (mark.y - at.y) / distance * hop + random(-80, 80), top, floor - 84)
                };
                const final = arrived && leg === waypoints.length - 1;
                const taken = !final && stops.find(spot => crowding(spot, next));
                if (taken) {
                    next = taken;
                } else if (!final) {
                    // Land on a real word when one is near enough and has room around it
                    if (Math.abs(next.x - goal.x) < 110 && Math.abs(next.y - goal.y) < 90) next.y = goal.y - 100;
                    const near = stops.length % 2 === 0 && pool.find(word => !used.has(word) && word.box.w > 20 &&
                        Math.hypot(word.box.x + word.box.w / 2 - next.x, word.box.y - next.y) < 70 &&
                        !stops.some(spot => crowding(spot, { x: word.box.x + word.box.w / 2, y: word.box.y + 3 })));
                    if (near) {
                        used.add(near);
                        next = { x: near.box.x + near.box.w / 2, y: near.box.y + 3, word: near };
                    } else {
                        next.tile = ["platform", "brick"][whole(0, 1)];
                    }
                }
                stops.push(next);
                at = next;
                if (arrived) break;
            }
        });

        // ---- Moves and the things to move over ----
        const route = [];
        const props = [];               // the game's tiles, scattered where the route needs them
        const orbs = [];
        const put = (name, x, y, extra) => {
            const prop = Object.assign({ name, x, y, delay: props.length * 2, squash: 0 }, extra);
            props.push(prop);
            return prop;
        };

        // What is already occupied, so ladders, chains and orbs only go where there is room
        const boxes = [];
        const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
        const free = (box, ...own) => !boxes.some(other => !own.includes(other.spot) && overlaps(box, other));
        const reserve = (x, y, w, h, spot) => boxes.push({ x, y, w, h, spot });

        const spots = [...new Set(stops)];
        spots.forEach(spot => {
            const half = spot.word ? Math.max(20, spot.word.box.w / 2) : T;
            reserve(spot.x - half, spot.y - 40, half * 2, spot.tile ? 40 + T : 58, spot);
            spot.visits = stops.filter(other => other === spot).length;
        });
        // A few get a trampoline; the little guy stands on top of it
        spots.slice(1, -1).forEach(spot => {
            if (Math.random() < 0.2) spot.spring = put("trampoline", spot.x - T / 2, spot.y - T);
        });
        spots.filter(spot => spot.tile).forEach(spot => {
            put(spot.tile, spot.x - T, spot.y);
            put(spot.tile, spot.x, spot.y);
            const links = whole(1, 3);
            for (let n = 1; n <= links && spot.y + n * T < floor - T * 2; n++) {
                const link = { x: spot.x - T / 2 + 10, y: spot.y + n * T, w: 12, h: T };
                if (!free(link, spot)) break;
                reserve(link.x, link.y, link.w, link.h, spot);
                put("chain", spot.x - T / 2, spot.y + n * T);
            }
        });

        const perch = spot => ({ x: spot.x, y: spot.spring ? spot.y - 18 : spot.y });
        let at = perch(stops[0]);

        function jump(to, clearance, extra) {
            const path = arc(at, to, clearance, 100);
            route.push(Object.assign({ type: "jump", to, path, frames: path.frames }, extra));
            at = to;
        }
        function climb(y) {
            route.push({ type: "climb", from: at, to: { x: at.x, y }, frames: Math.round(Math.abs(y - at.y) / 3) });
            at = { x: at.x, y };
        }

        stops.slice(1).forEach((spot, i) => {
            const origin = stops[i];
            const last = i === stops.length - 2;
            const from = at;
            const stop = perch(spot);
            const extra = origin.spring ? { spring: origin.spring } : {};
            const clearance = origin.spring ? random(130, 180) : random(45, 100);

            const side = stop.x > from.x ? -1 : 1;
            const foot = { x: clamp(stop.x + side * 56, 20, W - 20), y: from.y - 20 };
            const shaft = { x: foot.x - T / 2, y: stop.y - 10, w: T, h: foot.y - stop.y + 10 };
            const middle = { x: (from.x + stop.x) / 2, y: Math.max(top, Math.min(from.y, stop.y) - random(60, 110)) };
            const halo = { x: middle.x - T / 2, y: middle.y - T / 2, w: T, h: T };

            if (!last && from.y - stop.y > 90 && Math.random() < 0.6 && free(shaft)) {
                jump(foot, 30, extra);
                reserve(shaft.x, shaft.y, shaft.w, shaft.h);
                for (let y = shaft.y; y + T <= foot.y + 8; y += T) put("ladder", shaft.x, y);
                climb(stop.y - 10);
                jump(stop, 20);
            } else if (!last && orbs.length < 6 && Math.abs(stop.x - from.x) > 130 && Math.random() < 0.55 && free(halo)) {
                const orb = { x: middle.x, y: middle.y, ring: 0 };
                orbs.push(orb);
                reserve(halo.x, halo.y, halo.w, halo.h);
                jump({ x: orb.x, y: orb.y + T / 2 }, 8, Object.assign(extra, { orb }));
                jump(stop, 40);
            } else {
                jump(stop, clearance, Object.assign(extra, last ? { fin: true } : {}));
            }
            if (spot.word) route[route.length - 1].lands = spot;
        });

        // ---- Hazards: the reason he doesn't just walk or drop straight across ----
        // Every place his body passes through, on any move
        const trail = [];
        route.forEach(move => {
            for (let f = 0; f <= move.frames; f++) {
                const point = move.type === "jump" ? move.path.at(f)
                    : { x: move.from.x, y: move.from.y + (move.to.y - move.from.y) * f / move.frames };
                trail.push({ x: point.x - 14, y: point.y - 30, w: 28, h: 30 });
            }
        });
        reserve(goal.x - T * 1.5, deck - T * 2, T * 3, T * 3);

        // For each move, a bed of spikes on bricks across the direct line, as high as his arc allows
        stops.slice(1).forEach((spot, i) => {
            const from = stops[i];
            const line = share => ({ x: from.x + (spot.x - from.x) * share, y: from.y + (spot.y - from.y) * share });
            for (const width of [3, 2, 1]) {
                for (const share of [0.5, 0.38, 0.62]) {
                    const mid = line(share);
                    for (let y = mid.y - 32; y <= mid.y + 120; y += 8) {
                        const bed = { x: Math.round(mid.x - width * T / 2), y: Math.round(y), w: width * T, h: T * 2 };
                        if (bed.x < 0 || bed.x + bed.w > W || bed.y < top || bed.y + bed.h > lava - 8) continue;
                        if (!free(bed) || trail.some(body => overlaps(bed, body))) continue;
                        reserve(bed.x, bed.y, bed.w, bed.h);
                        for (let n = 0; n < width; n++) {
                            put("spike", bed.x + n * T, bed.y);
                            put("brick", bed.x + n * T, bed.y + T);
                        }
                        return;
                    }
                }
            }
        });

        // Columns a burning block may fall down: everywhere but over the FIN platform
        const columns = Array.from({ length: Math.floor(W / T) }, (_, i) => i * T)
            .filter(x => Math.abs(x + T / 2 - goal.x) > T * 2.5);

        // ---- Things that come loose ----
        const letters = [];
        const rubble = [];
        const pixels = [];              // shed by a word he has just landed on, or thrown up by the lava
        const embers = [];

        function shed(word, count) {
            for (let i = 0; i < count; i++) {
                pixels.push({
                    x: word.box.x + random(0, word.box.w), y: word.box.y + word.box.h * random(0.5, 0.9),
                    vx: random(-0.7, 0.7), vy: random(-1.8, 0.4), size: whole(1, 2) * 2,
                    life: whole(30, 60), color: ["#ffffff", "#fff1b8", "#FFD369", "#ff9f2e"][whole(0, 3)]
                });
            }
        }
        function crumble(word) {
            if (word.gone) return;
            word.gone = true;
            const style = getComputedStyle(word.element);
            const box = position(word.element);
            const chars = [...word.element.textContent];
            chars.forEach((char, n) => {
                const x = box.x + n * box.w / chars.length;
                const y = box.y + box.h / 2;
                letters.push({
                    char, font: style.font, color: style.color, x, y, homeX: x, homeY: y,
                    vx: random(-2.2, 2.2), vy: random(-4, 0), angle: 0, spin: random(-0.2, 0.2),
                    alpha: 0.5
                });
            });
            word.element.style.visibility = "hidden";
        }

        function splash(x, count) {
            for (let i = 0; i < count; i++) {
                pixels.push({
                    x: x + random(-10, 10), y: lava, vx: random(-1.6, 1.6), vy: random(-4.5, -1.5),
                    size: whole(1, 2) * 3, life: whole(24, 48), color: ["#ffd23f", "#ff8a1f", "#e23b14"][whole(0, 2)]
                });
            }
        }

        // Loose letters tumble down and burn up in the lake
        function fall(letter) {
            if (letter.rest) {
                letter.alpha = Math.max(0, letter.alpha - 0.05);
                return;
            }
            letter.vy += 0.3;
            letter.x += letter.vx;
            letter.y += letter.vy;
            letter.angle += letter.spin;
            if (letter.x < 4 || letter.x > W - 12) letter.vx *= -1;
            if (letter.y >= lava) {
                letter.y = lava + 6;
                letter.rest = true;
                splash(letter.x, 2);
            }
        }

        // Burning blocks drop straight down, then sink
        function plunge(piece) {
            if (piece.sunk) {
                piece.y += 0.5;
                return;
            }
            piece.vy = Math.min(9, piece.vy + 0.22);
            piece.y += piece.vy;
            if (piece.y + T >= lava) {
                piece.y = lava - T + 4;
                piece.sunk = true;
                splash(piece.x + T / 2, 16);
            }
        }

        // ---- State ----
        const hero = { x: stops[0].x, y: stops[0].y, right: true, pose: "idle", grow: 0 };
        const warp = { x: hero.x, y: hero.y - T / 2, open: 0 };
        let phase = "arrive";
        let clock = 0;
        let ticks = 0;
        let current = null;
        let standing = null;
        let follow = true;
        let request;

        function enter(next) {
            phase = next;
            clock = 0;
        }

        function runRoute() {
            if (!current) {
                current = route.shift();
                current.done = 0;
                if (current.type === "jump") {
                    sfx("jump");
                    if (current.spring) current.spring.squash = 14;
                    // A word gives way when he leaves it for the last time
                    if (standing && --standing.visits < 1) standing.breakIn = 30;
                    standing = null;
                }
            }
            current.done++;
            const before = hero.x;
            if (current.type === "jump") {
                const point = current.path.at(current.done);
                hero.x = point.x;
                hero.y = point.y;
                hero.pose = point.rising ? "jump" : "fall";
            } else {
                hero.y = current.from.y + (current.to.y - current.from.y) * current.done / current.frames;
                hero.pose = Math.floor(ticks / 8) % 2 ? "walk1" : "walk2";
            }
            if (Math.abs(hero.x - before) > 0.2) hero.right = hero.x > before;

            if (current.done < current.frames) return;
            const done = current;
            current = null;
            if (done.lands) {
                standing = done.lands;
                standing.flash = 45;                        // the word lights up and sheds pixels
                shed(standing.word, 28);
            }
            if (done.orb) {
                done.orb.ring = 1;
                sfx("select");
            } else if (done.fin) {
                hero.pose = "idle";
                sfx("win");
                enter("bye");
            }
        }

        function step() {
            clock++;
            ticks++;
            props.forEach(prop => { if (prop.squash > 0) prop.squash--; });
            orbs.forEach(orb => { if (orb.ring > 0) orb.ring++; if (orb.ring > 16) orb.ring = 0; });

            if (phase === "restore") {
                letters.forEach(letter => {
                    letter.x += (letter.homeX - letter.x) * 0.09;
                    letter.y += (letter.homeY - letter.y) * 0.09;
                    letter.angle *= 0.9;
                    letter.alpha = Math.min(1, letter.alpha + 0.03);
                });
                if (clock === 75) end();
                return;
            }

            // While he runs, the page keeps coming apart
            if (phase === "run") {
                if (ticks % 20 === 0) {
                    rubble.push({
                        name: ["brick", "platform"][whole(0, 1)],
                        x: columns[whole(0, columns.length - 1)], y: window.scrollY - T, vy: 1, seed: whole(0, 7)
                    });
                }
            }
            spots.forEach(spot => {
                if (spot.flash > 0 && --spot.flash % 3 === 0 && !spot.word.gone) shed(spot.word, 2);
                if (spot.breakIn > 0 && --spot.breakIn === 0) crumble(spot.word);
            });
            for (let i = pixels.length - 1; i >= 0; i--) {
                const pixel = pixels[i];
                pixel.vy += 0.12;
                pixel.x += pixel.vx;
                pixel.y += pixel.vy;
                if (--pixel.life <= 0 || pixel.y > lava + 4) pixels.splice(i, 1);
            }
            if (ticks % 3 === 0) {
                embers.push({ x: random(0, W), y: lava, drift: random(-0.3, 0.3), rise: random(0.4, 1.3), life: whole(50, 120), size: whole(1, 2) * 2 });
            }
            for (let i = embers.length - 1; i >= 0; i--) {
                const ember = embers[i];
                ember.x += ember.drift + Math.sin((ticks + i * 9) / 17) * 0.3;
                ember.y -= ember.rise;
                if (--ember.life <= 0) embers.splice(i, 1);
            }
            if (ticks % 14 === 0) splash(random(0, W), 3);
            letters.forEach(fall);
            rubble.forEach(plunge);
            for (let i = rubble.length - 1; i >= 0; i--) {
                if (rubble[i].y > lava + 4) rubble.splice(i, 1);
            }

            if (phase === "arrive") {
                if (clock === 1) sfx("scroll");
                warp.open = Math.min(1, clock / 20);
                hero.grow = clamp((clock - 25) / 20, 0, 1);
                if (clock === 60) enter("run");
            } else if (phase === "run") {
                warp.open = Math.max(0, warp.open - 0.08);
                runRoute();
            } else if (phase === "bye") {
                hero.right = Math.floor(clock / 30) % 2 === 1;
                const hop = clock % 40 < 24 && clock < 120 ? Math.sin((clock % 40) / 24 * Math.PI) * 12 : 0;
                hero.y = goal.y - hop;
                hero.pose = hop > 2 ? "jump" : "idle";
                if (clock === 150) {
                    warp.x = hero.x + (hero.x > W / 2 ? -1 : 1) * T * 1.4;
                    warp.y = goal.y - T;
                    enter("leave");
                }
            } else if (phase === "leave") {
                if (clock === 1) sfx("scroll");
                warp.open = clock < 65 ? Math.min(1, clock / 20) : Math.max(0, 1 - (clock - 65) / 15);
                if (clock > 20) {
                    const t = Math.min(1, (clock - 20) / 40);
                    hero.right = warp.x > hero.x;
                    hero.x += (warp.x - hero.x) * 0.09;
                    hero.y += (warp.y + T / 2 - hero.y) * 0.15;
                    hero.pose = "jump";
                    hero.grow = 1 - t * t;
                }
                if (clock === 85) enter("restore");
            }
        }

        // The camera goes after him until the visitor scrolls for themselves
        function track() {
            if (!follow) return;
            const focus = phase === "restore" ? home.y : hero.y;
            const limit = document.documentElement.scrollHeight - viewHeight();
            const diff = clamp(focus - viewHeight() * 0.55, 0, limit) - window.scrollY;
            if (Math.abs(diff) < 3) return;
            const move = Math.sign(diff) * Math.max(2, Math.abs(diff) * 0.08);
            window.scrollTo({ top: window.scrollY + move, behavior: "instant" });
        }

        // ---- Drawing ----
        // Each frame gets its own canvas, so its neighbours on the sheet can't bleed into it
        const cuts = new Map();
        function cut(image, sx, sy, sw, sh, zoom, tint) {
            const key = [image.src, sx, sy, zoom, tint].join();
            if (!cuts.has(key)) {
                const piece = document.createElement("canvas");
                piece.width = sw * zoom;
                piece.height = sh * zoom;
                const g = piece.getContext("2d");
                g.imageSmoothingEnabled = false;
                g.drawImage(image, sx, sy, sw, sh, 0, 0, sw * zoom, sh * zoom);
                if (tint) {                                     // a flat silhouette of the frame
                    g.globalCompositeOperation = "source-in";
                    g.fillStyle = tint;
                    g.fillRect(0, 0, piece.width, piece.height);
                }
                cuts.set(key, piece);
            }
            return cuts.get(key);
        }

        // x, y, w, h are page coordinates. Edges are rounded in screen pixels, so tiles that touch
        // stay touching at any display scaling.
        function blit(image, sx, sy, sw, sh, x, y, w, h, flip, tint) {
            if (!image.naturalWidth || w < 1 || h < 1) return;
            const left = Math.round((x - window.scrollX) * ratio);
            const top = Math.round((y - window.scrollY) * ratio);
            const wide = Math.round((x + w - window.scrollX) * ratio) - left;
            const high = Math.round((y + h - window.scrollY) * ratio) - top;
            const piece = cut(image, sx, sy, sw, sh, Math.max(1, Math.ceil(wide / sw)), tint);
            ctx.save();
            ctx.setTransform(flip ? -1 : 1, 0, 0, 1, flip ? left + wide : left, top);
            ctx.imageSmoothingEnabled = true;
            ctx.drawImage(piece, 0, 0, wide, high);
            ctx.restore();
        }

        function sprite(name, x, y, w = T, h = T, flip, tint) {
            const [sx, sy] = SPRITES[name];
            blit(sheet, sx, sy, 32, 32, x, y, w, h, flip, tint);
        }

        // A lake of my own lava: stepped colour bands, rolling crests, dark crust drifting on top
        function drawLake() {
            const px = 4;
            const rise = phase === "arrive" ? Math.min(1, clock / 40) : phase === "restore" ? Math.max(0, 1 - clock / 60) : 1;
            if (!rise) return;
            const surface = lava + (1 - rise) * (bottom - lava);
            const seen = window.scrollY + viewHeight();
            if (surface - 40 > seen) return;

            ctx.globalAlpha = 1;
            [[30, 0.07], [18, 0.12], [8, 0.2]].forEach(([reach, alpha]) => {        // heat above the surface
                ctx.fillStyle = `rgba(255, 122, 26, ${alpha})`;
                ctx.fillRect(0, surface - reach, W, reach);
            });
            for (let x = 0; x < W; x += px) {
                const wave = Math.round((Math.sin(x / 38 + ticks / 26) * 3 + Math.sin(x / 17 - ticks / 19) * 2) / 2) * 2;
                const y = surface + wave;
                [["#fff1a8", 0, 4], ["#ffb02e", 4, 10], ["#f4691b", 14, 16], ["#d63a14", 30, 26], ["#9c1f12", 56, bottom]].forEach(([color, from, size]) => {
                    const sway = from ? Math.round(Math.sin(x / 26 - ticks / 40 + from) * 2) * px : 0;
                    const start = y + from + sway;
                    if (start >= bottom) return;
                    ctx.fillStyle = color;
                    ctx.fillRect(x, start, px, Math.min(bottom, seen) - start);
                });
            }
            for (let i = 0; i < W / 55; i++) {                       // crust plates and slow bright swirls
                const drift = (i * 131 + ticks * (0.12 + (i % 3) * 0.08)) % (W + 80) - 40;
                const depth = 16 + (i * 47) % 90;
                const x = Math.round(drift / px) * px;
                const y = Math.round((surface + depth + Math.sin(ticks / 30 + i) * 3) / px) * px;
                ctx.fillStyle = i % 2 ? "#5c140e" : "#ff9a24";
                ctx.fillRect(x, y, px * (3 + i % 4), px);
                ctx.fillRect(x + px, y + px, px * (2 + i % 3), px);
            }
            embers.forEach(ember => {
                ctx.globalAlpha = rise * Math.min(1, ember.life / 30);
                ctx.fillStyle = ember.life % 16 < 8 ? "#ffd23f" : "#ff7a1a";
                ctx.fillRect(Math.round(ember.x / 2) * 2, Math.round(ember.y / 2) * 2, ember.size, ember.size);
            });
            ctx.globalAlpha = 1;
        }

        function draw() {
            const height = viewHeight();
            if (canvas.width !== Math.round(W * ratio) || canvas.height !== Math.round(height * ratio)) {
                canvas.width = Math.round(W * ratio);
                canvas.height = Math.round(height * ratio);
                canvas.style.width = W + "px";
                canvas.style.height = height + "px";
            }
            ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
            ctx.clearRect(0, 0, W, height);
            // The page steps back so the level reads clearly
            const dim = phase === "restore" ? Math.max(0, 1 - clock / 60) : Math.min(1, ticks / 30);
            ctx.fillStyle = `rgba(18, 20, 26, ${0.82 * dim})`;
            ctx.fillRect(0, 0, W, height);
            ctx.translate(-Math.round(window.scrollX * ratio) / ratio, -Math.round(window.scrollY * ratio) / ratio);
            const fade = phase === "restore" ? Math.max(0, 1 - clock / 40) : 1;

            // Blocks come down on fire
            ctx.globalAlpha = fade;
            rubble.forEach(piece => {
                sprite(piece.name, piece.x, piece.y);
                if (piece.sunk) return;
                const flame = Math.floor(ticks / 4 + piece.seed) % 8;
                blit(fireSheet, flame * 16, 0, 16, 24, piece.x, piece.y - 42, T, 48);
            });
            // Tiles drop into place one after another
            props.forEach(prop => {
                const age = phase === "arrive" ? clamp((clock - prop.delay % 40) / 18, 0, 1) : 1;
                if (!age) return;
                ctx.globalAlpha = fade * age;
                const size = prop.size || T;
                const squash = Math.round(prop.squash / 2);
                sprite(prop.name, prop.x, prop.y - (1 - age) * (1 - age) * 160 + squash, size, size - squash);
            });
            ctx.globalAlpha = fade;
            orbs.forEach(orb => {
                const size = T + (orb.ring ? Math.round(10 * Math.sin(orb.ring / 16 * Math.PI)) : 0);
                sprite("orb", orb.x - size / 2, orb.y - size / 2, size, size);
            });
            ctx.textAlign = "left";
            ctx.textBaseline = "middle";

            // The words he can stand on are lit up
            ctx.globalAlpha = dim;
            ctx.fillStyle = "#FFD369";
            spots.forEach(({ word, flash }) => {
                if (!word || word.gone) return;
                const text = word.element.textContent;
                const x = word.box.x;
                const y = word.box.y + word.box.h / 2;
                ctx.font = word.font;
                if (flash > 0) {
                    // A hard-edged pixel glow, flickering between two colours
                    ctx.fillStyle = Math.floor(flash / 5) % 2 ? "#ff9f2e" : "#e2601a";
                    [[-2, 0], [2, 0], [0, -2], [0, 2]].forEach(([dx, dy]) => ctx.fillText(text, x + dx, y + dy));
                }
                ctx.fillStyle = flash > 0 ? "#ffffff" : "#FFD369";
                ctx.fillText(text, x, y);
            });

            drawLake();

            // FIN on its three blocks, standing in the lake
            ctx.globalAlpha = fade;
            for (let i = -1; i <= 1; i++) {
                const x = goal.x - T / 2 + i * T;
                sprite("brick", x, deck);
                sprite("brick", x, deck + T);
            }
            sprite("fin", goal.x - T / 2, deck - T);

            pixels.forEach(pixel => {
                ctx.globalAlpha = fade * Math.min(1, pixel.life / 20);
                ctx.fillStyle = pixel.color;
                // Snapped to a 2px grid so they read as pixels
                ctx.fillRect(Math.round(pixel.x / 2) * 2, Math.round(pixel.y / 2) * 2, pixel.size, pixel.size);
            });

            letters.forEach(letter => {
                ctx.globalAlpha = letter.alpha;
                ctx.save();
                ctx.translate(letter.x, letter.y);
                ctx.rotate(letter.angle);
                ctx.font = letter.font;
                ctx.fillStyle = letter.color;
                ctx.fillText(letter.char, 0, 0);
                ctx.restore();
            });

            ctx.globalAlpha = fade;
            // The portal opens from a slit, turns, and closes the same way
            if (warp.open > 0) {
                // Scaled evenly, so it keeps its shape while opening and closing
                const w = 80 * warp.open;
                const h = 96 * warp.open;
                const swirl = Math.floor(ticks / 5) % 12;
                blit(portalSheet, swirl * 40, 0, 40, 48, warp.x - w / 2, warp.y - h / 2, w, h);
            }
            if (hero.grow > 0) {
                const size = T * hero.grow;
                const x = hero.x - size / 2;
                const y = hero.y - size;
                // A thin pale rim, or his dark outline disappears into the dimmed page
                [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([dx, dy]) =>
                    sprite(hero.pose, x + dx, y + dy, size, size, !hero.right, "#d8f7c8"));
                sprite(hero.pose, x, y, size, size, !hero.right);
            }
            if (phase === "bye") {
                ctx.font = "16px '8bit Wonder', monospace";
                ctx.fillStyle = "#ffffff";
                ctx.textAlign = "center";
                ctx.textBaseline = "alphabetic";
                const half = ctx.measureText("BYE BYE").width / 2;
                ctx.fillText("BYE BYE", clamp(hero.x, half + 6, W - half - 6), hero.y - T - 16);
            }
            ctx.globalAlpha = 1;
        }

        let last = 0;
        let pending = 0;
        function frame(now) {
            request = requestAnimationFrame(frame);
            pending += Math.min(100, now - (last || now));
            last = now;
            while (pending >= 1000 / 60 && canvas.isConnected) {
                step();
                if (canvas.isConnected) track();
                pending -= 1000 / 60;
            }
            if (canvas.isConnected) draw();
        }

        const release = () => { follow = false; };
        const takeover = ["wheel", "touchstart", "mousedown"];

        function end() {
            if (!canvas.isConnected) return;
            cancelAnimationFrame(request);
            canvas.remove();
            used.forEach(word => { word.element.style.visibility = ""; });
            restoreWords();
            takeover.forEach(type => window.removeEventListener(type, release));
            window.removeEventListener("resize", onResize);
            document.removeEventListener("keydown", onKey);
            trigger.disabled = false;
        }

        function onKey(event) {
            if (event.key === "Escape") end();
            else release();
        }

        // A new width moves every word, so just end the show
        function onResize() {
            if (document.documentElement.clientWidth !== W) end();
        }

        takeover.forEach(type => window.addEventListener(type, release, { passive: true }));
        window.addEventListener("resize", onResize);
        document.addEventListener("keydown", onKey);
        request = requestAnimationFrame(frame);
    }
})();
