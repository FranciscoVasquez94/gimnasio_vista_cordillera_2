let torreSeleccionada = "A";
let equipoSeleccionado = "trotadora";
let personasPesosLibres = 1;
let cuposPesosLibresDisponibles = 3;

let temporizadorEntrenamiento = null;
let intervaloEstadoEquipos = null;
let solicitudEstadoEnCurso = null;
let ultimoEstadoEquipos = null;
let ultimaConsultaEstado = 0;

const CAPACIDAD_PESOS_LIBRES = 3;

const INTERVALO_ESTADO_EQUIPOS_MS = 25000;
const CACHE_ESTADO_EQUIPOS_MS = 2500;
const TIMEOUT_API_MS = 12000;
const REINTENTOS_API = 2;

async function llamarAPI(datos) {
const timer = `Google Apps Script ${Date.now()}`;

actualizarEstadoConexion("🟡 Sincronizando...");
console.time(timer);

for (let intento = 1; intento <= REINTENTOS_API; intento++) {
    const controlador = new AbortController();

    const timeoutId = setTimeout(
        () => controlador.abort(),
        TIMEOUT_API_MS
    );

    try {
        const respuesta = await fetch(API_URL, {
            method: "POST",
            headers: {
                "Content-Type": "text/plain;charset=utf-8"
            },
            body: JSON.stringify(datos),
            signal: controlador.signal
        });

        if (!respuesta.ok) {
            throw new Error(`HTTP ${respuesta.status}`);
        }

        const resultado = await respuesta.json();

        console.timeEnd(timer);
        mostrarUltimaSincronizacion();

        return resultado;

    } catch (error) {
        if (intento < REINTENTOS_API) {
            console.warn(
                `Intento ${intento} falló. Reintentando...`,
                error.message
            );

            await new Promise(
                resolve => setTimeout(resolve, 800)
            );

            continue;
        }

        console.timeEnd(timer);

        actualizarEstadoConexion(
            "🔴 Sin conexión"
        );

        console.error(
            "Error comunicando con Apps Script:",
            error
        );

        throw error;

    } finally {
        clearTimeout(timeoutId);
    }
}

}

function actualizarEstadoConexion(mensaje) {
const estadoConexion =
document.getElementById("estadoConexion");

if (estadoConexion) {
    estadoConexion.textContent = mensaje;
}

}

function mostrarUltimaSincronizacion() {
const estadoConexion =
document.getElementById("estadoConexion");

if (!estadoConexion) return;

estadoConexion.textContent =
    `🟢 Última sincronización: ${new Date().toLocaleTimeString(
        "es-CL",
        {
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit"
        }
    )}`;

}

document.addEventListener("DOMContentLoaded", () => {
crearBotonesTorres();
cargarDepartamentos();
crearBotonesEquipos();

document
    .getElementById("nombre")
    .addEventListener(
        "input",
        validarFormulario
    );

document
    .getElementById("departamento")
    .addEventListener(
        "change",
        validarFormulario
    );

document
    .getElementById("btnIniciar")
    .addEventListener(
        "click",
        iniciarEntrenamiento
    );

const entrenamiento =
    localStorage.getItem(
        "entrenamientoActivo"
    );

actualizarEstadoEquipos({
    forzar: true
});

iniciarActualizacionAutomaticaEstado();

document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
        iniciarActualizacionAutomaticaEstado();
        actualizarEstadoEquipos();
    } else {
        if (intervaloEstadoEquipos) {
            clearInterval(intervaloEstadoEquipos);
            intervaloEstadoEquipos = null;
        }
    }
});

if (entrenamiento) {
    try {
        mostrarEntrenamiento(
            JSON.parse(entrenamiento)
        );
    } catch (error) {
        localStorage.removeItem(
            "entrenamientoActivo"
        );
    }
}

validarFormulario();

});

function iniciarActualizacionAutomaticaEstado() {
if (intervaloEstadoEquipos) {
clearInterval(
intervaloEstadoEquipos
);
}


intervaloEstadoEquipos =
    setInterval(() => {
        actualizarEstadoEquipos();
    }, INTERVALO_ESTADO_EQUIPOS_MS);


}

