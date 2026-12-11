# Costamed Remote

Aplicación profesional de escritorio remoto de **ultra baja latencia** para **Windows 10 y Windows 11**, diseñada para soporte técnico corporativo y uso personal.

- **Fabricante / Firmante:** Ingeniero Jose Manuel Cruz Mendez (Costamed · Sistemas)
- **Descargas y actualizaciones:** [GitHub Releases](https://github.com/joseward/costamed-remote/releases)
- **Servidor de señalización en la nube:** `wss://costamed-remote-signaling.onrender.com`

---

## Características y funciones completas

### 1. Conexión remota de baja latencia (WebRTC P2P)
- **Video acelerado por hardware (GPU):** captura nativa de Windows 10/11 (WGC / DXGI) con prioridad **H.264 / VP8** a **60 FPS** y búfer mínimo (`playoutDelayHint = 0`, `jitterBufferTarget = 0`).
- **Perfiles de calidad ajustables en vivo:** *Baja latencia (60 FPS)*, *Equilibrado (HD)* y *Alta nitidez*.
- **Doble canal UDP (`RTCDataChannel`) para control:**
  - `input-move` (UDP sin retransmisiones) para movimiento fluido del ratón sin bloqueo de paquetes.
  - `input-reliable` (confiable) para clics, rueda, teclado, chat, portapapeles, pizarra y telemetría **RTT (ms) / FPS / resolución / códec** en tiempo real.
- **Control nativo Win32 (`InputHelper.exe`):** `SendInput` + `SetCursorPos`, soporte **Per-Monitor DPI Aware v2**, multi-monitor y escritura Unicode exacta para teclado en español (`ñ`, acentos, `@`, `¿`).
- **Hook nativo de teclado de bajo nivel (`WH_KEYBOARD_LL`):** atajos del sistema como **`Win+R`**, **`Win+E`**, **`Win+D`**, **`Win+X`**, **`Alt+Tab`**, **`Alt+F4`**, **`Ctrl+Shift+Esc`** e **`Impr Pant`** se ejecutan **exclusivamente en el equipo remoto** mientras el visor está enfocado y vuelven automáticamente a tu PC al hacer clic fuera (con botón **`⌨`** en el visor para pausar/activar).
- **Reconexión automática por ICE Restart:** recupera la sesión ante microcortes de Wi-Fi/red sin cerrar la ventana.
- **Soporte dinámico de respaldo TURN:** compatible con TURN estático, **Cloudflare Calls TURN** y **Metered TURN** mediante variables de entorno en Render.

### 2. Identificación semanal y acceso inteligente
- **ID único de 9 dígitos con renovación semanal:** cada equipo conserva su ID durante **7 días** (incluso tras reiniciar Windows) y lo renueva automáticamente cada semana, con garantía estricta de unicidad en el servidor para más de 100 usuarios simultáneos.
- **Verificación inteligente bajo demanda:** al conectar con un ID, la app detecta automáticamente si el equipo destino tiene PIN temporal o contraseña fija configurada (mostrando la ventana de PIN solo cuando aplica) o si debe solicitar confirmación **Aceptar / Rechazar** en el equipo remoto.
- **Auto-minimizado + Barra flotante (HUD) en el equipo anfitrión:** al establecerse la conexión, la ventana principal del anfitrión se minimiza para despejar el escritorio y aparece una barra flotante discreta en la parte superior con el nombre de quien está conectado, **Chat desplegable**, **Abrir** y **Finalizar**.

### 3. Productividad y soporte técnico (estilo AnyDesk)
- **Múltiples sesiones simultáneas por pestañas:** barra de pestañas (`Inicio` + cada equipo conectado) para atender varios equipos al mismo tiempo desde una sola ventana.
- **Historial reciente y Favoritos:** tarjetas de equipos conectados recientemente con avatar, **alias personalizado (`✎`)**, favoritos (**`★`**) y reconexión en 1 clic.
- **Detección automática multi-monitor:** si el equipo remoto tiene 1 monitor lo muestra directo; si tiene 2 o más, agrega automáticamente botones **`Pantalla 1`**, **`Pantalla 2`**, etc. en la barra del visor para cambiar al instante sin cortar la sesión.
- **Sincronización bidireccional de portapapeles (`Ctrl+C` / `Ctrl+V`):** copia texto entre tu PC y el equipo remoto en ambos sentidos.
- **Transferencia de archivos P2P (`📁`):** canal WebRTC dedicado (`file-transfer`) con transmisión en bloques de 32 KB, barra de progreso en tiempo real, **arrastrar y soltar sobre el visor** y guardado automático en `Descargas\Costamed Remote\`.
- **Chat integrado (`💬`):** conversación en vivo entre el visor y la barra flotante del equipo anfitrión con contador de mensajes sin leer.
- **Pizarra transparente (`✏`):** dibuja indicaciones en color directamente sobre el escritorio del equipo remoto (capa transparente que no bloquea clics) con botón *Limpiar*.
- **Bloqueo físico de teclado y ratón (`🔒`):** bloquea la entrada física del usuario remoto durante mantenimiento (con desbloqueo de emergencia automático pulsando **`Esc` 3 veces**).
- **Grabación local de sesión (`⏺`):** graba video y audio remoto en formato `.webm` dentro de `Videos\Costamed Remote\` con cronómetro en vivo.

### 4. Ajustes completos (`☰`)
- **Seguridad:**
  - *Acceso interactivo:* permitir siempre, solo si la ventana está visible, o rechazar siempre.
  - *Acceso no vigilado:* contraseña fija almacenada con hash criptográfico **PBKDF2-SHA256 + salt** (protegida contra fuerza bruta tras 5 intentos fallidos).
  - *Permisos granulares en tiempo real:* control de teclado/ratón, atajos del sistema, portapapeles, transferencia de archivos, pizarra, bloqueo de entrada física, bloqueo automático de Windows al desconectar (`LockWorkStation`) y regeneración automática de ID al finalizar.
  - *Restricción de acceso (lista blanca):* permite conexiones únicamente de usuarios, nombres de equipo (con comodines `*` y `?`) o IDs autorizados.
  - *Desconexión automática por inactividad:* configurable en minutos.
- **Privacidad:**
  - Generación automática de **nombre aleatorio** al instalar (ej. `Usuario-3542`), con opción de cambiar a cuenta de Windows o **nombre personalizado** (ej. `Ing. Cruz`).
  - **Foto de perfil personalizada** (recorte automático 128×128 JPEG) mostrada como presentación en la solicitud de conexión del equipo destino.
- **Sonido:**
  - *Transmisión:* desactivar, **sonido nativo del sistema Windows (WASAPI loopback)** o dispositivo de entrada específico.
  - *Reproducción:* desactivar, salida predeterminada o selección directa de altavoz/audífono (`setSinkId`), control de volumen remoto y botón rápido **`🔊 / 🔇`** en el visor.
- **General:**
  - **Inicio automático con Windows** oculto en la **bandeja del sistema (`^`)** (aparece en *Administrador de tareas → Inicio*).
  - **Soporte de Administrador (UAC y `Ctrl+Alt+Supr`):** botón *Reiniciar como Admin* e instalación/desinstalación de servicio de inicio elevado (`CostamedRemoteElevated`) para controlar ventanas UAC.
  - **Actualizaciones automáticas conectadas a GitHub Releases:** revisión diaria automática o manual con descarga, cierre completo de la app, instalación y **reapertura automática** al finalizar.

---

## Instalación y despliegue

### Usuarios finales (Windows 10 / 11)
1. Descarga `Costamed-Remote-Setup-X.Y.Z.exe` desde [Releases](https://github.com/joseward/costamed-remote/releases).
2. Ejecuta el instalador; Costamed Remote quedará instalado, configurado para iniciar con Windows en la bandeja del sistema y listo para recibir actualizaciones automáticas.
3. *(Opcional en red corporativa Costamed)* Instala [certs/Costamed-Remote-Certificado.cer](certs/Costamed-Remote-Certificado.cer) vía GPO de Active Directory o ejecutando `certs/Instalar-Certificado-Confianza.bat` para confianza total de la firma digital de **Ingeniero Jose Manuel Cruz Mendez** (detalles en [certs/README-FIRMA.md](certs/README-FIRMA.md)).

### Compilación local (desarrollo)
```powershell
cd desktop-app
npm install
npm run dist
```
Genera `desktop-app/dist/Costamed-Remote-Setup-X.Y.Z.exe`, `.blockmap` y `latest.yml` firmados automáticamente si existe el certificado local en `certs/`.

### Estructura del proyecto
- `signaling-server/server.js` — Servidor WebSocket de IDs semanales únicos, señalización WebRTC y credenciales ICE/TURN dinámicas (desplegado en Render vía `render.yaml`).
- `desktop-app/native/InputHelper.cs` — Helper nativo Win32 (`SendInput`, `WH_KEYBOARD_LL`, `WH_MOUSE_LL`, `SendSAS`).
- `desktop-app/src/main/` — Proceso principal de Electron, seguridad, privacidad/ID semanal, historial, actualizaciones, barra flotante HUD y pizarra transparente.
- `desktop-app/src/renderer/` — Motor WebRTC P2P (`webrtc.js`), mapeador de teclado/mouse (`inputMapper.js`) e interfaz principal multi-pestaña (`index.html`, `styles.css`, `app.js`).
