let torreSeleccionada = "A";
let equipoSeleccionado = "trotadora";
let temporizadorEntrenamiento = null;
let intervaloEstadoEquipos = null;
let solicitudEstadoEnCurso = null;
let ultimoEstadoEquipos = null;
let ultimaConsultaEstado = 0;

const INTERVALO_ESTADO_EQUIPOS_MS = 10000;
const CACHE_ESTADO_EQUIPOS_MS = 2500;
const TIMEOUT_API_MS = 12000;
const REINTENTOS_API = 2;

async function llamarAPI(datos) {
    const timer = `Google Apps Script ${Date.now()}`;

    actualizarEstadoConexion("🟡 Sincronizando...");
    console.time(timer);

    for (let intento = 1; intento <= REINTENTOS_API; intento++) {
        const controlador = new AbortController();
        const timeoutId = setTimeout(() => controlador.abort(), TIMEOUT_API_MS);

        try {
            const respuesta = await fetch(API_URL, {
                method: "POST",
                headers: {
                    "Content-Type": "text/plain;charset=utf-8"
                },
                body: JSON.stringify(datos),
                signal: controlador.signal
            });

            if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);

            const resultado = await respuesta.json();

            console.timeEnd(timer);
            mostrarUltimaSincronizacion();

            return resultado;

        } catch (error) {
            if (intento < REINTENTOS_API) {
                console.warn(`Intento ${intento} falló. Reintentando...`, error.message);
                await new Promise(resolve => setTimeout(resolve, 800));
                continue;
            }

            console.timeEnd(timer);
            actualizarEstadoConexion("🔴 Sin conexión");
            console.error("Error comunicando con Apps Script:", error);
            throw error;

        } finally {
            clearTimeout(timeoutId);
        }
    }
}

function actualizarEstadoConexion(mensaje) {
    const estadoConexion = document.getElementById("estadoConexion");

    if (estadoConexion) estadoConexion.textContent = mensaje;
}

function mostrarUltimaSincronizacion() {
    const estadoConexion = document.getElementById("estadoConexion");

    if (!estadoConexion) return;

    estadoConexion.textContent = `🟢 Última sincronización: ${new Date().toLocaleTimeString("es-CL", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
    })}`;
}

document.addEventListener("DOMContentLoaded", () => {
    crearBotonesTorres();
    cargarDepartamentos();
    crearBotonesEquipos();

    document.getElementById("nombre").addEventListener("input", validarFormulario);
    document.getElementById("departamento").addEventListener("change", validarFormulario);
    document.getElementById("btnIniciar").addEventListener("click", iniciarEntrenamiento);

    const entrenamiento = localStorage.getItem("entrenamientoActivo");

    actualizarEstadoEquipos({ forzar: true });
    iniciarActualizacionAutomaticaEstado();

    if (entrenamiento) {
        try {
            mostrarEntrenamiento(JSON.parse(entrenamiento));
        } catch (error) {
            localStorage.removeItem("entrenamientoActivo");
        }
    }

    validarFormulario();
});

function iniciarActualizacionAutomaticaEstado() {
    if (intervaloEstadoEquipos) clearInterval(intervaloEstadoEquipos);

    intervaloEstadoEquipos = setInterval(() => {
        actualizarEstadoEquipos();
    }, INTERVALO_ESTADO_EQUIPOS_MS);
}

function crearBotonesTorres() {
    const contenedor = document.querySelector(".torres");
    contenedor.innerHTML = "";

    TORRES.forEach((torre, indice) => {
        const boton = document.createElement("button");

        boton.textContent = torre;
        boton.className = "boton-torre";

        if (indice === 0) boton.classList.add("seleccionado");

        boton.onclick = () => {
            torreSeleccionada = torre;

            document.querySelectorAll(".boton-torre").forEach(b => {
                b.classList.remove("seleccionado");
            });

            boton.classList.add("seleccionado");
            validarFormulario();
        };

        contenedor.appendChild(boton);
    });
}

function cargarDepartamentos() {
    const select = document.getElementById("departamento");

    select.innerHTML = "<option value=''>Seleccione...</option>";

    DEPARTAMENTOS.forEach(dep => {
        const option = document.createElement("option");

        option.value = dep;
        option.textContent = dep;

        select.appendChild(option);
    });
}

function crearBotonesEquipos() {
    const contenedor = document.querySelector(".selector-equipos");
    contenedor.innerHTML = "";

    EQUIPOS.forEach((equipo, indice) => {
        const boton = document.createElement("button");

        boton.className = "boton-equipo";
        boton.innerHTML = `${equipo.icono} ${equipo.nombre}`;

        if (indice === 0) boton.classList.add("seleccionado");

        boton.onclick = () => {
            equipoSeleccionado = equipo.id;

            document.querySelectorAll(".boton-equipo").forEach(b => {
                b.classList.remove("seleccionado");
            });

            boton.classList.add("seleccionado");
            validarFormulario();
        };

        contenedor.appendChild(boton);
    });
}