function crearBotonesTorres() {
const contenedor =
document.querySelector(".torres");


if (!contenedor) return;

contenedor.innerHTML = "";

TORRES.forEach((torre, indice) => {
    const boton =
        document.createElement("button");

    boton.type = "button";
    boton.textContent = torre;
    boton.className = "boton-torre";

    if (indice === 0) {
        boton.classList.add(
            "seleccionado"
        );
    }

    boton.onclick = () => {
        torreSeleccionada = torre;

        document
            .querySelectorAll(".boton-torre")
            .forEach(b => {
                b.classList.remove(
                    "seleccionado"
                );
            });

        boton.classList.add(
            "seleccionado"
        );

        validarFormulario();
    };

    contenedor.appendChild(boton);
});


}

function cargarDepartamentos() {
const select =
document.getElementById(
"departamento"
);


if (!select) return;

select.innerHTML =
    "<option value=''>Seleccione...</option>";

DEPARTAMENTOS.forEach(dep => {
    const option =
        document.createElement(
            "option"
        );

    option.value = dep;
    option.textContent = dep;

    select.appendChild(option);
});


}

function crearBotonesEquipos() {
const contenedor =
document.querySelector(
".selector-equipos"
);


if (!contenedor) return;

contenedor.innerHTML = "";

EQUIPOS.forEach((equipo, indice) => {
    const boton =
        document.createElement("button");

    boton.type = "button";
    boton.className =
        "boton-equipo";

    boton.innerHTML =
        `${equipo.icono} ${equipo.nombre}`;

    if (indice === 0) {
        boton.classList.add(
            "seleccionado"
        );
    }

    boton.onclick = () => {
        equipoSeleccionado =
            equipo.id;

        document
            .querySelectorAll(
                ".boton-equipo"
            )
            .forEach(b => {
                b.classList.remove(
                    "seleccionado"
                );
            });

        boton.classList.add(
            "seleccionado"
        );

        actualizarSelectorPersonasPesos();

        validarFormulario();
    };

    contenedor.appendChild(boton);
});

crearSelectorPersonasPesos();


}

function crearSelectorPersonasPesos() {
let contenedor =
document.getElementById(
"selectorPersonasPesos"
);


if (!contenedor) {
    contenedor =
        document.createElement("div");

    contenedor.id =
        "selectorPersonasPesos";

    contenedor.className =
        "selector-personas-pesos";

    const selectorEquipos =
        document.querySelector(
            ".selector-equipos"
        );

    if (!selectorEquipos) return;

    selectorEquipos.insertAdjacentElement(
        "afterend",
        contenedor
    );
}

contenedor.innerHTML = `
    <label for="cantidadPersonasPesos">
        👥 Personas en Pesos Libres
    </label>

    <div class="control-personas">
        <input
            id="cantidadPersonasPesos"
            type="number"
            min="1"
            max="${cuposPesosLibresDisponibles}"
            value="${personasPesosLibres}"
            step="1"
            inputmode="numeric">
    </div>

    <div
        id="cuposPesosLibres"
        class="cupos-pesos-libres">
    </div>
`;

const input =
    document.getElementById(
        "cantidadPersonasPesos"
    );

if (input) {
    input.addEventListener(
        "input",
        evento => {
            actualizarCantidadDesdeInput(
                evento.target
            );
        }
    );

    input.addEventListener(
        "change",
        evento => {
            actualizarCantidadDesdeInput(
                evento.target
            );
        }
    );
}

actualizarSelectorPersonasPesos();


}

function actualizarCantidadDesdeInput(input) {
if (!input) return;


if (
    cuposPesosLibresDisponibles <= 0
) {
    personasPesosLibres = 1;
    input.value = 1;
    input.max = 1;
    validarFormulario();
    return;
}

let cantidad =
    parseInt(
        input.value,
        10
    );

if (!Number.isFinite(cantidad)) {
    cantidad = 1;
}

cantidad =
    Math.min(
        cuposPesosLibresDisponibles,
        Math.max(1, cantidad)
    );

personasPesosLibres =
    cantidad;

input.value =
    cantidad;

input.max =
    cuposPesosLibresDisponibles;

validarFormulario();


}

function actualizarSelectorPersonasPesos() {
const contenedor =
document.getElementById(
"selectorPersonasPesos"
);


if (!contenedor) return;

const esPesosLibres =
    equipoSeleccionado === "pesos";

contenedor.style.display =
    esPesosLibres
        ? "block"
        : "none";

const input =
    document.getElementById(
        "cantidadPersonasPesos"
    );

if (input) {
    const maximo =
        Math.max(
            1,
            cuposPesosLibresDisponibles
        );

    input.min = 1;
    input.max = maximo;

    if (
        cuposPesosLibresDisponibles <= 0
    ) {
        input.value = 1;
        input.disabled = true;

    } else {
        input.disabled = false;

        personasPesosLibres =
            Math.min(
                personasPesosLibres,
                cuposPesosLibresDisponibles
            );

        if (
            personasPesosLibres < 1
        ) {
            personasPesosLibres = 1;
        }

        input.value =
            personasPesosLibres;
    }
}

actualizarTextoCuposPesosLibres();


}

