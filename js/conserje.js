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

            <p>🟢 Activo</p>
        `;

        contenedor.appendChild(tarjeta);

    });

}