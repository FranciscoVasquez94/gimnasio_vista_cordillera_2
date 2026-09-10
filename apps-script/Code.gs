const MAX_DURACION_ENTRENAMIENTO_MINUTOS = 2;
const ID_SPREADSHEET = "1erle_N0lhMNMEJvFGTy39faeznRMU_N0TBpgdXN4BMo";
const NOMBRE_HOJA = "Entrenamientos";
const ESTADO_ACTIVO = "ACTIVO";
const ESTADO_FINALIZADO = "FINALIZADO";
const ESTADO_FINALIZADO_AUTO = "FINALIZADO_AUTO";
const MINUTOS_VISIBILIDAD_FINALIZADOS = 10;
const CAPACIDAD_PESOS_LIBRES = 3;

const COLUMNAS = {
  ID: 0,
  INICIO: 1,
  FIN: 2,
  DURACION: 3,
  NOMBRE: 4,
  TORRE: 5,
  DEPARTAMENTO: 6,
  EQUIPO: 7,
  ESTADO: 8,
  PERSONAS: 9
};

function obtenerHoja() {
  return SpreadsheetApp.openById(ID_SPREADSHEET).getSheetByName(NOMBRE_HOJA);
}

function respuestaJSON(datos) {
  return ContentService
    .createTextOutput(JSON.stringify(datos))
    .setMimeType(ContentService.MimeType.JSON);
}

function convertirFecha(valor) {
  if (valor instanceof Date && !isNaN(valor.getTime())) return valor;

  if (typeof valor === "number") {
    const fecha = new Date(valor);
    return isNaN(fecha.getTime()) ? null : fecha;
  }

  if (typeof valor !== "string") return null;

  const texto = valor.trim();
  const partes = texto.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})[ T](\d{1,2}):(\d{2})(?::(\d{2}))?$/);

  if (partes) {
    const fecha = new Date(
      Number(partes[3]),
      Number(partes[2]) - 1,
      Number(partes[1]),
      Number(partes[4]),
      Number(partes[5]),
      Number(partes[6] || 0)
    );

    return isNaN(fecha.getTime()) ? null : fecha;
  }

  const fechaISO = new Date(texto);
  return isNaN(fechaISO.getTime()) ? null : fechaISO;
}

function calcularDuracion(inicio, fin) {
  return (fin.getTime() - inicio.getTime()) / 86400000;
}

function leerFilas(hoja) {
  const ultimaFila = hoja.getLastRow();

  if (ultimaFila < 1) return [];

  return hoja.getRange(1, 1, ultimaFila, hoja.getLastColumn()).getValues();
}

function obtenerPersonasFila(fila) {
  const p = Number(fila[COLUMNAS.PERSONAS]);
  return (Number.isInteger(p) && p >= 1 && p <= CAPACIDAD_PESOS_LIBRES) ? p : 1;
}

function cerrarEntrenamientosExpirados(hoja, filas) {
  const datos = filas || leerFilas(hoja);
  const ahora = new Date();
  const expirados = [];
  const finalizados = [];
  let huboCambios = false;

  for (let i = 1; i < datos.length; i++) {
    if (datos[i][COLUMNAS.ESTADO] !== ESTADO_ACTIVO) continue;

    const inicio = convertirFecha(datos[i][COLUMNAS.INICIO]);
    if (!inicio) continue;

    const minutos = (ahora.getTime() - inicio.getTime()) / 60000;

    if (minutos >= MAX_DURACION_ENTRENAMIENTO_MINUTOS) {
      datos[i][COLUMNAS.INICIO] = inicio;
      datos[i][COLUMNAS.FIN] = ahora;
      datos[i][COLUMNAS.DURACION] = calcularDuracion(inicio, ahora);
      datos[i][COLUMNAS.ESTADO] = ESTADO_FINALIZADO_AUTO;
      expirados.push(String(datos[i][COLUMNAS.ID]));
      finalizados.push(crearResumenFinalizado(datos[i], ESTADO_FINALIZADO_AUTO));
      huboCambios = true;
    }
  }

  // Escritura por lote (batch update) para acelerar tiempos de respuesta
  if (huboCambios && datos.length > 0) {
    hoja.getRange(1, 1, datos.length, datos[0].length).setValues(datos);
    if (datos.length >= 2) {
      hoja.getRange(2, COLUMNAS.DURACION + 1, datos.length - 1, 1).setNumberFormat("[hh]:mm:ss");
    }
  }

  return {
    ids: expirados,
    entrenamientos: finalizados
  };
}

function crearResumenFinalizado(fila, estado) {
  return {
    id: String(fila[COLUMNAS.ID]),
    nombre: fila[COLUMNAS.NOMBRE],
    torre: fila[COLUMNAS.TORRE],
    departamento: fila[COLUMNAS.DEPARTAMENTO],
    equipo: fila[COLUMNAS.EQUIPO],
    personas: obtenerPersonasFila(fila),
    estado: estado || fila[COLUMNAS.ESTADO]
  };
}