function validarFormulario() {
    const nombre = document.getElementById("nombre").value.trim();
    const departamento = document.getElementById("departamento").value;

    document.getElementById("btnIniciar").disabled = !(nombre && departamento);
}

async function iniciarEntrenamiento() {
    const boton = document.getElementById("btnIniciar");

    boton.disabled = true;
    boton.textContent = "Registrando...";

    const entrenamiento = {
        accion: "iniciar",
        id: crypto.randomUUID(),
        nombre: document.getElementById("nombre").value.trim(),
        torre: torreSeleccionada,
        departamento: document.getElementById("departamento").value,
        equipo: EQUIPOS.find(e => e.id === equipoSeleccionado).nombre,
        inicio: new Date().toISOString()
    };

    try {
        const resultado = await llamarAPI(entrenamiento);

        if (!resultado.ok) {
            boton.disabled = false;
            boton.textContent = "Iniciar entrenamiento";
            alert(resultado.mensaje || "No fue posible registrar el entrenamiento.");
            return;
        }

        invalidarCacheEstadoEquipos();

        if (document.getElementById("contenedorEntrenamientos")) {
            limpiarFormularioRegistro(boton);
            await actualizarEstadoEquipos({ forzar: true });
        } else {
            localStorage.setItem("entrenamientoActivo", JSON.stringify(entrenamiento));
            mostrarEntrenamiento(entrenamiento);
            await actualizarEstadoEquipos({ forzar: true });
        }

    } catch (error) {
        boton.disabled = false;
        boton.textContent = "Iniciar entrenamiento";
        alert("Error de conexión con Google Sheets.");
    }
}

function limpiarFormularioRegistro(boton) {
    document.getElementById("nombre").value = "";
    document.getElementById("departamento").value = "";

    torreSeleccionada = "A";
    equipoSeleccionado = "trotadora";

    crearBotonesTorres();
    crearBotonesEquipos();
    cargarDepartamentos();

    boton.textContent = "Iniciar entrenamiento";
    boton.disabled = true;

    validarFormulario();
}

function mostrarEntrenamiento(datos) {
    document.querySelector(".formulario").style.display = "none";

    const tarjeta = document.getElementById("tarjetaEntrenamiento");
    tarjeta.style.display = "block";

    tarjeta.innerHTML = `
        <div class="formulario">
            <h2>🏋️ Entrenamiento activo</h2>
            <p><strong>👤</strong> ${datos.nombre}</p>
            <p><strong>🏢</strong> Torre ${datos.torre}</p>
            <p><strong>🚪</strong> Depto ${datos.departamento}</p>
            <p><strong>🏃</strong> ${datos.equipo}</p>
            <p><strong>🕒</strong> Inicio: ${new Date(datos.inicio).toLocaleTimeString("es-CL", {
                hour: "2-digit",
                minute: "2-digit"
            })}</p>
            <p><strong>⏱️</strong> Tiempo: <span id="tiempoEntrenamiento">00:00:00</span></p>
            <br>
            <button class="btn-iniciar" onclick="finalizarEntrenamiento()">
                Finalizar entrenamiento
            </button>
        </div>
    `;

    iniciarTemporizador(datos.inicio);
}

async function finalizarEntrenamiento() {
    if (!confirm("¿Finalizar entrenamiento?")) return;

    const boton = document.querySelector("#tarjetaEntrenamiento button");

    boton.disabled = true;
    boton.textContent = "Finalizando...";

    const entrenamientoGuardado = localStorage.getItem("entrenamientoActivo");

    if (!entrenamientoGuardado) {
        location.reload();
        return;
    }

    const entrenamiento = JSON.parse(entrenamientoGuardado);

    try {
        const resultado = await finalizarEntrenamientoAPI(entrenamiento.id);

        if (!resultado.ok) {
            boton.disabled = false;
            boton.textContent = "Finalizar entrenamiento";
            alert(resultado.mensaje || "No fue posible finalizar el entrenamiento.");
            return;
        }

        localStorage.removeItem("entrenamientoActivo");
        location.reload();

    } catch (error) {
        boton.disabled = false;
        boton.textContent = "Finalizar entrenamiento";
        alert("Error de conexión con Google Sheets.");
    }
}

function iniciarTemporizador(inicioISO) {
    if (temporizadorEntrenamiento) clearInterval(temporizadorEntrenamiento);

    actualizarTiempo(inicioISO);

    temporizadorEntrenamiento = setInterval(() => {
        actualizarTiempo(inicioISO);
    }, 1000);
}

