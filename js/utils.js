"use strict";

window.AppUtils = (() => {
    const STORAGE_KEY = "controlEscolarSolicitudes";
    const TIPOS_KEY = "controlEscolarTiposTramite";
    const USER_KEY = "controlEscolarUsuario";

    const categories = {
        cartas: "Cartas y constancias",
        correcciones: "Corrección de datos",
        desfase: "Desfase académico",
        recibos: "Recibos y pagos",
        especial: "Casos especiales",
        otro: "Otros trámites"
    };

    const priorities = {
        urgente: "Urgente",
        alta: "Alta",
        normal: "Normal",
        baja: "Baja"
    };

    /* Etapas del flujo. "resuelto" significa que el trámite ya está
     * listo y solo falta entregarlo; el cierre real se guarda en
     * "closed" para no perder la etapa anterior. */
    const statuses = {
        pendiente: "Pendiente",
        proceso: "En proceso",
        espera: "En espera",
        culiacan: "En Culiacán",
        resuelto: "Lista para entregar"
    };

    const waitReasons = {
        documentos: "Documentos del alumno",
        encargado: "Revisión del encargado",
        culiacan: "Aprobación de Culiacán",
        pago: "Pago / tesorería",
        otra_area: "Otra área",
        alumno: "Alumno no localizado",
        otro: "Otro motivo"
    };

    const approvalStatuses = {
        no_requiere: "No requiere",
        pendiente: "Pendiente de envío",
        enviada: "Enviada a Culiacán",
        aprobada: "Aprobada",
        rechazada: "Rechazada"
    };

    const deliveryStatuses = {
        pendiente: "Pendiente",
        lista: "Lista para entregar",
        entregada: "Entregada",
        no_recogida: "No recogida"
    };

    const areas = {
        facultad: "Facultad",
        culiacan: "Culiacán",
        tesoreria: "Tesorería",
        otra: "Otra área"
    };

    const channels = {
        ventanilla: "Ventanilla",
        correo: "Correo",
        whatsapp: "WhatsApp",
        telefono: "Teléfono",
        otro: "Otro"
    };

    function $(selector, parent = document) {
        return parent.querySelector(selector);
    }

    function normalizeText(value) {
        return String(value ?? "")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLocaleLowerCase("es-MX");
    }

    function formatDate(dateString) {
        if (!dateString) return "Sin fecha límite";

        const date = new Date(`${String(dateString).slice(0, 10)}T12:00:00`);

        if (Number.isNaN(date.getTime())) {
            return "Fecha no válida";
        }

        return new Intl.DateTimeFormat("es-MX", {
            day: "2-digit",
            month: "short",
            year: "numeric"
        }).format(date);
    }

    function formatDateTime(isoString) {
        if (!isoString) return "";

        const date = new Date(isoString);

        if (Number.isNaN(date.getTime())) return "";

        return new Intl.DateTimeFormat("es-MX", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit"
        }).format(date);
    }

    function todayString() {
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, "0");
        const day = String(now.getDate()).padStart(2, "0");

        return `${year}-${month}-${day}`;
    }

    function addDays(dateString, days) {
        const base = dateString
            ? new Date(`${String(dateString).slice(0, 10)}T12:00:00`)
            : new Date();
        const date = new Date(base.getTime());

        date.setDate(date.getDate() + Number(days || 0));

        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, "0");
        const day = String(date.getDate()).padStart(2, "0");

        return `${year}-${month}-${day}`;
    }

    function daysBetween(fromString, toString = todayString()) {
        if (!fromString) return 0;

        const from = new Date(`${String(fromString).slice(0, 10)}T12:00:00`);
        const to = new Date(`${String(toString).slice(0, 10)}T12:00:00`);

        if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
            return 0;
        }

        return Math.round((to.getTime() - from.getTime()) / 86400000);
    }

    function generateId() {
        if (window.crypto?.randomUUID) {
            return window.crypto.randomUUID();
        }

        return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    }

    /* Folio consecutivo por año: CE-2026-00001. Se calcula a partir
     * de los folios ya guardados para no repetir números. */
    function generateFolio() {
        const year = new Date().getFullYear();
        const prefix = `CE-${year}-`;
        let max = 0;

        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            const list = raw ? JSON.parse(raw) : [];

            if (Array.isArray(list)) {
                list.forEach(item => {
                    const match = String(item?.folio ?? "").match(
                        new RegExp(`^CE-${year}-(\\d+)$`)
                    );

                    if (match) {
                        max = Math.max(max, Number(match[1]));
                    }
                });
            }
        } catch (error) {
            console.warn("No se pudo calcular el consecutivo del folio:", error);
        }

        return `${prefix}${String(max + 1).padStart(5, "0")}`;
    }

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[character]);
    }

    function truncate(value, length = 40) {
        const text = String(value ?? "");
        return text.length > length ? `${text.slice(0, length - 1)}…` : text;
    }

    let toastTimer;

    function toast(message, type = "success") {
        const element = $("#toast");

        if (!element) return;

        clearTimeout(toastTimer);

        element.textContent = message;
        element.className = "toast";

        if (type === "success") {
            element.classList.add("toast--success");
        } else if (type === "error") {
            element.classList.add("toast--error");
        }

        element.classList.add("show");

        toastTimer = setTimeout(() => {
            element.classList.remove("show");
        }, 3200);
    }

    function isOverdue(dateString, closed = false) {
        return Boolean(
            dateString &&
            !closed &&
            String(dateString).slice(0, 10) < todayString()
        );
    }

    function dueState(dateString, closed = false) {
        if (!dateString) return "none";
        if (closed) return "closed";

        const today = todayString();
        const due = String(dateString).slice(0, 10);

        if (due < today) return "overdue";
        if (due === today) return "today";
        if (daysBetween(today, due) <= 2) return "soon";

        return "normal";
    }

    function formatCurrentDate() {
        return new Intl.DateTimeFormat("es-MX", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric"
        }).format(new Date());
    }

    function getCurrentUser() {
        try {
            return localStorage.getItem(USER_KEY) || "Personal administrativo";
        } catch (error) {
            return "Personal administrativo";
        }
    }

    function documentsProgress(documents) {
        const list = Array.isArray(documents) ? documents : [];
        const total = list.length;
        const received = list.filter(doc => Boolean(doc.received)).length;

        return {
            total,
            received,
            pending: total - received,
            complete: total > 0 && received === total
        };
    }

    function waitReasonLabel(key) {
        return waitReasons[key] || "Sin motivo";
    }

    function approvalLabel(key) {
        return approvalStatuses[key] || "No requiere";
    }

    function deliveryLabel(key) {
        return deliveryStatuses[key] || "Pendiente";
    }

    function areaLabel(key) {
        return areas[key] || "Facultad";
    }

    function channelLabel(key) {
        return channels[key] || "Ventanilla";
    }

    return {
        STORAGE_KEY,
        TIPOS_KEY,
        USER_KEY,
        categories,
        priorities,
        statuses,
        waitReasons,
        approvalStatuses,
        deliveryStatuses,
        areas,
        channels,
        $,
        normalizeText,
        formatDate,
        formatDateTime,
        todayString,
        addDays,
        daysBetween,
        generateId,
        generateFolio,
        escapeHTML,
        truncate,
        toast,
        isOverdue,
        dueState,
        formatCurrentDate,
        getCurrentUser,
        documentsProgress,
        waitReasonLabel,
        approvalLabel,
        deliveryLabel,
        areaLabel,
        channelLabel
    };
})();
