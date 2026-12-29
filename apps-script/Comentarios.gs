// Comentarios del home (matrijorgekaren.cl). Se guardan en una hoja de Google.
//
// Configuración del proyecto > Propiedades del script:
//   CODIGO_COMENTARIOS : clave que se comparte con los invitados para comentar.
//   ID_HOJA_COMENTARIOS: la crea el script automáticamente; no hace falta tocarla.
//
// Para borrar un comentario, elimina su fila en la hoja "Comentarios de la boda".

var COMENTARIOS_POR_PAGINA = 5;
var MAX_NOMBRE = 60;
var MAX_COMENTARIO = 500;

function obtenerHoja_() {
  var propiedades = PropertiesService.getScriptProperties();
  var id = propiedades.getProperty('ID_HOJA_COMENTARIOS');
  if (id) return SpreadsheetApp.openById(id).getSheets()[0];

  var libro = SpreadsheetApp.create('Comentarios de la boda');
  var hoja = libro.getSheets()[0];
  hoja.appendRow(['Fecha', 'Nombre', 'Comentario']);
  propiedades.setProperty('ID_HOJA_COMENTARIOS', libro.getId());
  return hoja;
}

// Devuelve los más recientes primero. "antes" es la fila desde la que se sigue
// hacia atrás, así un comentario nuevo no hace que se repitan al usar "Ver más".
function listarComentarios_(antes) {
  var hoja = obtenerHoja_();
  var ultima = hoja.getLastRow();
  var hasta = antes >= 2 ? Math.min(antes - 1, ultima) : ultima;
  if (hasta < 2) return { exito: true, comentarios: [], siguiente: null };

  var desde = Math.max(2, hasta - COMENTARIOS_POR_PAGINA + 1);
  var comentarios = hoja.getRange(desde, 1, hasta - desde + 1, 3).getValues()
    .reverse()
    .map(function(fila) {
      return { fecha: new Date(fila[0]).getTime(), nombre: String(fila[1]), texto: String(fila[2]) };
    });

  return { exito: true, comentarios: comentarios, siguiente: desde > 2 ? desde : null };
}

// Evita que un texto que empieza con = + - @ se interprete como fórmula.
function textoSeguro_(valor) {
  return /^[=+\-@]/.test(valor) ? "'" + valor : valor;
}

function guardarComentario_(datos) {
  var codigo = PropertiesService.getScriptProperties().getProperty('CODIGO_COMENTARIOS');
  if (!codigo) return { exito: false, mensaje: 'Los comentarios aún no están habilitados.' };

  if (String(datos.codigo || '').trim().toLowerCase() !== codigo.trim().toLowerCase()) {
    return { exito: false, mensaje: 'El código no es correcto.' };
  }

  var nombre = String(datos.nombre || '').trim();
  var texto = String(datos.texto || '').trim();
  if (!nombre || !texto) return { exito: false, mensaje: 'Escribe tu nombre y tu mensaje.' };
  if (nombre.length > MAX_NOMBRE || texto.length > MAX_COMENTARIO) {
    return { exito: false, mensaje: 'El nombre o el mensaje son demasiado largos.' };
  }

  var candado = LockService.getScriptLock();
  candado.waitLock(10000);
  try {
    obtenerHoja_().appendRow([new Date(), textoSeguro_(nombre), textoSeguro_(texto)]);
    SpreadsheetApp.flush();
  } finally {
    candado.releaseLock();
  }
  return { exito: true };
}

function responderJson_(objeto) {
  return ContentService.createTextOutput(JSON.stringify(objeto))
      .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  try {
    return responderJson_(guardarComentario_(JSON.parse(e.postData.contents)));
  } catch (error) {
    console.error(error);
    return responderJson_({ exito: false, mensaje: 'No pudimos guardar tu mensaje. Inténtalo de nuevo.' });
  }
}
