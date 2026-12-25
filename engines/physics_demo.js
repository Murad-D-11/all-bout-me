// "Boulder vs Castle" from my C++ engine (github.com/Murad-D-11/physics), with this page as the
// castle: what is on screen turns into 3D blocks and a boulder comes from the visitor's side and punches
// through them.
// Box-box separating axis test, clipped contact manifolds, sphere-box contacts and an impulse solver
// with friction, ported to JavaScript. Opens from "physics engine" in my story; click, scroll or
// press Escape to skip.

(function () {
    const trigger = document.getElementById("physics-demo");
    if (!trigger) return;

    // ---- Vectors ----
    const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const unit = a => mul(a, 1 / (Math.hypot(...a) || 1));
    const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

    // ---- Bodies ----
    function makeBody(position, mass, extra) {
        const body = Object.assign({
            x: position, v: [0, 0, 0], w: [0, 0, 0], q: [1, 0, 0, 0],
            invMass: mass ? 1 / mass : 0, friction: 0.6, restitution: 0.02, asleep: true
        }, extra);
        const [a, b, c] = body.half || [0, 0, 0];
        const k = mass / 3;             // solid box, written with half extents
        body.invInertia = body.radius
            ? [0, 1, 2].map(() => 1 / (0.4 * mass * body.radius ** 2))
            : [1 / (k * (b * b + c * c)), 1 / (k * (a * a + c * c)), 1 / (k * (a * a + b * b))];
        orient(body);
        return body;
    }

    // The three local axes in world space, from the orientation quaternion
    function orient(body) {
        const [w, x, y, z] = body.q;
        body.axes = [
            [1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y)],
            [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)],
            [2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)]
        ];
    }

    const applyInertia = (body, t) => {
        let out = [0, 0, 0];
        for (let i = 0; i < 3; i++) out = add(out, mul(body.axes[i], dot(body.axes[i], t) * body.invInertia[i]));
        return out;
    };

    // ---- Collision detection. Normals point from a to b. ----
    const reach = (box, axis) => Math.abs(dot(axis, box.axes[0])) * box.half[0]
        + Math.abs(dot(axis, box.axes[1])) * box.half[1]
        + Math.abs(dot(axis, box.axes[2])) * box.half[2];

    function boxBox(a, b, out) {
        const d = sub(b.x, a.x);
        let best = Infinity, normal, type, edgeA, edgeB;
        const test = (axis, kind, i, j) => {
            const length = Math.hypot(...axis);
            if (length < 1e-6) return true;
            const n = mul(axis, 1 / length);
            const depth = reach(a, n) + reach(b, n) - Math.abs(dot(d, n));
            if (depth < 0) return false;
            if (kind === 2 ? depth < best * 0.95 - 0.005 : depth < best) {      // prefer faces to edges
                best = depth; normal = dot(d, n) < 0 ? mul(n, -1) : n; type = kind; edgeA = i; edgeB = j;
            }
            return true;
        };
        for (let i = 0; i < 3; i++) if (!test(a.axes[i], 0, i)) return;
        for (let i = 0; i < 3; i++) if (!test(b.axes[i], 1, i)) return;
        for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (!test(cross(a.axes[i], b.axes[j]), 2, i, j)) return;

        if (type === 2) {                                   // edge against edge: one point
            const middle = (box, skip, dir) => {
                let p = box.x;
                for (let i = 0; i < 3; i++) if (i !== skip) p = add(p, mul(box.axes[i], box.half[i] * (dot(box.axes[i], dir) > 0 ? 1 : -1)));
                return p;
            };
            const p1 = middle(a, edgeA, normal), p2 = middle(b, edgeB, mul(normal, -1));
            const u = a.axes[edgeA], v = b.axes[edgeB], r = sub(p1, p2);
            const uv = dot(u, v), c = dot(u, r), f = dot(v, r), denom = 1 - uv * uv;
            const s = clamp((uv * f - c) / denom, -a.half[edgeA], a.half[edgeA]);
            const t = clamp((f - uv * c) / denom, -b.half[edgeB], b.half[edgeB]);
            out.push({ a, b, normal, depth: best, point: mul(add(add(p1, mul(u, s)), add(p2, mul(v, t))), 0.5), id: "e" + edgeA + edgeB });
            return;
        }

        // Face contact: clip the other box's facing side against the reference face
        const ref = type === 0 ? a : b, inc = type === 0 ? b : a;
        const toward = type === 0 ? normal : mul(normal, -1);
        const axis = edgeA;
        const sign = dot(ref.axes[axis], toward) > 0 ? 1 : -1;
        const face = mul(ref.axes[axis], sign);
        let inAxis = 0, inSign = 1, lowest = Infinity;
        for (let i = 0; i < 3; i++) {
            const value = dot(inc.axes[i], face);
            if (-Math.abs(value) < lowest) { lowest = -Math.abs(value); inAxis = i; inSign = value > 0 ? -1 : 1; }
        }
        const t1 = (inAxis + 1) % 3, t2 = (inAxis + 2) % 3;
        const centre = add(inc.x, mul(inc.axes[inAxis], inSign * inc.half[inAxis]));
        let polygon = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t], k) => ({
            p: add(add(centre, mul(inc.axes[t1], s * inc.half[t1])), mul(inc.axes[t2], t * inc.half[t2])), tag: k
        }));
        const refCentre = add(ref.x, mul(face, ref.half[axis]));
        [1, 2].forEach(step => [1, -1].forEach(side => {
            const k = (axis + step) % 3;
            const n = mul(ref.axes[k], side);
            const limit = dot(n, refCentre) + ref.half[k];
            const out2 = [];
            polygon.forEach((cur, i) => {
                const nxt = polygon[(i + 1) % polygon.length];
                const dc = dot(n, cur.p) - limit, dn = dot(n, nxt.p) - limit;
                if (dc <= 0) out2.push(cur);
                if ((dc <= 0) !== (dn <= 0)) out2.push({ p: add(cur.p, mul(sub(nxt.p, cur.p), dc / (dc - dn))), tag: 4 + step * 4 + side });
            });
            polygon = out2;
        }));
        const offset = dot(face, refCentre);
        polygon.forEach(vertex => {
            const depth = offset - dot(face, vertex.p);
            if (depth >= -0.01) out.push({ a, b, normal, depth, point: vertex.p, id: type + "" + axis + sign + vertex.tag });
        });
    }

    function sphereBox(sphere, box, out) {
        const local = box.axes.map(axis => dot(sub(sphere.x, box.x), axis));
        const near = local.map((value, i) => clamp(value, -box.half[i], box.half[i]));
        let point = box.x;
        for (let i = 0; i < 3; i++) point = add(point, mul(box.axes[i], near[i]));
        const d = sub(point, sphere.x);
        const distance = Math.hypot(...d);
        if (distance > sphere.radius + 0.01 || distance < 1e-6) return;
        out.push({ a: sphere, b: box, normal: mul(d, 1 / distance), depth: sphere.radius - distance, point, id: "s" });
    }

    const floorBody = { x: [0, 0, 0], v: [0, 0, 0], w: [0, 0, 0], invMass: 0, friction: 0.6, restitution: 0.3, asleep: true };

    function floorContacts(body, out) {
        const down = [0, -1, 0];
        if (body.radius) {
            const depth = body.radius - body.x[1];
            if (depth > -0.01) out.push({ a: body, b: floorBody, normal: down, depth, point: [body.x[0], 0, body.x[2]], id: "f" });
            return;
        }
        if (body.x[1] - reach(body, [0, 1, 0]) > 0.01) return;
        for (let i = 0; i < 8; i++) {
            let p = body.x;
            for (let k = 0; k < 3; k++) p = add(p, mul(body.axes[k], body.half[k] * (i >> k & 1 ? 1 : -1)));
            if (p[1] < 0.01) out.push({ a: body, b: floorBody, normal: down, depth: -p[1], point: p, id: "f" + i });
        }
    }

    // ---- Simulation ----
    const velocityAt = (body, r) => add(body.v, cross(body.w, r));

    function push(c, impulse) {
        [[c.a, -1, c.ra], [c.b, 1, c.rb]].forEach(([body, sign, r]) => {
            if (!body.invMass || body.asleep) return;
            body.v = add(body.v, mul(impulse, sign * body.invMass));
            body.w = add(body.w, mul(applyInertia(body, cross(r, impulse)), sign));
        });
    }

    function effective(c, dir) {
        let k = 0;
        [[c.a, c.ra], [c.b, c.rb]].forEach(([body, r]) => {
            if (!body.invMass || body.asleep) return;
            k += body.invMass + dot(cross(applyInertia(body, cross(r, dir)), r), dir);
        });
        return k ? 1 / k : 0;
    }

    function stepWorld(world, dt) {
        const { bodies } = world;
        if (world.calm > 1.5) return;

        bodies.forEach(body => { if (!body.asleep) body.v[1] -= 9.81 * dt; });

        // Broad phase: each body's axis-aligned box, sorted across the page
        bodies.forEach(body => {
            if (body.asleep && body.ext) return;
            body.ext = body.radius ? [body.radius, body.radius, body.radius]
                : [0, 1, 2].map(k => Math.abs(body.axes[0][k]) * body.half[0] + Math.abs(body.axes[1][k]) * body.half[1] + Math.abs(body.axes[2][k]) * body.half[2]);
        });
        const sorted = [...bodies].sort((a, b) => (a.x[0] - a.ext[0]) - (b.x[0] - b.ext[0]));
        const contacts = [];
        sorted.forEach((a, i) => {
            for (let j = i + 1; j < sorted.length && sorted[j].x[0] - sorted[j].ext[0] <= a.x[0] + a.ext[0]; j++) {
                const b = sorted[j];
                if (a.asleep && b.asleep) continue;
                if (Math.abs(a.x[1] - b.x[1]) > a.ext[1] + b.ext[1] + 0.01 || Math.abs(a.x[2] - b.x[2]) > a.ext[2] + b.ext[2] + 0.01) continue;
                const before = contacts.length;
                if (a.radius) sphereBox(a, b, contacts);
                else if (b.radius) sphereBox(b, a, contacts);
                else a.index < b.index ? boxBox(a, b, contacts) : boxBox(b, a, contacts);
                // The boulder's first hit wakes the whole castle, so nothing is left hanging
                if (contacts.length > before && (a.asleep || b.asleep)) bodies.forEach(body => { body.asleep = false; });
            }
        });
        bodies.forEach(body => { if (!body.asleep) floorContacts(body, contacts); });

        const cache = new Map();
        contacts.forEach(c => {
            c.ra = sub(c.point, c.a.x);
            c.rb = c.b === floorBody ? [0, 0, 0] : sub(c.point, c.b.x);
            const n = c.normal;
            c.t1 = unit(Math.abs(n[1]) < 0.9 ? cross(n, [0, 1, 0]) : cross(n, [1, 0, 0]));
            c.t2 = cross(n, c.t1);
            c.mn = effective(c, n);
            c.m1 = effective(c, c.t1);
            c.m2 = effective(c, c.t2);
            const closing = dot(sub(velocityAt(c.b, c.rb), velocityAt(c.a, c.ra)), n);
            const bounce = closing < -1 ? -closing * Math.min(c.a.restitution, c.b.restitution) : 0;
            // Push overlaps apart gently; a gap may still be closed, but no further
            c.bias = c.depth > 0 ? Math.max(bounce, Math.min(2, Math.max(0, c.depth - 0.005) * 0.15 / dt)) : c.depth / dt;
            c.mu = Math.sqrt(c.a.friction * c.b.friction);
            c.key = c.a.index + "," + (c.b.index ?? -1) + "," + c.id;
            const old = world.cache.get(c.key);                 // warm start
            c.jn = old ? old.jn : 0;
            c.j1 = old ? old.j1 : 0;
            c.j2 = old ? old.j2 : 0;
            push(c, add(add(mul(n, c.jn), mul(c.t1, c.j1)), mul(c.t2, c.j2)));
            cache.set(c.key, c);
        });

        for (let iteration = 0; iteration < 7; iteration++) {
            contacts.forEach(c => {
                const relative = () => sub(velocityAt(c.b, c.rb), velocityAt(c.a, c.ra));
                const jn = Math.max(0, c.jn + (c.bias - dot(relative(), c.normal)) * c.mn);
                push(c, mul(c.normal, jn - c.jn));
                c.jn = jn;
                const limit = c.mu * c.jn;
                const slip = relative();
                const j1 = clamp(c.j1 - dot(slip, c.t1) * c.m1, -limit, limit);
                const j2 = clamp(c.j2 - dot(slip, c.t2) * c.m2, -limit, limit);
                push(c, add(mul(c.t1, j1 - c.j1), mul(c.t2, j2 - c.j2)));
                c.j1 = j1;
                c.j2 = j2;
            });
        }
        world.cache = cache;
        world.contacts = contacts;

        let fastest = 0;
        bodies.forEach(body => {
            if (body.asleep) return;
            body.x = add(body.x, mul(body.v, dt));
            const [w, x, y, z] = body.q;
            const [a, b, c] = mul(body.w, dt / 2);
            const q = [w - a * x - b * y - c * z, x + a * w + b * z - c * y, y + b * w + c * x - a * z, z + c * w + a * y - b * x];
            const length = Math.hypot(...q);
            body.q = q.map(value => value / length);
            orient(body);
            body.w = mul(body.w, body.radius ? 0.995 : 0.999);
            if (body.radius && body.x[1] < 1.11) body.v = [body.v[0] * 0.996, body.v[1], body.v[2] * 0.996];
            fastest = Math.max(fastest, dot(body.v, body.v));
        });
        world.calm = !bodies[bodies.length - 1].asleep && fastest < 0.15 ? world.calm + dt : 0;
    }

    // ---- A picture of what is on screen, painted once, to wrap the blocks in ----
    function snapshot(W, H, ratio) {
        const canvas = document.createElement("canvas");
        canvas.width = W * ratio;
        canvas.height = H * ratio;
        const g = canvas.getContext("2d");
        g.scale(ratio, ratio);
        g.textBaseline = "middle";
        g.fillStyle = getComputedStyle(document.body).backgroundColor;
        g.fillRect(0, 0, W, H);
        // Finish any load-in fade first, or a quick click captures a half-empty page
        document.getAnimations().forEach(animation => {
            try { animation.finish(); } catch (e) { /* endless ones can't be finished */ }
        });
        const range = document.createRange();
        const seen = box => box.width && box.height && box.bottom > 0 && box.top < H;

        function paint(element, alpha) {
            const style = getComputedStyle(element);
            if (style.display === "none" || style.visibility === "hidden") return;
            alpha *= Number(style.opacity);
            if (!alpha) return;
            const box = element.getBoundingClientRect();
            g.globalAlpha = alpha;
            if (seen(box)) {
                g.fillStyle = style.backgroundColor;
                g.fillRect(box.left, box.top, box.width, box.height);
                [["Top", box.left, box.top, box.width, 0], ["Bottom", box.left, box.bottom, box.width, 0],
                 ["Left", box.left, box.top, 0, box.height], ["Right", box.right, box.top, 0, box.height]].forEach(([side, x, y, w, h]) => {
                    const size = parseFloat(style["border" + side + "Width"]);
                    if (!size) return;
                    g.fillStyle = style["border" + side + "Color"];
                    g.fillRect(side === "Right" ? x - size : x, side === "Bottom" ? y - size : y, w || size, h || size);
                });
                if (element.tagName === "IMG" && element.complete && element.naturalWidth) g.drawImage(element, box.left, box.top, box.width, box.height);
            }
            element.childNodes.forEach(node => {
                if (node.nodeType === 1) paint(node, alpha);
                if (node.nodeType !== 3) return;
                // Word by word, so wrapped lines land where the browser put them
                for (const match of node.textContent.matchAll(/\S+/g)) {
                    range.setStart(node, match.index);
                    range.setEnd(node, match.index + match[0].length);
                    const word = range.getBoundingClientRect();
                    if (!seen(word)) continue;
                    g.globalAlpha = alpha;
                    g.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
                    g.fillStyle = style.color;
                    g.fillText(match[0], word.left, word.top + word.height / 2);
                }
            });
        }
        [".center-container", "footer", "#navbar"].forEach(selector => paint(document.querySelector(selector), 1));
        return canvas;
    }

    // ---- The page as a wall of blocks ----
    // World units: the floor is the bottom of the window, and a block is about 0.75 across.
    const SIDES = [                     // corner numbers of each face, and its colour
        [[4, 5, 1, 0], "#646d80"], [[3, 2, 6, 7], "#232730"],          // top, bottom
        [[4, 0, 3, 7], "#49505f"], [[1, 5, 6, 2], "#373d49"],          // left, right
        [[5, 4, 7, 6], "#2b303a"], [[0, 1, 2, 3], null]                // back, front (the page)
    ];

    function run(done) {
        const W = document.documentElement.clientWidth;
        const H = document.documentElement.clientHeight;
        const ratio = Math.min(1.5, window.devicePixelRatio || 1);
        const cols = clamp(Math.round(W / 120), 5, 10);
        const rows = clamp(Math.round(H / (W / cols)), 4, 9);
        const cw = W / cols, ch = H / rows;
        const SCALE = Math.min(cw, ch) / 0.75;      // pixels to a world unit
        const depth = 0.55;
        const F = 17 * SCALE;                       // camera distance, in pixels

        const page = snapshot(W, H, ratio);
        const canvas = document.createElement("canvas");
        canvas.className = "smash";
        canvas.width = W * ratio;
        canvas.height = H * ratio;
        canvas.style.width = W + "px";
        canvas.style.height = H + "px";
        document.body.appendChild(canvas);
        const ctx = canvas.getContext("2d");

        const blocks = [];
        for (let row = 0; row < rows; row++) {
            for (let col = 0; col < cols; col++) {
                const home = [(col * cw + cw / 2 - W / 2) / SCALE, (H - row * ch - ch / 2) / SCALE, 0];
                const body = makeBody(home, 1.5, { half: [cw / SCALE * 0.499, ch / SCALE * 0.499, depth / 2] });
                body.index = blocks.length;
                blocks.push({ body, home, sx: col * cw, sy: row * ch });
            }
        }
        const world = { bodies: blocks.map(block => block.body), contacts: [], cache: new Map(), calm: 0 };

        // The boulder comes from the visitor's side of the screen, low and to the left, and goes straight in
        const radius = Math.min(W, H) / SCALE * 0.17;
        const aim = [0, H / SCALE * 0.45, 0];
        const from = [-W / SCALE * 0.22, aim[1] - H / SCALE * 0.12, 10];
        const flight = 0.6;
        const boulder = makeBody(from, 120, {
            radius, asleep: false, friction: 0.5, restitution: 0.1,
            v: [(aim[0] - from[0]) / flight, (aim[1] - from[1]) / flight + 9.81 * flight / 2, -from[2] / flight]
        });
        boulder.index = blocks.length;

        const LAUNCH = 0.6, REWIND = 4.6, END = 6.1;
        let request, last = 0, pending = 0, age = 0, launched = false, hit = null, lean = 0, back = 0;
        const smooth = value => { const x = clamp(value, 0, 1); return x * x * (3 - 2 * x); };

        // World to screen. With no lean, the wall's face lands exactly on the pixels it was painted from.
        let cosY = 1, sinY = 0, cosP = 1, sinP = 0;
        function project(x, y, z) {
            const px = x * SCALE, py = (y * SCALE) - H / 2;
            const pz = z * SCALE;
            const rx = px * cosY + pz * sinY, rz = pz * cosY - px * sinY;
            const ry = py * cosP - rz * sinP, deep = rz * cosP + py * sinP;
            const near = F - deep + lean * SCALE * 3;       // the camera also steps back
            const k = F / Math.max(near, F * 0.08);
            return [W / 2 + rx * k, H / 2 - ry * k, near, k, Math.hypot(rx, ry, near)];
        }

        function face(points, block) {
            const [p0, p1, p2, p3] = points;
            const sx = block.sx, sy = block.sy;
            // Nearly a parallelogram: one draw does it. Otherwise two triangles.
            const skew = Math.hypot(p1[0] + p3[0] - p0[0] - p2[0], p1[1] + p3[1] - p0[1] - p2[1]);
            const draw = (origin, right, down) => {
                ctx.setTransform((right[0] - origin[0]) / cw * ratio, (right[1] - origin[1]) / cw * ratio,
                    (down[0] - origin[0]) / ch * ratio, (down[1] - origin[1]) / ch * ratio, origin[0] * ratio, origin[1] * ratio);
                ctx.drawImage(page, sx * ratio, sy * ratio, cw * ratio, ch * ratio, 0, 0, cw, ch);
            };
            if (skew < 2.5) {
                draw(p0, p1, p3);
                return;
            }
            // The second triangle has its own mapping, hung from the fourth corner
            const fourth = [p1[0] + p3[0] - p2[0], p1[1] + p3[1] - p2[1]];
            [[[p0, p1, p3], [p0, p1, p3]], [[p1, p2, p3], [fourth, p1, p3]]].forEach(([outline, map]) => {
                ctx.save();
                ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
                ctx.beginPath();
                outline.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
                ctx.clip();
                draw(...map);
                ctx.restore();
            });
        }

        function draw() {
            const yaw = -0.36 * lean, pitch = 0.13 * lean;
            cosY = Math.cos(yaw); sinY = Math.sin(yaw); cosP = Math.cos(pitch); sinP = Math.sin(pitch);
            ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
            ctx.fillStyle = "#101218";
            ctx.fillRect(0, 0, W, H);

            // Floor grid
            ctx.beginPath();
            const span = Math.ceil(W / SCALE);
            for (let i = -span; i <= span; i += 1.5) {
                [[i, -16, i, 8], [-span, i - 4, span, i - 4]].forEach(([x1, z1, x2, z2]) => {
                    const a = project(x1, 0, z1), b = project(x2, 0, z2);
                    if (a[2] < F * 0.2 || b[2] < F * 0.2) return;
                    ctx.moveTo(a[0], a[1]);
                    ctx.lineTo(b[0], b[1]);
                });
            }
            ctx.strokeStyle = `rgba(171, 178, 191, ${0.16 * lean})`;
            ctx.stroke();

            const items = blocks.map(block => {
                let x = block.body.x, axes = block.body.axes;
                if (back > 0) {                             // every block finds its way home
                    x = add(x, mul(sub(block.home, x), back));
                    const sign = block.body.q[0] < 0 ? -1 : 1;
                    const q = block.body.q.map((value, i) => value * sign * (1 - back) + (i === 0 ? back : 0));
                    const length = Math.hypot(...q);
                    const turned = { q: q.map(value => value / length) };
                    orient(turned);
                    axes = turned.axes;
                }
                // Front face on z = 0 when at rest. Corners: front 0-3, back 4-7, from top left.
                const [hx, hy, hz] = block.body.half;
                const shrink = 1 - 0.035 * lean;
                const corners = [1, -1].flatMap(front => [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([u, v]) => {
                    const a = axes[0], b = axes[1], c = axes[2];
                    const i = u * hx * shrink, j = v * hy * shrink, k = front * hz;
                    return project(x[0] + a[0] * i + b[0] * j + c[0] * k, x[1] + a[1] * i + b[1] * j + c[1] * k, x[2] - hz + a[2] * i + b[2] * j + c[2] * k);
                }));
                return { block, corners, far: corners.reduce((sum, c) => sum + c[4], 0) / 8 };
            });
            if (launched && back < 1) {
                const at = project(boulder.x[0], boulder.x[1], boulder.x[2] - depth / 2);
                items.push({ ball: at, far: at[4] });
            }

            items.sort((a, b) => b.far - a.far).forEach(item => {
                ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
                if (item.ball) {
                    const [x, y, near, k] = item.ball;
                    if (near < F * 0.2) return;
                    const r = radius * SCALE * k;
                    const shade = ctx.createRadialGradient(x + r * 0.35, y - r * 0.4, r * 0.05, x, y, r * 1.05);
                    shade.addColorStop(0, "#8fd0ff");
                    shade.addColorStop(1, "#2b6ca3");
                    ctx.globalAlpha = 1 - back;
                    ctx.fillStyle = shade;
                    ctx.beginPath();
                    ctx.arc(x, y, r, 0, 2 * Math.PI);
                    ctx.fill();
                    ctx.globalAlpha = 1;
                    return;
                }
                if (item.corners.some(c => c[2] < F * 0.2)) return;
                SIDES.forEach(([order, color]) => {
                    const points = order.map(i => item.corners[i]);
                    const [a, b, c] = points;
                    // Only faces turned toward the camera
                    if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) <= 0) return;
                    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
                    if (!color) {
                        face(points, item.block);
                        return;
                    }
                    ctx.fillStyle = color;
                    ctx.beginPath();
                    points.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]));
                    ctx.fill();
                });
            });
        }

        function frame(now) {
            request = requestAnimationFrame(frame);
            const passed = Math.min(50, now - (last || now));
            last = now;
            const speed = hit !== null && age - hit < 0.5 ? 0.4 : 1;       // slow motion on impact
            age += passed / 1000 * speed;
            if (!launched && age >= LAUNCH) {
                launched = true;
                world.bodies.push(boulder);
            }
            if (launched && age < REWIND) {
                pending += passed * speed;
                while (pending >= 1000 / 75) {
                    stepWorld(world, 1 / 75);
                    pending -= 1000 / 75;
                }
                if (hit === null && !blocks[0].body.asleep) hit = age;
            }
            back = smooth((age - REWIND) / (END - REWIND - 0.15));
            // The camera steps aside to show that the page has depth, then returns
            lean = smooth(age / LAUNCH) * (1 - back);
            draw();
            canvas.style.opacity = clamp((END - age) / 0.15, 0, 1);
            if (age >= END) end();
        }

        const skip = ["click", "wheel", "touchstart", "resize", "keydown"];
        function end() {
            if (!canvas.isConnected) return;
            cancelAnimationFrame(request);
            canvas.remove();
            skip.forEach(type => window.removeEventListener(type, onSkip));
            done();
        }
        function onSkip(event) {
            if (event.type !== "keydown" || event.key === "Escape") end();
        }
        // Not until the click that started this has finished
        setTimeout(() => {
            if (canvas.isConnected) skip.forEach(type => window.addEventListener(type, onSkip, { passive: true }));
        }, 0);
        draw();
        request = requestAnimationFrame(frame);
    }

    trigger.disabled = false;
    trigger.classList.add("ready");
    trigger.addEventListener("click", () => {
        trigger.disabled = true;
        run(() => { trigger.disabled = false; });
    });
})();
