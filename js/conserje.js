let intervaloTiemposConserje = null;
const entrenamientosExpiradosNotificados = new Set(
    JSON.parse(sessionStorage.getItem("entrenamientosExpiradosNotificados") || "[]")
);

document.addEventListener("DOMContentLoaded", () => {
    if (!document.getElementById("contenedorEntrenamientos")) return;

    actualizarVistaConserje({ forzar: true });

    window.addEventListener("estado-equipos-actualizado", event => {
        renderizarVistaConserje(event.detail);
    });

    if (!intervaloTiemposConserje) {
        intervaloTiemposConserje = setInterval(actualizarTiempos, 1000);
    }
});

async function actualizarVistaConserje(opciones = {}) {
    try {
        const respuesta = await obtenerEstadoEquipos(opciones);
        renderizarVistaConserje(respuesta);

    } catch (error) {
        console.error("No se pudo actualizar la vista de conserjería:", error);
    }
}

function renderizarVistaConserje(respuesta) {
    const titulo = document.querySelector(".entrenamientos-actuales h2");
    const contenedor = document.getElementById("contenedorEntrenamientos");

    if (!titulo || !contenedor) return;

    const entrenamientos = Array.isArray(respuesta.entrenamientos) ? respuesta.entrenamientos : [];
    const cantidad = entrenamientos.length;

    titulo.textContent =
        cantidad === 0
            ? "Entrenamiento actual"
            : cantidad === 1
                ? "Entrenamiento actual (1 activo)"
                : `Entrenamiento actual (${cantidad} activos)`;

    notificarEntrenamientosExpirados(respuesta);

    if (cantidad === 0) {
        contenedor.innerHTML = `
            <p class="sin-entrenamientos">
                Sin entrenamientos activos
            </p>
        `;
        return;
    }

    contenedor.innerHTML = "";

    entrenamientos.forEach(entrenamiento => {
        const tarjeta = document.createElement("div");

        tarjeta.className = "tarjeta-entrenamiento";
        tarjeta.innerHTML = `
            <div class="cabecera-tarjeta">
                ${obtenerIconoEquipo(entrenamiento.equipo)}
                ${entrenamiento.equipo}
            </div>

            <div class="dato-tarjeta">
                <span class="icono">👤</span>
                <span>${entrenamiento.nombre}</span>
            </div>

            <div class="dato-tarjeta">
                <span class="icono">🏢</span>
                <span>Torre ${entrenamiento.torre} - ${entrenamiento.departamento}</span>
            </div>

            <p class="tiempo-activo" data-inicio="${entrenamiento.inicio}">
                🟢 Activo hace...
            </p>

            <button class="btn-finalizar-conserje" data-id="${entrenamiento.id}">
                Finalizar entrenamiento
            </button>
        `;

        const boton = tarjeta.querySelector(".btn-finalizar-conserje");

        boton.addEventListener("click", () => {
            finalizarDesdeConserje(entrenamiento.id, entrenamiento.nombre, entrenamiento.equipo);
        });

        contenedor.appendChild(tarjeta);
    });

    actualizarTiempos();
}

function notificarEntrenamientosExpirados(respuesta) {
    if (!Array.isArray(respuesta.entrenamientosExpirados) || respuesta.entrenamientosExpirados.length === 0) return;

    const finalizados = Array.isArray(respuesta.entrenamientosFinalizados)
        ? respuesta.entrenamientosFinalizados
        : [];

    respuesta.entrenamientosExpirados.forEach(id => {
        if (entrenamientosExpiradosNotificados.has(id)) return;

        entrenamientosExpiradosNotificados.add(id);
        const entrenamiento = finalizados.find(e => e.id === id);
        const minutosMaximos = respuesta.maxDuracionMinutos || "configurado";

        if (entrenamiento) {
            alert(
                `El entrenamiento de ${entrenamiento.nombre}, Torre ${entrenamiento.torre}, Depto ${entrenamiento.departamento}, se cerró automáticamente por cumplir el máximo de tiempo de ${minutosMaximos} minutos.`
            );
        }
    });

    sessionStorage.setItem(
        "entrenamientosExpiradosNotificados",
        JSON.stringify([...entrenamientosExpiradosNotificados])
    );
}

function actualizarTiempos() {
    document.querySelectorAll(".tiempo-activo").forEach(elemento => {
        const inicio = new Date(elemento.dataset.inicio);

        if (isNaN(inicio.getTime())) {
            elemento.textContent = "🟢 Tiempo no disponible";
            return;
        }

        const diferencia = Math.max(0, new Date() - inicio);
        const horas = Math.floor(diferencia / 3600000);
        const minutos = Math.floor((diferencia % 3600000) / 60000);
        const segundos = Math.floor((diferencia % 60000) / 1000);

        elemento.textContent = `🟢 Activo hace ${horas} h ${minutos} min ${segundos} s`;
    });
}

async function finalizarDesdeConserje(id, nombre, equipo) {
    if (!confirm(`¿Finalizar entrenamiento de ${nombre} en ${equipo}?`)) return;

    const boton = document.querySelector(`.btn-finalizar-conserje[data-id="${id}"]`);

    if (boton) {
        boton.disabled = true;
        boton.textContent = "Finalizando...";
    }

    try {
        const resultado = await finalizarEntrenamientoAPI(id);

        if (!resultado.ok) {
            alert(resultado.mensaje || "No fue posible finalizar.");

            if (boton) {
                boton.disabled = false;
                boton.textContent = "Finalizar entrenamiento";
            }

            return;
        }

        await actualizarEstadoEquipos({ forzar: true });

    } catch (error) {
        console.error(error);
        alert("No fue posible comunicarse con el servidor.");

        if (boton) {
            boton.disabled = false;
            boton.textContent = "Finalizar entrenamiento";
        }
    }
}

function obtenerIconoEquipo(equipo) {
    if (equipo === "Trotadora") return "🏃";
    if (equipo === "Bicicleta") return "🚲";
    if (equipo === "Pesos libres") return "🏋️";
    return "";
}