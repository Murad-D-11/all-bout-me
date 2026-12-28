// Mobile User Detector

// window.mobileCheck = function() {
//     let check = false;
//     (function(a){if(/(android|bb\d+|meego).+mobile|avantgo|bada\/|blackberry|blazer|compal|elaine|fennec|hiptop|iemobile|ip(hone|od)|iris|kindle|lge |maemo|midp|mmp|mobile.+firefox|netfront|opera m(ob|in)i|palm( os)?|phone|p(ixi|re)\/|plucker|pocket|psp|series(4|6)0|symbian|treo|up\.(browser|link)|vodafone|wap|windows ce|xda|xiino/i.test(a)||/1207|6310|6590|3gso|4thp|50[1-6]i|770s|802s|a wa|abac|ac(er|oo|s\-)|ai(ko|rn)|al(av|ca|co)|amoi|an(ex|ny|yw)|aptu|ar(ch|go)|as(te|us)|attw|au(di|\-m|r |s )|avan|be(ck|ll|nq)|bi(lb|rd)|bl(ac|az)|br(e|v)w|bumb|bw\-(n|u)|c55\/|capi|ccwa|cdm\-|cell|chtm|cldc|cmd\-|co(mp|nd)|craw|da(it|ll|ng)|dbte|dc\-s|devi|dica|dmob|do(c|p)o|ds(12|\-d)|el(49|ai)|em(l2|ul)|er(ic|k0)|esl8|ez([4-7]0|os|wa|ze)|fetc|fly(\-|_)|g1 u|g560|gene|gf\-5|g\-mo|go(\.w|od)|gr(ad|un)|haie|hcit|hd\-(m|p|t)|hei\-|hi(pt|ta)|hp( i|ip)|hs\-c|ht(c(\-| |_|a|g|p|s|t)|tp)|hu(aw|tc)|i\-(20|go|ma)|i230|iac( |\-|\/)|ibro|idea|ig01|ikom|im1k|inno|ipaq|iris|ja(t|v)a|jbro|jemu|jigs|kddi|keji|kgt( |\/)|klon|kpt |kwc\-|kyo(c|k)|le(no|xi)|lg( g|\/(k|l|u)|50|54|\-[a-w])|libw|lynx|m1\-w|m3ga|m50\/|ma(te|ui|xo)|mc(01|21|ca)|m\-cr|me(rc|ri)|mi(o8|oa|ts)|mmef|mo(01|02|bi|de|do|t(\-| |o|v)|zz)|mt(50|p1|v )|mwbp|mywa|n10[0-2]|n20[2-3]|n30(0|2)|n50(0|2|5)|n7(0(0|1)|10)|ne((c|m)\-|on|tf|wf|wg|wt)|nok(6|i)|nzph|o2im|op(ti|wv)|oran|owg1|p800|pan(a|d|t)|pdxg|pg(13|\-([1-8]|c))|phil|pire|pl(ay|uc)|pn\-2|po(ck|rt|se)|prox|psio|pt\-g|qa\-a|qc(07|12|21|32|60|\-[2-7]|i\-)|qtek|r380|r600|raks|rim9|ro(ve|zo)|s55\/|sa(ge|ma|mm|ms|ny|va)|sc(01|h\-|oo|p\-)|sdk\/|se(c(\-|0|1)|47|mc|nd|ri)|sgh\-|shar|sie(\-|m)|sk\-0|sl(45|id)|sm(al|ar|b3|it|t5)|so(ft|ny)|sp(01|h\-|v\-|v )|sy(01|mb)|t2(18|50)|t6(00|10|18)|ta(gt|lk)|tcl\-|tdg\-|tel(i|m)|tim\-|t\-mo|to(pl|sh)|ts(70|m\-|m3|m5)|tx\-9|up(\.b|g1|si)|utst|v400|v750|veri|vi(rg|te)|vk(40|5[0-3]|\-v)|vm40|voda|vulc|vx(52|53|60|61|70|80|81|83|85|98)|w3c(\-| )|webc|whit|wi(g |nc|nw)|wmlb|wonu|x700|yas\-|your|zeto|zte\-/i.test(a.substr(0,4))) check = true;})(navigator.userAgent||navigator.vendor||window.opera);
//     return check;
// };

// // Navbar Menu Extension

