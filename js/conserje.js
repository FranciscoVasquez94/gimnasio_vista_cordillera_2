console.log("conserje.js cargado");

document.addEventListener("DOMContentLoaded", () => {

    console.log("DOMContentLoaded ejecutado");

    if (!document.getElementById("contenedorEntrenamientos")) {
        console.log("No existe contenedorEntrenamientos");
        return;
    }

    console.log("Existe contenedorEntrenamientos");

    actualizarVistaConserje();

    setInterval(actualizarVistaConserje, 5000);

});

async function actualizarVistaConserje() {

    const respuesta = await obtenerEstadoEquipos();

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

    <h3>${entrenamiento.equipo}</h3>

    <p>👤 ${entrenamiento.nombre}</p>

    <p>🏢 Torre ${entrenamiento.torre} - ${entrenamiento.departamento}</p>

    <p><strong>🟢 Activo hace</strong></p>

    <p class="tiempo-activo"
       data-inicio="${entrenamiento.inicio}">
       Calculando...
    </p>

    <button
    class="btn-finalizar-conserje"
    data-id="${entrenamiento.id}">

    Finalizar

</button>

`;

        contenedor.appendChild(tarjeta);

    });

    actualizarTiempos();

    document
.querySelectorAll(".btn-finalizar-conserje")
.forEach(boton => {

    boton.addEventListener("click", () => {

        finalizarDesdeConserje(
            boton.dataset.id
        );

    });

});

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
            `${horas} h ${minutosRestantes} min`;

    });

}

setInterval(actualizarTiempos,1000);

async function finalizarDesdeConserje(id){

    if(!confirm("¿Finalizar entrenamiento?"))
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