function esFinalizadoReciente(fila, ahora) {
  if (fila[COLUMNAS.ESTADO] !== ESTADO_FINALIZADO && fila[COLUMNAS.ESTADO] !== ESTADO_FINALIZADO_AUTO) return false;

  const fin = convertirFecha(fila[COLUMNAS.FIN]);
  if (!fin) return false;

  const minutos = (ahora.getTime() - fin.getTime()) / 60000;
  return minutos <= MINUTOS_VISIBILIDAD_FINALIZADOS;
}

function construirRespuestaEstado(filas, expirados) {
  const respuesta = {
    equipos: {
      trotadora: false,
      bicicleta: false,
      pesos: false
    },
    entrenamientos: [],
    entrenamientosExpirados: expirados ? expirados.ids : [],
    entrenamientosFinalizados: expirados ? expirados.entrenamientos : [],
    maxDuracionMinutos: MAX_DURACION_ENTRENAMIENTO_MINUTOS,
    personasPesosOcupadas: 0,
    cuposPesosDisponibles: CAPACIDAD_PESOS_LIBRES
  };

  const ahora = new Date();
  let personasPesosOcupadas = 0;

  for (let i = 1; i < filas.length; i++) {
    if (esFinalizadoReciente(filas[i], ahora)) {
      const yaIncluido = respuesta.entrenamientosFinalizados.some(
        entrenamiento => entrenamiento.id === String(filas[i][COLUMNAS.ID])
      );

      if (!yaIncluido) respuesta.entrenamientosFinalizados.push(crearResumenFinalizado(filas[i]));
      continue;
    }

    if (filas[i][COLUMNAS.ESTADO] !== ESTADO_ACTIVO) continue;

    const inicio = convertirFecha(filas[i][COLUMNAS.INICIO]);
    if (!inicio) continue;

    const personas = obtenerPersonasFila(filas[i]);

    respuesta.entrenamientos.push({
      id: String(filas[i][COLUMNAS.ID]),
      inicio: inicio.toISOString(),
      nombre: filas[i][COLUMNAS.NOMBRE],
      torre: filas[i][COLUMNAS.TORRE],
      departamento: filas[i][COLUMNAS.DEPARTAMENTO],
      equipo: filas[i][COLUMNAS.EQUIPO],
      personas: personas
    });

    if (filas[i][COLUMNAS.EQUIPO] === "Trotadora") respuesta.equipos.trotadora = true;
    if (filas[i][COLUMNAS.EQUIPO] === "Bicicleta") respuesta.equipos.bicicleta = true;
    if (filas[i][COLUMNAS.EQUIPO] === "Pesos libres") {
      personasPesosOcupadas += personas;
    }
  }

  respuesta.personasPesosOcupadas = personasPesosOcupadas;
  respuesta.cuposPesosDisponibles = Math.max(0, CAPACIDAD_PESOS_LIBRES - personasPesosOcupadas);
  respuesta.equipos.pesos = (personasPesosOcupadas >= CAPACIDAD_PESOS_LIBRES);

  return respuesta;
}

function finalizarEntrenamiento(hoja, id, estadoFinal, filas) {
  const datos = filas || leerFilas(hoja);
  const ahora = new Date();

  for (let i = 1; i < datos.length; i++) {
    if (String(datos[i][COLUMNAS.ID]) !== String(id)) continue;

    if (datos[i][COLUMNAS.ESTADO] !== ESTADO_ACTIVO) {
      return {
        ok: false,
        mensaje: "El entrenamiento ya no está activo."
      };
    }

    const inicio = convertirFecha(datos[i][COLUMNAS.INICIO]);

    if (!inicio) {
      return {
        ok: false,
        mensaje: "No se pudo interpretar la fecha de inicio."
      };
    }

    datos[i][COLUMNAS.INICIO] = inicio;
    datos[i][COLUMNAS.FIN] = ahora;
    datos[i][COLUMNAS.DURACION] = calcularDuracion(inicio, ahora);
    datos[i][COLUMNAS.ESTADO] = estadoFinal;

    hoja.getRange(i + 1, 1, 1, datos[i].length).setValues([datos[i]]);
    hoja.getRange(i + 1, COLUMNAS.DURACION + 1).setNumberFormat("[hh]:mm:ss");

    return { ok: true };
  }

  return {
    ok: false,
    mensaje: "No se encontró el entrenamiento."
  };
}

