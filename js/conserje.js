console.log("conserje.js cargado");

document.addEventListener("DOMContentLoaded", () => {

    console.log("DOMContentLoaded ejecutado");

    if (!document.getElementById("contenedorEntrenamientos")) {
        console.log("No existe contenedorEntrenamientos");
        return;
    }

    console.log("Existe contenedorEntrenamientos");

    actualizarVistaConserje();

    setInterval(actualizarVistaConserje, 10000);

});

async function actualizarVistaConserje() {

    const respuesta = await obtenerEstadoEquipos();

    const titulo = document.querySelector(".entrenamientos-actuales h2");

const cantidad = respuesta.entrenamientos.length;

if (cantidad === 0)
    titulo.textContent = "Entrenamiento actual";

else if (cantidad === 1)
    titulo.textContent = "Entrenamiento actual (1 activo)";

else
    titulo.textContent =
        `Entrenamiento actual (${cantidad} activos)`;

    const contenedor = document.getElementById("contenedorEntrenamientos");

    if (respuesta.entrenamientos.length === 0) {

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

    <p class="tiempo-activo"
   data-inicio="${entrenamiento.inicio}">
   🟢 Activo hace...
</p>

    <button
    class="btn-finalizar-conserje"
    data-id="${entrenamiento.id}">

    Finalizar entrenamiento

</button>

`;

        contenedor.appendChild(tarjeta);

        const boton = tarjeta.querySelector(".btn-finalizar-conserje");

boton.addEventListener("click", () => {

    finalizarDesdeConserje(

        entrenamiento.id,

        entrenamiento.nombre,

        entrenamiento.equipo

    );

});

    });

    actualizarTiempos();

}

function actualizarTiempos() {

    document.querySelectorAll(".tiempo-activo").forEach(elemento => {

        const inicio = new Date(
            elemento.dataset.inicio
        );

        const ahora = new Date();

        const minutos = Math.floor(
            (ahora - inicio) / 60000
        );

        const horas = Math.floor(
            minutos / 60
        );

        const minutosRestantes =
            minutos % 60;

        elemento.textContent =
    `🟢 Activo hace ${horas} h ${minutosRestantes} min`;

    });

}

setInterval(actualizarTiempos,1000);

async function finalizarDesdeConserje(
    id,
    nombre,
    equipo
){

    if(
    !confirm(
        `¿Finalizar entrenamiento de ${nombre} en ${equipo}?`
    )
)
        return;

    const respuesta = await fetch(API_URL,{

        method:"POST",

        body:JSON.stringify({

            accion:"finalizar",

            id:id

        })

    });

    const resultado = await respuesta.json();

    if(!resultado.ok){

        alert("No fue posible finalizar.");

        return;

    }

    actualizarVistaConserje();

}

function obtenerIconoEquipo(equipo){

    if(equipo === "Trotadora")
        return "🏃";

    if(equipo === "Bicicleta")
        return "🚲";

    if(equipo === "Pesos libres")
        return "🏋️";

    return "";

}