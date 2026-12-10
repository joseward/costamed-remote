# Costamed Remote

Aplicación de escritorio remoto de **baja latencia** compatible con **Windows 10 y Windows 11**, con asignación automática de un **ID único de 9 dígitos** cada vez que un usuario abre la aplicación.

## Arquitectura (Baja Latencia)

1. **`signaling-server/`** — Servidor ligero de señalización (Node.js + WebSocket):
   - Genera y asigna un **ID único de 9 dígitos** (`XXX XXX XXX`) cada vez que una instancia de **Costamed Remote** se inicia.
   - Gestiona solicitudes de conexión y el intercambio inicial SDP/ICE de WebRTC.
   - **No retransmite video**: una vez aceptada la sesión, la conexión viaja directa **P2P por UDP**.

2. **`desktop-app/`** — App de escritorio para Windows 10+ (Electron + WebRTC + Win32 nativo):
   - **Video acelerado por hardware**: Captura de pantalla nativa de Windows 10/11 (WGC/DXGI) transmitida por WebRTC priorizando **H.264 / VP8** a **60 FPS** con búfer de reproducción mínimo (`playoutDelayHint = 0`).
   - **Doble canal UDP de control (`RTCDataChannel`)**:
     - `input-move` (UDP no bloqueante, `maxRetransmits: 0`) para movimiento fluido de mouse sin acumulación de retraso.
     - `input-reliable` (confiable) para clics, rueda, teclado, cambio de monitor y medición de latencia RTT en vivo.
   - **Inyección nativa Win32 (`native/InputHelper.exe`)**: Compilado en C# (.NET Framework incluido en Windows 10/11) usando `SendInput`, soporte **Per-Monitor DPI Aware v2**, multi-monitor y entrada Unicode para caracteres en español (`ñ`, acentos, `@`, `¿`).

## Cómo usarlo

### 1. Inicio rápido en este equipo (prueba local)
Haz doble clic en **`iniciar-todo.bat`** (inicia el servidor de señalización y la app de escritorio).
- Si deseas probar una conexión en el mismo equipo, abre una segunda instancia ejecutando **`iniciar-app.bat`** — verás que cada ventana recibe un ID distinto.

### 2. Uso entre dos equipos Windows 10/11 (Red local / VPN)
1. En un equipo (o servidor central), ejecuta **`iniciar-servidor.bat`**. En la consola verás la dirección de red LAN, por ejemplo:
   ```
   ws://192.168.1.50:9000
   ```
2. En los demás equipos Windows 10/11, abre **Costamed Remote**, haz clic en **⚙ Servidor**, pega `ws://192.168.1.50:9000` y presiona **Guardar y reconectar**.
3. Cada usuario recibirá automáticamente su propio **ID de sesión** de 9 dígitos.
4. Escribe el ID del otro usuario y haz clic en **Conectar al equipo remoto**.

## Estructura del proyecto

- `signaling-server/server.js` — Servidor WebSocket de IDs y señalización WebRTC.
- `desktop-app/native/InputHelper.cs` — Helper nativo Win32 (`SendInput`) para mouse y teclado.
- `desktop-app/src/main/` — Proceso principal de Electron, captura de pantallas y puente de entrada nativo.
- `desktop-app/src/renderer/` — Motor WebRTC de baja latencia, mapeador de teclado/mouse e interfaz de usuario.