function doPost(e) {
  let bloqueo = null;

  try {
    const datos = JSON.parse(e.postData.contents);
    const hoja = obtenerHoja();

    if (datos.accion === "estado") {
      const filas = leerFilas(hoja);
      const expirados = cerrarEntrenamientosExpirados(hoja, filas);
      return respuestaJSON(construirRespuestaEstado(filas, expirados));
    }

    bloqueo = LockService.getScriptLock();

    // Tolerancia ampliada a 10s para evitar errores de bloqueo concurrente
    if (!bloqueo.tryLock(10000)) {
      return respuestaJSON({
        ok: false,
        mensaje: "Servidor ocupado. Intenta nuevamente."
      });
    }

    if (datos.accion === "iniciar") {
      const filas = leerFilas(hoja);
      cerrarEntrenamientosExpirados(hoja, filas);

      const inicio = convertirFecha(datos.inicio);

      if (!inicio) {
        return respuestaJSON({
          ok: false,
          mensaje: "Fecha de inicio inválida."
        });
      }

      const cantidadSolicitada = Number(datos.personas);
      const personas = (Number.isInteger(cantidadSolicitada) && cantidadSolicitada >= 1 && cantidadSolicitada <= CAPACIDAD_PESOS_LIBRES)
        ? cantidadSolicitada
        : 1;

      if (datos.equipo === "Pesos libres") {
        let ocupados = 0;
        for (let i = 1; i < filas.length; i++) {
          if (filas[i][COLUMNAS.EQUIPO] === "Pesos libres" && filas[i][COLUMNAS.ESTADO] === ESTADO_ACTIVO) {
            ocupados += obtenerPersonasFila(filas[i]);
          }
        }
        if (ocupados + personas > CAPACIDAD_PESOS_LIBRES) {
          const disponibles = Math.max(0, CAPACIDAD_PESOS_LIBRES - ocupados);
          return respuestaJSON({
            ok: false,
            mensaje: disponibles === 0
              ? "Pesos libres ya está completo (0 cupos disponibles)."
              : "Pesos libres solo tiene " + disponibles + (disponibles === 1 ? " cupo disponible." : " cupos disponibles.")
          });
        }
      } else {
        for (let i = 1; i < filas.length; i++) {
          if (filas[i][COLUMNAS.EQUIPO] === datos.equipo && filas[i][COLUMNAS.ESTADO] === ESTADO_ACTIVO) {
            return respuestaJSON({
              ok: false,
              mensaje: "Equipo ya está en uso."
            });
          }
        }
      }

      hoja.appendRow([
        String(datos.id),
        inicio,
        "",
        "",
        datos.nombre,
        datos.torre,
        datos.departamento,
        datos.equipo,
        ESTADO_ACTIVO,
        personas
      ]);

      return respuestaJSON({ ok: true });
    }

    if (datos.accion === "finalizar") {
      const filas = leerFilas(hoja);
      cerrarEntrenamientosExpirados(hoja, filas);
      return respuestaJSON(finalizarEntrenamiento(hoja, datos.id, ESTADO_FINALIZADO, filas));
    }

    return respuestaJSON({
      ok: false,
      error: "Acción no válida."
    });

  } catch (error) {
    console.error(error);

    return respuestaJSON({
      ok: false,
      error: "Error interno del servidor."
    });

  } finally {
    if (bloqueo) {
      try {
        bloqueo.releaseLock();
      } catch (e) {}
    }
  }
}

function revisarEntrenamientosAutomaticamente() {
  const bloqueo = LockService.getScriptLock();

  try {
    if (!bloqueo.tryLock(1000)) return;

    const hoja = obtenerHoja();
    cerrarEntrenamientosExpirados(hoja);

  } catch (error) {
    console.error(error);

  } finally {
    try {
      bloqueo.releaseLock();
    } catch (e) {}
  }
}

function instalarActivadorAutomatico() {
  const triggers = ScriptApp.getProjectTriggers();

  triggers.forEach(trigger => {
    if (trigger.getHandlerFunction() === "revisarEntrenamientosAutomaticamente") {
      ScriptApp.deleteTrigger(trigger);
    }
  });

  ScriptApp.newTrigger("revisarEntrenamientosAutomaticamente")
    .timeBased()
    .everyMinutes(1)
    .create();
}

function configurarFormatoDuracion() {
  const hoja = obtenerHoja();

  if (hoja.getMaxRows() >= 2) {
    hoja.getRange(2, COLUMNAS.DURACION + 1, hoja.getMaxRows() - 1, 1).setNumberFormat("[hh]:mm:ss");
  }
}

function forzarCierreDeActivos() {
  const hoja = obtenerHoja();
  const filas = leerFilas(hoja);
  const ahora = new Date();
  let cerrados = 0;

  for (let i = 1; i < filas.length; i++) {
    if (filas[i][COLUMNAS.ESTADO] !== ESTADO_ACTIVO) continue;

    const inicio = convertirFecha(filas[i][COLUMNAS.INICIO]);
    if (!inicio) continue;

    filas[i][COLUMNAS.INICIO] = inicio;
    filas[i][COLUMNAS.FIN] = ahora;
    filas[i][COLUMNAS.DURACION] = calcularDuracion(inicio, ahora);
    filas[i][COLUMNAS.ESTADO] = ESTADO_FINALIZADO_AUTO;
    cerrados++;
  }

  if (cerrados > 0 && filas.length > 0) {
    hoja.getRange(1, 1, filas.length, filas[0].length).setValues(filas);
    if (filas.length >= 2) {
      hoja.getRange(2, COLUMNAS.DURACION + 1, filas.length - 1, 1).setNumberFormat("[hh]:mm:ss");
    }
  }

  console.log("Entrenamientos cerrados: " + cerrados);
}