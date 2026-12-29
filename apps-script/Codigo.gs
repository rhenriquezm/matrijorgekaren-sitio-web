function doGet(e) {
  if (e && e.parameter && e.parameter.v === 'comentarios') {
    return responderJson_(listarComentarios_(Number(e.parameter.antes) || 0));
  }

  if (e && e.parameter && e.parameter.v === 'galeria') {
    return HtmlService.createHtmlOutputFromFile('galeria')
        .setTitle('Boda de Karen & Jorge - Galería en Vivo')
        .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  }

  if (e && e.parameter && e.parameter.v === 'envivo') {
    return HtmlService.createHtmlOutputFromFile('galeriaenvivo')
        .setTitle('Boda de Karen & Jorge - Tu Foto en Vivo')
        .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  }

  return HtmlService.createHtmlOutputFromFile('Index')
      .setTitle('Boda de Jorge & Karen - Comparte tus Fotos')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

// Valida con Google que el token de reCAPTCHA enviado por la página sea legítimo.
// La clave secreta se guarda en Configuración del proyecto > Propiedades del script
// con el nombre RECAPTCHA_SECRET (nunca se escribe en el código).
// reCAPTCHA v3 puntúa de 0.0 (bot) a 1.0 (persona). Sube el umbral para ser más estricto.
var UMBRAL_CAPTCHA = 0.3;

function verificarCaptcha_(token) {
  if (!token) return false;

  var secreto = PropertiesService.getScriptProperties().getProperty('RECAPTCHA_SECRET');
  if (!secreto) {
    throw new Error('Falta configurar la propiedad RECAPTCHA_SECRET en el script.');
  }

  var respuesta = UrlFetchApp.fetch('https://www.google.com/recaptcha/api/siteverify', {
    method: 'post',
    payload: { secret: secreto, response: token },
    muteHttpExceptions: true
  });

  var resultado = JSON.parse(respuesta.getContentText());
  console.log('reCAPTCHA siteverify: ' + JSON.stringify(resultado));

  return resultado.success === true &&
         resultado.action === 'subir_fotos' &&
         resultado.score >= UMBRAL_CAPTCHA;
}

// Ejecutar UNA vez desde el editor (botón "Ejecutar") para que Google pida
// y otorgue el permiso de llamadas externas que usa el reCAPTCHA.
function autorizarPermisos() {
  UrlFetchApp.fetch('https://www.google.com/recaptcha/api/siteverify', { muteHttpExceptions: true });
  DriveApp.getRootFolder();
  obtenerHoja_(); // permiso de Hojas de cálculo (comentarios)
}

var MAX_FOTOS_POR_ENVIO = 3;

// Comprueba la firma real del archivo (no solo lo que declara el navegador):
// JPEG, PNG, GIF, WebP y HEIC/HEIF (fotos de iPhone).
function esImagen_(bytes) {
  function b(i) { return bytes[i] & 0xFF; }
  function texto(desde, hasta) {
    var s = "";
    for (var i = desde; i < hasta; i++) s += String.fromCharCode(b(i));
    return s;
  }
  if (!bytes || bytes.length < 12) return false;

  if (b(0) === 0xFF && b(1) === 0xD8 && b(2) === 0xFF) return true;                // JPEG
  if (b(0) === 0x89 && texto(1, 4) === "PNG") return true;                          // PNG
  if (texto(0, 3) === "GIF") return true;                                           // GIF
  if (texto(0, 4) === "RIFF" && texto(8, 12) === "WEBP") return true;                // WebP
  if (texto(4, 8) === "ftyp" && /^(heic|heix|hevc|heim|heis|mif1|msf1)$/.test(texto(8, 12))) return true; // HEIC/HEIF
  return false;
}

function subirFotosADrive(listaFotos, tokenCaptcha) {
  try {
    if (!verificarCaptcha_(tokenCaptcha)) {
      return {
        exito: false,
        mensaje: "No pudimos verificar que eres una persona. Recarga la página e inténtalo de nuevo."
      };
    }

    if (!Array.isArray(listaFotos) || listaFotos.length === 0) {
      return { exito: false, mensaje: "No se recibió ninguna foto." };
    }
    if (listaFotos.length > MAX_FOTOS_POR_ENVIO) {
      return {
        exito: false,
        mensaje: "Puedes subir hasta " + MAX_FOTOS_POR_ENVIO + " fotos a la vez."
      };
    }

    // Validar todas las fotos antes de guardar cualquiera
    var blobs = [];
    for (var i = 0; i < listaFotos.length; i++) {
      var foto = listaFotos[i];
      var partes = String(foto && foto.base64Data || "").split(",");
      var tipo = partes[0] && partes[0].match(/^data:(image\/[a-z0-9.+-]+);base64$/i);
      if (!tipo || !partes[1]) {
        return { exito: false, mensaje: "Solo se pueden subir archivos de imagen." };
      }

      var bytes = Utilities.base64Decode(partes[1]);
      if (!esImagen_(bytes)) {
        return { exito: false, mensaje: "Solo se pueden subir archivos de imagen." };
      }

      blobs.push(Utilities.newBlob(bytes, tipo[1].toLowerCase(), foto.nombreArchivo || "foto_boda.jpg"));
    }

    var idCarpeta = '1e_XXkXmvqOTqM6t8yrrZwl9oclpHdG1D';
    var carpeta = DriveApp.getFolderById(idCarpeta);
    var subidasExitosas = 0;

    blobs.forEach(function(blob) {
      carpeta.createFile(blob);
      subidasExitosas++;
    });

    
    
    return {
      exito: true,
      mensaje: "¡" + subidasExitosas + " foto(s) subida(s) con éxito! Gracias por compartir este momento con nosotros."
    };
  } catch (error) {
    return {
      exito: false,
      mensaje: "Hubo un error al subir las fotos: " + error.toString()
    };
  }
}

function obtenerFotosGaleria() {
  try {
    var idCarpeta = '1e_XXkXmvqOTqM6t8yrrZwl9oclpHdG1D';
    var carpeta = DriveApp.getFolderById(idCarpeta);
    var archivos = carpeta.getFiles();
    var fotos = [];
    
    while (archivos.hasNext()) {
      var archivo = archivos.next();
      var mime = archivo.getMimeType();
      
      if (mime && mime.indexOf('image/') !== -1) {
        fotos.push({
          id: archivo.getId(),
          url: "https://lh3.googleusercontent.com/d/" + archivo.getId(),
          fecha: archivo.getDateCreated() ? archivo.getDateCreated().getTime() : 0
        });
      }
    }
    
    fotos.sort(function(a, b) {
      return b.fecha - a.fecha;
    });
    
    return { exito: true, fotos: fotos };
  } catch (error) {
    return { exito: false, fotos: [], error: error.toString() };
  }
}