function actualizarTextoCuposPesosLibres() {
const elemento =
document.getElementById(
"cuposPesosLibres"
);


if (!elemento) return;

if (
    cuposPesosLibresDisponibles <= 0
) {
    elemento.textContent =
        "Pesos libres está completo.";

    return;
}

elemento.textContent =
    cuposPesosLibresDisponibles === 1
        ? "Queda 1 cupo disponible."
        : `Quedan ${
            cuposPesosLibresDisponibles
        } cupos disponibles.`;


}

function validarFormulario() {
const nombreElemento =
document.getElementById("nombre");


const departamentoElemento =
    document.getElementById(
        "departamento"
    );

const boton =
    document.getElementById(
        "btnIniciar"
    );

if (
    !nombreElemento ||
    !departamentoElemento ||
    !boton
) {
    return;
}

const nombre =
    nombreElemento.value.trim();

const departamento =
    departamentoElemento.value;

let formularioValido =
    Boolean(
        nombre &&
        departamento
    );

if (
    equipoSeleccionado === "pesos"
) {
    formularioValido =
        formularioValido &&
        cuposPesosLibresDisponibles > 0 &&
        personasPesosLibres >= 1 &&
        personasPesosLibres <=
            cuposPesosLibresDisponibles;
}

boton.disabled =
    !formularioValido;


}

async function iniciarEntrenamiento() {
const boton =
document.getElementById(
"btnIniciar"
);


if (!boton) return;

boton.disabled = true;
boton.textContent =
    "Registrando...";

const equipo =
    EQUIPOS.find(
        e =>
            e.id ===
            equipoSeleccionado
    );

if (!equipo) {
    boton.disabled = false;
    boton.textContent =
        "Iniciar entrenamiento";

    return;
}

const cantidad =
    equipoSeleccionado === "pesos"
        ? Math.min(
            cuposPesosLibresDisponibles,
            Math.max(
                1,
                Number(
                    personasPesosLibres
                )
            )
        )
        : 1;

const entrenamiento = {
    accion: "iniciar",
    id: crypto.randomUUID(),

    nombre:
        document.getElementById(
            "nombre"
        ).value.trim(),

    torre:
        torreSeleccionada,

    departamento:
        document.getElementById(
            "departamento"
        ).value,

    equipo:
        equipo.nombre,

    personas:
        cantidad,

    inicio:
        new Date().toISOString()
};

try {
    const resultado =
        await llamarAPI(
            entrenamiento
        );

    if (!resultado.ok) {
        boton.disabled = false;

        boton.textContent =
            "Iniciar entrenamiento";

        alert(
            resultado.mensaje ||
            "No fue posible registrar el entrenamiento."
        );

        invalidarCacheEstadoEquipos();

        await actualizarEstadoEquipos({
            forzar: true
        });

        return;
    }

    invalidarCacheEstadoEquipos();

    if (
        document.getElementById(
            "contenedorEntrenamientos"
        )
    ) {
        limpiarFormularioRegistro(
            boton
        );

        await actualizarEstadoEquipos({
            forzar: true
        });

    } else {
        localStorage.setItem(
            "entrenamientoActivo",
            JSON.stringify(
                entrenamiento
            )
        );

        mostrarEntrenamiento(
            entrenamiento
        );

        await actualizarEstadoEquipos({
            forzar: true
        });
    }

} catch (error) {
    boton.disabled = false;

    boton.textContent =
        "Iniciar entrenamiento";

    alert(
        "Error de conexión con Google Sheets."
    );
}


}

function limpiarFormularioRegistro(
boton
) {
document.getElementById(
"nombre"
).value = "";


document.getElementById(
    "departamento"
).value = "";

torreSeleccionada = "A";
equipoSeleccionado = "trotadora";
personasPesosLibres = 1;

crearBotonesTorres();
crearBotonesEquipos();
cargarDepartamentos();

boton.textContent =
    "Iniciar entrenamiento";

boton.disabled = true;

validarFormulario();


}

