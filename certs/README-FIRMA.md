# Firma Digital de Costamed Remote

- **Firmante:** `Ingeniero Jose Manuel Cruz Mendez` (`O=Costamed, OU=Sistemas, C=MX`)
- **Algoritmo:** RSA 3072-bit + SHA-256 con sellado de tiempo RFC3161 (`timestamp.digicert.com`)
- **Seguridad:** la llave privada (`costamed-codesign.pfx`) y su contraseña (`codesign.password.txt`) están en `.gitignore` y **nunca se suben a GitHub**.

## Cómo quitar la advertencia de Windows en todos los equipos de Costamed (\$0)

### Opción A — Automático en todos los equipos por Active Directory (GPO)
1. Toma únicamente el archivo público **`Costamed-Remote-Certificado.cer`**.
2. En el servidor de dominio (GPMC), edita la directiva de equipo:
   - `Configuración del equipo → Directivas → Configuración de Windows → Configuración de seguridad → Directivas de clave pública`
   - Importa `Costamed-Remote-Certificado.cer` en **Entidades de certificación raíz de confianza** y en **Editores de confianza**.
3. Al aplicarse (`gpupdate /force`), ninguna PC del dominio volverá a mostrar advertencia de Windows SmartScreen al instalar o actualizar **Costamed Remote**.

### Opción B — En un equipo individual (sin dominio)
Ejecuta **`Instalar-Certificado-Confianza.bat`** (preferiblemente clic derecho → *Ejecutar como administrador*) una sola vez en ese equipo.

### Opción C — Para equipos externos fuera de Costamed (Internet público)
Windows SmartScreen solo confía automáticamente sin instalar nada en certificados emitidos por una Autoridad Certificadora pública (como **Microsoft Azure Trusted Signing** o un certificado **EV Code Signing**). Cuando adquieras uno, solo reemplaza `certs/costamed-codesign.pfx` y `certs/codesign.password.txt` y el proceso de compilación firmará con ese certificado automáticamente.
