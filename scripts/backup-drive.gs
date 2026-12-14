/**
 * Recibe el backup diario de la base (ya cifrado con gpg) y lo guarda en Google Drive.
 *
 * Es una app web de Google Apps Script: se pega en script.google.com y se implementa como
 * "App web", ejecutar como "Yo", acceso "Cualquier usuario" (ver docs/operacion.md). La llama el
 * workflow .github/workflows/base-diaria.yml con un POST:
 *
 *   { "token": "...", "nombre": "base-AAAA-MM-DD.dump.gpg", "contenidoBase64": "..." }
 *
 * - El token se compara con BACKUP_TOKEN (Propiedades del script). Va en el cuerpo porque una app
 *   web no ve las cabeceras.
 * - El archivo va a la carpeta "tienda-backups" del Drive de la cuenta: se crea la primera vez y
 *   su id queda en la propiedad CARPETA_ID. Una copia del mismo día reemplaza a la anterior.
 * - Las copias de esa carpeta con más de 90 días (por la fecha del nombre) van a la papelera.
 * - Responde { "ok": true } o { "error": "..." }, sin detalles internos.
 *
 * Las funciones de arriba son lógica pura y tienen tests (scripts/backup-drive.test.ts).
 */

var NOMBRE_CARPETA = "tienda-backups";
var PATRON_NOMBRE = /^base-(\d{4})-(\d{2})-(\d{2})\.dump\.gpg$/;
var RETENCION_DIAS = 90;
/** Bajo el límite de 50 MB de los blobs de Apps Script. */
var MAXIMO_BYTES = 40 * 1024 * 1024;
/** Un token más corto que esto se toma como no configurado. */
var LARGO_MINIMO_TOKEN = 32;

/** Si el nombre es el de un backup: base-AAAA-MM-DD.dump.gpg, nada más. */
function nombreValido(nombre) {
  return typeof nombre === "string" && PATRON_NOMBRE.test(nombre);
}

/** Compara recorriendo todo el texto, sin cortar en la primera diferencia. */
function mismoToken(esperado, recibido) {
  if (typeof esperado !== "string" || typeof recibido !== "string") return false;
  if (esperado.length < LARGO_MINIMO_TOKEN) return false;
  var distinto = esperado.length ^ recibido.length;
  for (var i = 0; i < esperado.length; i++) {
    distinto |= esperado.charCodeAt(i) ^ recibido.charCodeAt(i % (recibido.length || 1));
  }
  return distinto === 0;
}

/** Base64 bien formado y, decodificado, hasta MAXIMO_BYTES. */
function base64Valido(texto) {
  if (typeof texto !== "string" || texto.length === 0 || texto.length % 4 !== 0) return false;
  if (texto.length > Math.ceil(MAXIMO_BYTES / 3) * 4) return false;
  return /^[A-Za-z0-9+/]+={0,2}$/.test(texto);
}

/** Fecha (UTC) del nombre de un backup, o null si el nombre no es uno o la fecha no existe. */
function fechaDelNombre(nombre) {
  var m = PATRON_NOMBRE.exec(nombre);
  if (!m) return null;
  var fecha = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  var real =
    fecha.getUTCFullYear() === Number(m[1]) &&
    fecha.getUTCMonth() === Number(m[2]) - 1 &&
    fecha.getUTCDate() === Number(m[3]);
  return real ? fecha : null;
}

/** De esos nombres, los backups con fecha de hace más de RETENCION_DIAS días (días enteros, UTC). */
function vencidos(nombres, hoy) {
  var hoyUtc = Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth(), hoy.getUTCDate());
  var limite = hoyUtc - RETENCION_DIAS * 24 * 60 * 60 * 1000;
  return nombres.filter(function (nombre) {
    var fecha = fechaDelNombre(nombre);
    return fecha !== null && fecha.getTime() < limite;
  });
}

// ───────────────────────────── Con los servicios de Google ─────────────────────────────

function responder(objeto) {
  return ContentService.createTextOutput(JSON.stringify(objeto)).setMimeType(
    ContentService.MimeType.JSON,
  );
}

/** La carpeta de los backups: la guardada en CARPETA_ID, o una nueva si no existe más. */
function carpetaDeBackups(propiedades) {
  var id = propiedades.getProperty("CARPETA_ID");
  if (id) {
    try {
      var carpeta = DriveApp.getFolderById(id);
      if (!carpeta.isTrashed()) return carpeta;
    } catch (error) {
      // Se borró: se crea otra abajo.
    }
  }
  var nueva = DriveApp.createFolder(NOMBRE_CARPETA);
  propiedades.setProperty("CARPETA_ID", nueva.getId());
  return nueva;
}

function aLaPapelera(archivos) {
  while (archivos.hasNext()) archivos.next().setTrashed(true);
}

function doPost(e) {
  var datos;
  try {
    datos = JSON.parse((e && e.postData && e.postData.contents) || "");
  } catch (error) {
    return responder({ error: "datos_invalidos" });
  }
  if (!datos || typeof datos !== "object") return responder({ error: "datos_invalidos" });

  var propiedades = PropertiesService.getScriptProperties();
  if (!mismoToken(propiedades.getProperty("BACKUP_TOKEN"), datos.token)) {
    return responder({ error: "no_autorizado" });
  }
  if (!nombreValido(datos.nombre) || !fechaDelNombre(datos.nombre)) {
    return responder({ error: "datos_invalidos" });
  }
  if (!base64Valido(datos.contenidoBase64)) return responder({ error: "datos_invalidos" });

  try {
    var carpeta = carpetaDeBackups(propiedades);
    // Una corrida repetida el mismo día reemplaza la copia de ese día.
    aLaPapelera(carpeta.getFilesByName(datos.nombre));
    var bytes = Utilities.base64Decode(datos.contenidoBase64);
    carpeta.createFile(Utilities.newBlob(bytes, "application/octet-stream", datos.nombre));

    // Retención: solo los backups de esta carpeta (por el nombre), nunca otros archivos.
    var nombres = [];
    var archivos = carpeta.getFiles();
    while (archivos.hasNext()) nombres.push(archivos.next().getName());
    var viejos = vencidos(nombres, new Date());
    for (var i = 0; i < viejos.length; i++) aLaPapelera(carpeta.getFilesByName(viejos[i]));

    return responder({ ok: true });
  } catch (error) {
    return responder({ error: "error_interno" });
  }
}
