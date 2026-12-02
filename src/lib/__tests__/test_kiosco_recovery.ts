import {
  classifyKioskCommunicationError,
  canTriggerAutoReload,
  markAutoReloadAttempt,
  clearAutoReloadGuard,
  KIOSK_VERSION_RELOAD_COOLDOWN_MS,
  MinimalSessionStorage,
} from "../kiosco-error";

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

function createMemoryStorage(): MinimalSessionStorage {
  const map = new Map<string, string>();
  return {
    getItem(k: string) {
      return map.has(k) ? map.get(k)! : null;
    },
    setItem(k: string, v: string) {
      map.set(k, v);
    },
    removeItem(k: string) {
      map.delete(k);
    },
  };
}

function runKioskRecoveryTests() {
  console.log("══════════════════════════════════════════════════════════════════");
  console.log("PRUEBAS DE RECUPERACIÓN CONTROLADA DEL KIOSCO (SERVER ACTION / SW)");
  console.log("══════════════════════════════════════════════════════════════════\n");

  // 1. Detección específica de desajuste de versión / Server Action inexistente
  const versionErrors = [
    new Error(
      'Failed to find Server Action "600ef59e3f000e20644d9ebd0d5d72636e864419cc". This request might be from an older or newer deployment.'
    ),
    Object.assign(new Error("UnrecognizedActionError"), { name: "UnrecognizedActionError" }),
    new Error("Invalid Server Actions request."),
    Object.assign(new Error("Loading chunk 492 failed."), { name: "ChunkLoadError" }),
    new Error("Failed to fetch dynamically imported module: https://mr-gym-dev.vercel.app/_next/static/chunks/old.js"),
    Object.assign(new Error("Not Found"), { status: 404 }),
  ];

  for (const err of versionErrors) {
    const res = classifyKioskCommunicationError(err, true);
    assert(
      res.type === "VERSION_MISMATCH",
      `Detecta VERSION_MISMATCH para: ${err.message.slice(0, 65)}`
    );
    assert(
      res.userTitle === "ACTUALIZANDO KIOSCO",
      `Mensaje específico de actualización (no "Error de conexión") para: ${err.message.slice(0, 45)}`
    );
  }

  // 2. Diferenciación de caída real de red
  const networkErrors = [
    { err: new TypeError("Failed to fetch"), online: true, label: "TypeError: Failed to fetch" },
    { err: new Error("NetworkError when attempting to fetch resource."), online: true, label: "NetworkError" },
    { err: new Error("Load failed"), online: true, label: "Safari Load failed" },
    { err: Object.assign(new Error("The operation was aborted"), { name: "AbortError" }), online: true, label: "AbortError" },
    { err: new Error("Error genérico estando offline"), online: false, label: "navigator.onLine === false" },
  ];

  for (const tc of networkErrors) {
    const res = classifyKioskCommunicationError(tc.err, tc.online);
    assert(res.type === "NETWORK_ERROR", `Detecta NETWORK_ERROR para: ${tc.label}`);
  }

  // 3. Diferenciación de error del servidor (NO disfrazado de caída de red ni de desajuste de versión)
  const serverErrors = [
    new Error("An error occurred in the Server Components render."),
    Object.assign(new Error("Internal Server Error"), { status: 500 }),
    new Error("Database connection timeout"),
  ];

  for (const err of serverErrors) {
    const res = classifyKioskCommunicationError(err, true);
    assert(
      res.type === "SERVER_ERROR",
      `Detecta SERVER_ERROR (distinto de red y versión) para: ${err.message.slice(0, 55)}`
    );
  }

  // 4. Protección anti-bucle de recarga automática
  const storage = createMemoryStorage();
  const t0 = 1_700_000_000_000;

  assert(
    canTriggerAutoReload(storage, t0) === true,
    "Permite la primera recarga automática ante VERSION_MISMATCH"
  );

  markAutoReloadAttempt(storage, t0);

  assert(
    canTriggerAutoReload(storage, t0 + 5_000) === false,
    "Bloquea recarga repetida a los 5s (previene bucle infinito)"
  );
  assert(
    canTriggerAutoReload(storage, t0 + KIOSK_VERSION_RELOAD_COOLDOWN_MS - 1) === false,
    "Bloquea recarga dentro de la ventana de enfriamiento de 60s"
  );
  assert(
    canTriggerAutoReload(storage, t0 + KIOSK_VERSION_RELOAD_COOLDOWN_MS) === true,
    "Vuelve a permitir recarga una vez vencida la ventana de enfriamiento"
  );

  // Limpiar guardia tras escaneo exitoso
  markAutoReloadAttempt(storage, t0 + 100_000);
  assert(
    canTriggerAutoReload(storage, t0 + 101_000) === false,
    "Guardia activo inmediatamente tras marcar intento"
  );
  clearAutoReloadGuard(storage);
  assert(
    canTriggerAutoReload(storage, t0 + 101_000) === true,
    "clearAutoReloadGuard() restablece la capacidad de recarga tras escaneo exitoso"
  );

  // Sin storage disponible: nunca entra en bucle
  assert(
    canTriggerAutoReload(null, t0) === false,
    "Sin sessionStorage disponible, no dispara recarga automática para evitar bucles"
  );

  console.log("\n══════════════════════════════════════════════════════════════════");
  console.log(`🎉 PRUEBAS DE RECUPERACIÓN DEL KIOSCO PASADAS: ${passed}/${total}`);
  console.log("══════════════════════════════════════════════════════════════════");
}

runKioskRecoveryTests();