// function showDiv() {
//     document.getElementById('dropdown').style.display = "block";
//     document.getElementById('show').style.display = "none";
//     document.getElementById('hide').style.display = "block";
//     document.getElementById('dropdown').style.height = "35px";
// }
  
//   function hideDiv() {
//     document.getElementById('dropdown').style.display = "none";
//     document.getElementById('show').style.display = "block";
//     document.getElementById('hide').style.display = "none";
//     document.getElementById('dropdown').style.height = "35px";
// }

// Underline Current Navbar Tab
document.addEventListener("DOMContentLoaded", function () {
    const currentPage = window.location.pathname.split("/").pop();
    const items = document.querySelectorAll(".navbar-item");

    items.forEach(link => {
        // Compare file names, so absolute hrefs (404.html) work too
        if (!link.hash && link.pathname.split("/").pop() === currentPage) {     // "contact" points into the home page
            link.classList.add("active");
            link.setAttribute("aria-current", "page");
        }
    });
});

// Typed Name (Home)
// Types the cout statement as code, then "renders" it: the syntax fades out and
// the name appears in its page font, like the intro. The <h1> in the HTML is the
// final state, so it is what shows without JS or with reduced motion.

(function () {
    const name = document.getElementById("typed-name");
    if (!name) {
        return;
    }

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        name.classList.add("ready");
        document.querySelectorAll(".i-am").forEach(element => element.classList.add("drawn"));
        return;
    }

    // "pending" keeps the heading invisible (but in place) while the code is typed
    name.classList.add("ready", "pending");

    const line = document.createElement("p");
    line.className = "code code-line cout-line";
    line.setAttribute("aria-hidden", "true");
    name.parentNode.appendChild(line);

    const cursor = document.createElement("span");
    cursor.className = "cursor";
    line.appendChild(cursor);

    // [class, text] pieces of: cout << "Murad Dashdamirov" << endl;
    const pieces = [
        ["syntax", "cout "],
        ["syntax tok-op", "<< "],
        ["syntax tok-str", '"'],
        ["output", name.getAttribute("aria-label")],
        ["syntax tok-str", '"'],
        ["syntax tok-op", " <<"],
        ["syntax", " endl;"]
    ];

    const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

    async function play() {
        for (const [className, text] of pieces) {
            const piece = document.createElement("span");
            piece.className = className;
            line.insertBefore(piece, cursor);

            for (const char of text) {
                piece.textContent += char;
                await wait(30);
            }
        }

        await wait(300);
        line.classList.add("rendering");     // syntax fades out
        await wait(300);
        line.remove();
        name.classList.remove("pending");    // name appears in its page font
        document.querySelectorAll(".i-am").forEach(element => element.classList.add("drawn"));
    }

    // While the intro is up, wait for it to finish before typing
    if (document.documentElement.classList.contains("intro-playing")) {
        document.addEventListener("intro:done", () => setTimeout(play, 200), { once: true });
    } else {
        setTimeout(play, 150);
    }
})();

// Shuffling description (Home)
// "I am a ..." changes every few seconds: the letters scramble, then settle left to right.
(function () {
    const role = document.getElementById("role");
    if (!role || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        return;
    }

    // Edit these to change what it cycles through (each follows "I am a")
    const ROLES = [
        window.study && window.study.graduated ? "software engineering graduate" : "software engineering student",
        "physics engine builder",
        "game developer",
        "web developer",
        "problem solver"
    ];
    const LETTERS = "abcdefghijklmnopqrstuvwxyz";
    let index = 0;

    // Hold still while the name is being typed, or while an easter egg is playing
    const busy = () => document.hidden
        || document.getElementById("typed-name").classList.contains("pending")
        || document.documentElement.classList.contains("intro-playing")
        || document.querySelector(".secret-stage, .smash")
        || role.querySelector("*");

    function shuffle(word) {
        let settled = 0;
        const timer = setInterval(() => {
            if (busy()) {
                return;
            }
            settled += 0.75;
            role.textContent = [...word].map((letter, i) =>
                i < settled || letter === " " ? letter : LETTERS[Math.floor(Math.random() * LETTERS.length)]
            ).join("");
            if (settled >= word.length) {
                clearInterval(timer);
                setTimeout(next, 2800);
            }
        }, 30);
    }

    function next() {
        if (busy()) {
            setTimeout(next, 1000);
            return;
        }
        index = (index + 1) % ROLES.length;
        shuffle(ROLES[index]);
    }

    setTimeout(next, 3500);
})();

