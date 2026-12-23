// Ambient light (every page)
// A small WebGL shader laid over the page with "screen" blending, so it only ever adds light:
// a few very large, soft lamps that drift slowly. Drawn at the screen's full resolution and
// dithered, so there are no blocks or bands. 30 times a second; paused while the tab is hidden.
(function () {
    const canvas = document.createElement("canvas");
    canvas.className = "ambient";
    canvas.setAttribute("aria-hidden", "true");

    const gl = canvas.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" });
    if (!gl) {
        return;     // no WebGL: the page simply stays as it was
    }

    const VERTEX = `
        attribute vec2 corner;
        void main() { gl_Position = vec4(corner, 0.0, 1.0); }
    `;

    const FRAGMENT = `
        #ifdef GL_FRAGMENT_PRECISION_HIGH
        precision highp float;
        #else
        precision mediump float;
        #endif
        uniform vec2 size;
        uniform float time;

        float hash(vec2 p) {
            vec3 q = fract(vec3(p.xyx) * 0.1031);
            q += dot(q, q.yzx + 33.33);
            return fract((q.x + q.y) * q.z);
        }

        // A soft round light: brightest at the centre, fading smoothly to nothing
        float lamp(vec2 uv, vec2 centre, vec2 reach) {
            vec2 d = (uv - centre) / reach;
            return exp(-dot(d, d) * 2.0);
        }

        void main() {
            vec2 uv = gl_FragCoord.xy / size;                       // 0,0 is bottom left
            float breath = 0.93 + 0.07 * sin(time * 0.7) * sin(time * 0.43);

            float amber = lamp(uv, vec2(0.04 + 0.05 * sin(time * 0.11), -0.05), vec2(0.55, 0.65)) * breath;
            float rose = lamp(uv, vec2(1.0 + 0.04 * sin(time * 0.07 + 2.0), 0.08 + 0.08 * sin(time * 0.09)), vec2(0.45, 0.6));
            float violet = lamp(uv, vec2(0.82 + 0.1 * sin(time * 0.05), 1.05), vec2(0.6, 0.55));

            vec3 colour = vec3(0.075, 0.042, 0.010) * amber
                        + vec3(0.040, 0.016, 0.024) * rose
                        + vec3(0.022, 0.018, 0.050) * violet;

            // Less than one colour step of fixed grain, which hides banding in such gentle gradients
            colour += (hash(gl_FragCoord.xy) + hash(gl_FragCoord.xy + 17.0) - 1.0) / 255.0;
            gl_FragColor = vec4(colour, 1.0);
        }
    `;

    function compile(type, source) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        return shader;
    }

    const program = gl.createProgram();
    gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        return;
    }
    gl.useProgram(program);

    // One triangle big enough to cover the screen
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const corner = gl.getAttribLocation(program, "corner");
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);

    const size = gl.getUniformLocation(program, "size");
    const time = gl.getUniformLocation(program, "time");
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let last = 0;

    function draw(now) {
        gl.uniform1f(time, (now / 1000) % 1000);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    function resize() {
        const ratio = Math.min(2, window.devicePixelRatio || 1);
        canvas.width = Math.round(window.innerWidth * ratio);
        canvas.height = Math.round(window.innerHeight * ratio);
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform2f(size, canvas.width, canvas.height);
        draw(last);
    }

    function frame(now) {
        requestAnimationFrame(frame);     // the browser pauses this in hidden tabs
        if (!still.matches && now - last >= 32) {
            last = now;
            draw(now);
        }
    }

    document.body.appendChild(canvas);
    window.addEventListener("resize", resize);
    resize();
    requestAnimationFrame(frame);
})();
