# Costamed Remote

Aplicación de escritorio remoto de **baja latencia** compatible con **Windows 10 y Windows 11**, con asignación automática de un **ID único de 9 dígitos** en cada sesión y **Centro de Actualizaciones conectado a GitHub Releases**.

## Arquitectura (Baja Latencia)

1. **`signaling-server/`** — Servidor ligero de señalización (Node.js + WebSocket):
   - Genera y asigna un **ID único de 9 dígitos** (`XXX XXX XXX`) cada vez que una instancia de **Costamed Remote** se inicia.
   - Gestiona solicitudes de conexión y el intercambio inicial SDP/ICE de WebRTC.
   - **No retransmite video**: una vez aceptada la sesión, la conexión viaja directa **P2P por UDP**.

2. **`desktop-app/`** — App de escritorio para Windows 10+ (Electron + WebRTC + Win32 nativo):
   - **Video acelerado por hardware**: Captura de pantalla nativa de Windows 10/11 (WGC/DXGI) transmitida por WebRTC priorizando **H.264 / VP8** a **60 FPS** con búfer de reproducción mínimo (`playoutDelayHint = 0`).
   - **Doble canal UDP de control (`RTCDataChannel`)**:
     - `input-move` (UDP no bloqueante, `maxRetransmits: 0`) para movimiento fluido de mouse sin acumulación de retraso.
     - `input-reliable` (confiable) para clics, rueda, teclado, cambio de pantalla y telemetría **RTT (ms) / FPS / códec** en vivo.
   - **Inyección nativa Win32 (`native/InputHelper.exe`)**: Compilado en C# (.NET Framework incluido en Windows 10/11) usando `SendInput`, soporte **Per-Monitor DPI Aware v2**, multi-monitor y entrada Unicode para caracteres en español (`ñ`, acentos, `@`, `¿`).
   - **Centro de Actualizaciones (GitHub Releases)**:
     - Ubicado junto al indicador **En línea**, conectado a `joseward/costamed-remote`.
     - Comprueba automáticamente **1 vez al día** si existe una nueva versión.
     - Permite elegir entre **notificar al usuario para decidir instalar** o **actualizar automáticamente 1 vez al día** (esperando si hay una sesión remota activa).
     - Al instalar, **cierra por completo la aplicación** hasta finalizar la instalación y **la vuelve a abrir automáticamente** ya actualizada.

## Cómo usarlo

### 1. Inicio rápido en desarrollo
Haz doble clic en **`iniciar-todo.bat`** (inicia el servidor de señalización y la app de escritorio).
- Para probar dos equipos en la misma PC, abre una segunda instancia con **`iniciar-app.bat`**.

### 2. Uso entre varios equipos Windows 10/11 (Red local / VPN)
1. En el equipo servidor, ejecuta **`iniciar-servidor.bat`**. Anota la dirección LAN mostrada, por ejemplo `ws://192.168.1.50:9000`.
2. Instala `Costamed-Remote-Setup-X.Y.Z.exe` en cada PC Windows 10/11.
3. En **Costamed Remote**, abre **⚙ Servidor**, guarda `ws://192.168.1.50:9000` y presiona **Guardar y reconectar**.

### 3. Generar instalador `.exe` y publicar actualizaciones en GitHub
- **Compilar instalador `.exe` local**:
  ```powershell
  cd desktop-app
  npm run dist
  ```
  Genera `desktop-app/dist/Costamed-Remote-Setup-X.Y.Z.exe` y `desktop-app/dist/latest.yml`.

- **Publicar una nueva actualización para todos los equipos**:
  1. Sube la versión en `desktop-app/package.json` (por ejemplo de `1.0.0` a `1.0.1`).
  2. Haz commit y crea un tag `v1.0.1`:
     ```powershell
     git add .
     git commit -m "fix: descripcion de la correccion"
     git tag v1.0.1
     git push origin main --tags
     ```
  3. GitHub Actions compilará y publicará automáticamente el nuevo `.exe` + `latest.yml` en **Releases** de `joseward/costamed-remote`, y todos los equipos instalados recibirán la actualización.
