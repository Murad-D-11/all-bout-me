// Picture pop-ups (Achievements)
// Turns marked words into a link that shows a picture, with an optional caption under it:
//   <span data-picture="images/photo.jpg" data-title="..." data-caption="...">words</span>
// If the picture can't be loaded, the words stay ordinary text.
(function () {
    if (!window.HTMLDialogElement) {
        return;
    }

    document.querySelectorAll("[data-picture]").forEach(words => {
        const picture = new Image();

        picture.onload = () => {
            const dialog = document.createElement("dialog");
            dialog.className = "certificate";
            dialog.setAttribute("aria-label", words.dataset.title);

            const close = document.createElement("button");
            close.type = "button";
            close.textContent = "close";
            close.addEventListener("click", () => dialog.close());

            picture.alt = words.dataset.title;
            // The picture itself opens at full size, for anything with small print
            const full = document.createElement("a");
            full.href = words.dataset.picture;
            full.target = "_blank";
            full.rel = "noopener";
            full.appendChild(picture);
            dialog.append(close, full);
            if (words.dataset.caption) {
                const caption = document.createElement("p");
                caption.textContent = words.dataset.caption;
                dialog.appendChild(caption);
            }
            // A click on the darkened page around it closes it too (Escape already does)
            dialog.addEventListener("click", event => {
                if (event.target === dialog) dialog.close();
            });
            document.body.appendChild(dialog);

            const link = document.createElement("button");
            link.type = "button";
            link.className = "certificate-link";
            link.textContent = words.textContent;
            link.addEventListener("click", () => dialog.showModal());
            words.replaceWith(link);
        };

        picture.src = words.dataset.picture;
    });
})();
