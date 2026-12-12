"use strict";

window.App = (() => {
    const {
        $,
        statuses,
        priorities,
        waitReasons,
        approvalStatuses,
        deliveryStatuses,
        formatDate,
        formatDateTime,
        todayString,
        addDays,
        escapeHTML,
        getCurrentUser
    } = window.AppUtils;

    const APP_BUILD = "2026-12-12.5";

    /* ---------------- Utilidades defensivas ---------------- */

    function on(selector, event, handler) {
        const element = $(selector);

        if (!element) {
            console.warn(
                `[Control Escolar] Falta el elemento "${selector}"; se omite el evento "${event}".`
            );
            return;
        }

        element.addEventListener(event, handler);
    }

    function value(selector, fallback = "") {
        return $(selector)?.value ?? fallback;
    }

    function checked(selector, fallback = false) {
        return $(selector)?.checked ?? fallback;
    }

    function setValue(selector, nextValue) {
        const element = $(selector);
        if (element) element.value = nextValue;
    }

    function setChecked(selector, nextValue) {
        const element = $(selector);
        if (element) element.checked = Boolean(nextValue);
    }

    function setText(selector, text) {
        const element = $(selector);
        if (element) element.textContent = text;
    }

    function setHidden(selector, hidden) {
        const element = $(selector);
        if (element) element.hidden = hidden;
    }

    function setAttr(selector, name, attrValue) {
        const element = $(selector);
        if (element) element.setAttribute(name, attrValue);
    }

    function renderSafely(name, render) {
        try {
            render();
        } catch (error) {
            console.error(
                `[Control Escolar] Error al actualizar la vista "${name}":`,
                error
            );
        }
    }

    function debounce(fn, delay = 250) {
        let timer;

        return (...args) => {
            window.clearTimeout(timer);
            timer = window.setTimeout(() => fn(...args), delay);
        };
    }

    let defaultStatus = "pendiente";

    /* ---------------- Formulario ---------------- */

    function getDocumentsFromForm() {
        return Array.from(
            document.querySelectorAll("#requestDocsChecklist input[type=checkbox]")
        ).map(input => ({
            name: input.dataset.docName || "",
            required: true,
            received: input.checked,
            receivedAt: input.checked
                ? (input.dataset.receivedAt || todayString())
                : "",
            note: ""
        })).filter(doc => doc.name);
    }

    function getFormData() {
        return {
            studentName: value("#studentName"),
            studentEnrollment: value("#studentEnrollment"),
            semester: value("#studentSemester"),
            group: value("#studentGroup"),
            contactPhone: value("#contactPhone"),
            contactEmail: value("#contactEmail"),
            category: value("#requestCategory"),
            description: value("#requestDescription"),
            assignee: value("#requestAssignee"),
            backupAssignee: value("#requestBackupAssignee"),
            priority: value("#requestPriority"),
            dueDate: value("#requestDueDate"),
            status: value("#requestStatus"),
            waitReason: value("#requestWaitReason"),
            followUpDate: value("#requestFollowUpDate"),
            currentArea: value("#requestArea"),
            receivedBy: value("#requestReceivedBy"),
            channel: value("#requestChannel"),
            notes: value("#requestNotes"),
            documents: getDocumentsFromForm(),
            approval: {
                required: checked("#requestApprovalRequired"),
                status: value("#requestApprovalStatus"),
                sentAt: value("#requestApprovalSentAt"),
                respondedAt: value("#requestApprovalRespondedAt"),
                reference: value("#requestApprovalReference"),
                notes: value("#requestApprovalNotes")
            },
            delivery: {
                status: value("#requestDeliveryStatus"),
                readyAt: "",
                deliveredAt: value("#requestDeliveredAt"),
                deliveredTo: value("#requestDeliveredTo"),
                deliveredBy: value("#requestDeliveredBy"),
                notes: value("#requestDeliveryNotes")
            },
            closeReason: value("#requestCloseReason"),
            newComment: value("#requestNewComment")
        };
    }

    function renderDocsChecklist(documents) {
        const container = $("#requestDocsChecklist");
        const section = $("#requestDocsSection");

        if (!container) return;

        container.replaceChildren();

        const list = Array.isArray(documents) ? documents : [];

        if (section) {
            section.hidden = list.length === 0;
        }

        list.forEach((doc, index) => {
            const label = document.createElement("label");
            label.className = "docs-check";

            const input = document.createElement("input");
            input.type = "checkbox";
            input.checked = Boolean(doc.received);
            input.dataset.docName = doc.name;
            input.dataset.receivedAt = doc.receivedAt || "";
            input.id = `requestDoc-${index}`;

            const text = document.createElement("span");
            text.className = "docs-check__name";
            text.textContent = doc.name;

            const status = document.createElement("span");
            status.className = "docs-check__status";
            status.textContent = doc.received
                ? `Recibido ${doc.receivedAt ? formatDate(doc.receivedAt) : ""}`.trim()
                : "Pendiente";

            input.addEventListener("change", () => {
                if (input.checked) {
                    if (!input.dataset.receivedAt) {
                        input.dataset.receivedAt = todayString();
                    }

                    status.textContent = `Recibido ${formatDate(input.dataset.receivedAt)}`;
                } else {
                    input.dataset.receivedAt = "";
                    status.textContent = "Pendiente";
                }
            });

            label.append(input, text, status);
            container.appendChild(label);
        });
    }

    function toggleApprovalFields() {
        const required = checked("#requestApprovalRequired");

        ["#requestApprovalStatus", "#requestApprovalReference",
            "#requestApprovalSentAt", "#requestApprovalRespondedAt",
            "#requestApprovalNotes"].forEach(selector => {
            const element = $(selector);
            if (element) element.disabled = !required;
        });

        if (required && value("#requestApprovalStatus") === "no_requiere") {
            setValue("#requestApprovalStatus", "pendiente");
        }

        if (!required) {
            setValue("#requestApprovalStatus", "no_requiere");
        }
    }

    function refreshTypeSections(request = null, options = {}) {
        const type = window.Tipos.get(value("#requestCategory"));
        const documents = request?.documents?.length
            ? request.documents
            : (type?.requiresDocuments
                ? (type.documents || []).map(name => ({
                    name,
                    required: true,
                    received: false,
                    receivedAt: "",
                    note: ""
                }))
                : []);

        renderDocsChecklist(documents);

        const requiredApproval = request?.id && !options.forceTypeApproval
            ? Boolean(
                request.approval?.required ||
                request.status === "culiacan"
            )
            : Boolean(type?.requiresApproval);

        setHidden("#approvalSection", !requiredApproval);
        setChecked("#requestApprovalRequired", requiredApproval);
        toggleApprovalFields();

        if (requiredApproval) {
            const current = value("#requestApprovalStatus", "pendiente");
            setValue(
                "#requestApprovalStatus",
                current === "no_requiere" ? "pendiente" : current
            );
        }

        const hint = $("#requestDocsHint");

        if (hint) {
            const parts = [];

            if (type?.requiresApproval) {
                parts.push("Requiere aprobación de Culiacán");
            }

            if (type?.slaDays) {
                parts.push(`SLA sugerido: ${type.slaDays} día(s)`);
            }

            if (documents.length > 0) {
                parts.push(`${documents.length} documento(s) por verificar`);
            }

            if (parts.length > 0) {
                hint.innerHTML = parts
                    .map(part => `<span>${escapeHTML(part)}</span>`)
                    .join(" · ");
                hint.hidden = false;
            } else {
                hint.hidden = true;
                hint.innerHTML = "";
            }
        }

        if (!request?.id && type?.slaDays && !value("#requestDueDate")) {
            setValue("#requestDueDate", addDays(todayString(), type.slaDays));
        }
    }

    function applyStatusFormHints() {
        const status = value("#requestStatus");

        if (status === "espera") {
            if (!value("#requestWaitReason")) {
                setValue("#requestWaitReason", "otro");
            }

            if (!value("#requestFollowUpDate")) {
                setValue("#requestFollowUpDate", addDays(todayString(), 1));
            }
        }

        if (status === "culiacan") {
            setValue("#requestWaitReason", "culiacan");
            setValue("#requestArea", "culiacan");

            if (!value("#requestFollowUpDate")) {
                setValue("#requestFollowUpDate", addDays(todayString(), 3));
            }

            setChecked("#requestApprovalRequired", true);
            setHidden("#approvalSection", false);
            toggleApprovalFields();

            if (
                value("#requestApprovalStatus") === "no_requiere" ||
                !value("#requestApprovalStatus")
            ) {
                setValue("#requestApprovalStatus", "enviada");
            }

            if (!value("#requestApprovalSentAt")) {
                setValue("#requestApprovalSentAt", todayString());
            }
        }

        if (status === "resuelto") {
            if (value("#requestDeliveryStatus") === "pendiente") {
                setValue("#requestDeliveryStatus", "lista");
            }

            setValue("#requestArea", "facultad");
        }
    }

    function renderHistory(request) {
        const container = $("#requestHistory");

        if (!container) return;

        container.replaceChildren();

        if (!request?.id) {
            const empty = document.createElement("p");
            empty.className = "history-empty";
            empty.textContent = "El historial se llenará al guardar la solicitud.";
            container.appendChild(empty);
            return;
        }

        const entries = [
            ...(request.history || []).map(item => ({
                ...item,
                kind: "history"
            })),
            ...(request.comments || []).map(item => ({
                at: item.at,
                by: item.by,
                action: "Comentario",
                from: "",
                to: "",
                note: item.text,
                kind: "comment"
            }))
        ].sort((a, b) =>
            String(b.at ?? "").localeCompare(String(a.at ?? ""))
        );

        if (entries.length === 0) {
            const empty = document.createElement("p");
            empty.className = "history-empty";
            empty.textContent = "Sin movimientos registrados.";
            container.appendChild(empty);
            return;
        }

        entries.slice(0, 40).forEach(entry => {
            const item = document.createElement("div");
            item.className = `history-item history-item--${entry.kind}`;

            const meta = document.createElement("span");
            meta.className = "history-item__meta";
            meta.textContent = [
                entry.at ? formatDateTime(entry.at) : "",
                entry.by || ""
            ].filter(Boolean).join(" · ");

            const action = document.createElement("strong");
            action.className = "history-item__action";
            action.textContent = entry.action || "Movimiento";

            const detail = document.createElement("span");
            detail.className = "history-item__detail";

            if (entry.from || entry.to) {
                detail.textContent = [
                    entry.from,
                    entry.to
                ].filter(Boolean).join(" → ");
            } else if (entry.note) {
                detail.textContent = entry.note;
            }

            item.append(meta, action, detail);

            if (entry.from || entry.to) {
                if (entry.note) {
                    const note = document.createElement("span");
                    note.className = "history-item__note";
                    note.textContent = entry.note;
                    item.appendChild(note);
                }
            }

            container.appendChild(item);
        });
    }

    function setFormData(request) {
        const hasRequest = Boolean(request?.id);

        setValue("#requestId", request?.id || "");
        setValue("#studentName", request?.studentName || "");
        setValue("#studentEnrollment", request?.studentEnrollment || "");
        setValue("#studentSemester", request?.semester || "");
        setValue("#studentGroup", request?.group || "");
        setValue("#contactPhone", request?.contactPhone || "");
        setValue("#contactEmail", request?.contactEmail || "");

        const category = request?.category || window.Tipos.getDefaultKey();

        window.Tipos.syncSelects(category);
        setValue("#requestCategory", category);
        setValue("#requestDescription", request?.description || "");
        setValue("#requestAssignee", request?.assignee || "");
        setValue("#requestBackupAssignee", request?.backupAssignee || "");
        setValue("#requestPriority", request?.priority || "normal");
        setValue("#requestDueDate", request?.dueDate || "");
        setValue(
            "#requestStatus",
            request?.status || defaultStatus
        );
        setValue("#requestWaitReason", request?.waitReason || "");
        setValue("#requestFollowUpDate", request?.followUpDate || "");
        setValue(
            "#requestArea",
            request?.currentArea ||
            (request?.status === "culiacan" ? "culiacan" : "facultad")
        );
        setValue("#requestChannel", request?.channel || "ventanilla");
        setValue("#requestReceivedBy", request?.receivedBy || "");
        setValue("#requestNotes", request?.notes || "");
        setValue(
            "#requestApprovalStatus",
            request?.approval?.status || "no_requiere"
        );
        setValue("#requestApprovalSentAt", request?.approval?.sentAt || "");
        setValue(
            "#requestApprovalRespondedAt",
            request?.approval?.respondedAt || ""
        );
        setValue(
            "#requestApprovalReference",
            request?.approval?.reference || ""
        );
        setValue(
            "#requestApprovalNotes",
            request?.approval?.notes || ""
        );
        setValue(
            "#requestDeliveryStatus",
            request?.delivery?.status || "pendiente"
        );
        setValue("#requestDeliveredAt", request?.delivery?.deliveredAt || "");
        setValue("#requestDeliveredTo", request?.delivery?.deliveredTo || "");
        setValue("#requestDeliveredBy", request?.delivery?.deliveredBy || "");
        setValue("#requestDeliveryNotes", request?.delivery?.notes || "");
        setValue("#requestCloseReason", request?.closeReason || "");
        setValue("#requestNewComment", "");

        refreshTypeSections(request);
        renderHistory(request);

        const statusSelect = $("#requestStatus");

        if (statusSelect) {
            statusSelect.disabled = Boolean(request?.closed);
            statusSelect.title = request?.closed
                ? "Reabre la solicitud para cambiar la etapa"
                : "";
        }

        setHidden("#deleteRequestBtn", !hasRequest);
        setHidden("#closeRequestBtn", !hasRequest);

        if (hasRequest) {
            setText(
                "#closeRequestBtn",
                request.closed
                    ? "Reabrir solicitud"
                    : "Finalizar solicitud"
            );
        }

        setText(
            "#modalTitle",
            hasRequest ? "Editar solicitud" : "Nueva solicitud"
        );
    }

    /* ---------------- Transiciones del tablero ---------------- */

    function withBoardTransition(id, fromStatus, toStatus, commit) {
        const board = $("#view-tablero");
        const boardVisible = Boolean(board) && !board.hidden;

        if (!boardVisible || !window.Kanban?.exitCard) {
            commit();
            return;
        }

        window.Kanban.exitCard(id, fromStatus, toStatus, () => {
            commit();
            window.Kanban.playStatusChange(id, fromStatus, toStatus);
        });
    }

    function closeRequest(id) {
        const existing = window.Solicitudes.getById(id);

        if (!existing) {
            window.AppUtils.toast("La solicitud ya no existe.", "error");
            refresh();
            return;
        }

        if (existing.closed) {
            window.AppUtils.toast("La solicitud ya está finalizada.");
            return;
        }

        const modalOpen = $("#requestModal")?.open &&
            value("#requestId") === id;

        let reason = modalOpen
            ? value("#requestCloseReason")
            : existing.closeReason;

        if (!modalOpen) {
            const answer = window.prompt(
                "Motivo de cierre (Entregada, Cancelada, Rechazada u otro):",
                reason || "Entregada"
            );

            if (answer === null) return;
            reason = answer;
        }

        const fromStatus = existing.closed
            ? "cerrada"
            : existing.status;

        const saved = window.Solicitudes.close(id, {
            reason: reason || "Cierre manual"
        });

        if (!saved) {
            window.AppUtils.toast(
                "No se pudo finalizar la solicitud.",
                "error"
            );
            return;
        }

        closeModal();

        window.AppUtils.toast(
            "Solicitud finalizada. Activa «Finalizadas» para verla en el tablero."
        );

        withBoardTransition(id, fromStatus, "cerrada", refresh);
    }

    function reopenRequest(id) {
        const saved = window.Solicitudes.reopen(id);

        if (!saved) {
            window.AppUtils.toast(
                "No se pudo reabrir la solicitud.",
                "error"
            );
            return;
        }

        window.AppUtils.toast("Solicitud reabierta.");

        withBoardTransition(id, "cerrada", saved.status, refresh);
    }

    function changeRequestStatus(id, nextStatus) {
        let request = window.Solicitudes.getById(id);

        if (!request) {
            window.AppUtils.toast(
                "La solicitud ya no existe.",
                "error"
            );
            refresh();
            return;
        }

        if (nextStatus === "cerrada") {
            closeRequest(id);
            return;
        }

        if (!statuses[nextStatus]) {
            refresh();
            return;
        }

        /* Si la solicitud estaba finalizada, primero se reabre para
         * poder moverla. Así el cambio de etapa no pierde la etapa
         * anterior y la bitácora registra ambos movimientos. */
        const wasClosed = request.closed;

        if (wasClosed) {
            const reopened = window.Solicitudes.reopen(id);

            if (!reopened) {
                window.AppUtils.toast(
                    "No se pudo reabrir la solicitud.",
                    "error"
                );
                refresh();
                return;
            }

            request = reopened;
        }

        const needsWaitDetails = nextStatus === "espera" &&
            (
                request.status !== "espera" ||
                !request.waitReason ||
                !request.followUpDate
            );

        const needsApprovalDetails = nextStatus === "culiacan" &&
            (
                request.status !== "culiacan" ||
                !request.approval?.required ||
                request.approval.status === "no_requiere"
            );

        if (needsWaitDetails || needsApprovalDetails) {
            openEditModal(id, { status: nextStatus });

            window.AppUtils.toast(
                needsWaitDetails
                    ? "Indica qué se espera y la fecha de seguimiento."
                    : "Completa la aprobación de Culiacán.",
                "error"
            );

            refresh();
            return;
        }

        const fromStatus = wasClosed
            ? "cerrada"
            : request.status;

        if (!wasClosed && request.status === nextStatus) {
            refresh();
            return;
        }

        const saved = window.Solicitudes.changeStatus(id, nextStatus);

        if (!saved) {
            refresh();
            return;
        }

        window.AppUtils.toast(
            `Etapa actualizada a «${statuses[nextStatus]}».`
        );

        withBoardTransition(id, fromStatus, nextStatus, refresh);
    }

    /* ---------------- Modales ---------------- */

    function openNewModal(status = "pendiente", category = "") {
        defaultStatus = status;

        const form = $("#requestForm");
        form?.reset();

        setFormData({
            status,
            category: category || window.Tipos.getDefaultKey(),
            priority: "normal"
        });

        applyStatusFormHints();
        $("#requestModal")?.showModal();
        $("#studentName")?.focus();
    }

    function openEditModal(id, overrides = {}) {
        const request = window.Solicitudes.getById(id);

        if (!request) {
            window.AppUtils.toast(
                "No se encontró la solicitud.",
                "error"
            );
            refresh();
            return;
        }

        setFormData({ ...request, ...overrides });
        $("#requestModal")?.showModal();

        if (overrides.status === "espera") {
            $("#requestWaitReason")?.focus();
        } else if (overrides.status === "culiacan") {
            $("#requestApprovalStatus")?.focus();
        }
    }

    function closeModal() {
        const modal = $("#requestModal");

        if (modal?.open) {
            modal.close();
        }
    }

    /* ---------------- Estadísticas y filtros ---------------- */

    function renderStats() {
        const stats = window.Solicitudes.getStats();

        setText("#statTotal", stats.total);
        setText("#statPending", stats.pending);
        setText("#statProgress", stats.progress);
        setText("#statWaiting", stats.waiting);
        setText("#statCuliacan", stats.culiacan);
        setText("#statResolved", stats.ready);
        setText("#statClosed", stats.closed);
        setText("#statOverdue", stats.overdue);
        setText("#navTotal", stats.active);
    }

    function getFilters() {
        return {
            query: value("#searchInput"),
            category: value("#filterCategory"),
            priority: value("#filterPriority"),
            approval: value("#filterApproval"),
            waitReason: value("#filterWaitReason")
        };
    }

    function updateFilterBadge(menuSelector, badgeSelector, filterSelectors) {
        const count = filterSelectors.filter(selector => value(selector)).length;
        const badge = $(badgeSelector);
        const menu = $(menuSelector);

        if (badge) {
            badge.textContent = String(count);
            badge.hidden = count === 0;
        }

        menu?.classList.toggle("filter-menu--active", count > 0);
    }

    function updateFilterBadges() {
        updateFilterBadge(
            "#boardFilterMenu",
            "#boardFilterCount",
            ["#filterApproval", "#filterWaitReason"]
        );

        updateFilterBadge(
            "#solFilterMenu",
            "#solFilterCount",
            ["#solFilterApproval", "#solFilterWaitReason"]
        );
    }

    const priorityOrder = {
        urgente: 0,
        alta: 1,
        normal: 2,
        baja: 3
    };

    function sortRequests(list, mode = value("#sortOrder", "recent")) {
        const sorted = [...list];

        switch (mode) {
            case "old":
                sorted.sort((a, b) =>
                    String(a.createdAt ?? "")
                        .localeCompare(String(b.createdAt ?? ""))
                );
                break;
            case "due":
                sorted.sort((a, b) =>
                    String(a.dueDate || "9999-12-31")
                        .localeCompare(b.dueDate || "9999-12-31")
                );
                break;
            case "priority":
                sorted.sort((a, b) =>
                    (priorityOrder[a.priority] ?? 9) -
                    (priorityOrder[b.priority] ?? 9)
                );
                break;
            case "name":
                sorted.sort((a, b) =>
                    String(a.studentName).localeCompare(
                        String(b.studentName),
                        "es"
                    )
                );
                break;
            default:
                sorted.sort((a, b) =>
                    String(b.createdAt ?? "")
                        .localeCompare(String(a.createdAt ?? ""))
                );
        }

        return sorted;
    }

    /* ---------------- Vista: Solicitudes ---------------- */

    let solPage = 1;
    const SOL_PAGE_SIZE = 15;

    const statusOrder = [...Object.keys(statuses), "cerrada"];

    const solSort = { key: "createdAt", dir: "desc" };

    const SOL_SORT_PRESETS = [
        { value: "recent", key: "createdAt", dir: "desc" },
        { value: "old", key: "createdAt", dir: "asc" },
        { value: "due", key: "dueDate", dir: "asc" },
        { value: "priority", key: "priority", dir: "asc" },
        { value: "name", key: "studentName", dir: "asc" }
    ];

    function compareByField(key, a, b) {
        switch (key) {
            case "folio":
                return String(a.folio ?? "")
                    .localeCompare(String(b.folio ?? ""), "es");
            case "studentName":
                return String(a.studentName ?? "")
                    .localeCompare(String(b.studentName ?? ""), "es");
            case "category":
                return window.Tipos.nameOf(a.category)
                    .localeCompare(window.Tipos.nameOf(b.category), "es");
            case "priority":
                return (priorityOrder[a.priority] ?? 9) -
                    (priorityOrder[b.priority] ?? 9);
            case "status":
                return statusOrder.indexOf(a.closed ? "cerrada" : a.status) -
                    statusOrder.indexOf(b.closed ? "cerrada" : b.status);
            case "assignee":
                return String(a.assignee ?? "")
                    .localeCompare(String(b.assignee ?? ""), "es");
            case "dueDate":
                return String(a.dueDate || "9999-12-31")
                    .localeCompare(b.dueDate || "9999-12-31");
            case "createdAt":
            default:
                return String(a.createdAt ?? "")
                    .localeCompare(String(b.createdAt ?? ""));
        }
    }

    function applySolSort(list) {
        const factor = solSort.dir === "asc" ? 1 : -1;

        return [...list].sort((a, b) =>
            factor * compareByField(solSort.key, a, b)
        );
    }

    function syncSortControls() {
        const preset = SOL_SORT_PRESETS.find(
            item => item.key === solSort.key && item.dir === solSort.dir
        );

        const select = $("#solSortOrder");

        if (select) {
            select.value = preset ? preset.value : "custom";
        }

        document
            .querySelectorAll("#view-solicitudes th[data-sort]")
            .forEach(th => {
                const active = th.dataset.sort === solSort.key;

                th.setAttribute(
                    "aria-sort",
                    active
                        ? (solSort.dir === "asc" ? "ascending" : "descending")
                        : "none"
                );

                const icon = th.querySelector(".th-sort__icon");

                if (icon) {
                    icon.textContent = active
                        ? (solSort.dir === "asc" ? "▲" : "▼")
                        : "↕";
                }
            });
    }

    function toggleSolSort(key) {
        if (solSort.key === key) {
            solSort.dir = solSort.dir === "asc" ? "desc" : "asc";
        } else {
            solSort.key = key;
            solSort.dir = "asc";
        }

        solPage = 1;
        syncSortControls();
        renderSolicitudes();
    }

    function resetSolSort() {
        solSort.key = "createdAt";
        solSort.dir = "desc";
        syncSortControls();
    }

    function getSolRequests() {
        const statusFilter = value("#solFilterStatus");
        const showClosedValue = statusFilter === "cerrada"
            ? true
            : (showClosed ? undefined : false);

        const requests = window.Solicitudes.search({
            query: value("#solSearchInput"),
            category: value("#solFilterCategory"),
            status: statusFilter === "cerrada" ? "" : statusFilter,
            approval: value("#solFilterApproval"),
            waitReason: value("#solFilterWaitReason"),
            closed: showClosedValue
        });

        return applySolSort(requests);
    }

    function renderSolicitudes() {
        const requests = getSolRequests();
        const totalPages = Math.max(
            1,
            Math.ceil(requests.length / SOL_PAGE_SIZE)
        );

        if (solPage > totalPages) {
            solPage = totalPages;
        }

        const start = (solPage - 1) * SOL_PAGE_SIZE;
        const pageRows = requests.slice(start, start + SOL_PAGE_SIZE);

        window.Views.renderTable(pageRows, {
            body: "#solicitudesTableBody",
            empty: "#solicitudesEmpty"
        });

        const emptyBox = $("#solicitudesEmpty");
        const hasAny = window.Solicitudes.getAll().length > 0;

        if (emptyBox) {
            const message = emptyBox.querySelector("p");
            const createButton =
                emptyBox.querySelector(".js-new-request");

            if (message) {
                message.textContent = hasAny
                    ? "No hay solicitudes que coincidan con los filtros."
                    : "No hay solicitudes registradas.";
            }

            if (createButton) {
                createButton.hidden = hasAny;
            }
        }

        window.Views.renderPagination({
            container: "#solicitudesPagination",
            page: solPage,
            total: totalPages,
            onChange: page => {
                solPage = page;
                renderSolicitudes();
            }
        });

        const counter = $("#solResultsCount");

        if (counter) {
            counter.hidden = requests.length === 0;
            counter.textContent =
                `Mostrando ${pageRows.length} de ${requests.length} solicitud(es)`;
        }

        updateFilterBadges();
    }

    function refresh() {
        const requests = sortRequests(
            window.Solicitudes.search(getFilters())
        );

        const boardRequests = showClosedBoard
            ? requests
            : requests.filter(request => !request.closed);

        renderSafely("tablero", () => {
            window.Kanban.render(boardRequests);

            setHidden("#columnClosedCard", !showClosedBoard);
            $("#kanbanBoard")?.classList.toggle(
                "kanban-board--six",
                showClosedBoard
            );
        });

        renderSafely("solicitudes", renderSolicitudes);
        renderSafely("catálogo de tipos", () =>
            window.Tipos.renderTable()
        );
        renderSafely("resumen de trámites", () =>
            window.Views.renderCatalog()
        );
        renderSafely("atención de hoy", () =>
            window.Views.renderAttention()
        );
        renderSafely("reportes", () =>
            window.Views.renderReports()
        );
        renderSafely("estadísticas", renderStats);
        updateFilterBadges();
    }

    function clearFilters() {
        setValue("#searchInput", "");
        setValue("#filterCategory", "");
        setValue("#filterPriority", "");
        setValue("#filterApproval", "");
        setValue("#filterWaitReason", "");

        refresh();
    }

    function handleSubmit(event) {
        event.preventDefault();

        const id = value("#requestId");
        const data = getFormData();

        const previous = id ? window.Solicitudes.getById(id) : null;

        const saved = id
            ? window.Solicitudes.update(id, data)
            : window.Solicitudes.create(data);

        if (!saved) return;

        closeModal();

        window.AppUtils.toast(
            id
                ? "Solicitud actualizada correctamente."
                : "Solicitud creada correctamente."
        );

        if (previous) {
            const before = previous.closed
                ? "cerrada"
                : previous.status;
            const after = saved.closed ? "cerrada" : saved.status;

            if (before !== after) {
                withBoardTransition(id, before, after, refresh);
                return;
            }
        }

        refresh();
    }

    function handleDelete() {
        const id = value("#requestId");

        if (!id) return;

        const confirmed = window.confirm(
            "¿Estás seguro de que deseas eliminar esta solicitud? Esta acción no se puede deshacer."
        );

        if (!confirmed) return;

        const deleted = window.Solicitudes.remove(id);

        if (!deleted) {
            window.AppUtils.toast(
                "No se pudo eliminar la solicitud.",
                "error"
            );
            return;
        }

        closeModal();

        window.AppUtils.toast(
            "Solicitud eliminada correctamente."
        );

        refresh();
    }

    function toggleSidebar() {
        const app = $(".app");

        app?.classList.toggle("sidebar-collapsed");

        const collapsed = app?.classList.contains("sidebar-collapsed");

        setAttr("#menuToggle", "aria-expanded", String(!collapsed));
    }

    function initDate() {
        setText(
            "#currentDate",
            window.AppUtils.formatCurrentDate()
        );
    }

    const viewMeta = {
        dashboard: "Inicio",
        tablero: "Tablero Kanban",
        solicitudes: "Solicitudes",
        resumen: "Resumen",
        categorias: "Tipos de trámite",
        reportes: "Reportes"
    };

    function currentView() {
        const name = window.location.hash.replace(/^#\/?/, "");
        return viewMeta[name] ? name : "dashboard";
    }

    function showView(name) {
        document.querySelectorAll(".view").forEach(view => {
            view.hidden = view.id !== `view-${name}`;
        });

        document.querySelectorAll(".sidebar__nav .nav-item").forEach(item => {
            item.classList.toggle(
                "nav-item--active",
                item.dataset.view === name
            );
        });

        setText("#breadcrumbSection", viewMeta[name]);

        if (window.innerWidth <= 760) {
            $(".app")?.classList.add("sidebar-collapsed");
            setAttr("#menuToggle", "aria-expanded", "false");
        }

        window.scrollTo({ top: 0, behavior: "smooth" });
    }

    function navigate(view) {
        const target = viewMeta[view] ? view : "dashboard";

        if (currentView() === target) {
            showView(target);
            return;
        }

        window.location.hash = `#/${target}`;
    }

    function filterByCategory(category) {
        setValue("#solFilterCategory", category);
        solPage = 1;

        navigate("solicitudes");
        renderSolicitudes();
    }

    let showClosed = false;
    let showClosedBoard = false;

    function initNavigation() {
        window.addEventListener("hashchange", () => {
            showView(currentView());
        });

        showView(currentView());
    }

    function initEvents() {
        on("#requestForm", "submit", handleSubmit);

        document.querySelectorAll(".js-new-request").forEach(button => {
            button.addEventListener("click", () => {
                openNewModal();
            });
        });

        on("#closeModalBtn", "click", closeModal);
        on("#cancelModalBtn", "click", closeModal);
        on("#requestCategory", "change", () => {
            refreshTypeSections(null, { forceTypeApproval: true });
            applyStatusFormHints();
        });
        on("#requestStatus", "change", applyStatusFormHints);
        on("#requestApprovalRequired", "change", toggleApprovalFields);

        on("#requestApprovalStatus", "change", () => {
            const status = value("#requestApprovalStatus");

            if (status === "enviada" && !value("#requestApprovalSentAt")) {
                setValue("#requestApprovalSentAt", todayString());
            }

            if (
                (status === "aprobada" || status === "rechazada") &&
                !value("#requestApprovalRespondedAt")
            ) {
                setValue("#requestApprovalRespondedAt", todayString());
            }
        });

        on("#requestDeliveryStatus", "change", () => {
            if (value("#requestDeliveryStatus") === "entregada") {
                if (!value("#requestDeliveredAt")) {
                    setValue("#requestDeliveredAt", todayString());
                }

                if (!value("#requestDeliveredBy")) {
                    setValue("#requestDeliveredBy", getCurrentUser());
                }

                if (!value("#requestCloseReason")) {
                    setValue("#requestCloseReason", "Entregada");
                }
            }
        });

        on("#closeRequestBtn", "click", () => {
            const id = value("#requestId");

            if (!id) return;

            const request = window.Solicitudes.getById(id);

            if (!request) return;

            if (request.closed) {
                closeModal();
                reopenRequest(id);
            } else {
                closeRequest(id);
            }
        });

        on("#deleteRequestBtn", "click", handleDelete);
        on("#menuToggle", "click", toggleSidebar);

        on("#searchInput", "input", debounce(refresh));
        on("#filterCategory", "change", refresh);
        on("#filterPriority", "change", refresh);
        on("#filterApproval", "change", refresh);
        on("#filterWaitReason", "change", refresh);
        on("#clearFiltersBtn", "click", clearFilters);
        on("#sortOrder", "change", refresh);

        document.querySelectorAll(".filter-menu").forEach(menu => {
            menu.addEventListener("toggle", () => {
                if (!menu.open) return;

                document.querySelectorAll(".filter-menu[open]").forEach(other => {
                    if (other !== menu) other.open = false;
                });
            });
        });

        document.addEventListener("click", event => {
            document.querySelectorAll(".filter-menu[open]").forEach(menu => {
                if (!menu.contains(event.target)) {
                    menu.open = false;
                }
            });
        });

        document.addEventListener("keydown", event => {
            if (event.key !== "Escape") return;

            document.querySelectorAll(".filter-menu[open]").forEach(menu => {
                menu.open = false;
            });
        });

        document
            .querySelectorAll("#view-solicitudes th[data-sort]")
            .forEach(th => {
                const button = th.querySelector(".th-sort") || th;

                button.addEventListener("click", () => {
                    toggleSolSort(th.dataset.sort);
                });
            });

        on("#solSearchInput", "input", debounce(() => {
            solPage = 1;
            renderSolicitudes();
        }));

        on("#solFilterStatus", "change", () => {
            solPage = 1;
            renderSolicitudes();
        });

        on("#solFilterCategory", "change", () => {
            solPage = 1;
            renderSolicitudes();
        });

        on("#solFilterApproval", "change", () => {
            solPage = 1;
            renderSolicitudes();
        });

        on("#solFilterWaitReason", "change", () => {
            solPage = 1;
            renderSolicitudes();
        });

        on("#solSortOrder", "change", () => {
            const preset = SOL_SORT_PRESETS.find(
                item => item.value === value("#solSortOrder", "recent")
            );

            if (preset) {
                solSort.key = preset.key;
                solSort.dir = preset.dir;
            }

            solPage = 1;
            syncSortControls();
            renderSolicitudes();
        });

        on("#clearSolFiltersBtn", "click", () => {
            setValue("#solSearchInput", "");
            setValue("#solFilterStatus", "");
            setValue("#solFilterCategory", "");
            setValue("#solFilterApproval", "");
            setValue("#solFilterWaitReason", "");
            solPage = 1;
            resetSolSort();
            renderSolicitudes();
        });

        on("#toggleClosedTable", "click", () => {
            showClosed = !showClosed;
            solPage = 1;

            setAttr("#toggleClosedTable", "aria-pressed", String(showClosed));

            refresh();
        });

        on("#toggleClosedBoard", "click", () => {
            showClosedBoard = !showClosedBoard;

            setAttr("#toggleClosedBoard", "aria-pressed", String(showClosedBoard));

            refresh();
        });

        document.querySelectorAll("[data-new-status]").forEach(button => {
            button.addEventListener("click", () => {
                openNewModal(button.dataset.newStatus);
            });
        });

        on("#requestModal", "click", event => {
            if (event.target === $("#requestModal")) {
                closeModal();
            }
        });

        on("#backupBtn", "click", () => {
            window.Backup?.exportData();
        });

        on("#restoreBtn", "click", () => {
            $("#restoreInput")?.click();
        });

        on("#restoreInput", "change", event => {
            const file = event.target.files?.[0];

            if (file) {
                window.Backup?.importData(file);
                event.target.value = "";
            }
        });

        initNavigation();
        window.Kanban?.initDragAndDrop();
    }

    /* ---------------- Validación de archivos ---------------- */

    function validateViews() {
        const missing = Object.keys(viewMeta).filter(
            name => !document.getElementById(`view-${name}`)
        );

        if (!missing.length) return;

        const banner = document.createElement("div");
        banner.className = "app-warning";

        banner.innerHTML = `
            <strong>Index.html desactualizado.</strong>
            <span>
                El navegador abrió una versión antigua de la interfaz
                (faltan las vistas: ${escapeHTMLText(missing.join(", "))}).
                Recarga con <b>Ctrl + F5</b> y revisa que la barra de
                direcciones apunte a la carpeta más reciente del proyecto
                (<code>...\\ssocial app\\index.html</code>).
            </span>
        `;

        $(".main")?.prepend(banner);

        console.error(
            "[Control Escolar] index.html desactualizado. Faltan las vistas:",
            missing
        );
    }

    function escapeHTMLText(value) {
        return window.AppUtils.escapeHTML(value);
    }

    function init() {
        console.info(
            `[Control Escolar] app.js cargado (build ${APP_BUILD}).`
        );

        setText(
            "#appVersion",
            `Interfaz v${APP_BUILD} · JS operativo`
        );

        validateViews();
        initDate();
        initEvents();
        syncSortControls();
        refresh();
    }

    return {
        init,
        refresh,
        navigate,
        filterByCategory,
        openNewModal,
        openEditModal,
        closeRequest,
        reopenRequest,
        changeRequestStatus
    };
})();

document.addEventListener("DOMContentLoaded", () => {
    window.App.init();
});
