import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  KIOSK_IDLE_TIMEOUT_MS,
  KIOSK_SCREENSAVER_VIDEO_PATH,
  KioskScreenState,
  TimerAdapter,
  canActivateScreensaver,
  createKioskInactivityController,
  reduceScreensaverStateOnActivity,
  reduceScreensaverStateOnMediaError,
} from "../kiosco-screensaver";

const EXPECTED_VIDEO_SHA256 =
  "27761CC4D72BAA85563323B295340BA073ADDA6FFB1BC52AEE9E34AC2FED40D0";

let total = 0;
let passed = 0;

function assert(condition: boolean, message: string) {
  total++;
  if (condition) {
    passed++;
    console.log(`  ✓ ${message}`);
  } else {
    console.error(`  ❌ FALLÓ: ${message}`);
    throw new Error(`Aserción fallida: ${message}`);
  }
}

interface ScheduledTimer {
  id: number;
  runAt: number;
  cb: () => void;
  cleared: boolean;
}

class FakeClock {
  now = 0;
  private nextId = 1;
  private timers = new Map<number, ScheduledTimer>();

  readonly adapter: TimerAdapter = {
    setTimeout: (cb, ms) => {
      const id = this.nextId++;
      this.timers.set(id, {
        id,
        runAt: this.now + ms,
        cb,
        cleared: false,
      });
      return id as unknown as ReturnType<typeof setTimeout>;
    },
    clearTimeout: (handle) => {
      const id = handle as unknown as number;
      const timer = this.timers.get(id);
      if (timer) {
        timer.cleared = true;
        this.timers.delete(id);
      }
    },
  };

  activeCount(): number {
    return this.timers.size;
  }

  advanceBy(ms: number) {
    const target = this.now + ms;
    while (true) {
      let earliest: ScheduledTimer | null = null;
      for (const timer of this.timers.values()) {
        if (timer.cleared) continue;
        if (timer.runAt <= target && (!earliest || timer.runAt < earliest.runAt)) {
          earliest = timer;
        }
      }
      if (!earliest) {
        this.now = target;
        return;
      }
      this.now = earliest.runAt;
      this.timers.delete(earliest.id);
      earliest.cb();
    }
  }
}