function mostrarEntrenamiento(
datos
) {
const formulario =
document.querySelector(
".formulario"
);


if (formulario) {
    formulario.style.display =
        "none";
}

const tarjeta =
    document.getElementById(
        "tarjetaEntrenamiento"
    );

if (!tarjeta) return;

tarjeta.style.display =
    "block";

const cantidad =
    Number(datos.personas);

const cantidadPersonas =
    datos.equipo === "Pesos libres"
        ? `
            <p>
                <strong>👥</strong>
                ${Number.isInteger(cantidad) &&
                cantidad >= 1 &&
                cantidad <= 3
                    ? cantidad
                    : 1}
                ${
                    cantidad === 1
                        ? "persona"
                        : "personas"
                }
            </p>
        `
        : "";

tarjeta.innerHTML = `
    <div class="formulario">
        <h2>🏋️ Entrenamiento activo</h2>

        <p>
            <strong>👤</strong>
            ${datos.nombre}
        </p>

        <p>
            <strong>🏢</strong>
            Torre ${datos.torre}
        </p>

        <p>
            <strong>🚪</strong>
            Depto ${datos.departamento}
        </p>

        <p>
            <strong>🏃</strong>
            ${datos.equipo}
        </p>

        ${cantidadPersonas}

        <p>
            <strong>🕒</strong>
            Inicio:
            ${new Date(
                datos.inicio
            ).toLocaleTimeString(
                "es-CL",
                {
                    hour: "2-digit",
                    minute: "2-digit"
                }
            )}
        </p>

        <p>
            <strong>⏱️</strong>
            Tiempo:
            <span id="tiempoEntrenamiento">
                00:00:00
            </span>
        </p>

        <br>

        <button
            class="btn-iniciar"
            onclick="finalizarEntrenamiento()">
            Finalizar entrenamiento
        </button>
    </div>
`;

iniciarTemporizador(
    datos.inicio
);


}

async function finalizarEntrenamiento() {
if (
!confirm(
"¿Finalizar entrenamiento?"
)
) {
return;
}


const boton =
    document.querySelector(
        "#tarjetaEntrenamiento button"
    );

if (boton) {
    boton.disabled = true;
    boton.textContent =
        "Finalizando...";
}

const entrenamientoGuardado =
    localStorage.getItem(
        "entrenamientoActivo"
    );

if (!entrenamientoGuardado) {
    location.reload();
    return;
}

const entrenamiento =
    JSON.parse(
        entrenamientoGuardado
    );

try {
    const resultado =
        await finalizarEntrenamientoAPI(
            entrenamiento.id
        );

    if (!resultado.ok) {
        if (boton) {
            boton.disabled = false;

            boton.textContent =
                "Finalizar entrenamiento";
        }

        alert(
            resultado.mensaje ||
            "No fue posible finalizar el entrenamiento."
        );

        return;
    }

    localStorage.removeItem(
        "entrenamientoActivo"
    );

    alert(
        "Entrenamiento cerrado satisfactoriamente."
    );

    location.reload();

} catch (error) {
    if (boton) {
        boton.disabled = false;

        boton.textContent =
            "Finalizar entrenamiento";
    }

    alert(
        "Error de conexión con Google Sheets."
    );
}


}

function iniciarTemporizador(
inicioISO
) {
if (temporizadorEntrenamiento) {
clearInterval(
temporizadorEntrenamiento
);
}


actualizarTiempo(
    inicioISO
);

temporizadorEntrenamiento =
    setInterval(
        () => {
            actualizarTiempo(
                inicioISO
            );
        },
        1000
    );


}

function actualizarTiempo(
inicioISO
) {
const elemento =
document.getElementById(
"tiempoEntrenamiento"
);


if (!elemento) return;

const inicio =
    new Date(inicioISO);

const diferencia =
    Math.max(
        0,
        new Date() - inicio
    );

const horas =
    Math.floor(
        diferencia /
        3600000
    );

const minutos =
    Math.floor(
        (
            diferencia %
            3600000
        ) / 60000
    );

const segundos =
    Math.floor(
        (
            diferencia %
            60000
        ) / 1000
    );

elemento.textContent =
    `${String(horas).padStart(
        2,
        "0"
    )}:` +
    `${String(minutos).padStart(
        2,
        "0"
    )}:` +
    `${String(segundos).padStart(
        2,
        "0"
    )}`;


}

