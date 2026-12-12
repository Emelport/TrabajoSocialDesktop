"use strict";

window.Views = (() => {
    const {
        $,
        priorities,
        statuses,
        waitReasons,
        approvalStatuses,
        escapeHTML,
        formatDate,
        isOverdue,
        documentsProgress,
        waitReasonLabel,
        approvalLabel
    } = window.AppUtils;

    const statusKeys = [...Object.keys(statuses), "cerrada"];

    function statusLabel(key) {
        return key === "cerrada" ? "Finalizada" : (statuses[key] || key);
    }

    /* ---------------- Listado en tabla ---------------- */

    function startStatusEdit(cell, request, closed) {
        if (cell.querySelector("select")) return;

        const original = cell.innerHTML;

        const select = document.createElement("select");
        select.className = "status-select";
        select.setAttribute("aria-label", "Cambiar estado de la solicitud");

        const options = Object.entries(statuses)
            .map(([key, label]) => ({ value: key, label }));

        options.push({ value: "cerrada", label: "Finalizada" });

        options.forEach(option => {
            const element = document.createElement("option");
            element.value = option.value;
            element.textContent = option.label;
            select.appendChild(element);
        });

        select.value = closed ? "cerrada" : request.status;
        select.dataset.status = select.value;

        cell.replaceChildren(select);
        select.focus();

        let applied = false;

        select.addEventListener("change", () => {
            applied = true;
            select.dataset.status = select.value;
            window.App.changeRequestStatus(request.id, select.value);
        });

        select.addEventListener("blur", () => {
            if (!applied) cell.innerHTML = original;
        });

        select.addEventListener("keydown", event => {
            if (event.key === "Escape") {
                applied = false;
                cell.innerHTML = original;
            }
        });
    }

    function docsCell(request) {
        const progress = documentsProgress(request.documents);

        if (progress.total === 0) {
            return `<span class="data-table__muted">—</span>`;
        }

        const names = (request.documents || [])
            .map(doc => `${doc.received ? "✓" : "○"} ${doc.name}`)
            .join("\n");

        return `
            <span class="docs-summary ${progress.complete ? "docs-summary--complete" : "docs-summary--pending"}"
                title="${escapeHTML(names)}">
                ${progress.received}/${progress.total}
            </span>
        `;
    }

    function approvalCell(request) {
        if (!request.approval?.required) {
            return `<span class="data-table__muted">—</span>`;
        }

        return `
            <span class="approval-chip approval-chip--${escapeHTML(request.approval.status)}">
                ${escapeHTML(approvalLabel(request.approval.status))}
            </span>
        `;
    }

    function followUpCell(request) {
        if (!request.followUpDate && !request.waitReason) {
            return `<span class="data-table__muted">—</span>`;
        }

        const reason = request.waitReason
            ? `<span class="data-table__sub">${escapeHTML(waitReasonLabel(request.waitReason))}</span>`
            : "";

        return `
            <div class="data-table__clip">
                <span>${escapeHTML(formatDate(request.followUpDate))}</span>
                ${reason}
            </div>
        `;
    }

    function renderTable(requests, options = {}) {
        const body = $(options.body || "#solicitudesTableBody");
        const empty = $(options.empty || "#solicitudesEmpty");

        if (!body) return;

        body.replaceChildren();

        if (empty) {
            empty.hidden = requests.length > 0;
        }

        requests.forEach(request => {
            const row = document.createElement("tr");
            const overdue = isOverdue(request.dueDate, request.closed);
            const closed = Boolean(request.closed);

            const stateChip = closed
                ? `<span class="status-chip status-chip--cerrada">Finalizada</span>`
                : `<span class="status-chip status-chip--${escapeHTML(request.status)}">
                        ${escapeHTML(statusLabel(request.status))}
                   </span>`;
            const toggleButton = closed
                ? `<button type="button" class="button button--secondary button--sm"
                        data-reopen-id="${escapeHTML(request.id)}">
                        Reabrir
                   </button>`
                : `<button type="button" class="button button--secondary button--sm"
                        data-close-id="${escapeHTML(request.id)}">
                        Finalizar
                   </button>`;

            row.innerHTML = `
                <td>
                    <span class="request-card__folio">
                        ${escapeHTML(request.folio)}
                    </span>
                </td>
                <td>
                    <div class="data-table__clip"
                        title="${escapeHTML(request.studentName)} · ${escapeHTML(request.studentEnrollment || "Sin matrícula")}">
                        <strong>${escapeHTML(request.studentName)}</strong>
                        <span class="data-table__sub">
                            ${escapeHTML(request.studentEnrollment || "Sin matrícula")}
                        </span>
                    </div>
                </td>
                <td>
                    <div class="data-table__clip"
                        title="${escapeHTML(window.Tipos.nameOf(request.category))}">
                        ${escapeHTML(window.Tipos.nameOf(request.category))}
                    </div>
                </td>
                <td>${docsCell(request)}</td>
                <td>
                    <span class="priority-badge priority-badge--${escapeHTML(request.priority)}">
                        ${escapeHTML(priorities[request.priority] || "Normal")}
                    </span>
                </td>
                <td class="data-table__status"
                    data-status-for="${escapeHTML(request.id)}"
                    tabindex="0"
                    role="button"
                    title="Clic o Enter para cambiar el estado">
                    ${stateChip}
                </td>
                <td>${approvalCell(request)}</td>
                <td>
                    <div class="data-table__clip"
                        title="${escapeHTML(request.assignee || "Sin responsable")}">
                        ${escapeHTML(request.assignee || "Sin responsable")}
                    </div>
                </td>
                <td>${followUpCell(request)}</td>
                <td class="${overdue && !closed ? "data-table__overdue" : ""}">
                    ${escapeHTML(formatDate(request.dueDate))}
                </td>
                <td>
                    <div class="data-table__actions">
                        <button type="button" class="button button--secondary button--sm"
                            data-edit-id="${escapeHTML(request.id)}">
                            Editar
                        </button>
                        ${toggleButton}
                    </div>
                </td>
            `;

            row.querySelector("[data-edit-id]").addEventListener("click", () => {
                window.App.openEditModal(request.id);
            });

            const closeBtn = row.querySelector("[data-close-id]");
            const reopenBtn = row.querySelector("[data-reopen-id]");
            const statusCell = row.querySelector("[data-status-for]");

            if (statusCell) {
                statusCell.addEventListener("click", () => {
                    startStatusEdit(statusCell, request, closed);
                });

                statusCell.addEventListener("keydown", event => {
                    if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        startStatusEdit(statusCell, request, closed);
                    }
                });
            }

            if (closeBtn) {
                closeBtn.addEventListener("click", () => {
                    window.App.closeRequest(request.id);
                });
            }

            if (reopenBtn) {
                reopenBtn.addEventListener("click", () => {
                    window.App.reopenRequest(request.id);
                });
            }

            body.appendChild(row);
        });
    }

    /* ---------------- Catálogo de trámites ---------------- */

    function renderCatalog() {
        const grid = $("#catalogGrid");

        if (!grid) return;

        const requests = window.Solicitudes.getAll();
        const total = requests.length;

        grid.replaceChildren();

        window.Tipos.getAll().forEach(({ key, name: label }) => {
            const items = requests.filter(
                request => request.category === key
            );
            const count = items.length;
            const percent = total
                ? Math.round((count / total) * 100)
                : 0;

            const byStatus = statusKeys.map(status => ({
                status,
                count: status === "cerrada"
                    ? items.filter(item => item.closed).length
                    : items.filter(item =>
                        !item.closed && item.status === status
                    ).length
            }));

            const segments = count
                ? byStatus
                    .filter(entry => entry.count > 0)
                    .map(entry => `
                        <span class="catalog-card__segment catalog-card__segment--${entry.status}"
                            style="width: ${(entry.count / count) * 100}%"></span>
                    `).join("")
                : "";

            const legend = byStatus
                .filter(entry => entry.count > 0)
                .map(entry => `
                    <span>
                        <i class="catalog-card__dot catalog-card__dot--${entry.status}"></i>
                        ${escapeHTML(statusLabel(entry.status))}: ${entry.count}
                    </span>
                `).join("");

            const card = document.createElement("article");
            card.className = "catalog-card";

            card.innerHTML = `
                <div class="catalog-card__head">
                    <span class="catalog-card__icon">◫</span>
                    <span class="catalog-card__percent">${percent}% del total</span>
                </div>

                <h3>${escapeHTML(label)}</h3>

                <div class="catalog-card__count">
                    <strong>${count}</strong>
                    <span>solicitudes registradas</span>
                </div>

                <div class="catalog-card__bar" aria-hidden="true">${segments}</div>

                <div class="catalog-card__legend">
                    ${legend || "<span>Sin solicitudes registradas</span>"}
                </div>

                <div class="catalog-card__actions">
                    <button type="button" class="button button--secondary button--sm"
                        data-category-view="${escapeHTML(key)}">
                        Ver solicitudes
                    </button>
                    <button type="button" class="button button--primary button--sm"
                        data-category-new="${escapeHTML(key)}">
                        + Nueva
                    </button>
                </div>
            `;

            card.querySelector("[data-category-view]").addEventListener("click", () => {
                window.App.filterByCategory(key);
            });

            card.querySelector("[data-category-new]").addEventListener("click", () => {
                window.App.openNewModal("pendiente", key);
            });

            grid.appendChild(card);
        });
    }

    /* ---------------- Atención de hoy ---------------- */

    function renderAttention() {
        const grid = $("#attentionGrid");

        if (!grid) return;

        const attention = window.Solicitudes.getAttention();
        const groups = [
            {
                key: "followUps",
                title: "Seguimientos de hoy",
                description: "Casos que ya toca revisar o recontactar.",
                icon: "⏰",
                items: attention.followUps,
                meta: item => item.followUpDate
                    ? `Seguimiento: ${formatDate(item.followUpDate)}`
                    : waitReasonLabel(item.waitReason)
            },
            {
                key: "overdue",
                title: "Vencidas",
                description: "Fuera de la fecha límite comprometida.",
                icon: "⚠",
                items: attention.overdue,
                meta: item => item.dueDate
                    ? `Venció: ${formatDate(item.dueDate)}`
                    : ""
            },
            {
                key: "culiacan",
                title: "En Culiacán",
                description: "Solicitudes esperando aprobación externa.",
                icon: "➜",
                items: attention.culiacan,
                meta: item => item.approval?.sentAt
                    ? `Enviada: ${formatDate(item.approval.sentAt)}`
                    : approvalLabel(item.approval?.status)
            },
            {
                key: "ready",
                title: "Listas para entregar",
                description: "Trámites concluidos esperando al alumno.",
                icon: "✓",
                items: attention.ready,
                meta: item => item.delivery?.readyAt
                    ? `Lista desde: ${formatDate(String(item.delivery.readyAt).slice(0, 10))}`
                    : ""
            },
            {
                key: "unassigned",
                title: "Sin responsable",
                description: "Casos que todavía no tienen a quién asignarse.",
                icon: "👤",
                items: attention.unassigned,
                meta: item => statusLabel(item.status)
            }
        ];

        grid.replaceChildren();

        groups.forEach(group => {
            const card = document.createElement("article");
            card.className = "attention-card";

            const items = group.items.slice(0, 2).map(item => `
                <button type="button" class="attention-item"
                    data-attention-id="${escapeHTML(item.id)}">
                    <span class="attention-item__title">
                        ${escapeHTML(item.studentName)}
                    </span>
                    <span class="attention-item__meta">
                        ${escapeHTML(item.folio)} · ${escapeHTML(group.meta(item))}
                    </span>
                </button>
            `).join("");

            card.innerHTML = `
                <div class="attention-card__head">
                    <span class="attention-card__icon">${group.icon}</span>
                    <span class="attention-card__count">${group.items.length}</span>
                </div>
                <h3>${escapeHTML(group.title)}</h3>
                <p>${escapeHTML(group.description)}</p>
                <div class="attention-card__list">
                    ${items || `<span class="attention-card__empty">Sin pendientes.</span>`}
                </div>
                ${group.items.length > 5
                    ? `<span class="attention-card__more">y ${group.items.length - 2} más</span>`
                    : ""}
            `;

            card.querySelectorAll("[data-attention-id]").forEach(button => {
                button.addEventListener("click", () => {
                    window.App.openEditModal(button.dataset.attentionId);
                });
            });

            grid.appendChild(card);
        });
    }

    /* ---------------- Reportes ---------------- */

    function renderReports() {
        const grid = $("#reportGrid");
        const kpis = $("#reportStats");

        if (!grid) return;

        const requests = window.Solicitudes.getAll();
        const total = requests.length;
        const stats = window.Solicitudes.getStats(requests);
        const active = stats.active;
        const denominator = total || 1;

        const closeTimes = requests
            .filter(request => request.closed && request.closedAt && request.createdAt)
            .map(request =>
                (new Date(request.closedAt) - new Date(request.createdAt)) / 86400000
            )
            .filter(days => Number.isFinite(days) && days >= 0);

        const averageDays = closeTimes.length
            ? Math.round(
                closeTimes.reduce((sum, days) => sum + days, 0) / closeTimes.length
            )
            : null;

        if (kpis) {
            kpis.replaceChildren();

            [
                {
                    label: "Total de solicitudes",
                    icon: "▤",
                    value: String(stats.total),
                    description: "Expedientes registrados"
                },
                {
                    label: "Activas",
                    icon: "◷",
                    value: String(active),
                    description: "Sin finalizar"
                },
                {
                    label: "En espera",
                    icon: "⏸",
                    value: String(stats.waiting),
                    description: "Documentos, encargado u otra área"
                },
                {
                    label: "En Culiacán",
                    icon: "➜",
                    value: String(stats.culiacan),
                    description: "Aprobación externa"
                },
                {
                    label: "Listas para entregar",
                    icon: "✓",
                    value: String(stats.ready),
                    description: "Trámite concluido, falta entrega"
                },
                {
                    label: "Finalizadas",
                    icon: "🗄",
                    value: String(stats.closed),
                    description: "Cerradas o entregadas"
                },
                {
                    label: "Vencidas",
                    icon: "⚠",
                    value: String(stats.overdue),
                    description: "Fuera de su fecha límite"
                },
                {
                    label: "Cierre promedio",
                    icon: "⏱",
                    value: averageDays === null ? "—" : `${averageDays} d`,
                    description: "Días de creación a cierre"
                }
            ].forEach(item => kpis.appendChild(buildStatCard(item)));
        }

        const byStatus = statusKeys.map(key => ({
            key,
            label: statusLabel(key),
            count: key === "cerrada"
                ? requests.filter(item => item.closed).length
                : requests.filter(item =>
                    !item.closed && item.status === key
                ).length
        }));

        const byPriority = Object.keys(priorities).map(key => ({
            key,
            label: priorities[key],
            count: requests.filter(item => item.priority === key).length
        }));

        const byCategory = window.Tipos.getAll().map(tipo => ({
            key: tipo.key,
            label: tipo.name,
            count: requests.filter(item => item.category === tipo.key).length
        }));

        const byAssignee = Object.entries(
            requests.reduce((acc, request) => {
                const label = request.assignee?.trim() || "Sin responsable";
                acc[label] = (acc[label] || 0) + 1;
                return acc;
            }, {})
        )
            .map(([label, count]) => ({ key: label, label, count }))
            .sort((a, b) => b.count - a.count);

        const approvalRequests = requests.filter(item =>
            Boolean(item.approval?.required)
        );

        const byApproval = Object.keys(approvalStatuses)
            .filter(key => key !== "no_requiere")
            .map(key => ({
                key,
                label: approvalStatuses[key],
                count: approvalRequests.filter(item =>
                    item.approval?.status === key
                ).length
            }));

        const waitingRequests = requests.filter(item =>
            !item.closed &&
            (item.status === "espera" || item.status === "culiacan")
        );

        const byWaitReason = Object.keys(waitReasons).map(key => ({
            key,
            label: waitReasons[key],
            count: waitingRequests.filter(item =>
                item.waitReason === key
            ).length
        }));

        grid.replaceChildren();

        grid.appendChild(
            buildBarChart("Solicitudes por etapa", byStatus, denominator, "status")
        );
        grid.appendChild(
            buildBarChart("Solicitudes por prioridad", byPriority, denominator, "priority")
        );
        grid.appendChild(
            buildBarChart("Solicitudes por trámite", byCategory, denominator, "category")
        );
        grid.appendChild(
            buildBarChart("Solicitudes por responsable", byAssignee, denominator, null)
        );
        grid.appendChild(
            buildBarChart(
                "Solicitudes por aprobación",
                byApproval,
                approvalRequests.length || 1,
                "approval"
            )
        );
        grid.appendChild(
            buildBarChart(
                "Motivos de espera",
                byWaitReason,
                waitingRequests.length || 1,
                "wait"
            )
        );
    }

    function buildStatCard({ label, icon, value, description }) {
        const card = document.createElement("article");
        card.className = "stat-card";

        card.innerHTML = `
            <div class="stat-card__top">
                <span>${escapeHTML(label)}</span>
                <span>${escapeHTML(icon)}</span>
            </div>
            <strong>${escapeHTML(value)}</strong>
            <span class="stat-card__description">${escapeHTML(description)}</span>
        `;

        return card;
    }

    function buildBarChart(title, items, total, type) {
        const card = document.createElement("article");
        card.className = "report-card";

        const rows = items.map(item => {
            const percent = Math.round((item.count / total) * 100);

            const fillClass = type
                ? `bar__fill bar__fill--${type}-${escapeHTML(item.key)}`
                : "bar__fill";

            return `
                <div class="bar-row">
                    <div class="bar-row__label">
                        <span>${escapeHTML(item.label)}</span>
                        <strong>${item.count} · ${percent}%</strong>
                    </div>
                    <div class="bar">
                        <div class="${fillClass}"
                            style="width: ${percent}%"></div>
                    </div>
                </div>
            `;
        }).join("");

        card.innerHTML = `
            <h3>${escapeHTML(title)}</h3>
            ${rows || `<p class="report-card__empty">Aún no hay datos para mostrar.</p>`}
        `;

        return card;
    }

    /* ---------------- Paginación ---------------- */

    function renderPagination({ container, page, total, onChange }) {
        const element = $(container);

        if (!element) return;

        element.replaceChildren();
        element.hidden = total <= 1;

        if (total <= 1) return;

        const previous = document.createElement("button");
        previous.type = "button";
        previous.className = "table-pagination__btn";
        previous.textContent = "← Anterior";
        previous.disabled = page <= 1;
        previous.addEventListener("click", () => onChange(page - 1));

        const info = document.createElement("span");
        info.className = "table-pagination__info";
        info.textContent = `Página ${page} de ${total}`;

        const next = document.createElement("button");
        next.type = "button";
        next.className = "table-pagination__btn";
        next.textContent = "Siguiente →";
        next.disabled = page >= total;
        next.addEventListener("click", () => onChange(page + 1));

        element.append(previous, info, next);
    }

    return {
        renderTable,
        renderPagination,
        renderCatalog,
        renderAttention,
        renderReports
    };
})();