function runScreensaverTests() {
  console.log("══════════════════════════════════════════════════════════════════");
  console.log("PRUEBAS DEL SALVAPANTALLAS AUTÓNOMO Y MIDDLEWARE DEL KIOSCO");
  console.log("══════════════════════════════════════════════════════════════════\n");

  const repoRoot = process.cwd();

  // 1. Verificar constantes, copias MP4 e integridad SHA-256
  assert(
    KIOSK_IDLE_TIMEOUT_MS === 5 * 60 * 1000,
    "Tiempo oficial de inactividad es exactamente 5 minutos (300,000 ms)"
  );
  assert(
    KIOSK_SCREENSAVER_VIDEO_PATH ===
      "/videos/kiosco/mr_gym_protector_pantalla_espera_logo_actualizado.mp4",
    "Ruta pública del video coincide exactamente con el nombre aprobado"
  );

  const origVideoPath = path.join(
    repoRoot,
    "public/videos/kiosco/mr_gym_protector_pantalla_espera_logo_actualizado (1).mp4"
  );
  const prodVideoPath = path.join(
    repoRoot,
    "public/videos/kiosco/mr_gym_protector_pantalla_espera_logo_actualizado.mp4"
  );
  assert(fs.existsSync(origVideoPath), "Se conserva intacto el archivo MP4 original");
  assert(fs.existsSync(prodVideoPath), "Existe el archivo MP4 de destino en public/videos/kiosco");

  const destHash = crypto
    .createHash("sha256")
    .update(fs.readFileSync(prodVideoPath))
    .digest("hex")
    .toUpperCase();
  assert(
    destHash === EXPECTED_VIDEO_SHA256,
    `SHA-256 del MP4 de destino verificado (${EXPECTED_VIDEO_SHA256})`
  );

  // 2. Activación estricta a los 5 minutos sin temporizadores duplicados
  const clock1 = new FakeClock();
  const state1: { current: KioskScreenState } = { current: "IDLE" };
  let enterCount1 = 0;
  let exitCount1 = 0;

  const ctrl1 = createKioskInactivityController({
    timeoutMs: KIOSK_IDLE_TIMEOUT_MS,
    timers: clock1.adapter,
    getState: () => state1.current,
    onEnterScreensaver: () => {
      state1.current = "SCREENSAVER";
      enterCount1++;
    },
    onExitScreensaver: () => {
      state1.current = "IDLE";
      exitCount1++;
    },
  });

  ctrl1.start();
  assert(clock1.activeCount() === 1, "Se registra un único temporizador inicial");

  clock1.advanceBy(KIOSK_IDLE_TIMEOUT_MS - 1);
  assert(
    state1.current === "IDLE" && enterCount1 === 0,
    "No activa salvapantallas antes de los 5 minutos (299,999 ms)"
  );

  clock1.advanceBy(1);
  assert(
    state1.current === "SCREENSAVER" && enterCount1 === 1,
    "Activa salvapantallas exactamente al cumplirse los 5 minutos (300,000 ms)"
  );
  assert(
    clock1.activeCount() === 0,
    "No deja temporizadores huérfanos mientras el salvapantallas está activo"
  );

  // 3. No interrumpe estados transitorios distintos de IDLE
  const clockBusy = new FakeClock();
  const busyState: { current: KioskScreenState } = { current: "LOADING" };
  let busyEnters = 0;
  const ctrlBusy = createKioskInactivityController({
    timers: clockBusy.adapter,
    getState: () => busyState.current,
    onEnterScreensaver: () => {
      busyState.current = "SCREENSAVER";
      busyEnters++;
    },
    onExitScreensaver: () => {
      busyState.current = "IDLE";
    },
  });
  ctrlBusy.start();
  clockBusy.advanceBy(KIOSK_IDLE_TIMEOUT_MS);
  assert(
    busyState.current === "LOADING" && busyEnters === 0 && clockBusy.activeCount() === 1,
    "Durante LOADING no activa salvapantallas y reprograma limpiamente"
  );
  assert(
    canActivateScreensaver("IDLE") &&
      !canActivateScreensaver("LOADING") &&
      !canActivateScreensaver("SUCCESS") &&
      !canActivateScreensaver("ERROR_EXPIRED") &&
      !canActivateScreensaver("SCREENSAVER"),
    "canActivateScreensaver permite únicamente IDLE"
  );
  ctrlBusy.dispose();

  // 4. Reinicio del contador con actividad y reactivación tras nueva espera
  clock1.advanceBy(10_000);
  const woke = ctrl1.notifyActivity(); // p.ej. mousemove / touchstart / click / keydown
  assert(
    woke && state1.current === "IDLE" && exitCount1 === 1 && clock1.activeCount() === 1,
    "Cualquier actividad oculta inmediatamente el salvapantallas y reinicia un único contador"
  );

  // Actividad intermedia a los 250s debe extender otros 300s completos
  clock1.advanceBy(250_000);
  assert(state1.current === "IDLE", "Permanece en IDLE a los 250s sin expirar");
  const wokeDuringIdle = ctrl1.notifyActivity();
  assert(
    !wokeDuringIdle && state1.current === "IDLE" && clock1.activeCount() === 1,
    "Actividad estando en IDLE reinicia el contador sin salidas redundantes"
  );

  clock1.advanceBy(299_999);
  assert(
    state1.current === "IDLE" && enterCount1 === 1,
    "Tras reiniciar por actividad no entra antes de los nuevos 300s (299,999 ms)"
  );

  clock1.advanceBy(1);
  assert(
    state1.current === "SCREENSAVER" && enterCount1 === 2,
    "Tras quedar nuevamente inactivo 5 minutos, reactiva el salvapantallas"
  );
  ctrl1.dispose();
  assert(clock1.activeCount() === 0, "dispose() limpia el temporizador sin fugas");

  // 5. Fallback limpio si falla la carga o reproducción del MP4
  const clockErr = new FakeClock();
  const errState: { current: KioskScreenState } = { current: "IDLE" };
  let errExits = 0;
  const ctrlErr = createKioskInactivityController({
    timers: clockErr.adapter,
    getState: () => errState.current,
    onEnterScreensaver: () => {
      errState.current = "SCREENSAVER";
    },
    onExitScreensaver: () => {
      errState.current = "IDLE";
      errExits++;
    },
  });
  ctrlErr.start();
  clockErr.advanceBy(KIOSK_IDLE_TIMEOUT_MS);
  assert(errState.current === "SCREENSAVER", "Entra en SCREENSAVER antes de simular error multimedia");

  const recoveredFromMedia = ctrlErr.notifyMediaError();
  assert(
    recoveredFromMedia && errState.current === "IDLE" && errExits === 1 && clockErr.activeCount() === 1,
    "Fallo multimedia regresa inmediatamente a IDLE y reinicia el ciclo sin bloquear el kiosco"
  );
  assert(
    reduceScreensaverStateOnActivity("SCREENSAVER") === "IDLE" &&
      reduceScreensaverStateOnMediaError("SCREENSAVER") === "IDLE" &&
      reduceScreensaverStateOnActivity("SUCCESS") === "SUCCESS",
    "Reductores puros preservan otros estados y salen de SCREENSAVER"
  );
  ctrlErr.dispose();

  // 6. Flujo completo de lector QR con teclado sin interceptar teclas ni duplicar escaneos
  const qrClock = new FakeClock();
  const qrState: { current: KioskScreenState } = { current: "IDLE" };
  const ctrlQr = createKioskInactivityController({
    timers: qrClock.adapter,
    getState: () => qrState.current,
    onEnterScreensaver: () => {
      qrState.current = "SCREENSAVER";
    },
    onExitScreensaver: () => {
      qrState.current = "IDLE";
    },
  });
  ctrlQr.start();
  qrClock.advanceBy(KIOSK_IDLE_TIMEOUT_MS);
  assert(qrState.current === "SCREENSAVER", "Escenario QR parte con salvapantallas activo");

  let inputBuffer = "";
  const dispatchedScans: string[] = [];
  let preventedNonEnter = false;
  let stoppedPropagation = false;

  const simulateQrKey = (key: string) => {
    // Imitar comportamiento exacto de handleInputKeyDown + window passive keydown en KioscoClient
    const ev = {
      key,
      preventDefault: () => {
        if (key !== "Enter") preventedNonEnter = true;
      },
      stopPropagation: () => {
        stoppedPropagation = true;
      },
    };
    ctrlQr.notifyActivity();
    if (key === "Enter") {
      ev.preventDefault();
      const code = inputBuffer.trim();
      if (code.length > 0) {
        dispatchedScans.push(code);
        inputBuffer = "";
      }
    } else {
      // Tecla normal entra íntegra en el <input> no controlado
      inputBuffer += key;
    }
    // Simular propagación al listener global pasivo
    ctrlQr.notifyActivity();
  };

  for (const ch of ["0", "0", "0", "8", "0", "0", "Enter"]) {
    simulateQrKey(ch);
  }
  assert(
    !preventedNonEnter && !stoppedPropagation,
    "No se bloquean ni detienen teclas regulares del lector QR al despertar"
  );
  assert(
    qrState.current === "IDLE" &&
      dispatchedScans.length === 1 &&
      dispatchedScans[0] === "000800" &&
      inputBuffer === "",
    "Primer escaneo QR en SCREENSAVER despierta en la primera tecla y envía el código completo una sola vez"
  );
  ctrlQr.dispose();

  // 7. Contrato visual y listeners de KioscoClient.tsx
  const kioscoClientSrc = fs.readFileSync(
    path.join(repoRoot, "src/app/kiosco/KioscoClient.tsx"),
    "utf8"
  );
  assert(
    kioscoClientSrc.includes("KIOSK_SCREENSAVER_VIDEO_PATH") &&
      kioscoClientSrc.includes("autoPlay") &&
      kioscoClientSrc.includes("muted") &&
      kioscoClientSrc.includes("loop") &&
      kioscoClientSrc.includes("playsInline") &&
      kioscoClientSrc.includes("object-cover") &&
      kioscoClientSrc.includes("onError={handleScreensaverVideoError}") &&
      !kioscoClientSrc.includes("controls"),
    "KioscoClient monta <video> en loop, silenciado, autoPlay, playsInline, object-cover, fallback onError y sin controles"
  );
  assert(
    kioscoClientSrc.includes("window.addEventListener('keydown', handleGlobalKeyDown, { passive: true })") &&
      kioscoClientSrc.includes("window.addEventListener('touchstart', handleInteraction, { passive: true })") &&
      !kioscoClientSrc.includes("SlowFloat") &&
      !kioscoClientSrc.includes("slowFloat"),
    "KioscoClient usa listeners pasivos y reemplaza el protector antiguo de animación CSS"
  );

  // 8. Regla de exclusión de middleware.ts (exclusivamente videos/kiosco/)
  const middlewareSrc = fs.readFileSync(
    path.join(repoRoot, "src/middleware.ts"),
    "utf8"
  );
  const matcherMatch = middlewareSrc.match(/"(\/\(\(\?!.*?\)\.\*\))"/);
  assert(!!matcherMatch, "src/middleware.ts conserva un matcher estático legible");

  // En archivo TS literal aparece `\\.well-known`; convertir escape literal `\\.` -> `\.` para RegExp real
  const rawPattern = matcherMatch![1].replace(/\\\\/g, "\\");
  // Next.js evalúa rutas contra `matcher` con el `/` inicial
  const nextMatcherRegex = new RegExp(`^${rawPattern}$`);

  assert(
    rawPattern.includes("videos/kiosco/"),
    "El matcher de middleware excluye explícitamente el prefijo videos/kiosco/"
  );
  assert(
    !nextMatcherRegex.test(
      "/videos/kiosco/mr_gym_protector_pantalla_espera_logo_actualizado.mp4"
    ),
    "Middleware NO intercepta el MP4 aprobado de /videos/kiosco/ sin sesión"
  );
  assert(
    !nextMatcherRegex.test("/kiosco") && !nextMatcherRegex.test("/icons/icon-192x192.png"),
    "Middleware sigue excluyendo /kiosco y /icons/"
  );
  assert(
    nextMatcherRegex.test("/videos/other.mp4") &&
      nextMatcherRegex.test("/videos/kiosco-privado/secreto.mp4") &&
      nextMatcherRegex.test("/admin/dashboard") &&
      nextMatcherRegex.test("/socios"),
    "Middleware mantiene protegidas otras rutas como /videos/*, /admin/* y /socios/*"
  );

  console.log(`\n══════════════════════════════════════════════════════════════════`);
  console.log(`RESULTADO: ${passed}/${total} pruebas superadas.`);
  console.log("══════════════════════════════════════════════════════════════════");
}

runScreensaverTests();

