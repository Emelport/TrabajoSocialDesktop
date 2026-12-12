"use strict";

window.Solicitudes = (() => {
    const {
        priorities,
        statuses,
        waitReasons,
        approvalStatuses,
        deliveryStatuses,
        normalizeText,
        isOverdue,
        todayString,
        addDays,
        documentsProgress,
        waitReasonLabel,
        approvalLabel,
        deliveryLabel,
        getCurrentUser
    } = window.AppUtils;

    function historyEntry(action, note = "", from = "", to = "") {
        return {
            at: new Date().toISOString(),
            by: getCurrentUser(),
            action,
            from: String(from ?? ""),
            to: String(to ?? ""),
            note: String(note ?? "")
        };
    }

    function normalizeDocuments(list) {
        return window.AppStorage.normalizeDocuments(list);
    }

    function normalizeApproval(value) {
        return window.AppStorage.normalizeApproval(value);
    }

    function normalizeDelivery(value) {
        return window.AppStorage.normalizeDelivery(value);
    }

    function normalizeFormData(data, previous = null) {
        const now = new Date().toISOString();
        const deliveryData = {
            ...(previous?.delivery || {}),
            ...(data.delivery || {})
        };

        if (!data.delivery?.readyAt) {
            deliveryData.readyAt = previous?.delivery?.readyAt || "";
        }

        return {
            studentName: String(data.studentName ?? ""),
            studentEnrollment: String(data.studentEnrollment ?? ""),
            semester: String(data.semester ?? ""),
            group: String(data.group ?? ""),
            contactPhone: String(data.contactPhone ?? ""),
            contactEmail: String(data.contactEmail ?? ""),
            category: String(data.category ?? ""),
            description: String(data.description ?? ""),
            assignee: String(data.assignee ?? ""),
            backupAssignee: String(data.backupAssignee ?? ""),
            priority: String(data.priority ?? "normal"),
            dueDate: String(data.dueDate ?? ""),
            status: String(data.status ?? "pendiente"),
            waitReason: String(data.waitReason ?? ""),
            waitingSince: String(
                data.waitingSince ??
                previous?.waitingSince ??
                ""
            ),
            followUpDate: String(data.followUpDate ?? ""),
            currentArea: String(data.currentArea ?? "facultad"),
            receivedBy: String(data.receivedBy ?? ""),
            receivedAt: String(
                data.receivedAt ??
                previous?.receivedAt ??
                now
            ),
            channel: String(data.channel ?? "ventanilla"),
            notes: String(data.notes ?? ""),
            documents: normalizeDocuments(data.documents),
            approval: normalizeApproval(data.approval),
            delivery: normalizeDelivery(deliveryData),
            closeReason: String(data.closeReason ?? ""),
            newComment: String(data.newComment ?? "").trim()
        };
    }

    function applyWorkflowDefaults(data, previous = null) {
        const today = todayString();
        const now = new Date().toISOString();

        if (data.status === "espera") {
            if (!data.waitReason || !waitReasons[data.waitReason]) {
                data.waitReason = "otro";
            }

            if (!data.waitingSince) {
                data.waitingSince = now;
            }

            if (!data.followUpDate) {
                data.followUpDate = addDays(today, 1);
            }

            if (!data.currentArea || data.currentArea === "facultad") {
                data.currentArea = data.waitReason === "pago"
                    ? "tesoreria"
                    : data.waitReason === "culiacan"
                        ? "culiacan"
                        : data.waitReason === "otra_area"
                            ? "otra"
                            : "facultad";
            }
        }

        if (data.status === "culiacan") {
            data.waitReason = "culiacan";
            data.waitingSince = data.waitingSince || now;
            data.currentArea = "culiacan";
            data.followUpDate = data.followUpDate || addDays(today, 3);
            data.approval.required = true;

            if (
                !data.approval.status ||
                data.approval.status === "no_requiere" ||
                data.approval.status === "pendiente"
            ) {
                data.approval.status = "enviada";
            }

            if (!data.approval.sentAt) {
                data.approval.sentAt = today;
            }
        }

        if (data.status === "resuelto") {
            data.delivery.status = data.delivery.status === "pendiente"
                ? "lista"
                : data.delivery.status;

            if (!data.delivery.readyAt) {
                data.delivery.readyAt = now;
            }

            data.currentArea = "facultad";
            data.waitReason = "";
            data.waitingSince = "";
        }

        if (data.status === "pendiente" || data.status === "proceso") {
            data.waitReason = "";
            data.waitingSince = "";
            data.currentArea = "facultad";
        }

        if (data.approval.required) {
            if (!data.approval.status || data.approval.status === "no_requiere") {
                data.approval.status = "pendiente";
            }

            if (data.approval.status === "enviada" && !data.approval.sentAt) {
                data.approval.sentAt = today;
            }

            if (
                (data.approval.status === "aprobada" ||
                    data.approval.status === "rechazada") &&
                !data.approval.respondedAt
            ) {
                data.approval.respondedAt = today;
            }
        } else {
            data.approval.status = "no_requiere";
            data.approval.sentAt = "";
            data.approval.respondedAt = "";
        }

        if (data.delivery.status === "entregada") {
            if (!data.delivery.deliveredAt) {
                data.delivery.deliveredAt = today;
            }

            if (!data.delivery.deliveredBy) {
                data.delivery.deliveredBy = getCurrentUser();
            }
        }

        if (data.delivery.status === "lista" && !data.delivery.readyAt) {
            data.delivery.readyAt = now;
        }

        return data;
    }

    function validate(data) {
        if (!data.studentName.trim()) {
            return "Escribe el nombre del alumno.";
        }

        if (!data.category || !window.Tipos.has(data.category)) {
            return "Selecciona un tipo de trámite válido.";
        }

        if (!data.description.trim()) {
            return "Escribe la descripción de la solicitud.";
        }

        if (!priorities[data.priority]) {
            return "Selecciona una prioridad válida.";
        }

        if (!statuses[data.status]) {
            return "Selecciona una etapa válida.";
        }

        if (
            data.dueDate &&
            !/^\d{4}-\d{2}-\d{2}$/.test(data.dueDate)
        ) {
            return "La fecha límite no es válida.";
        }

        if (
            data.followUpDate &&
            !/^\d{4}-\d{2}-\d{2}$/.test(data.followUpDate)
        ) {
            return "La fecha de próximo seguimiento no es válida.";
        }

        if (
            data.status === "espera" &&
            !waitReasons[data.waitReason]
        ) {
            return "Indica qué se está esperando antes de guardar.";
        }

        if (
            (data.status === "espera" || data.status === "culiacan") &&
            !data.followUpDate
        ) {
            return "Indica la fecha de próximo seguimiento.";
        }

        if (
            data.approval.required &&
            !approvalStatuses[data.approval.status]
        ) {
            return "Selecciona un estado de aprobación válido.";
        }

        if (!deliveryStatuses[data.delivery.status]) {
            return "Selecciona un estado de entrega válido.";
        }

        if (
            data.delivery.status === "entregada" &&
            !data.delivery.deliveredTo.trim()
        ) {
            return "Escribe quién recibió el documento.";
        }

        return "";
    }

    function getAll() {
        return window.AppStorage.getAll();
    }

    function getById(id) {
        return window.AppStorage.findById(id);
    }

    function create(data) {
        const normalized = applyWorkflowDefaults(
            normalizeFormData(data)
        );
        const error = validate(normalized);

        if (error) {
            window.AppUtils.toast(error, "error");
            return null;
        }

        return window.AppStorage.create(normalized);
    }

    function update(id, data) {
        const existing = getById(id);

        if (!existing) {
            window.AppUtils.toast(
                "La solicitud ya no existe.",
                "error"
            );
            return null;
        }

        const normalized = applyWorkflowDefaults(
            normalizeFormData(data, existing),
            existing
        );
        const error = validate(normalized);

        if (error) {
            window.AppUtils.toast(error, "error");
            return null;
        }

        const history = [...(existing.history || [])];
        const changes = [];

        if (existing.status !== normalized.status) {
            changes.push(historyEntry(
                "Cambio de etapa",
                "",
                statuses[existing.status] || existing.status,
                statuses[normalized.status] || normalized.status
            ));
        }

        if (existing.waitReason !== normalized.waitReason) {
            changes.push(historyEntry(
                "Motivo de espera actualizado",
                normalized.waitReason
                    ? waitReasonLabel(normalized.waitReason)
                    : "Sin espera"
            ));
        }

        if (existing.followUpDate !== normalized.followUpDate) {
            changes.push(historyEntry(
                "Próximo seguimiento actualizado",
                normalized.followUpDate || "Sin fecha"
            ));
        }

        const previousDocs = documentsProgress(existing.documents);
        const nextDocs = documentsProgress(normalized.documents);

        if (
            previousDocs.received !== nextDocs.received ||
            previousDocs.total !== nextDocs.total
        ) {
            changes.push(historyEntry(
                "Documentos actualizados",
                `${nextDocs.received}/${nextDocs.total} recibidos`
            ));
        }

        if (existing.approval.status !== normalized.approval.status) {
            changes.push(historyEntry(
                "Aprobación actualizada",
                "",
                approvalLabel(existing.approval.status),
                approvalLabel(normalized.approval.status)
            ));
        }

        if (existing.delivery.status !== normalized.delivery.status) {
            changes.push(historyEntry(
                "Entrega actualizada",
                "",
                deliveryLabel(existing.delivery.status),
                deliveryLabel(normalized.delivery.status)
            ));
        }

        if (existing.notes !== normalized.notes) {
            changes.push(historyEntry("Notas actualizadas"));
        }

        if (changes.length === 0 && !normalized.newComment) {
            changes.push(historyEntry("Solicitud actualizada"));
        }

        history.push(...changes);

        const comments = [...(existing.comments || [])];

        if (normalized.newComment) {
            comments.push({
                at: new Date().toISOString(),
                by: getCurrentUser(),
                text: normalized.newComment
            });
        }

        const { newComment, ...payload } = normalized;

        return window.AppStorage.update(id, {
            ...payload,
            comments,
            history
        });
    }

    function remove(id) {
        return window.AppStorage.remove(id);
    }

    function changeStatus(id, status, options = {}) {
        if (!statuses[status]) {
            return false;
        }

        const request = getById(id);

        if (!request) return false;

        const history = [...(request.history || [])];

        if (request.status !== status || request.closed) {
            history.push(historyEntry(
                request.closed ? "Solicitud reabierta y movida" : "Cambio de etapa",
                options.note || "",
                request.closed ? "Finalizada" : (statuses[request.status] || request.status),
                statuses[status] || status
            ));
        }

        const data = {
            ...request,
            status,
            closed: false,
            closedAt: "",
            closedBy: "",
            closeReason: "",
            waitReason: options.waitReason ?? request.waitReason,
            followUpDate: options.followUpDate ?? request.followUpDate,
            history
        };

        const normalized = applyWorkflowDefaults(
            normalizeFormData(data, request),
            request
        );

        const error = validate(normalized);

        if (error) {
            window.AppUtils.toast(error, "error");
            return false;
        }

        const { newComment, ...payload } = normalized;

        return Boolean(window.AppStorage.update(id, {
            ...payload,
            closed: false,
            closedAt: "",
            closedBy: "",
            closeReason: "",
            history
        }));
    }

    function close(id, details = {}) {
        const request = getById(id);

        if (!request) return null;

        if (request.closed) return request;

        const now = new Date().toISOString();
        const reason = String(
            details.reason ??
            request.closeReason ??
            "Cierre manual"
        ).trim() || "Cierre manual";

        const delivery = {
            ...request.delivery,
            status: details.deliveryStatus ?? request.delivery.status
        };

        if (delivery.status === "entregada") {
            delivery.deliveredAt = delivery.deliveredAt || todayString();
            delivery.deliveredBy = delivery.deliveredBy || getCurrentUser();
        }

        const history = [
            ...(request.history || []),
            historyEntry("Solicitud finalizada", reason)
        ];

        return window.AppStorage.update(id, {
            ...request,
            closed: true,
            closedAt: now,
            closedBy: getCurrentUser(),
            closeReason: reason,
            delivery,
            history
        });
    }

    function reopen(id) {
        const request = getById(id);

        if (!request) return null;

        if (!request.closed) return request;

        const history = [
            ...(request.history || []),
            historyEntry("Solicitud reabierta")
        ];

        return window.AppStorage.update(id, {
            ...request,
            closed: false,
            closedAt: "",
            closedBy: "",
            closeReason: "",
            history
        });
    }

    function search(filters = {}) {
        const requests = getAll();
        const query = normalizeText(filters.query);
        const category = filters.category ?? "";
        const priority = filters.priority ?? "";
        const status = filters.status ?? "";
        const approval = filters.approval ?? "";
        const waitReason = filters.waitReason ?? "";
        const area = filters.area ?? "";
        const assignee = normalizeText(filters.assignee ?? "");
        const closed = filters.closed;
        const overdueOnly = Boolean(filters.overdue);

        return requests.filter(request => {
            const documentsText = (request.documents || [])
                .map(doc => doc.name)
                .join(" ");

            const searchable = [
                request.studentName,
                request.studentEnrollment,
                request.semester,
                request.group,
                request.folio,
                request.description,
                request.notes,
                request.assignee,
                request.backupAssignee,
                request.contactPhone,
                request.contactEmail,
                window.Tipos.nameOf(request.category),
                waitReasonLabel(request.waitReason),
                approvalLabel(request.approval?.status),
                deliveryLabel(request.delivery?.status),
                documentsText,
                request.approval?.reference
            ].map(normalizeText).join(" ");

            const matchesQuery = !query || searchable.includes(query);
            const matchesCategory = !category || request.category === category;
            const matchesPriority = !priority || request.priority === priority;
            const matchesStatus = !status || request.status === status;
            const matchesApproval = !approval ||
                (approval === "requiere"
                    ? Boolean(request.approval?.required)
                    : request.approval?.status === approval);
            const matchesWait = !waitReason || request.waitReason === waitReason;
            const matchesArea = !area || request.currentArea === area;
            const matchesAssignee = !assignee ||
                normalizeText(request.assignee).includes(assignee) ||
                normalizeText(request.backupAssignee).includes(assignee);
            const matchesClosed = closed === undefined
                ? true
                : Boolean(request.closed) === Boolean(closed);
            const matchesOverdue = !overdueOnly ||
                isOverdue(request.dueDate, request.closed);

            return matchesQuery &&
                matchesCategory &&
                matchesPriority &&
                matchesStatus &&
                matchesApproval &&
                matchesWait &&
                matchesArea &&
                matchesAssignee &&
                matchesClosed &&
                matchesOverdue;
        });
    }

    function getStats(requests = getAll()) {
        const active = requests.filter(item => !item.closed);
        const today = todayString();

        return {
            total: requests.length,
            active: active.length,
            pending: active.filter(item => item.status === "pendiente").length,
            progress: active.filter(item => item.status === "proceso").length,
            waiting: active.filter(item => item.status === "espera").length,
            culiacan: active.filter(item => item.status === "culiacan").length,
            ready: active.filter(item => item.status === "resuelto").length,
            resolved: active.filter(item => item.status === "resuelto").length,
            closed: requests.filter(item => item.closed).length,
            overdue: active.filter(item =>
                isOverdue(item.dueDate, item.closed)
            ).length,
            followUp: active.filter(item =>
                item.followUpDate && item.followUpDate <= today
            ).length,
            unassigned: active.filter(item => !item.assignee).length,
            docsPending: active.filter(item => {
                const progress = documentsProgress(item.documents);
                return progress.total > 0 && !progress.complete;
            }).length
        };
    }

    function getAttention(requests = getAll()) {
        const active = requests.filter(item => !item.closed);
        const today = todayString();

        return {
            followUps: active
                .filter(item => item.followUpDate && item.followUpDate <= today)
                .sort((a, b) =>
                    String(a.followUpDate).localeCompare(String(b.followUpDate))
                ),
            overdue: active
                .filter(item => isOverdue(item.dueDate, item.closed))
                .sort((a, b) =>
                    String(a.dueDate).localeCompare(String(b.dueDate))
                ),
            culiacan: active
                .filter(item =>
                    item.status === "culiacan" ||
                    item.approval?.status === "enviada"
                )
                .sort((a, b) =>
                    String(a.approval?.sentAt ?? "").localeCompare(
                        String(b.approval?.sentAt ?? "")
                    )
                ),
            ready: active
                .filter(item => item.status === "resuelto")
                .sort((a, b) =>
                    String(a.delivery?.readyAt ?? "").localeCompare(
                        String(b.delivery?.readyAt ?? "")
                    )
                ),
            unassigned: active.filter(item => !item.assignee)
        };
    }

    return {
        getAll,
        getById,
        create,
        update,
        remove,
        changeStatus,
        close,
        reopen,
        search,
        getStats,
        getAttention
    };
})();
