"use strict";

window.Kanban = (() => {
    const {
        $,
        priorities,
        statuses,
        escapeHTML,
        formatDate,
        isOverdue
    } = window.AppUtils;

    const columns = {
        pendiente: "#columnPending",
        proceso: "#columnProgress",
        espera: "#columnWaiting",
        resuelto: "#columnResolved",
        cerrada: "#columnClosed"
    };

    const counters = {
        pendiente: "#countPending",
        proceso: "#countProgress",
        espera: "#countWaiting",
        resuelto: "#countResolved",
        cerrada: "#countClosed"
    };

    // Etiquetas para los mensajes vacíos de cada columna.
    const columnLabels = {
        pendiente: "pendientes",
        proceso: "en proceso",
        espera: "en espera",
        resuelto: "resueltas",
        cerrada: "finalizadas"
    };

    let currentRequests = [];

    /* Animación de cambio de estatus ---------------------------------
     * La tarjeta DESAPARECE de su columna (fundido, encogimiento y
     * desplazamiento hacia el destino) y después APARECE en la nueva
     * con un "pop" de rebote, cruzando al asentarse el color del
     * estatus anterior por el del nuevo. Ritmo pausado a propósito. */

    const pastelColors = {
        pendiente: "#fdf3dd",
        proceso: "#e3f0fb",
        espera: "#f1e9fc",
        resuelto: "#e3f6ee",
        cerrada: "#f8f1dc"
    };

    const FALLBACK_PASTEL = "#eef2f9";

    // Duraciones de la coreografía, en milisegundos.
    const EXIT_MS = 520;
    const CLEANUP_MS = 2000;

    // Orden de las columnas, para saber hacia dónde viaja la tarjeta.
    const COLUMN_ORDER = [
        "pendiente",
        "proceso",
        "espera",
        "resuelto",
        "cerrada"
    ];

    function travelDirection(fromStatus, toStatus) {
        const from = COLUMN_ORDER.indexOf(fromStatus);
        const to = COLUMN_ORDER.indexOf(toStatus);

        if (from < 0 || to < 0 || from === to) return 0;

        return to > from ? 1 : -1;
    }

    function findCard(id) {
        const target = String(id);

        return Array.from(
            document.querySelectorAll(".request-card")
        ).find(card => String(card.dataset.id) === target) || null;
    }

    /* Fase 1: la tarjeta se desvanece en su columna actual.
     * `done` se ejecuta cuando el fundido de salida termina. */
    function exitCard(id, fromStatus, toStatus, done) {
        const card = findCard(id);

        if (!card) {
            done();
            return;
        }

        card.style.setProperty(
            "--exit-x",
            `${travelDirection(fromStatus, toStatus) * 30}px`
        );

        card.classList.remove("request-card--moved");
        card.classList.add("request-card--leaving");

        // Si llegan más cambios mientras la tarjeta se va, todos
        // se ejecutan juntos al terminar la salida.
        card._exitCallbacks = (card._exitCallbacks || []).concat(done);

        if (card._exitTimer) return;

        card._exitTimer = window.setTimeout(() => {
            const callbacks = card._exitCallbacks || [];

            card._exitCallbacks = null;
            card._exitTimer = null;

            card.classList.remove("request-card--leaving");
            card.style.removeProperty("--exit-x");

            callbacks.forEach(callback => callback());
        }, EXIT_MS);
    }

    /* Fase 2: la tarjeta aparece con "pop" en la nueva columna y
     * cruza el color del estatus viejo por el del nuevo. */
    function playStatusChange(id, fromStatus, toStatus) {
        const card = findCard(id);

        if (!card) return;

        card.style.setProperty(
            "--flash-from",
            pastelColors[fromStatus] || FALLBACK_PASTEL
        );
        card.style.setProperty(
            "--flash-to",
            pastelColors[toStatus] || FALLBACK_PASTEL
        );
        card.style.setProperty(
            "--enter-x",
            `${travelDirection(fromStatus, toStatus) * -24}px`
        );

        // Se reinicia la animación por si la tarjeta ya la estaba jugando.
        card.classList.remove("request-card--moved");
        void card.offsetWidth;
        card.classList.add("request-card--moved");

        if (card._flashTimer) {
            window.clearTimeout(card._flashTimer);
        }

        card._flashTimer = window.setTimeout(() => {
            card.classList.remove("request-card--moved");
            card.style.removeProperty("--flash-from");
            card.style.removeProperty("--flash-to");
            card.style.removeProperty("--enter-x");
            card._flashTimer = null;
        }, CLEANUP_MS);
    }

    function createCard(request) {
        const card = document.createElement("article");

        card.className = "request-card";
        card.dataset.id = request.id;
        card.dataset.status = request.status;
        card.tabIndex = 0;
        card.setAttribute("role", "button");
        card.setAttribute(
            "aria-label",
            `Editar solicitud ${request.folio}, ${request.studentName}`
        );

        const overdue = isOverdue(request.dueDate, request.status);

        // Etiqueta visible cuando el expediente ya quedó finalizado.
        const doneFlag = request.closed
            ? `<span class="request-card__done">✓ Finalizada</span>`
            : "";

        // Solo se muestra la fecha cuando el caso ya venció.
        // El detalle completo (descripción, responsable y fechas)
        // queda en el tooltip y en el modal de edición.
        const dueDate = overdue
            ? `<span class="request-card__due request-card__due--overdue">
                    ⚠ Vencida: ${escapeHTML(formatDate(request.dueDate))}
               </span>`
            : "";

        card.title = [
            request.description,
            request.assignee
                ? `Responsable: ${request.assignee}`
                : "",
            request.dueDate
                ? `Fecha límite: ${formatDate(request.dueDate)}`
                : "",
            request.createdAt
                ? `Creada: ${formatDate(String(request.createdAt).slice(0, 10))}`
                : ""
        ].filter(Boolean).join("\n");

        card.innerHTML = `
            <div class="request-card__top">
                <span class="request-card__folio">
                    ${escapeHTML(request.folio)}
                </span>
                <span class="priority-badge priority-badge--${escapeHTML(request.priority)}">
                    ${escapeHTML(priorities[request.priority] || "Normal")}
                </span>
            </div>

            <h4 class="request-card__student">
                ${escapeHTML(request.studentName)}
            </h4>

            <span class="request-card__category">
                ${escapeHTML(window.Tipos.nameOf(request.category))}
            </span>

            ${doneFlag}

            ${dueDate}
        `;

        card.addEventListener("click", () => {
            window.App.openEditModal(request.id);
        });

        card.addEventListener("keydown", event => {
            if (
                event.target === card &&
                (event.key === "Enter" || event.key === " ")
            ) {
                event.preventDefault();
                window.App.openEditModal(request.id);
            }
        });

        card.draggable = true;

        card.addEventListener("dragstart", event => {
            event.dataTransfer.setData("text/plain", request.id);
            event.dataTransfer.effectAllowed = "move";
            card.classList.add("dragging");
        });

        card.addEventListener("dragend", () => {
            card.classList.remove("dragging");

            document.querySelectorAll(".drag-over").forEach(element => {
                element.classList.remove("drag-over");
            });
        });

        return card;
    }

    function render(requests) {
        currentRequests = requests;

        Object.values(columns).forEach(selector => {
            const container = $(selector);
            if (container) container.replaceChildren();
        });

        const grouped = {
            pendiente: [],
            proceso: [],
            espera: [],
            resuelto: [],
            cerrada: []
        };

        // Los expedientes finalizados ya no se mezclan con los del
        // flujo: van a su propia columna "Finalizadas".
        requests.forEach(request => {
            if (request.closed) {
                grouped.cerrada.push(request);
            } else if (grouped[request.status]) {
                grouped[request.status].push(request);
            }
        });

        Object.keys(columns).forEach(status => {
            const container = $(columns[status]);
            const counter = $(counters[status]);

            if (counter) {
                counter.textContent = grouped[status].length;
            }

            if (!container) return;

            if (grouped[status].length === 0) {
                const empty = document.createElement("div");
                empty.className = "kanban-empty";

                const paragraph = document.createElement("p");
                paragraph.textContent =
                    `No hay solicitudes ${columnLabels[status]}`;

                empty.appendChild(paragraph);
                container.appendChild(empty);
                return;
            }

            grouped[status].forEach(request => {
                container.appendChild(createCard(request));
            });
        });

        return grouped;
    }

    function initDragAndDrop() {
        document.querySelectorAll(".kanban-column").forEach(column => {
            const body = column.querySelector(".kanban-column__body");

            if (!body || body.dataset.dragInitialized === "true") {
                return;
            }

            body.dataset.dragInitialized = "true";

            body.addEventListener("dragover", event => {
                event.preventDefault();
                event.dataTransfer.dropEffect = "move";
                body.classList.add("drag-over");
            });

            body.addEventListener("dragleave", event => {
                if (!body.contains(event.relatedTarget)) {
                    body.classList.remove("drag-over");
                }
            });

            body.addEventListener("drop", event => {
                event.preventDefault();
                body.classList.remove("drag-over");

                const id = event.dataTransfer.getData("text/plain");
                const status = column.dataset.status;

                if (!id || (!statuses[status] && status !== "cerrada")) return;

                const request = window.Solicitudes.getById(id);

                if (!request) return;

                // Soltar en "Finalizadas" cierra el expediente; el resto
                // se delega en App para que corra la coreografía completa
                // (salida con fundido + entrada con pop).
                if (status === "cerrada") {
                    if (request.closed) return;
                    window.App.closeRequest(id);
                    return;
                }

                if (!request.closed && request.status === status) return;

                window.App.changeRequestStatus(id, status);
            });
        });
    }

    function getCurrentRequests() {
        return currentRequests;
    }

    return {
        render,
        initDragAndDrop,
        getCurrentRequests,
        exitCard,
        playStatusChange
    };
})();
