"use strict";

window.ExcelExport = (() => {
    const {
        $,
        priorities,
        statuses,
        documentsProgress,
        waitReasonLabel,
        approvalLabel,
        deliveryLabel,
        areaLabel,
        channelLabel,
        isOverdue,
        toast
    } = window.AppUtils;

    function documentoResumen(request) {
        const progress = documentsProgress(request.documents);

        if (progress.total === 0) return "Sin documentos";

        const detalle = (request.documents || [])
            .map(doc => `${doc.received ? "✓" : "○"} ${doc.name}`)
            .join(" | ");

        return `${progress.received}/${progress.total} · ${detalle}`;
    }

    const COLUMNS = [
        ["Folio", request => request.folio],
        ["Alumno", request => request.studentName],
        ["Matrícula", request => request.studentEnrollment],
        ["Semestre", request => request.semester],
        ["Grupo", request => request.group],
        ["Teléfono", request => request.contactPhone],
        ["Correo", request => request.contactEmail],
        ["Trámite", request => window.Tipos.nameOf(request.category)],
        ["Documentos", documentoResumen],
        ["Descripción", request => request.description],
        ["Prioridad", request => priorities[request.priority] ?? request.priority],
        [
            "Etapa",
            request => request.closed
                ? "Finalizada"
                : (statuses[request.status] ?? request.status)
        ],
        ["Motivo de espera", request =>
            request.waitReason ? waitReasonLabel(request.waitReason) : ""
        ],
        ["Área actual", request => areaLabel(request.currentArea)],
        ["Aprobación", request =>
            request.approval?.required
                ? approvalLabel(request.approval.status)
                : "No requiere"
        ],
        ["Referencia de aprobación", request => request.approval?.reference],
        ["Aprobación enviada", request => request.approval?.sentAt],
        ["Aprobación respondida", request => request.approval?.respondedAt],
        ["Entrega", request => deliveryLabel(request.delivery?.status)],
        ["Entregado a", request => request.delivery?.deliveredTo],
        ["Entregado por", request => request.delivery?.deliveredBy],
        ["Fecha de entrega", request => request.delivery?.deliveredAt],
        ["Responsable", request => request.assignee],
        ["Suplente", request => request.backupAssignee],
        ["Próximo seguimiento", request => request.followUpDate],
        ["Fecha límite", request => request.dueDate],
        ["Vencida", request =>
            isOverdue(request.dueDate, request.closed) ? "Sí" : "No"
        ],
        ["Canal de recepción", request => channelLabel(request.channel)],
        ["Recibido por", request => request.receivedBy],
        ["Recibido el", request => request.receivedAt
            ? String(request.receivedAt).slice(0, 10)
            : ""
        ],
        ["Notas", request => request.notes],
        ["¿Finalizada?", request => (request.closed ? "Sí" : "No")],
        ["Motivo de cierre", request => request.closeReason],
        ["Fecha de cierre", request => request.closedAt
            ? String(request.closedAt).slice(0, 10)
            : ""
        ],
        ["Fecha de registro", request =>
            request.createdAt ? request.createdAt.slice(0, 10) : ""
        ]
    ];

    function escapeCell(value) {
        const text = String(value ?? "");

        // Las celdas que empiezan con =, +, - o @ se tratan como fórmula
        // por Excel; se antepone comilla simple para que se tomen como texto.
        const safe = /^[=+\-@]/.test(text) ? `'${text}` : text;

        return `"${safe.replace(/"/g, '""')}"`;
    }

    function getVisibleRequests() {
        const statusFilter = $("#solFilterStatus")?.value ?? "";
        const showClosed =
            $("#toggleClosedTable")?.getAttribute("aria-pressed") === "true";

        const closedFilter = statusFilter === "cerrada"
            ? true
            : (showClosed ? undefined : false);

        return window.Solicitudes.search({
            query: $("#solSearchInput")?.value ?? "",
            category: $("#solFilterCategory")?.value ?? "",
            status: statusFilter === "cerrada" ? "" : statusFilter,
            approval: $("#solFilterApproval")?.value ?? "",
            waitReason: $("#solFilterWaitReason")?.value ?? "",
            closed: closedFilter
        });
    }

    function buildCsv(requests) {
        const header = COLUMNS
            .map(([title]) => escapeCell(title))
            .join(",");

        const rows = requests.map(request =>
            COLUMNS.map(([, getter]) =>
                escapeCell(getter(request))
            ).join(",")
        );

        // El BOM (\uFEFF) hace que Excel reconozca UTF-8 y acentos.
        return `\uFEFF${[header, ...rows].join("\r\n")}`;
    }

    function download(requests) {
        const csv = buildCsv(requests);
        const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");

        link.href = url;
        link.download = `solicitudes-${window.AppUtils.todayString()}.csv`;
        document.body.appendChild(link);
        link.click();
        link.remove();

        URL.revokeObjectURL(url);
    }

    function handleExport() {
        const requests = getVisibleRequests();

        if (!requests.length) {
            toast(
                "No hay solicitudes para exportar con los filtros actuales.",
                "error"
            );
            return;
        }

        try {
            download(requests);
            toast(`Se exportaron ${requests.length} solicitud(es).`);
        } catch (error) {
            console.error("Error al exportar a CSV:", error);
            toast("No se pudo generar el archivo.", "error");
        }
    }

    function init() {
        const button = $("#exportExcelBtn");

        if (!button) return;

        button.addEventListener("click", handleExport);
    }

    return { init };
})();

document.addEventListener("DOMContentLoaded", () => {
    window.ExcelExport.init();
});
