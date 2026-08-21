let intervaloConserje = null;

document.addEventListener("DOMContentLoaded", () => {
    if (!document.getElementById("contenedorEntrenamientos")) return;

    actualizarVistaConserje();

    intervaloConserje = setInterval(actualizarVistaConserje, 15000);

    setInterval(actualizarTiempos, 1000);
});

async function actualizarVistaConserje() {
    try {
        const respuesta = await obtenerEstadoEquipos();

        const titulo = document.querySelector(".entrenamientos-actuales h2");
        const contenedor = document.getElementById("contenedorEntrenamientos");

        if (!titulo || !contenedor) return;

        const cantidad = respuesta.entrenamientos.length;

        titulo.textContent =
            cantidad === 0
                ? "Entrenamiento actual"
                : cantidad === 1
                    ? "Entrenamiento actual (1 activo)"
                    : `Entrenamiento actual (${cantidad} activos)`;

        if (cantidad === 0) {
            contenedor.innerHTML = `
                <p class="sin-entrenamientos">
                    Sin entrenamientos activos
                </p>
            `;
            return;
        }

        contenedor.innerHTML = "";

        respuesta.entrenamientos.forEach(entrenamiento => {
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

                <button class="btn-finalizar-conserje">
                    Finalizar entrenamiento
                </button>
            `;

            const boton = tarjeta.querySelector(".btn-finalizar-conserje");

            boton.addEventListener("click", () => {
                finalizarDesdeConserje(
                    entrenamiento.id,
                    entrenamiento.nombre,
                    entrenamiento.equipo
                );
            });

            contenedor.appendChild(tarjeta);
        });

        actualizarTiempos();

    } catch (error) {
        console.error("No se pudo actualizar la vista de conserjería:", error);
    }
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

        elemento.textContent =
            `🟢 Activo hace ${horas} h ${minutos} min ${segundos} s`;
    });
}

async function finalizarDesdeConserje(id, nombre, equipo) {
    if (!confirm(`¿Finalizar entrenamiento de ${nombre} en ${equipo}?`)) return;

    try {
        const resultado = await llamarAPI({
            accion: "finalizar",
            id: id
        });

        if (!resultado.ok) {
            alert(resultado.mensaje || "No fue posible finalizar.");
            return;
        }

        await actualizarVistaConserje();
        await actualizarEstadoEquipos();

    } catch (error) {
        console.error(error);
        alert("No fue posible comunicarse con el servidor.");
    }
}

function obtenerIconoEquipo(equipo) {
    if (equipo === "Trotadora") return "🏃";
    if (equipo === "Bicicleta") return "🚲";
    if (equipo === "Pesos libres") return "🏋️";
    return "";
}