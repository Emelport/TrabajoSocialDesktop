"use strict";

window.Kanban = (() => {
    const {
        $,
        priorities,
        statuses,
        escapeHTML,
        formatDate,
        isOverdue,
        dueState,
        daysBetween,
        todayString,
        documentsProgress,
        waitReasonLabel,
        approvalLabel
    } = window.AppUtils;

    const columns = {
        pendiente: "#columnPending",
        proceso: "#columnProgress",
        espera: "#columnWaiting",
        culiacan: "#columnCuliacan",
        resuelto: "#columnResolved",
        cerrada: "#columnClosed"
    };

    const counters = {
        pendiente: "#countPending",
        proceso: "#countProgress",
        espera: "#countWaiting",
        culiacan: "#countCuliacan",
        resuelto: "#countResolved",
        cerrada: "#countClosed"
    };

    const columnLabels = {
        pendiente: "pendientes",
        proceso: "en proceso",
        espera: "en espera",
        culiacan: "en Culiacán",
        resuelto: "listas para entregar",
        cerrada: "finalizadas"
    };

    let currentRequests = [];

    /* Animación de cambio de estatus ---------------------------------
     * La tarjeta DESAPARECE de su columna y después APARECE en la nueva
     * con un "pop" de rebote. */
    const pastelColors = {
        pendiente: "#fdf3dd",
        proceso: "#e3f0fb",
        espera: "#f1e9fc",
        culiacan: "#e0f2f1",
        resuelto: "#e3f6ee",
        cerrada: "#f8f1dc"
    };

    const FALLBACK_PASTEL = "#eef2f9";

    const EXIT_MS = 520;
    const CLEANUP_MS = 2000;

    const COLUMN_ORDER = [
        "pendiente",
        "proceso",
        "espera",
        "culiacan",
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

    function buildMoveSelect(request) {
        const select = document.createElement("select");
        select.className = "request-card__move";
        select.setAttribute(
            "aria-label",
            `Mover la solicitud ${request.folio} a otra etapa`
        );

        const options = Object.entries(statuses)
            .map(([key, label]) => ({ value: key, label }));

        options.push({ value: "cerrada", label: "Finalizada" });

        options.forEach(option => {
            const element = document.createElement("option");
            element.value = option.value;
            element.textContent = option.label;
            select.appendChild(element);
        });

        select.value = request.closed ? "cerrada" : request.status;

        select.addEventListener("click", event => event.stopPropagation());
        select.addEventListener("mousedown", event => event.stopPropagation());
        select.addEventListener("change", event => {
            event.stopPropagation();
            window.App.changeRequestStatus(request.id, select.value);
        });

        return select;
    }

    function createCard(request) {
        const card = document.createElement("article");
        const progress = documentsProgress(request.documents);
        const overdue = isOverdue(request.dueDate, request.closed);
        const due = dueState(request.dueDate, request.closed);
        const daysInStage = Math.max(
            0,
            daysBetween(
                request.stageEnteredAt ||
                request.updatedAt ||
                request.createdAt,
                todayString()
            )
        );

        card.className = "request-card";
        card.dataset.id = request.id;
        card.dataset.status = request.status;
        card.tabIndex = 0;
        card.setAttribute("role", "button");
        card.setAttribute(
            "aria-label",
            `Editar solicitud ${request.folio}, ${request.studentName}`
        );

        const doneFlag = request.closed
            ? `<span class="request-card__done">✓ Finalizada</span>`
            : "";

        const dueDate = request.dueDate
            ? `<span class="request-card__meta-item request-card__due request-card__due--${due}">
                    📅 ${escapeHTML(formatDate(request.dueDate))}
               </span>`
            : "";

        const docsChip = progress.total > 0
            ? `<span class="request-card__meta-item request-card__docs ${progress.complete ? "request-card__docs--complete" : "request-card__docs--pending"}">
                    📄 ${progress.received}/${progress.total} docs
               </span>`
            : "";

        const assigneeChip = request.assignee
            ? `<span class="request-card__meta-item request-card__assignee">
                    👤 ${escapeHTML(request.assignee)}
               </span>`
            : `<span class="request-card__meta-item request-card__assignee request-card__assignee--empty">
                    Sin responsable
               </span>`;

        const daysChip = `<span class="request-card__meta-item request-card__days ${daysInStage > 5 ? "request-card__days--stale" : ""}">
                ⏱ ${daysInStage} d en etapa
           </span>`;

        const waitChip = (
            request.status === "espera" ||
            request.status === "culiacan"
        ) && request.waitReason
            ? `<span class="request-card__chip request-card__chip--wait">
                    ${escapeHTML(waitReasonLabel(request.waitReason))}
               </span>`
            : "";

        const followUpChip = request.followUpDate &&
            (request.status === "espera" || request.status === "culiacan")
            ? `<span class="request-card__chip request-card__chip--followup">
                    Seguimiento: ${escapeHTML(formatDate(request.followUpDate))}
               </span>`
            : "";

        const approvalShortLabels = {
            pendiente: "Pendiente",
            enviada: "Enviada",
            aprobada: "Aprobada",
            rechazada: "Rechazada"
        };

        const approvalChip = request.approval?.required &&
            request.approval.status !== "no_requiere"
            ? `<span class="request-card__chip request-card__chip--approval approval-chip--${escapeHTML(request.approval.status)}">
                    Culiacán: ${escapeHTML(approvalShortLabels[request.approval.status] || approvalLabel(request.approval.status))}
               </span>`
            : "";

        const overdueFlag = overdue
            ? `<span class="request-card__chip request-card__chip--overdue">
                    ⚠ Vencida
               </span>`
            : "";

        card.title = [
            request.description,
            request.assignee
                ? `Responsable: ${request.assignee}`
                : "Sin responsable",
            request.backupAssignee
                ? `Suplente: ${request.backupAssignee}`
                : "",
            request.dueDate
                ? `Fecha límite: ${formatDate(request.dueDate)}`
                : "",
            request.waitReason
                ? `Espera: ${waitReasonLabel(request.waitReason)}`
                : "",
            request.followUpDate
                ? `Próximo seguimiento: ${formatDate(request.followUpDate)}`
                : "",
            request.approval?.required
                ? `Aprobación: ${approvalLabel(request.approval.status)}`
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

            <div class="request-card__meta">
                ${assigneeChip}
                ${dueDate}
                ${docsChip}
                ${daysChip}
            </div>

            ${(waitChip || followUpChip || approvalChip || overdueFlag)
                ? `<div class="request-card__chips">
                        ${overdueFlag}
                        ${waitChip}
                        ${followUpChip}
                        ${approvalChip}
                   </div>`
                : ""}

            ${buildMoveSelect(request).outerHTML}
        `;

        const moveSelect = card.querySelector(".request-card__move");

        if (moveSelect) {
            // El valor se asigna después de insertar el HTML: al serializar
            // el selector se pierde la opción marcada.
            moveSelect.value = request.closed ? "cerrada" : request.status;
            moveSelect.addEventListener("click", event => event.stopPropagation());
            moveSelect.addEventListener("mousedown", event => event.stopPropagation());
            moveSelect.addEventListener("change", event => {
                event.stopPropagation();
                window.App.changeRequestStatus(request.id, moveSelect.value);
            });
        }

        card.addEventListener("click", event => {
            if (event.target.closest("select")) return;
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
            if (event.target.closest("select")) {
                event.preventDefault();
                return;
            }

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
            culiacan: [],
            resuelto: [],
            cerrada: []
        };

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
