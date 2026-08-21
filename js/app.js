let torreSeleccionada = "A";
let equipoSeleccionado = "trotadora";
let temporizadorEntrenamiento = null;

async function llamarAPI(datos) {
    const timer = `Google Apps Script ${Date.now()}`;
    const estadoConexion = document.getElementById("estadoConexion");

    if (estadoConexion) estadoConexion.textContent = "🟡 Sincronizando...";

    console.time(timer);

    try {
        const respuesta = await fetch(API_URL, {
            method: "POST",
            body: JSON.stringify(datos)
        });

        if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);

        const resultado = await respuesta.json();

        console.timeEnd(timer);

        if (estadoConexion) {
            estadoConexion.textContent = `🟢 Última sincronización: ${new Date().toLocaleTimeString("es-CL", {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit"
            })}`;
        }

        return resultado;

    } catch (error) {
        console.timeEnd(timer);

        if (estadoConexion) estadoConexion.textContent = "🔴 Sin conexión";

        console.error("Error comunicando con Apps Script:", error);
        throw error;
    }
}

document.addEventListener("DOMContentLoaded", () => {
    crearBotonesTorres();
    cargarDepartamentos();
    crearBotonesEquipos();

    document.getElementById("nombre").addEventListener("input", validarFormulario);
    document.getElementById("departamento").addEventListener("change", validarFormulario);
    document.getElementById("btnIniciar").addEventListener("click", iniciarEntrenamiento);

    const entrenamiento = localStorage.getItem("entrenamientoActivo");

    actualizarEstadoEquipos();

    setInterval(actualizarEstadoEquipos, 15000);

    if (entrenamiento) {
        try {
            mostrarEntrenamiento(JSON.parse(entrenamiento));
        } catch (error) {
            localStorage.removeItem("entrenamientoActivo");
        }
    }

    validarFormulario();
});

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

        if (document.getElementById("contenedorEntrenamientos")) {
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
            await actualizarEstadoEquipos();

            if (typeof actualizarVistaConserje === "function") {
                actualizarVistaConserje();
            }

        } else {
            localStorage.setItem("entrenamientoActivo", JSON.stringify(entrenamiento));
            mostrarEntrenamiento(entrenamiento);
            await actualizarEstadoEquipos();
        }

    } catch (error) {
        boton.disabled = false;
        boton.textContent = "Iniciar entrenamiento";
        alert("Error de conexión con Google Sheets.");
    }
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
            <p><strong>⏱️</strong> Tiempo: <span id="tiempoEntrenamiento">00:00</span></p>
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
        const resultado = await llamarAPI({
            accion: "finalizar",
            id: entrenamiento.id
        });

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

async function obtenerEstadoEquipos() {
    return await llamarAPI({ accion: "estado" });
}

async function actualizarEstadoEquipos() {
    try {
        const estado = await obtenerEstadoEquipos();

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

    const sigueActivo = estado.entrenamientos.some(
        entrenamiento => entrenamiento.id === datos.id
    );

    if (sigueActivo) return;

    localStorage.removeItem("entrenamientoActivo");

    alert("Tu entrenamiento ya no está activo.");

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