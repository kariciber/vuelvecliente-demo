# VuelveCliente · Demo técnica

Demostración independiente para el portfolio de **Karima García**, basada en los flujos principales de su proyecto propio VuelveCliente: gestión de clientes, servicios y seguimientos. No es el código de producción ni una demostración de una plataforma con clientes comerciales.

## Qué se puede probar

- Panel con métricas calculadas sobre datos ficticios.
- Alta, búsqueda, edición y eliminación de clientes.
- Alta, edición y eliminación de sus servicios.
- Historial de contactos y próximo seguimiento.
- Restaurar los ejemplos iniciales.
- Ficha técnica con descripción de la arquitectura y contratos.

No hay clientes reales, secretos, acceso a producción, cobros, envío de correos, SMS, ni autenticación comercial. No introducir datos personales reales. La demo no demuestra usuarios a escala, alta disponibilidad ni certificaciones enterprise.

La presentación pública incluye opciones de contacto por correo a Suport KHARB IA: copiar la dirección, abrir Gmail o utilizar el cliente de correo del visitante. Si no existe una sesión iniciada o el navegador restringe el portapapeles, la dirección se puede seleccionar manualmente. La aplicación no envía mensajes automáticamente, no registra solicitudes ni incorpora herramientas de seguimiento publicitario.

## Dos modos

| Modo | Aplicación | Datos |
|---|---|---|
| Público / GitHub Pages | React + Vite | Almacenamiento local del navegador, con restauración |
| Técnico / local | React + API REST FastAPI | Datos ficticios en memoria, aislados por cookie de sesión |

El modo público **no necesita ni consume Firebase ni una API externa**. En el modo técnico se ejecutan endpoints REST reales, con FastAPI, modelos Pydantic, validación y pruebas de aislamiento. La API solo está diseñada para uso local; no es una API autenticada para producción. La memoria se pierde al reiniciar el proceso, las sesiones caducan y se limitan a 100 registros por tipo. No exponer este backend a Internet.

## Ejecutar la demo en el PC (Windows)

Requisitos: Node.js 24 y Python 3.11 o 3.12 para el modo técnico. En una terminal, dentro de la carpeta de la demo:

```bat
npm ci
npm test
npm run dev
```

Abrir la dirección local que muestra Vite. El modo navegador funciona sin Python.

### Ejecutar la API y el frontend integrado

Detener Vite con Ctrl+C si está activo. En CMD:

```bat
py -3.11 -m venv .venv
.venv\Scripts\activate
python -m pip install -r backend\requirements.txt
python -m unittest discover -s backend/tests -v
npm run build:api
python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

- Aplicación: http://127.0.0.1:8000/
- OpenAPI/Swagger: http://127.0.0.1:8000/docs

Para volver al modo estático: `npm run build`.

## Contratos de la API propuesta

| Método | Ruta | Función |
|---|---|---|
| GET | /api/dashboard | Métricas derivadas |
| GET | /api/clients | Listar clientes de la sesión |
| POST | /api/clients | Crear cliente |
| PUT / DELETE | /api/clients/{client_id} | Actualizar o eliminar cliente |
| POST | /api/clients/{client_id}/services | Añadir servicio |
| PUT / DELETE | /api/clients/{client_id}/services/{service_id} | Actualizar o eliminar servicio |
| POST | /api/clients/{client_id}/contacts | Registrar seguimiento |
| POST | /api/demo/reset | Restaurar los ejemplos de la sesión |

Los modelos de la API son independientes y deliberadamente acotados, inspirados en el modelo del proyecto original. No son un contrato de compatibilidad con producción. La UI utiliza el mismo adaptador de operaciones en ambos modos.

## Organización y pruebas

- `src/App.jsx`: interfaz React, componentes de vistas y formularios, estado y acciones.
- `src/demoApi.js`: adaptador HTTP o localStorage y métricas.
- `src/demoApi.test.js`: pruebas de datos iniciales, ciclo CRUD y validación del modo estático.
- `backend/main.py`: API REST de demostración y sesiones en memoria.
- `backend/tests/test_api.py`: CRUD, persistencia de la ficha al borrar un servicio, validación, separación de sesiones, contactos y restauración.
- `data/seed.json`: ejemplos ficticios compartidos.
- `.github/workflows/`: automatización de pruebas y compilación estática para Pages.

## Relación con el producto original

VuelveCliente es un proyecto propio de software SaaS. El entorno de migración del producto combina React, Python/FastAPI, Firebase Auth, Firestore, Cloud Run y Cloudflare Pages. En el trabajo previo se han abordado CORS, sesiones y verificación de correo, así como flujos de clientes y servicios. Esta demo documenta ese enfoque y reproduce un subconjunto con adaptadores independientes; no incluye la infraestructura ni código privado del producto.

## Publicación en GitHub Pages

Crear un repositorio **nuevo y vacío**, por ejemplo `vuelvecliente-demo`. No copiar la carpeta .git de ningún proyecto privado. Revisar los archivos, confirmar que no contienen datos privados y subir únicamente esta carpeta. No subir `node_modules`, `dist`, entornos virtuales ni archivos con claves. 
En GitHub: Settings → Pages → Build and deployment → Source: GitHub Actions. El workflow de Pages construye y publica el frontend al hacer push en main. El backend se distribuye como código para ejecutar localmente, no se aloja en Pages. Revisar también la pestaña Actions para comprobar el resultado del despliegue.

La publicación del repositorio y su visibilidad son decisiones de la autora. Esta entrega no publica ni cambia repositorios.
