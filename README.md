# Sitio web de la boda de Karen & Jorge

Sitio estático de la boda, más un conjunto de páginas para que los invitados suban y vean fotos en vivo. Las páginas de fotos son contenedores (iframes) de una aplicación de Google Apps Script.

## Estructura

```
.
├── public_html/                          # Lo que se publica en el hosting (cPanel)
│   ├── index.html                        # Sitio principal (matrijorgekaren.cl)
│   ├── config.js                         # URL de la Web App de Apps Script (único lugar a editar)
│   ├── galeria.matrijorgekaren.cl/       # Galería de fotos      -> Apps Script ?v=galeria
│   ├── galeriaenvivo.matrijorgekaren.cl/ # Foto/galería en vivo  -> Apps Script ?v=envivo
│   └── subetufoto.matrijorgekaren.cl/    # Subida de fotos       -> Apps Script (Index)
├── apps-script/                          # Código fuente del proyecto Google Apps Script
│   ├── Codigo.gs                         # Backend: enrutamiento (doGet) y validación reCAPTCHA
│   ├── Index.html                        # Vista de subida de fotos
│   ├── galeria.html                      # Vista de galería
│   └── galeriaenvivo.html                # Vista de galería en vivo
└── .github/workflows/deploy.yml          # Despliegue automático por FTPS
```

Cada subdominio tiene su propio `index.html` y sus favicons. Cada uno incrusta la Web App de Apps Script con un parámetro `v` distinto:

| Subdominio | Parámetro | Vista |
| --- | --- | --- |
| `subetufoto` | (ninguno) | `Index.html` |
| `galeria` | `?v=galeria` | `galeria.html` |
| `galeriaenvivo` | `?v=envivo` | `galeriaenvivo.html` |

### Cambiar la URL del Apps Script

Las tres páginas leen la URL de `public_html/config.js` (se carga desde `https://matrijorgekaren.cl/config.js`). Si publicas una nueva implementación, edita solo `APPS_SCRIPT_URL` en ese archivo.

## Tecnologías

- HTML, CSS y JavaScript sin paso de compilación
- Tailwind CSS por CDN en el sitio principal
- Google Fonts (Great Vibes, Montserrat, Playfair Display) y Font Awesome
- Google Apps Script como backend
- Google reCAPTCHA v3 para proteger la subida de fotos

## Desarrollo local

No hay dependencias que instalar. Abre cualquier `index.html` en el navegador, o sirve la carpeta con un servidor estático:

```bash
cd public_html
python3 -m http.server 8000
```

## Apps Script

El contenido de `apps-script/` se copia a mano al proyecto de Google Apps Script. No se despliega con el workflow. Después de modificarlo:

1. Pega los archivos en el editor de Apps Script.
2. Crea una nueva versión del despliegue de la Web App.
3. Si la URL `/exec` cambia, actualízala en los `index.html` de `public_html/`.

**Comentarios del home:** `Comentarios.gs` guarda los mensajes en la hoja de Google "Comentarios de la boda" (se crea sola). Define en *Propiedades del script* la clave `CODIGO_COMENTARIOS` con el código para los invitados, ejecuta `autorizarPermisos` una vez y publica una nueva versión de la implementación existente (así la URL no cambia).

**Secreto de reCAPTCHA:** la clave secreta no está en el código. Defínela en *Configuración del proyecto > Propiedades del script* con el nombre `RECAPTCHA_SECRET`. El umbral de aceptación se ajusta con `UMBRAL_CAPTCHA` en `Codigo.gs`.

## Despliegue

Cada push a `main` que modifique `public_html/**` o el workflow ejecuta [deploy.yml](.github/workflows/deploy.yml). El workflow verifica que existan los cuatro `index.html` y sube `public_html/` al servidor por FTPS. También se puede lanzar a mano con *workflow_dispatch*.

Secrets requeridos en el repositorio (*Settings > Secrets and variables > Actions*):

- `FTP_SERVER`
- `FTP_USERNAME`
- `FTP_PASSWORD`
