"use strict";

window.AppStorage = (() => {
    const {
        STORAGE_KEY,
        generateId,
        generateFolio,
        getCurrentUser
    } = window.AppUtils;

    const SCHEMA_VERSION = 2;

    function makeHistory(action, note = "", from = "", to = "") {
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
        if (!Array.isArray(list)) return [];

        return list
            .map(item => {
                const name = typeof item === "string"
                    ? item
                    : String(item?.name ?? "");

                return {
                    name: name.trim(),
                    required: item?.required !== false,
                    received: Boolean(item?.received),
                    receivedAt: String(item?.receivedAt ?? ""),
                    note: String(item?.note ?? "")
                };
            })
            .filter(doc => doc.name);
    }

    function normalizeApproval(value) {
        const data = value && typeof value === "object" ? value : {};
        const required = Boolean(data.required);
        const status = String(
            data.status || (required ? "pendiente" : "no_requiere")
        );

        return {
            required: required || status !== "no_requiere",
            status: required ? status : "no_requiere",
            sentAt: String(data.sentAt ?? ""),
            respondedAt: String(data.respondedAt ?? ""),
            reference: String(data.reference ?? ""),
            notes: String(data.notes ?? "")
        };
    }

    function normalizeDelivery(value) {
        const data = value && typeof value === "object" ? value : {};

        return {
            status: String(data.status || "pendiente"),
            readyAt: String(data.readyAt ?? ""),
            deliveredAt: String(data.deliveredAt ?? ""),
            deliveredTo: String(data.deliveredTo ?? ""),
            deliveredBy: String(data.deliveredBy ?? ""),
            notes: String(data.notes ?? "")
        };
    }

    function normalizeComments(list) {
        if (!Array.isArray(list)) return [];

        return list
            .map(item => ({
                at: String(item?.at ?? ""),
                by: String(item?.by ?? "Personal administrativo"),
                text: String(item?.text ?? "").trim()
            }))
            .filter(item => item.text);
    }

    function normalizeHistory(list, fallback) {
        if (!Array.isArray(list) || list.length === 0) {
            return [fallback];
        }

        return list
            .map(item => ({
                at: String(item?.at ?? ""),
                by: String(item?.by ?? "Personal administrativo"),
                action: String(item?.action ?? "Movimiento"),
                from: String(item?.from ?? ""),
                to: String(item?.to ?? ""),
                note: String(item?.note ?? "")
            }))
            .filter(item => item.at || item.action);
    }

    /* Convierte registros viejos al modelo actual sin perder datos.
     * Se ejecuta al leer, así que también funciona con solicitudes
     * creadas antes de agregar seguimiento, documentos o Culiacán. */
    function migrate(item) {
        const createdAt = String(item.createdAt ?? new Date().toISOString());
        const status = window.AppUtils.statuses[item.status]
            ? item.status
            : "pendiente";
        const closed = Boolean(item.closed);

        const approval = normalizeApproval(item.approval);
        const delivery = normalizeDelivery(item.delivery);

        if (status === "culiacan") {
            approval.required = true;

            if (approval.status === "no_requiere") {
                approval.status = "pendiente";
            }
        }

        return {
            ...item,
            studentName: String(item.studentName ?? ""),
            studentEnrollment: String(item.studentEnrollment ?? ""),
            semester: String(item.semester ?? ""),
            group: String(item.group ?? ""),
            contactPhone: String(item.contactPhone ?? ""),
            contactEmail: String(item.contactEmail ?? ""),
            category: String(item.category ?? ""),
            description: String(item.description ?? ""),
            assignee: String(item.assignee ?? ""),
            backupAssignee: String(item.backupAssignee ?? ""),
            priority: String(item.priority ?? "normal"),
            dueDate: String(item.dueDate ?? ""),
            status,
            waitReason: String(
                item.waitReason ??
                (status === "espera" ? "otro" : "")
            ),
            waitingSince: String(
                item.waitingSince ??
                (status === "espera" || status === "culiacan"
                    ? item.updatedAt || createdAt
                    : "")
            ),
            followUpDate: String(item.followUpDate ?? ""),
            currentArea: String(
                item.currentArea ??
                (status === "culiacan" ? "culiacan" : "facultad")
            ),
            receivedBy: String(item.receivedBy ?? ""),
            receivedAt: String(item.receivedAt ?? createdAt),
            channel: String(item.channel ?? "ventanilla"),
            notes: String(item.notes ?? ""),
            documents: normalizeDocuments(item.documents),
            approval,
            delivery,
            comments: normalizeComments(item.comments),
            history: normalizeHistory(
                item.history,
                {
                    at: createdAt,
                    by: "Sistema",
                    action: "Solicitud registrada",
                    from: "",
                    to: status,
                    note: ""
                }
            ),
            closed,
            closedAt: String(item.closedAt ?? ""),
            closedBy: String(item.closedBy ?? ""),
            closeReason: String(item.closeReason ?? ""),
            stageEnteredAt: String(
                item.stageEnteredAt ??
                item.updatedAt ??
                createdAt
            ),
            createdAt,
            updatedAt: String(item.updatedAt ?? createdAt),
            schemaVersion: SCHEMA_VERSION
        };
    }

    function getAll() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);

            if (!raw) return [];

            const data = JSON.parse(raw);

            if (!Array.isArray(data)) return [];

            return data
                .filter(item =>
                    item &&
                    typeof item === "object" &&
                    typeof item.id === "string"
                )
                .map(migrate);
        } catch (error) {
            console.error("Error al leer las solicitudes:", error);
            return [];
        }
    }

    function saveAll(requests) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(requests));
            return true;
        } catch (error) {
            console.error("Error al guardar las solicitudes:", error);
            window.AppUtils.toast(
                "No se pudieron guardar los datos. Revisa el almacenamiento del navegador.",
                "error"
            );
            return false;
        }
    }

    function create(data) {
        const requests = getAll();
        const now = new Date().toISOString();
        const status = String(data.status ?? "pendiente");
        const documents = normalizeDocuments(data.documents);
        const approval = normalizeApproval(data.approval);
        const delivery = normalizeDelivery(data.delivery);

        if (status === "culiacan") {
            approval.required = true;
            approval.status = approval.status === "no_requiere"
                ? "pendiente"
                : approval.status;
        }

        const request = {
            id: generateId(),
            folio: generateFolio(),
            studentName: String(data.studentName ?? "").trim(),
            studentEnrollment: String(data.studentEnrollment ?? "").trim(),
            semester: String(data.semester ?? "").trim(),
            group: String(data.group ?? "").trim(),
            contactPhone: String(data.contactPhone ?? "").trim(),
            contactEmail: String(data.contactEmail ?? "").trim(),
            category: String(data.category ?? ""),
            description: String(data.description ?? "").trim(),
            assignee: String(data.assignee ?? "").trim(),
            backupAssignee: String(data.backupAssignee ?? "").trim(),
            priority: String(data.priority ?? "normal"),
            dueDate: String(data.dueDate ?? ""),
            status,
            waitReason: String(
                data.waitReason ??
                (status === "espera" ? "otro" : "")
            ),
            waitingSince: String(
                data.waitingSince ??
                (status === "espera" || status === "culiacan" ? now : "")
            ),
            followUpDate: String(data.followUpDate ?? ""),
            currentArea: String(
                data.currentArea ??
                (status === "culiacan" ? "culiacan" : "facultad")
            ),
            receivedBy: String(data.receivedBy ?? "").trim(),
            receivedAt: String(data.receivedAt ?? now),
            channel: String(data.channel ?? "ventanilla"),
            notes: String(data.notes ?? "").trim(),
            documents,
            approval,
            delivery,
            comments: normalizeComments(data.comments),
            history: [makeHistory("Solicitud registrada", "", "", status)],
            closed: false,
            closedAt: "",
            closedBy: "",
            closeReason: "",
            stageEnteredAt: now,
            createdAt: now,
            updatedAt: now,
            schemaVersion: SCHEMA_VERSION
        };

        if (String(data.newComment ?? "").trim()) {
            request.comments.push({
                at: now,
                by: getCurrentUser(),
                text: String(data.newComment).trim()
            });
        }

        requests.unshift(request);

        return saveAll(requests) ? request : null;
    }

    function update(id, data) {
        const requests = getAll();
        const index = requests.findIndex(item => item.id === id);

        if (index === -1) return null;

        const previous = requests[index];
        const now = new Date().toISOString();
        const next = {
            ...previous,
            ...data,
            id: previous.id,
            folio: previous.folio,
            createdAt: previous.createdAt,
            updatedAt: now
        };

        if (data.documents !== undefined) {
            next.documents = normalizeDocuments(data.documents);
        }

        if (data.approval !== undefined) {
            next.approval = normalizeApproval(data.approval);
        }

        if (data.delivery !== undefined) {
            next.delivery = normalizeDelivery(data.delivery);
        }

        if (data.comments !== undefined) {
            next.comments = normalizeComments(data.comments);
        }

        if (data.history !== undefined) {
            next.history = normalizeHistory(data.history, makeHistory(
                "Solicitud actualizada"
            ));
        }

        if (next.status !== previous.status) {
            next.stageEnteredAt = now;
        }

        if (next.status === "culiacan") {
            next.approval.required = true;

            if (next.approval.status === "no_requiere") {
                next.approval.status = "pendiente";
            }

            next.currentArea = "culiacan";
        }

        if (next.status === "resuelto") {
            next.delivery.status = next.delivery.status === "pendiente"
                ? "lista"
                : next.delivery.status;

            if (!next.delivery.readyAt) {
                next.delivery.readyAt = now;
            }
        }

        if (
            next.status !== "espera" &&
            next.status !== "culiacan"
        ) {
            next.waitReason = "";
            next.waitingSince = "";
        }

        next.schemaVersion = SCHEMA_VERSION;

        requests[index] = next;

        return saveAll(requests) ? requests[index] : null;
    }

    function remove(id) {
        const requests = getAll();
        const filtered = requests.filter(item => item.id !== id);

        if (filtered.length === requests.length) {
            return false;
        }

        return saveAll(filtered);
    }

    function findById(id) {
        return getAll().find(item => item.id === id) || null;
    }

    return {
        getAll,
        saveAll,
        create,
        update,
        remove,
        findById,
        makeHistory,
        normalizeDocuments,
        normalizeApproval,
        normalizeDelivery
    };
})();
