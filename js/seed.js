"use strict";

/*
 * Datos de prueba (demo) para Control Escolar.
 * Se cargan SOLO si no existe ninguna solicitud guardada.
 * Las fechas se calculan a partir de hoy para que el tablero no
 * aparezca lleno de tarjetas vencidas desde el primer día.
 * Para quitarlos: ejecuta AppSeed.clear() en la consola (F12) y recarga.
 */

window.AppSeed = (() => {
    const { STORAGE_KEY, todayString, addDays } = window.AppUtils;

    const today = todayString();
    const year = new Date().getFullYear();

    function day(offset) {
        return addDays(today, offset);
    }

    function stamp(offsetDays, hour = 10) {
        const date = new Date();

        date.setDate(date.getDate() + offsetDays);
        date.setHours(hour, 0, 0, 0);

        return date.toISOString();
    }

    function folio(number) {
        return `CE-${year}-${String(number).padStart(5, "0")}`;
    }

    function documents(list) {
        return list.map(([name, received]) => ({
            name,
            required: true,
            received: Boolean(received),
            receivedAt: received ? day(-1) : "",
            note: ""
        }));
    }

    function approval(status, options = {}) {
        return {
            required: status !== "no_requiere",
            status,
            sentAt: options.sentAt || "",
            respondedAt: options.respondedAt || "",
            reference: options.reference || "",
            notes: options.notes || ""
        };
    }

    function delivery(status, options = {}) {
        return {
            status,
            readyAt: options.readyAt || "",
            deliveredAt: options.deliveredAt || "",
            deliveredTo: options.deliveredTo || "",
            deliveredBy: options.deliveredBy || "",
            notes: options.notes || ""
        };
    }

    function history(action, options = {}) {
        return {
            at: options.at || stamp(0, 9),
            by: options.by || "Personal administrativo",
            action,
            from: options.from || "",
            to: options.to || "",
            note: options.note || ""
        };
    }

    const demoRequests = [
        {
            id: "demo-001",
            folio: folio(1),
            studentName: "María Fernanda López Rubio",
            studentEnrollment: "21A0456",
            semester: "5",
            group: "A",
            contactPhone: "667 123 4567",
            contactEmail: "maria.lopez@uas.edu.mx",
            category: "cartas",
            description: "Solicitud de carta de constancia de estudios para trámite de beca.",
            assignee: "Lic. Ana María Valdez",
            backupAssignee: "Lic. Patricia Gómez",
            priority: "normal",
            dueDate: day(2),
            status: "pendiente",
            waitReason: "",
            waitingSince: "",
            followUpDate: "",
            currentArea: "facultad",
            receivedBy: "Lic. Ana María Valdez",
            receivedAt: day(-1),
            channel: "ventanilla",
            notes: "Pendiente recoger firma del director.",
            documents: [],
            approval: approval("no_requiere"),
            delivery: delivery("pendiente"),
            comments: [],
            history: [history("Solicitud registrada", {
                at: stamp(-1, 9),
                to: "Pendiente"
            })],
            closed: false,
            closedAt: "",
            closedBy: "",
            closeReason: "",
            stageEnteredAt: stamp(-1, 9),
            createdAt: stamp(-1, 9),
            updatedAt: stamp(-1, 9)
        },
        {
            id: "demo-002",
            folio: folio(2),
            studentName: "Juan Carlos Ochoa Sandoval",
            studentEnrollment: "22A1189",
            semester: "5",
            group: "B",
            contactPhone: "667 234 5678",
            contactEmail: "juan.ochoa@uas.edu.mx",
            category: "correcciones",
            description: "Corrección de apellido en el acta de nacimiento registrada en el sistema.",
            assignee: "Lic. Roberto Estrada",
            backupAssignee: "Lic. Ana María Valdez",
            priority: "alta",
            dueDate: day(-1),
            status: "pendiente",
            waitReason: "",
            waitingSince: "",
            followUpDate: "",
            currentArea: "facultad",
            receivedBy: "Lic. Roberto Estrada",
            receivedAt: day(-3),
            channel: "correo",
            notes: "Solicitar acta corregida al registro civil.",
            documents: documents([
                ["Acta de nacimiento original", true],
                ["Identificación oficial del alumno", false]
            ]),
            approval: approval("pendiente"),
            delivery: delivery("pendiente"),
            comments: [{
                at: stamp(-2, 12),
                by: "Lic. Roberto Estrada",
                text: "El alumno entregó el acta; falta la identificación oficial."
            }],
            history: [history("Solicitud registrada", {
                at: stamp(-3, 10),
                to: "Pendiente"
            })],
            closed: false,
            closedAt: "",
            closedBy: "",
            closeReason: "",
            stageEnteredAt: stamp(-3, 10),
            createdAt: stamp(-3, 10),
            updatedAt: stamp(-2, 12)
        },
        {
            id: "demo-003",
            folio: folio(3),
            studentName: "Andrea Elizabeth Medina Ruiz",
            studentEnrollment: "20A7732",
            semester: "7",
            group: "A",
            contactPhone: "667 345 6789",
            contactEmail: "andrea.medina@uas.edu.mx",
            category: "desfase",
            description: "Revisión de desfase académico por materias de servicio social no acreditadas.",
            assignee: "Lic. Ana María Valdez",
            backupAssignee: "Lic. Roberto Estrada",
            priority: "urgente",
            dueDate: day(1),
            status: "proceso",
            waitReason: "",
            waitingSince: "",
            followUpDate: "",
            currentArea: "facultad",
            receivedBy: "Lic. Ana María Valdez",
            receivedAt: day(-5),
            channel: "ventanilla",
            notes: "Estatus vencido, priorizar con jefatura de departamento.",
            documents: documents([
                ["Kardex impreso", true],
                ["Comprobante de inscripción", true]
            ]),
            approval: approval("enviada", {
                sentAt: day(-2),
                reference: "OF/CE/2026/0184"
            }),
            delivery: delivery("pendiente"),
            comments: [],
            history: [
                history("Solicitud registrada", {
                    at: stamp(-5, 9),
                    to: "Pendiente"
                }),
                history("Cambio de etapa", {
                    at: stamp(-2, 11),
                    from: "Pendiente",
                    to: "En proceso",
                    note: "Documentos completos; se turnó a revisión."
                })
            ],
            closed: false,
            closedAt: "",
            closedBy: "",
            closeReason: "",
            stageEnteredAt: stamp(-2, 11),
            createdAt: stamp(-5, 9),
            updatedAt: stamp(-2, 11)
        },
        {
            id: "demo-004",
            folio: folio(4),
            studentName: "Luis Ángel Castro Villanueva",
            studentEnrollment: "23A0098",
            semester: "3",
            group: "C",
            contactPhone: "667 456 7890",
            contactEmail: "luis.castro@uas.edu.mx",
            category: "recibos",
            description: "Reimpresión de comprobante de pago de inscripción del periodo agosto-diciembre.",
            assignee: "",
            backupAssignee: "",
            priority: "baja",
            dueDate: day(4),
            status: "proceso",
            waitReason: "",
            waitingSince: "",
            followUpDate: "",
            currentArea: "facultad",
            receivedBy: "Lic. Patricia Gómez",
            receivedAt: day(-2),
            channel: "whatsapp",
            notes: "Validando pago en tesorería.",
            documents: [],
            approval: approval("no_requiere"),
            delivery: delivery("pendiente"),
            comments: [],
            history: [history("Solicitud registrada", {
                at: stamp(-2, 16),
                to: "En proceso"
            })],
            closed: false,
            closedAt: "",
            closedBy: "",
            closeReason: "",
            stageEnteredAt: stamp(-2, 16),
            createdAt: stamp(-2, 16),
            updatedAt: stamp(-2, 16)
        },
        {
            id: "demo-005",
            folio: folio(5),
            studentName: "Brenda Nayeli Espinoza Ayala",
            studentEnrollment: "21A3344",
            semester: "5",
            group: "B",
            contactPhone: "667 567 8901",
            contactEmail: "brenda.espinoza@uas.edu.mx",
            category: "especial",
            description: "Caso especial: solicitud de aplazamiento de examen final por enfermedad.",
            assignee: "Lic. Roberto Estrada",
            backupAssignee: "Lic. Ana María Valdez",
            priority: "urgente",
            dueDate: day(3),
            status: "espera",
            waitReason: "encargado",
            waitingSince: stamp(-1, 13),
            followUpDate: day(0),
            currentArea: "facultad",
            receivedBy: "Lic. Roberto Estrada",
            receivedAt: day(-4),
            channel: "correo",
            notes: "Recibido justificante médico; falta la revisión del encargado.",
            documents: documents([
                ["Documentación del caso", true],
                ["Informe del área solicitante", true]
            ]),
            approval: approval("aprobada", {
                sentAt: day(-3),
                respondedAt: day(-2),
                reference: "OF/CE/2026/0197",
                notes: "Aprobado por la coordinación; se autoriza el aplazamiento."
            }),
            delivery: delivery("pendiente"),
            comments: [{
                at: stamp(-1, 13),
                by: "Lic. Roberto Estrada",
                text: "El encargado regresa mañana; dejar el expediente en su escritorio."
            }],
            history: [
                history("Solicitud registrada", {
                    at: stamp(-4, 10),
                    to: "Pendiente"
                }),
                history("Cambio de etapa", {
                    at: stamp(-1, 13),
                    from: "En proceso",
                    to: "En espera",
                    note: "Revisión del encargado"
                })
            ],
            closed: false,
            closedAt: "",
            closedBy: "",
            closeReason: "",
            stageEnteredAt: stamp(-1, 13),
            createdAt: stamp(-4, 10),
            updatedAt: stamp(-1, 13)
        },
        {
            id: "demo-006",
            folio: folio(6),
            studentName: "Diego Armando Valenzuela Loera",
            studentEnrollment: "22A5567",
            semester: "5",
            group: "A",
            contactPhone: "667 678 9012",
            contactEmail: "diego.valenzuela@uas.edu.mx",
            category: "correcciones",
            description: "Corrección de la CURP en el expediente escolar.",
            assignee: "Lic. Patricia Gómez",
            backupAssignee: "Lic. Roberto Estrada",
            priority: "normal",
            dueDate: day(5),
            status: "espera",
            waitReason: "documentos",
            waitingSince: stamp(-2, 12),
            followUpDate: day(1),
            currentArea: "facultad",
            receivedBy: "Lic. Patricia Gómez",
            receivedAt: day(-6),
            channel: "ventanilla",
            notes: "El alumno debe entregar la CURP actualizada.",
            documents: documents([
                ["Acta de nacimiento original", false],
                ["Identificación oficial del alumno", false]
            ]),
            approval: approval("pendiente"),
            delivery: delivery("pendiente"),
            comments: [],
            history: [
                history("Solicitud registrada", {
                    at: stamp(-6, 11),
                    to: "Pendiente"
                }),
                history("Cambio de etapa", {
                    at: stamp(-2, 12),
                    from: "Pendiente",
                    to: "En espera",
                    note: "Documentos del alumno"
                })
            ],
            closed: false,
            closedAt: "",
            closedBy: "",
            closeReason: "",
            stageEnteredAt: stamp(-2, 12),
            createdAt: stamp(-6, 11),
            updatedAt: stamp(-2, 12)
        },
        {
            id: "demo-007",
            folio: folio(7),
            studentName: "Karla Sofía Ramos Beltrán",
            studentEnrollment: "20A2211",
            semester: "7",
            group: "B",
            contactPhone: "667 789 0123",
            contactEmail: "karla.ramos@uas.edu.mx",
            category: "desfase",
            description: "Solicitud de constancia de promedio general para concurso de oposición.",
            assignee: "Lic. Ana María Valdez",
            backupAssignee: "Lic. Patricia Gómez",
            priority: "alta",
            dueDate: day(4),
            status: "culiacan",
            waitReason: "culiacan",
            waitingSince: stamp(-3, 10),
            followUpDate: day(2),
            currentArea: "culiacan",
            receivedBy: "Lic. Ana María Valdez",
            receivedAt: day(-7),
            channel: "correo",
            notes: "Enviada a Culiacán para validación de promedio y firma.",
            documents: documents([
                ["Kardex impreso", true],
                ["Comprobante de inscripción", true]
            ]),
            approval: approval("enviada", {
                sentAt: day(-3),
                reference: "OF/CE/2026/0205",
                notes: "Se envió el expediente completo a la Dirección de Servicios Escolares."
            }),
            delivery: delivery("pendiente"),
            comments: [{
                at: stamp(-3, 10),
                by: "Lic. Ana María Valdez",
                text: "Se envió por correo institucional; acuse recibido."
            }],
            history: [
                history("Solicitud registrada", {
                    at: stamp(-7, 9),
                    to: "Pendiente"
                }),
                history("Cambio de etapa", {
                    at: stamp(-3, 10),
                    from: "En proceso",
                    to: "En Culiacán",
                    note: "Aprobación de Culiacán"
                })
            ],
            closed: false,
            closedAt: "",
            closedBy: "",
            closeReason: "",
            stageEnteredAt: stamp(-3, 10),
            createdAt: stamp(-7, 9),
            updatedAt: stamp(-3, 10)
        },
        {
            id: "demo-008",
            folio: folio(8),
            studentName: "José Emiliano Aguirre Navarro",
            studentEnrollment: "19A9900",
            semester: "9",
            group: "A",
            contactPhone: "667 890 1234",
            contactEmail: "jose.aguirre@uas.edu.mx",
            category: "cartas",
            description: "Carta de terminación de estudios para trámite de titulación.",
            assignee: "Lic. Ana María Valdez",
            backupAssignee: "Lic. Roberto Estrada",
            priority: "alta",
            dueDate: day(1),
            status: "resuelto",
            waitReason: "",
            waitingSince: "",
            followUpDate: "",
            currentArea: "facultad",
            receivedBy: "Lic. Ana María Valdez",
            receivedAt: day(-6),
            channel: "ventanilla",
            notes: "Documento listo en ventanilla; el alumno pasa mañana.",
            documents: [],
            approval: approval("no_requiere"),
            delivery: delivery("lista", {
                readyAt: stamp(-1, 14),
                notes: "Se avisó al alumno por teléfono."
            }),
            comments: [],
            history: [
                history("Solicitud registrada", {
                    at: stamp(-6, 9),
                    to: "Pendiente"
                }),
                history("Cambio de etapa", {
                    at: stamp(-1, 14),
                    from: "En proceso",
                    to: "Lista para entregar",
                    note: "Documento concluido y firmado."
                })
            ],
            closed: false,
            closedAt: "",
            closedBy: "",
            closeReason: "",
            stageEnteredAt: stamp(-1, 14),
            createdAt: stamp(-6, 9),
            updatedAt: stamp(-1, 14)
        },
        {
            id: "demo-009",
            folio: folio(9),
            studentName: "Ana Lucía Mercado Zavala",
            studentEnrollment: "23A4412",
            semester: "3",
            group: "B",
            contactPhone: "667 901 2345",
            contactEmail: "ana.mercado@uas.edu.mx",
            category: "recibos",
            description: "Descuento por pago duplicado de colegiatura revisado y aplicado.",
            assignee: "Lic. Patricia Gómez",
            backupAssignee: "Lic. Ana María Valdez",
            priority: "normal",
            dueDate: day(-2),
            status: "resuelto",
            waitReason: "",
            waitingSince: "",
            followUpDate: "",
            currentArea: "facultad",
            receivedBy: "Lic. Patricia Gómez",
            receivedAt: day(-9),
            channel: "ventanilla",
            notes: "Reembolso aplicado en tesorería.",
            documents: [],
            approval: approval("no_requiere"),
            delivery: delivery("entregada", {
                readyAt: stamp(-3, 10),
                deliveredAt: day(-1),
                deliveredTo: "Ana Lucía Mercado Zavala",
                deliveredBy: "Lic. Patricia Gómez"
            }),
            comments: [],
            history: [
                history("Solicitud registrada", {
                    at: stamp(-9, 11),
                    to: "Pendiente"
                }),
                history("Solicitud finalizada", {
                    at: stamp(-1, 12),
                    by: "Lic. Patricia Gómez",
                    note: "Entregada"
                })
            ],
            closed: true,
            closedAt: stamp(-1, 12),
            closedBy: "Lic. Patricia Gómez",
            closeReason: "Entregada",
            stageEnteredAt: stamp(-3, 10),
            createdAt: stamp(-9, 11),
            updatedAt: stamp(-1, 12)
        },
        {
            id: "demo-010",
            folio: folio(10),
            studentName: "Ricardo Andrés Soto Ibarra",
            studentEnrollment: "21A8877",
            semester: "5",
            group: "A",
            contactPhone: "667 012 3456",
            contactEmail: "ricardo.soto@uas.edu.mx",
            category: "otro",
            description: "Acreditación de materias por cambio de plan de estudios.",
            assignee: "Lic. Ana María Valdez",
            backupAssignee: "Lic. Roberto Estrada",
            priority: "baja",
            dueDate: day(-5),
            status: "resuelto",
            waitReason: "",
            waitingSince: "",
            followUpDate: "",
            currentArea: "facultad",
            receivedBy: "Lic. Ana María Valdez",
            receivedAt: day(-12),
            channel: "correo",
            notes: "El alumno decidió tramitarlo en la siguiente inscripción.",
            documents: [],
            approval: approval("no_requiere"),
            delivery: delivery("pendiente"),
            comments: [],
            history: [
                history("Solicitud registrada", {
                    at: stamp(-12, 10),
                    to: "Pendiente"
                }),
                history("Solicitud finalizada", {
                    at: stamp(-4, 9),
                    by: "Lic. Ana María Valdez",
                    note: "Cancelada"
                })
            ],
            closed: true,
            closedAt: stamp(-4, 9),
            closedBy: "Lic. Ana María Valdez",
            closeReason: "Cancelada",
            stageEnteredAt: stamp(-6, 9),
            createdAt: stamp(-12, 10),
            updatedAt: stamp(-4, 9)
        }
    ];

    function seed() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            const existing = raw ? JSON.parse(raw) : [];

            if (Array.isArray(existing) && existing.length > 0) {
                return; // Ya hay datos reales: no se cargan los de prueba.
            }

            localStorage.setItem(
                STORAGE_KEY,
                JSON.stringify(demoRequests)
            );
        } catch (error) {
            console.error("Error al cargar datos de prueba:", error);
        }
    }

    function clear() {
        localStorage.removeItem(STORAGE_KEY);
        window.location.reload();
    }

    return { seed, clear, demoRequests };
})();

window.AppSeed.seed();
