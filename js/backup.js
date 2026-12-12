"use strict";

/*
 * Respaldo y restauración de datos.
 * Genera un archivo JSON con todas las solicitudes y el catálogo de
 * trámites, y permite restaurarlo en otra computadora o después de
 * limpiar el navegador.
 */

window.Backup = (() => {
    const {
        TIPOS_KEY,
        todayString,
        toast,
        generateId
    } = window.AppUtils;

    const BACKUP_APP = "control-escolar-trabajo-social";
    const BACKUP_VERSION = 1;
    const MAX_FILE_BYTES = 10 * 1024 * 1024;

    function readJSON(key, fallback) {
        try {
            const raw = localStorage.getItem(key);

            if (!raw) return fallback;

            const data = JSON.parse(raw);

            return data ?? fallback;
        } catch (error) {
            console.warn(`No se pudo leer "${key}":`, error);
            return fallback;
        }
    }

    function buildPayload() {
        const requests = window.AppStorage.getAll();
        const tipos = readJSON(TIPOS_KEY, []);

        return {
            app: BACKUP_APP,
            version: BACKUP_VERSION,
            exportedAt: new Date().toISOString(),
            requests,
            tipos: Array.isArray(tipos) ? tipos : []
        };
    }

    function exportData() {
        try {
            const payload = buildPayload();

            if (payload.requests.length === 0) {
                toast(
                    "No hay solicitudes para respaldar todavía.",
                    "error"
                );
                return;
            }

            const json = JSON.stringify(payload, null, 2);
            const blob = new Blob([json], {
                type: "application/json;charset=utf-8;"
            });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");

            link.href = url;
            link.download =
                `respaldo-control-escolar-${todayString()}.json`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            URL.revokeObjectURL(url);

            toast(
                `Respaldo generado con ${payload.requests.length} solicitud(es).`
            );
        } catch (error) {
            console.error("Error al generar el respaldo:", error);
            toast("No se pudo generar el respaldo.", "error");
        }
    }

    function normalizeImportedRequests(list) {
        if (!Array.isArray(list)) {
            throw new Error("El respaldo no contiene una lista de solicitudes.");
        }

        const requests = list
            .filter(item => item && typeof item === "object")
            .map(item => ({
                ...item,
                id: String(item.id || generateId())
            }));

        if (requests.length === 0) {
            throw new Error("El respaldo no contiene solicitudes válidas.");
        }

        return requests;
    }

    function normalizeImportedTipos(list) {
        if (!Array.isArray(list)) return [];

        return list.filter(item =>
            item &&
            typeof item === "object" &&
            typeof item.key === "string" &&
            typeof item.name === "string"
        );
    }

    function applyPayload(payload) {
        const source = Array.isArray(payload)
            ? { requests: payload }
            : (payload && typeof payload === "object" ? payload : null);

        if (!source) {
            throw new Error("El archivo no tiene el formato esperado.");
        }

        const requests = normalizeImportedRequests(source.requests);
        const tipos = normalizeImportedTipos(source.tipos);

        const exported = source.exportedAt
            ? new Date(source.exportedAt).toLocaleString("es-MX")
            : "fecha desconocida";

        const confirmed = window.confirm(
            `Se reemplazarán los datos actuales por ${requests.length} ` +
            `solicitud(es) del respaldo (${exported}).\n\n` +
            "Esta acción no se puede deshacer. ¿Deseas continuar?"
        );

        if (!confirmed) return false;

        if (!window.AppStorage.saveAll(requests)) {
            throw new Error("No se pudieron guardar las solicitudes.");
        }

        if (tipos.length > 0) {
            try {
                localStorage.setItem(TIPOS_KEY, JSON.stringify(tipos));
            } catch (error) {
                console.error("No se pudo restaurar el catálogo:", error);
                toast(
                    "Las solicitudes se restauraron, pero el catálogo no.",
                    "error"
                );
            }
        }

        toast(
            `Respaldo restaurado: ${requests.length} solicitud(es). Recargando...`
        );

        window.setTimeout(() => window.location.reload(), 900);

        return true;
    }

    function importData(file) {
        if (!file) return;

        if (file.size > MAX_FILE_BYTES) {
            toast(
                "El archivo es demasiado grande para ser un respaldo válido.",
                "error"
            );
            return;
        }

        const reader = new FileReader();

        reader.addEventListener("error", () => {
            toast("No se pudo leer el archivo de respaldo.", "error");
        });

        reader.addEventListener("load", () => {
            try {
                const text = String(reader.result || "");
                const payload = JSON.parse(text);

                applyPayload(payload);
            } catch (error) {
                console.error("Error al restaurar el respaldo:", error);
                toast(
                    error.message ||
                    "El archivo no es un respaldo válido.",
                    "error"
                );
            }
        });

        reader.readAsText(file, "utf-8");
    }

    return {
        exportData,
        importData
    };
})();
