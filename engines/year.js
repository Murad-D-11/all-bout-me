// Year of study (Home)
// Works out which year Murad is in from the visitor's date, so the page never needs updating.
// The school year turns over in September; from June 2031 he has graduated.
(function (root) {
    const START = { year: 2026, month: 8 };         // September 2026 (months count from 0)
    const GRADUATED = { year: 2031, month: 5 };     // June 2031
    const YEARS = ["first", "second", "third", "fourth", "fifth"];

    const months = ({ year, month }) => year * 12 + month;

    function standing(date) {
        const now = months({ year: date.getFullYear(), month: date.getMonth() });
        if (now >= months(GRADUATED)) {
            return { graduated: true, year: null };
        }
        const passed = Math.floor((now - months(START)) / 12);
        return { graduated: false, year: YEARS[Math.min(Math.max(passed, 0), YEARS.length - 1)] };
    }

    if (typeof module !== "undefined") {
        module.exports = standing;     // for testing outside the browser
        return;
    }

    root.study = standing(new Date());

    const sentence = document.getElementById("standing");
    if (sentence) {
        sentence.textContent = root.study.graduated
            ? "I'm a Software Engineering graduate of the University of Waterloo."
            : `I'm a ${root.study.year}-year Software Engineering student at the University of Waterloo.`;
    }
    const role = document.getElementById("role");
    if (role && root.study.graduated) {
        role.textContent = "software engineering graduate";
    }
})(this);