async function obtenerEstadoEquipos(
opciones = {}
) {
const ahora =
Date.now();


if (
    !opciones.forzar &&
    ultimoEstadoEquipos &&
    ahora -
        ultimaConsultaEstado <
        CACHE_ESTADO_EQUIPOS_MS
) {
    return ultimoEstadoEquipos;
}

if (
    !opciones.forzar &&
    solicitudEstadoEnCurso
) {
    return solicitudEstadoEnCurso;
}

solicitudEstadoEnCurso =
    llamarAPI({
        accion: "estado"
    })
        .then(estado => {
            ultimoEstadoEquipos =
                estado;

            ultimaConsultaEstado =
                Date.now();

            window.dispatchEvent(
                new CustomEvent(
                    "estado-equipos-actualizado",
                    {
                        detail: estado
                    }
                )
            );

            return estado;
        })
        .finally(() => {
            solicitudEstadoEnCurso =
                null;
        });

return solicitudEstadoEnCurso;


}

function invalidarCacheEstadoEquipos() {
ultimoEstadoEquipos = null;
ultimaConsultaEstado = 0;
}

async function actualizarEstadoEquipos(
opciones = {}
) {
try {
const estado =
await obtenerEstadoEquipos(
opciones
);


    if (
        !document.getElementById(
            "contenedorEntrenamientos"
        )
    ) {
        verificarEntrenamientoActivo(
            estado
        );
    }

    actualizarEquipo(
        "estado-trotadora",
        estado.equipos.trotadora
    );

    actualizarEquipo(
        "estado-bicicleta",
        estado.equipos.bicicleta
    );

    actualizarEquipo(
        "estado-pesos",
        estado.equipos.pesos
    );

    actualizarBotonEquipo(
        "trotadora",
        estado.equipos.trotadora
    );

    actualizarBotonEquipo(
        "bicicleta",
        estado.equipos.bicicleta
    );

    actualizarBotonEquipo(
        "pesos",
        estado.equipos.pesos
    );

    actualizarCuposPesosLibres(
        estado
    );

    /*
     * Importante:
     * calculamos siempre el total desde
     * los entrenamientos recibidos.
     *
     * No dependemos de estado.usuariosActuales.
     */
    const usuariosActuales =
        calcularUsuariosActuales(
            estado
        );

    actualizarUsuariosActuales(
        usuariosActuales
    );

    validarFormulario();

} catch (error) {
    console.error(
        "No se pudo actualizar el estado:",
        error
    );
}


}

function actualizarUsuariosActuales(
cantidad
) {
const elemento =
document.getElementById(
"usuarios-actuales"
);


if (!elemento) return;

elemento.textContent =
    cantidad === 1
        ? "1 Persona"
        : `${cantidad} Personas`;


}

function calcularUsuariosActuales(
estado
) {
let total = 0;


if (
    !Array.isArray(
        estado.entrenamientos
    )
) {
    return 0;
}

estado.entrenamientos.forEach(
    entrenamiento => {
        if (
            entrenamiento.equipo ===
            "Trotadora"
        ) {
            total += 1;
            return;
        }

        if (
            entrenamiento.equipo ===
            "Bicicleta"
        ) {
            total += 1;
            return;
        }

        if (
            entrenamiento.equipo ===
            "Pesos libres"
        ) {
            const personas =
                Number(
                    entrenamiento.personas
                );

            if (
                Number.isInteger(
                    personas
                ) &&
                personas >= 1 &&
                personas <=
                    CAPACIDAD_PESOS_LIBRES
            ) {
                total += personas;
            } else {
                total += 1;
            }
        }
    }
);

return total;


}

function obtenerPersonasPesosLibresOcupadas(
estado
) {
if (
!Array.isArray(
estado.entrenamientos
)
) {
return 0;
}


return estado.entrenamientos
    .filter(
        entrenamiento =>
            entrenamiento.equipo ===
            "Pesos libres"
    )
    .reduce(
        (
            total,
            entrenamiento
        ) => {
            const personas =
                Number(
                    entrenamiento.personas
                );

            return total + (
                Number.isInteger(
                    personas
                ) &&
                personas >= 1 &&
                personas <=
                    CAPACIDAD_PESOS_LIBRES
                    ? personas
                    : 1
            );
        },
        0
    );


}