// "click to go home" (every page but the home page)
// A hand-scrawled arrow and smiley beside the logo, pointing out that it leads home.
(function () {
    const logo = document.querySelector(".logo-link");
    const last = window.location.pathname.split("/").pop();
    if (!logo || last === "" || last === "index.html" || document.getElementById("typed-name")) {
        return;
    }

    const font = document.createElement("link");
    font.rel = "stylesheet";
    font.href = "https://fonts.googleapis.com/css2?family=Gochi+Hand&display=swap";
    document.head.appendChild(font);

    const hint = document.createElement("a");
    hint.className = "home-hint";
    hint.href = logo.getAttribute("href");
    // the logo next to it is the same link, so keyboards and screen readers skip this one
    hint.tabIndex = -1;
    hint.setAttribute("aria-hidden", "true");
    hint.innerHTML = `
        <svg class="chalk-texture" width="0" height="0">
            <filter id="chalk" x="-10%" y="-25%" width="120%" height="150%" color-interpolation-filters="sRGB">
                <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="3" seed="7" result="noise"/>
                <feDisplacementMap in="SourceGraphic" in2="noise" scale="3" xChannelSelector="R" yChannelSelector="G" result="rough"/>
                <feColorMatrix in="noise" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -4.5 0 0 0 3.1" result="grain"/>
                <feComposite in="rough" in2="grain" operator="in"/>
            </filter>
        </svg>
        <svg class="arrow" viewBox="0 0 60 30">
            <path d="M57 23 C50 27 41 21 38 17 S28 9 21 14 Q15 17 4 13"/>
            <path d="M13 4 C10 8 8 10 3 13 Q9 15 15 24"/>
        </svg>
        <span>click to go home</span>
        <svg class="smiley" viewBox="0 0 32 32">
            <path d="M19 3 C9 1 2 9 3 17 C4 27 14 31 22 28 C30 24 31 14 27 8 C24 4 20 3 15 4"/>
            <path d="M11 11 l1 3 M20 10 q2 1 0 3"/>
            <path d="M8 19 C11 25 19 26 25 17"/>
        </svg>`;
    logo.after(hint);
})();

// Code folding: click a block's opening line to collapse it, like in an editor
(function () {
    const blocks = [...document.querySelectorAll(".fn-block")];

    function set(block, folded) {
        block.classList.toggle("folded", folded);
        block.querySelector(".fold").setAttribute("aria-expanded", String(!folded));
    }

    blocks.forEach(block => {
        const line = block.querySelector(":scope > .code-line");
        if (!line || !block.querySelector(":scope > .fn-body")) {
            return;
        }

        const button = document.createElement("button");
        button.type = "button";
        button.className = "fold";
        button.append(...line.childNodes);

        const rest = document.createElement("span");    // shown only while folded
        rest.className = "fold-rest";
        rest.textContent = " \u2026 }";
        button.appendChild(rest);

        line.removeAttribute("aria-hidden");
        line.appendChild(button);
        set(block, false);
        button.addEventListener("click", () => set(block, !block.classList.contains("folded")));
    });

    const folded = () => blocks.filter(block => block.classList.contains("folded"));

    // A link into a folded block opens it first
    function reveal(hash) {
        folded().filter(block => block.id && "#" + block.id === hash).forEach(block => set(block, false));
    }

    document.addEventListener("click", event => {
        const link = event.target.closest("a[href*='#']");
        if (link) {
            reveal(link.hash);
        }
        // The easter eggs move everything on the page around, so everything has to be there
        if (event.target.closest("#secret, #physics-demo")) {
            folded().forEach(block => set(block, false));
        }
    }, true);
    window.addEventListener("hashchange", () => reveal(location.hash));
})();

// A link to a project (from a README or my resume) opens its portfolio write-up too
(function () {
    function open() {
        const project = document.getElementById(location.hash.slice(1));
        const writeUp = project && project.querySelector("details.portfolio");
        if (writeUp) {
            writeUp.open = true;
        }
    }
    window.addEventListener("hashchange", open);
    open();
})();

