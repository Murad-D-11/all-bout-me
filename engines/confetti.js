// Confetti from the milestone card: on hover, on tap, or from the keyboard
(function () {
    const card = document.querySelector(".milestone");
    if (!card || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        return;
    }

    const COLOURS = ["#FFD369", "#2dbdb6", "#98c379", "#e06c75", "#c678dd", "#61afef"];
    const canvas = document.createElement("canvas");
    canvas.className = "confetti";
    canvas.setAttribute("aria-hidden", "true");
    document.body.appendChild(canvas);
    const pen = canvas.getContext("2d");

    let pieces = [];
    let running = false;
    let last = 0;

    function burst() {
        if (performance.now() - last < 700) {
            return;                     // one burst at a time
        }
        last = performance.now();
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;

        const box = card.getBoundingClientRect();
        for (let i = 0; i < 140; i++) {
            const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
            const speed = 6 + Math.random() * 9;
            pieces.push({
                x: box.left + box.width / 2,
                y: box.top + box.height / 3,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                size: 5 + Math.random() * 6,
                turn: Math.random() * Math.PI,
                spin: (Math.random() - 0.5) * 0.35,
                colour: COLOURS[i % COLOURS.length]
            });
        }
        if (!running) {
            running = true;
            requestAnimationFrame(draw);
        }
    }

    function draw() {
        pen.clearRect(0, 0, canvas.width, canvas.height);
        pieces = pieces.filter(piece => piece.y < canvas.height + 20);
        pieces.forEach(piece => {
            piece.vy += 0.25;           // gravity
            piece.vx *= 0.985;          // air
            piece.x += piece.vx;
            piece.y += piece.vy;
            piece.turn += piece.spin;

            pen.save();
            pen.translate(piece.x, piece.y);
            pen.rotate(piece.turn);
            pen.fillStyle = piece.colour;
            pen.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
            pen.restore();
        });
        running = pieces.length > 0;
        if (running) {
            requestAnimationFrame(draw);
        }
    }

    ["pointerenter", "click", "focus"].forEach(type => card.addEventListener(type, burst));
})();