function actualizarCuposPesosLibres(
estado
) {
const ocupados =
    typeof estado?.personasPesosOcupadas === "number"
        ? estado.personasPesosOcupadas
        : obtenerPersonasPesosLibresOcupadas(
            estado
        );

cuposPesosLibresDisponibles =
    typeof estado?.cuposPesosDisponibles === "number"
        ? estado.cuposPesosDisponibles
        : Math.max(
            0,
            CAPACIDAD_PESOS_LIBRES -
            ocupados
        );

const boton =
    [
        ...document.querySelectorAll(
            ".boton-equipo"
        )
    ].find(
        boton =>
            boton.textContent.includes(
                "Pesos libres"
            )
    );

if (boton) {
    boton.disabled =
        cuposPesosLibresDisponibles === 0;

    boton.classList.toggle(
        "bloqueado",
        cuposPesosLibresDisponibles === 0
    );

    boton.title =
        cuposPesosLibresDisponibles === 0
            ? "Pesos libres está completo"
            : `${cuposPesosLibresDisponibles} ${
                cuposPesosLibresDisponibles === 1
                    ? "cupo"
                    : "cupos"
            } disponible${
                cuposPesosLibresDisponibles === 1
                    ? ""
                    : "s"
            }`;
}

if (
    cuposPesosLibresDisponibles > 0
) {
    personasPesosLibres =
        Math.min(
            Math.max(
                1,
                personasPesosLibres
            ),
            cuposPesosLibresDisponibles
        );
} else {
    personasPesosLibres = 1;
}

actualizarSelectorPersonasPesos();
validarFormulario();


}

function verificarEntrenamientoActivo(
estado
) {
const entrenamientoGuardado =
localStorage.getItem(
"entrenamientoActivo"
);


if (!entrenamientoGuardado) return;

let datos;

try {
    datos =
        JSON.parse(
            entrenamientoGuardado
        );

} catch (error) {
    localStorage.removeItem(
        "entrenamientoActivo"
    );

    return;
}

const sigueActivo =
    Array.isArray(
        estado.entrenamientos
    ) &&
    estado.entrenamientos.some(
        entrenamiento =>
            entrenamiento.id ===
            datos.id
    );

if (sigueActivo) return;

const entrenamientoFinalizado =
    obtenerEntrenamientoFinalizado(
        estado,
        datos.id
    );

const fueCerradoAutomaticamente =
    (
        Array.isArray(
            estado.entrenamientosExpirados
        ) &&
        estado.entrenamientosExpirados.includes(
            datos.id
        )
    ) ||
    entrenamientoFinalizado?.estado ===
        "FINALIZADO_AUTO";

localStorage.removeItem(
    "entrenamientoActivo"
);

if (
    fueCerradoAutomaticamente
) {
    const minutosMaximos =
        estado.maxDuracionMinutos ||
        "configurado";

    alert(
        `Tu entrenamiento fue cerrado automáticamente ` +
        `por sobrepasar el límite de ` +
        `${minutosMaximos} minutos.`
    );

} else {
    alert(
        "Tu entrenamiento fue cerrado desde conserjería."
    );
}

location.reload();


}

function obtenerEntrenamientoFinalizado(
estado,
id
) {
if (
!Array.isArray(
estado.entrenamientosFinalizados
)
) {
return null;
}


return estado
    .entrenamientosFinalizados
    .find(
        entrenamiento =>
            entrenamiento.id === id
    ) || null;


}

function actualizarEquipo(
id,
ocupado
) {
const elemento =
document.getElementById(id);


if (!elemento) return;

if (ocupado) {
    elemento.textContent =
        "En uso";

    elemento.classList.remove(
        "disponible"
    );

    elemento.classList.add(
        "ocupado"
    );

} else {
    elemento.textContent =
        "Disponible";

    elemento.classList.remove(
        "ocupado"
    );

    elemento.classList.add(
        "disponible"
    );
}


}

function actualizarBotonEquipo(
idEquipo,
ocupado
) {
const botones =
document.querySelectorAll(
".boton-equipo"
);


botones.forEach(
    (boton, indice) => {
        const equipo =
            EQUIPOS[indice];

        if (
            !equipo ||
            equipo.id !==
                idEquipo
        ) {
            return;
        }

        if (
            idEquipo === "pesos"
        ) {
            return;
        }

        boton.disabled =
            ocupado;

        if (ocupado) {
            boton.classList.add(
                "bloqueado"
            );

            boton.title =
                "Equipo en uso";

        } else {
            boton.classList.remove(
                "bloqueado"
            );

            boton.title = "";
        }
    }
);


}

async function finalizarEntrenamientoAPI(
id
) {
const resultado =
await llamarAPI({
accion: "finalizar",
id: id
});

invalidarCacheEstadoEquipos();

return resultado;

}