function actualizarTiempo(inicioISO) {
    const elemento = document.getElementById("tiempoEntrenamiento");

    if (!elemento) return;

    const inicio = new Date(inicioISO);
    const diferencia = Math.max(0, new Date() - inicio);

    const horas = Math.floor(diferencia / 3600000);
    const minutos = Math.floor((diferencia % 3600000) / 60000);
    const segundos = Math.floor((diferencia % 60000) / 1000);

    elemento.textContent =
        `${String(horas).padStart(2, "0")}:${String(minutos).padStart(2, "0")}:${String(segundos).padStart(2, "0")}`;
}

async function obtenerEstadoEquipos(opciones = {}) {
    const ahora = Date.now();

    if (!opciones.forzar && ultimoEstadoEquipos && ahora - ultimaConsultaEstado < CACHE_ESTADO_EQUIPOS_MS) {
        return ultimoEstadoEquipos;
    }

    if (!opciones.forzar && solicitudEstadoEnCurso) {
        return solicitudEstadoEnCurso;
    }

    solicitudEstadoEnCurso = llamarAPI({ accion: "estado" })
        .then(estado => {
            ultimoEstadoEquipos = estado;
            ultimaConsultaEstado = Date.now();
            window.dispatchEvent(new CustomEvent("estado-equipos-actualizado", { detail: estado }));
            return estado;
        })
        .finally(() => {
            solicitudEstadoEnCurso = null;
        });

    return solicitudEstadoEnCurso;
}

function invalidarCacheEstadoEquipos() {
    ultimoEstadoEquipos = null;
    ultimaConsultaEstado = 0;
}

async function actualizarEstadoEquipos(opciones = {}) {
    try {
        const estado = await obtenerEstadoEquipos(opciones);

        verificarEntrenamientoActivo(estado);

        actualizarEquipo("estado-trotadora", estado.equipos.trotadora);
        actualizarEquipo("estado-bicicleta", estado.equipos.bicicleta);
        actualizarEquipo("estado-pesos", estado.equipos.pesos);

        actualizarBotonEquipo("trotadora", estado.equipos.trotadora);
        actualizarBotonEquipo("bicicleta", estado.equipos.bicicleta);
        actualizarBotonEquipo("pesos", estado.equipos.pesos);

    } catch (error) {
        console.error("No se pudo actualizar el estado:", error);
    }
}

function verificarEntrenamientoActivo(estado) {
    const entrenamientoGuardado = localStorage.getItem("entrenamientoActivo");

    if (!entrenamientoGuardado) return;

    let datos;

    try {
        datos = JSON.parse(entrenamientoGuardado);
    } catch (error) {
        localStorage.removeItem("entrenamientoActivo");
        return;
    }

    const sigueActivo = estado.entrenamientos.some(entrenamiento => entrenamiento.id === datos.id);
    const fueCerradoAutomaticamente =
        Array.isArray(estado.entrenamientosExpirados) && estado.entrenamientosExpirados.includes(datos.id);

    if (sigueActivo) return;

    localStorage.removeItem("entrenamientoActivo");

    if (fueCerradoAutomaticamente) {
        const minutosMaximos = estado.maxDuracionMinutos || "configurado";
        alert(`Tu entrenamiento fue cerrado automáticamente por cumplir el tiempo máximo permitido de ${minutosMaximos} minutos.`);
    } else {
        alert("Tu entrenamiento fue finalizado desde conserjería.");
    }

    location.reload();
}

function actualizarEquipo(id, ocupado) {
    const elemento = document.getElementById(id);

    if (!elemento) return;

    if (ocupado) {
        elemento.textContent = "En uso";
        elemento.classList.remove("disponible");
        elemento.classList.add("ocupado");
    } else {
        elemento.textContent = "Disponible";
        elemento.classList.remove("ocupado");
        elemento.classList.add("disponible");
    }
}

function actualizarBotonEquipo(idEquipo, ocupado) {
    const botones = document.querySelectorAll(".boton-equipo");

    botones.forEach((boton, indice) => {
        const equipo = EQUIPOS[indice];

        if (!equipo || equipo.id !== idEquipo) return;

        boton.disabled = ocupado;

        if (ocupado) {
            boton.classList.add("bloqueado");
            boton.title = "Equipo en uso";
        } else {
            boton.classList.remove("bloqueado");
            boton.title = "";
        }
    });
}

async function finalizarEntrenamientoAPI(id) {
    const resultado = await llamarAPI({
        accion: "finalizar",
        id: id
    });

    invalidarCacheEstadoEquipos();
    return resultado;
}