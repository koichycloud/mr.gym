'use client'

import React, { useState, useEffect, useCallback, useRef, Component, ErrorInfo, ReactNode } from 'react'
import { validateKioskAccess, AccessResult } from '../actions/kiosco'
import {
  classifyKioskCommunicationError,
  canTriggerAutoReload,
  markAutoReloadAttempt,
  clearAutoReloadGuard,
} from '@/lib/kiosco-error'
import { CheckCircle, XCircle, AlertTriangle, ScanLine, Dumbbell, DoorOpen, Clock, Keyboard, RefreshCw, WifiOff, ServerCrash } from 'lucide-react'
import {
  KIOSK_IDLE_TIMEOUT_MS,
  KIOSK_SCREENSAVER_VIDEO_PATH,
  KioskInactivityController,
  createKioskInactivityController,
} from '@/lib/kiosco-screensaver'
import {
  KioskActionMode,
  createInitialKioskActionState,
  selectKioskActionMode,
  beginKioskActionProcessing,
  finishKioskActionSuccess,
  resetKioskActionToIdle,
  resolveKioskActionError,
} from '@/lib/kiosco-action-mode'
import fondoNavidadKiosco from '../../../public/images/kiosk/fondo-navidad-mr-gym.webp'

type KioskState =
  | 'IDLE'
  | 'LOADING'
  | 'SUCCESS'
  | 'SUCCESS_EXIT'
  | 'ERROR_NOT_FOUND'
  | 'ERROR_EXPIRED'
  | 'ERROR_PASSBACK'
  | 'ERROR_CONNECTION'
  | 'ERROR_SERVER'
  | 'ERROR_VERSION_MISMATCH'
  | 'SCREENSAVER'

const IDLE_TIMEOUT_MS = KIOSK_IDLE_TIMEOUT_MS // 5 minutos
const VERSION_CHECK_INTERVAL_MS = 5 * 60 * 1000 // 5 minutos
const DISPLAY_SECONDS = 5 // Segundos en pantalla antes de regresar a IDLE

/**
 * Purga exclusivamente cachés estáticos obsoletos (Cache Storage) y solicita actualización del SW.
 * Nunca borra cookies, localStorage ni IndexedDB.
 */
async function refreshObsoleteStaticCachesAndSW(): Promise<void> {
  try {
    if (typeof window !== 'undefined' && 'caches' in window) {
      const names = await window.caches.keys()
      await Promise.all(names.map((name) => window.caches.delete(name)))
    }
  } catch {
    // Ignorar si Cache Storage no está disponible
  }

  try {
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations()
      await Promise.all(registrations.map((reg) => reg.update().catch(() => {})))
    }
  } catch {
    // Ignorar si Service Worker no está disponible
  }
}

// --- ERROR BOUNDARY PARA PREVENIR PANTALLAS BLANCAS ---
interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  isVersionMismatch: boolean;
}

class KioscoErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    isVersionMismatch: false,
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const classified = classifyKioskCommunicationError(error);
    return {
      hasError: true,
      isVersionMismatch: classified.type === 'VERSION_MISMATCH',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error in Kiosco:", error, errorInfo);
    const classified = classifyKioskCommunicationError(error);
    if (
      classified.type === 'VERSION_MISMATCH' &&
      typeof window !== 'undefined' &&
      canTriggerAutoReload(window.sessionStorage)
    ) {
      markAutoReloadAttempt(window.sessionStorage);
      refreshObsoleteStaticCachesAndSW().finally(() => {
        setTimeout(() => {
          window.location.replace(`/kiosco?v=${Date.now()}`);
        }, 1500);
      });
      return;
    }

    // Recuperación interna de la SPA sin bucle destructivo
    setTimeout(() => {
      this.setState({ hasError: false, isVersionMismatch: false });
    }, 4000);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-black flex flex-col items-center justify-center text-center p-8 select-none">
          <div className={`animate-pulse mb-8 ${this.state.isVersionMismatch ? 'text-sky-400' : 'text-amber-500'}`}>
            <Dumbbell size={120} className="mx-auto animate-spin" style={{ animationDuration: '3s' }} />
          </div>
          <h1 className="text-4xl font-black text-white mb-4 uppercase tracking-tighter">
            {this.state.isVersionMismatch ? 'Actualizando Kiosco' : 'Recuperando Kiosco'}
          </h1>
          <p className="text-zinc-400 text-lg">
            {this.state.isVersionMismatch
              ? 'Se detectó una nueva versión del sistema. Recargando pantalla...'
              : 'Restableciendo pantalla de acceso de forma segura...'}
          </p>
        </div>
      );
    }

    return this.props.children;
  }
}

const KIOSK_ACTION_BTN_BASE =
  'w-full sm:w-[290px] md:w-[310px] lg:w-[370px] xl:w-[430px] shrink-0 px-6 py-7 md:py-10 lg:py-12 rounded-[2.25rem] lg:rounded-[3.25rem] border-2 lg:border-[2.5px] backdrop-blur-md flex items-center justify-center transition-none touch-manipulation cursor-pointer pointer-events-auto disabled:opacity-70 disabled:cursor-wait'

interface KioscoClientProps {
  serverDeploymentId?: string;
}

function KioscoClientContent({ serverDeploymentId = 'local' }: KioscoClientProps) {
    const [state, setState] = useState<KioskState>('IDLE')
    const [result, setResult] = useState<AccessResult | null>(null)
    const [timeLeft, setTimeLeft] = useState<number>(0)
    const [selectedMode, setSelectedMode] = useState<KioskActionMode>('AUTO')
    const [isProcessingAction, setIsProcessingAction] = useState<boolean>(false)
    const [attemptedCode, setAttemptedCode] = useState<string>('')
    const [versionReloadPending, setVersionReloadPending] = useState<boolean>(false)
    
    const [inputFeedback, setInputFeedback] = useState(false)
    
    const resetTimeoutRef = useRef<NodeJS.Timeout | null>(null)
    const inactivityControllerRef = useRef<KioskInactivityController | null>(null)
    const screensaverVideoRef = useRef<HTMLVideoElement | null>(null)
    const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null)
    const inputRef = useRef<HTMLInputElement>(null)
    const stateRef = useRef<KioskState>('IDLE')
    
    const isProcessingRef = useRef(false)
    const selectedModeRef = useRef<KioskActionMode>('AUTO')
    const actionStateRef = useRef(createInitialKioskActionState())
    const feedbackRef = useRef(false)
    const lastScanDataRef = useRef<{ code: string; time: number } | null>(null)

    useEffect(() => {
        stateRef.current = state
    }, [state])

    const triggerControlledVersionReload = useCallback((): boolean => {
        if (typeof window === 'undefined') return false
        if (!canTriggerAutoReload(window.sessionStorage)) {
            setVersionReloadPending(false)
            return false
        }
        markAutoReloadAttempt(window.sessionStorage)
        setVersionReloadPending(true)
        refreshObsoleteStaticCachesAndSW().finally(() => {
            setTimeout(() => {
                window.location.replace(`/kiosco?v=${Date.now()}`)
            }, 1500)
        })
        return true
    }, [])

    const focusInput = useCallback(() => {
        if (inputRef.current) {
            inputRef.current.focus()
        }
    }, [])

    const applyActionSelectionState = useCallback((nextState: ReturnType<typeof createInitialKioskActionState>) => {
        actionStateRef.current = nextState
        selectedModeRef.current = nextState.selectedMode
        isProcessingRef.current = nextState.isProcessing
        setSelectedMode(nextState.selectedMode)
        setIsProcessingAction(nextState.isProcessing)
    }, [])

    const returnToIdle = useCallback(() => {
        stateRef.current = 'IDLE'
        setState('IDLE')
        setResult(null)
        setTimeLeft(0)
        applyActionSelectionState(resetKioskActionToIdle())
        setAttemptedCode('')
        if (inputRef.current) inputRef.current.value = ''
    }, [applyActionSelectionState])

    const resetIdleTimer = useCallback(() => {
        inactivityControllerRef.current?.resetTimer()
    }, [])

    const handleScreensaverVideoError = useCallback(() => {
        console.warn('[KIOSCO] Error al reproducir el video del salvapantallas; volviendo a pantalla de espera.')
        inactivityControllerRef.current?.notifyMediaError()
    }, [])

    const startCountdown = useCallback(() => {
        if (resetTimeoutRef.current) clearInterval(resetTimeoutRef.current)
        setTimeLeft(DISPLAY_SECONDS)
        resetTimeoutRef.current = setInterval(() => {
            setTimeLeft(prev => {
                if (prev <= 1) {
                    if (resetTimeoutRef.current) clearInterval(resetTimeoutRef.current)
                    returnToIdle()
                    resetIdleTimer()
                    return 0
                }
                return prev - 1
            })
        }, 1000)
    }, [returnToIdle, resetIdleTimer])

    const handleScan = useCallback(async (scannedCode: string) => {
        const code = scannedCode.trim()
        if (!code) return
        setAttemptedCode(code)

        const now = Date.now()
        const isSameCode = lastScanDataRef.current?.code === code
        const isRecent = lastScanDataRef.current && (now - lastScanDataRef.current.time) < 5000 // Anti-rebote 5 seg

        if (isSameCode && isRecent) {
            return
        }

        const began = beginKioskActionProcessing(actionStateRef.current)
        if (!began || isProcessingRef.current) {
            return
        }

        const modeToProcess = began.selectedMode
        applyActionSelectionState(began)
        lastScanDataRef.current = { code, time: now }

        if (resetTimeoutRef.current) clearInterval(resetTimeoutRef.current)
        
        stateRef.current = 'LOADING'
        setState('LOADING')
        setTimeLeft(0)
        
        // Si el código escaneado es una URL del kiosco personal, redireccionamos usando ruta relativa con cache-buster
        if (code.includes('/kiosco-personal?code=')) {
            try {
                const urlObj = new URL(code.startsWith('http') ? code : `http://dummy.com${code}`);
                const codeParam = urlObj.searchParams.get('code');
                if (codeParam) {
                    window.location.href = `/kiosco-personal?code=${encodeURIComponent(codeParam)}&t=${Date.now()}`;
                    applyActionSelectionState(finishKioskActionSuccess(actionStateRef.current));
                    return;
                }
            } catch (err) {
                console.error("Error al procesar URL del Kiosco de Personal:", err);
            }
            window.location.href = `/kiosco-personal?t=${Date.now()}`;
            applyActionSelectionState(finishKioskActionSuccess(actionStateRef.current));
            return;
        }

        try {
            const scanResult = await validateKioskAccess(code, modeToProcess)
            if (typeof window !== 'undefined') {
                clearAutoReloadGuard(window.sessionStorage)
            }
            
            if (scanResult.success && scanResult.message === 'PERSONAL_REDIRECT') {
                applyActionSelectionState(finishKioskActionSuccess(actionStateRef.current));
                window.location.href = `/kiosco-personal?code=${encodeURIComponent(code)}&t=${Date.now()}`;
                return;
            }

            setResult(scanResult)

            if (scanResult.success) {
                applyActionSelectionState(finishKioskActionSuccess(actionStateRef.current))
                if (scanResult.tipoAcceso === 'SALIDA') {
                    setState('SUCCESS_EXIT')
                } else {
                    setState('SUCCESS')
                }
            } else {
                // Ante cualquier error lógico, retirar inmediatamente el modo seleccionado y conservar el mensaje de error
                applyActionSelectionState(resolveKioskActionError())
                if (scanResult.reason === 'PASSBACK') {
                    setState('ERROR_PASSBACK')
                } else if (scanResult.reason === 'EXPIRED') {
                    setState('ERROR_EXPIRED')
                } else {
                    setState('ERROR_NOT_FOUND')
                }
            }

            startCountdown()

        } catch (error) {
            // Ante error de red, servidor o versión, retirar selección y conservar mensaje de error
            applyActionSelectionState(resolveKioskActionError())
            const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true
            const classified = classifyKioskCommunicationError(error, isOnline)

            if (classified.type === 'VERSION_MISMATCH') {
                console.warn("[KIOSCO] Desajuste de versión / Server Action detectado:", error)
                setResult({ success: false, message: classified.userMessage, reason: 'NOT_FOUND' })
                setState('ERROR_VERSION_MISMATCH')
                const willReload = triggerControlledVersionReload()
                if (!willReload) {
                    startCountdown()
                }
            } else if (classified.type === 'NETWORK_ERROR') {
                console.error("[KIOSCO] Error de red detectado (SPA preservada):", error)
                setResult({ success: false, message: classified.userMessage, reason: 'NOT_FOUND' })
                setState('ERROR_CONNECTION')
                startCountdown()
            } else {
                console.error("[KIOSCO] Error interno del servidor detectado (SPA preservada):", error)
                setResult({ success: false, message: classified.userMessage, reason: 'NOT_FOUND' })
                setState('ERROR_SERVER')
                startCountdown()
            }
        } finally {
            isProcessingRef.current = false
            actionStateRef.current = { ...actionStateRef.current, isProcessing: false }
            setIsProcessingAction(false)
        }
    }, [startCountdown, applyActionSelectionState, triggerControlledVersionReload])

    useEffect(() => {
        const controller = createKioskInactivityController({
            timeoutMs: IDLE_TIMEOUT_MS,
            getState: () => stateRef.current,
            onEnterScreensaver: () => {
                stateRef.current = 'SCREENSAVER'
                setState('SCREENSAVER')
            },
            onExitScreensaver: () => {
                stateRef.current = 'IDLE'
                setState('IDLE')
            },
        })
        inactivityControllerRef.current = controller
        controller.start()

        const handleInteraction = () => {
            controller.notifyActivity()
        }

        const handleGlobalKeyDown = () => {
            controller.notifyActivity()
            if (inputRef.current && document.activeElement !== inputRef.current) {
                focusInput()
            }
        }

        window.addEventListener('mousemove', handleInteraction)
        window.addEventListener('touchstart', handleInteraction, { passive: true })
        window.addEventListener('click', handleInteraction)
        window.addEventListener('keydown', handleGlobalKeyDown, { passive: true })

        return () => {
            controller.dispose()
            if (inactivityControllerRef.current === controller) {
                inactivityControllerRef.current = null
            }
            window.removeEventListener('mousemove', handleInteraction)
            window.removeEventListener('touchstart', handleInteraction)
            window.removeEventListener('click', handleInteraction)
            window.removeEventListener('keydown', handleGlobalKeyDown)
        }
    }, [focusInput])

    useEffect(() => {
        if (state !== 'SCREENSAVER') return
        const video = screensaverVideoRef.current
        if (!video) return

        video.muted = true
        const playPromise = video.play()
        if (playPromise && typeof playPromise.catch === 'function') {
            playPromise.catch((err: unknown) => {
                const errorName = err instanceof DOMException ? err.name : ''
                if (errorName === 'AbortError') return
                console.warn('[KIOSCO] Reproducción automática del salvapantallas rechazada; volviendo a pantalla de espera:', err)
                inactivityControllerRef.current?.notifyMediaError()
            })
        }
    }, [state])

    // --- MONITOR PASIVO DE VERSIÓN DE DESPLIEGUE Y LIMPIEZA DE SW OBSOLETO ---
    useEffect(() => {
        // Actualizar Service Worker en segundo plano sin afectar cookies/localStorage/IndexedDB
        if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
            navigator.serviceWorker.getRegistrations().then((regs) => {
                regs.forEach((reg) => reg.update().catch(() => {}))
            }).catch(() => {})
        }

        if (!serverDeploymentId || serverDeploymentId === 'local') return

        const checkDeploymentVersion = async () => {
            if (isProcessingRef.current) return
            if (stateRef.current !== 'IDLE' && stateRef.current !== 'SCREENSAVER') return
            try {
                const res = await fetch('/kiosco/version', { cache: 'no-store' })
                if (!res.ok) return
                const data = await res.json()
                if (data?.ok && data?.deploymentId && data.deploymentId !== serverDeploymentId) {
                    console.info('[KIOSCO] Nueva versión detectada en servidor; aplicando recarga controlada.')
                    setState('ERROR_VERSION_MISMATCH')
                    triggerControlledVersionReload()
                }
            } catch {
                // Fallo silencioso de red durante verificación pasiva: no interrumpir la pantalla
            }
        }

        const intervalId = setInterval(checkDeploymentVersion, VERSION_CHECK_INTERVAL_MS)
        return () => clearInterval(intervalId)
    }, [serverDeploymentId, triggerControlledVersionReload])

    // --- ESCUCHA DE ERRORES GLOBALES Y RECUPERACIÓN ANTE DESAJUSTE DE VERSIÓN ---
    useEffect(() => {
        const handleGlobalError = (event: ErrorEvent) => {
            const classified = classifyKioskCommunicationError(event.error || event.message);
            console.error("[KIOSCO] Error global capturado:", event.error || event.message);
            isProcessingRef.current = false;
            if (classified.type === 'VERSION_MISMATCH') {
                setState('ERROR_VERSION_MISMATCH');
                triggerControlledVersionReload();
            }
        };

        const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
            const classified = classifyKioskCommunicationError(event.reason);
            console.error("[KIOSCO] Promesa no capturada:", event.reason);
            isProcessingRef.current = false;
            if (classified.type === 'VERSION_MISMATCH') {
                setState('ERROR_VERSION_MISMATCH');
                triggerControlledVersionReload();
            }
        };

        window.addEventListener('error', handleGlobalError)
        window.addEventListener('unhandledrejection', handleUnhandledRejection)

        return () => {
            window.removeEventListener('error', handleGlobalError)
            window.removeEventListener('unhandledrejection', handleUnhandledRejection)
        };
    }, [triggerControlledVersionReload]);

    useEffect(() => {
        focusInput()

        const handleDocClick = () => {
            focusInput()
        }
        document.addEventListener('click', handleDocClick)
        return () => {
            document.removeEventListener('click', handleDocClick)
        }
    }, [focusInput])

    const handleModePointerDown = useCallback(
        (mode: 'ENTRADA' | 'SALIDA', e: React.PointerEvent<HTMLButtonElement>) => {
            e.stopPropagation()
            if (isProcessingRef.current || stateRef.current === 'LOADING') return
            applyActionSelectionState(selectKioskActionMode(actionStateRef.current, mode))
            inactivityControllerRef.current?.notifyActivity()
        },
        [applyActionSelectionState]
    )

    const handleModeClick = useCallback(
        (mode: 'ENTRADA' | 'SALIDA', e: React.MouseEvent<HTMLButtonElement>) => {
            e.stopPropagation()
            if (isProcessingRef.current || stateRef.current === 'LOADING') return
            applyActionSelectionState(selectKioskActionMode(actionStateRef.current, mode))
            inactivityControllerRef.current?.notifyActivity()
            focusInput()
        },
        [applyActionSelectionState, focusInput]
    )

    const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        // Despertar de protector de pantalla o errores recuperables ante cualquier tecla sin bloquear el escáner QR
        inactivityControllerRef.current?.notifyActivity()
        setState(prev => (prev === 'ERROR_CONNECTION' || prev === 'ERROR_SERVER') ? 'IDLE' : prev)

        // Feedback de tecla recibida
        if (!feedbackRef.current) {
            feedbackRef.current = true
            setInputFeedback(true)
            setTimeout(() => {
                feedbackRef.current = false
                setInputFeedback(false)
            }, 100)
        }

        // Limpiar entrada si se queda a medias por más de 1.5s
        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current)
        const target = e.currentTarget
        typingTimeoutRef.current = setTimeout(() => {
            target.value = ''
        }, 1500)

        if (e.key === 'Enter') {
            e.preventDefault()
            if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current)
            const codeToScan = target.value.trim()
            if (codeToScan.length > 0) {
                handleScan(codeToScan)
                target.value = '' // Limpiar de inmediato sin re-renders
            }
        }
    }

    const handleInputBlur = () => {
        setTimeout(() => {
            focusInput()
        }, 50)
    }

    const renderPhotoCircle = (colorClass: string) => (
        <div className={`w-[26rem] h-[26rem] rounded-full flex items-center justify-center overflow-hidden border-8 shadow-2xl mb-10 bg-black/60 ${colorClass}`}>
            <img 
                src={result?.socio?.fotoUrl || '/icons/icon-512x512.png'} 
                alt="Foto" 
                className={`w-full h-full ${result?.socio?.fotoUrl ? 'object-cover' : 'object-contain p-6'}`} 
            />
        </div>
    )

    const renderContent = () => {
        if (state === 'SCREENSAVER') {
            return null
        }

        if (state === 'LOADING') {
            const activeModeLabel =
                selectedMode === 'SALIDA'
                    ? 'SALIDA'
                    : selectedMode === 'ENTRADA'
                      ? 'ENTRADA'
                      : null

            const panelAccentClass =
                activeModeLabel === 'SALIDA'
                    ? 'border-blue-400/45 shadow-[0_0_24px_rgba(59,130,246,0.16),0_20px_52px_rgba(0,0,0,0.78)]'
                    : activeModeLabel === 'ENTRADA'
                      ? 'border-green-400/45 shadow-[0_0_24px_rgba(34,197,94,0.16),0_20px_52px_rgba(0,0,0,0.78)]'
                      : 'border-white/20 shadow-[0_20px_52px_rgba(0,0,0,0.78)]'

            const spinnerAccentClass =
                activeModeLabel === 'SALIDA'
                    ? 'border-blue-500/20 border-t-blue-400'
                    : activeModeLabel === 'ENTRADA'
                      ? 'border-green-500/20 border-t-green-400'
                      : 'border-white/20 border-t-white'

            const statusDotClass =
                activeModeLabel === 'SALIDA' ? 'bg-blue-400' : 'bg-green-400'

            const statusLabelClass =
                activeModeLabel === 'SALIDA' ? 'text-blue-300' : 'text-green-300'

            return (
                <div
                    role="status"
                    aria-live="polite"
                    data-testid="kiosco-processing-panel"
                    className={`w-[min(92vw,30rem)] px-7 py-8 sm:px-10 sm:py-10 rounded-3xl bg-zinc-950/80 backdrop-blur-md border-2 flex flex-col items-center justify-center text-center pointer-events-none select-none ${panelAccentClass}`}
                >
                    <div className="relative flex items-center justify-center w-24 h-24 sm:w-28 sm:h-28 mb-6">
                        <span
                            aria-hidden="true"
                            className={`absolute inset-0 rounded-full border-[3px] animate-spin ${spinnerAccentClass}`}
                        />
                        <Dumbbell size={44} className="text-white/90" aria-hidden="true" />
                    </div>
                    <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white">
                        Procesando...
                    </h1>
                    {activeModeLabel ? (
                        <div
                            data-testid="kiosco-processing-mode-badge"
                            className="mt-5 w-full pt-4 border-t border-white/10 flex flex-col items-center gap-1.5"
                        >
                            <div className={`flex items-center gap-2.5 text-sm sm:text-base font-bold tracking-[0.16em] uppercase ${statusLabelClass}`}>
                                <span
                                    aria-hidden="true"
                                    className={`w-2.5 h-2.5 rounded-full animate-pulse ${statusDotClass}`}
                                />
                                <span>Registrando {activeModeLabel}</span>
                            </div>
                            <p className="text-xs sm:text-sm text-white/70 font-medium">
                                Validando tu código en el sistema...
                            </p>
                        </div>
                    ) : (
                        <p className="mt-4 text-sm sm:text-base text-white/70 font-medium">
                            Validando tu código en el sistema...
                        </p>
                    )}
                </div>
            )
        }

        if (state === 'SUCCESS' && result?.socio) {
            return (
                <div className="flex flex-col items-center justify-center text-green-500 text-center animate-in zoom-in duration-300">
                    {renderPhotoCircle('border-green-500/50 text-green-500')}
                    <h1 className="text-[6rem] leading-none font-black text-green-400 mb-6 drop-shadow-md tracking-tighter">
                        ¡BIENVENIDO!
                    </h1>
                    <h2 className="text-[4.5rem] leading-tight font-bold text-white mb-6">
                        {result.socio.nombres}<br />{result.socio.apellidos}
                    </h2>
                    {result.socio.diasVencimiento !== undefined && result.socio.diasVencimiento <= 5 && (
                        <div className="mt-8 bg-zinc-900/80 px-12 py-6 rounded-full border-2 border-orange-500/50 flex items-center gap-6">
                            <AlertTriangle size={64} className="text-orange-400" />
                            <p className="text-4xl text-orange-400 font-bold tracking-wide">
                                Te quedan <span className="text-white text-5xl mx-2 font-black">{result.socio.diasVencimiento}</span> días
                            </p>
                        </div>
                    )}
                </div>
            )
        }

        if (state === 'SUCCESS_EXIT' && result?.socio) {
            return (
                <div className="flex flex-col items-center justify-center text-blue-500 text-center animate-in slide-in-from-top duration-300">
                    {renderPhotoCircle('border-blue-500/50 text-blue-500')}
                    <h1 className="text-[5.5rem] leading-none font-black text-blue-400 mb-4 drop-shadow-md tracking-tighter uppercase px-4">
                        ¡BUEN ENTRENAMIENTO!
                    </h1>
                    <h2 className="text-[4rem] leading-tight font-bold text-white mb-4">
                        {result.socio.nombres}<br />{result.socio.apellidos}
                    </h2>
                    <div className="mt-8 bg-zinc-900/80 px-12 py-6 rounded-full border-2 border-blue-500/50 flex items-center gap-6">
                        <DoorOpen size={64} className="text-blue-400" />
                        <p className="text-4xl text-blue-300 font-bold tracking-wide uppercase">
                            HASTA PRONTO
                        </p>
                    </div>
                </div>
            )
        }

        if (state === 'ERROR_PASSBACK' && result?.socio) {
            return (
                <div className="flex flex-col items-center justify-center text-yellow-500 text-center animate-in wobble duration-300 px-8">
                    {renderPhotoCircle('border-yellow-500/50 text-yellow-500 grayscale opacity-80')}
                    <h1 className="text-[5.5rem] leading-none font-black text-yellow-500 mb-2 drop-shadow-md">
                        ¡ESPERA!
                    </h1>
                    <h2 className="text-[3rem] font-bold text-white mb-2 leading-tight">
                        {result.socio.nombres}<br />{result.socio.apellidos}
                    </h2>
                    <div className="bg-black/60 px-8 py-6 rounded-[2rem] border-4 border-yellow-500/30 flex flex-col items-center mt-4">
                        <Clock size={60} className="text-yellow-400 mb-2" />
                        <p className="text-3xl text-yellow-300 font-medium tracking-wide">
                            {result.message}
                        </p>
                        <p className="text-xl text-white/50 font-medium mt-2">
                            Por seguridad, usa tu código 15 minutos después.
                        </p>
                    </div>
                </div>
            )
        }

        if (state === 'ERROR_EXPIRED' && result?.socio) {
            return (
                <div className="flex flex-col items-center justify-center text-red-500 text-center animate-in slide-in-from-bottom flex-1 px-8">
                    {renderPhotoCircle('border-red-500/50 text-red-500')}
                    <h1 className="text-[6.5rem] leading-none font-black text-red-500 mb-6 drop-shadow-md">
                        ¡VENCIDO!
                    </h1>
                    <h2 className="text-[4rem] font-bold text-white mb-4 leading-tight">
                        {result.socio.nombres} {result.socio.apellidos}
                    </h2>
                    <p className="text-4xl text-red-300 mt-4 font-medium tracking-wide bg-black/40 px-10 py-5 rounded-3xl">
                        Acércate a recepción para renovar.<br />
                        <span className="font-bold block mt-2 text-red-400">Venció hace {result.socio.diasVencimiento} días</span>
                    </p>
                </div>
            )
        }

        if (state === 'ERROR_NOT_FOUND') {
            const clean = attemptedCode.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
            return (
                <div className="flex flex-col items-center justify-center text-orange-500 text-center animate-in fade-in slide-in-from-top-10 px-8">
                    <XCircle size={180} className="mb-12 shadow-orange-500/20 shadow-2xl" />
                    <h1 className="text-[6.5rem] leading-none font-black text-orange-500 drop-shadow-sm mb-8">
                        DENEGADO
                    </h1>
                    <p className="text-5xl font-semibold text-orange-100 bg-zinc-900/80 px-10 py-6 rounded-3xl tracking-wide max-w-4xl leading-tight flex flex-col gap-4">
                        <span>{result?.message || 'Código no reconocido o invalido.'}</span>
                        {attemptedCode && (
                            <span className="block mt-4 text-3xl text-orange-400/80 font-mono">
                                Escaneado: "{attemptedCode}" {attemptedCode !== clean && `(Limpio: "${clean}")`}
                            </span>
                        )}
                    </p>
                </div>
            )
        }

        if (state === 'ERROR_VERSION_MISMATCH') {
            return (
                <div className="flex flex-col items-center justify-center text-sky-400 text-center animate-in fade-in slide-in-from-top-10 px-8">
                    <RefreshCw size={150} className={`mb-8 text-sky-400 drop-shadow-lg ${versionReloadPending ? 'animate-spin' : ''}`} />
                    <h1 className="text-[5rem] leading-none font-black text-sky-300 mb-6 drop-shadow-md uppercase">
                        ACTUALIZANDO KIOSCO
                    </h1>
                    <div className="bg-zinc-900/90 px-12 py-8 rounded-3xl border-2 border-sky-500/40 flex flex-col items-center max-w-4xl">
                        <p className="text-4xl text-sky-200 font-semibold tracking-wide mb-4">
                            Se detectó una versión anterior del cliente en esta pantalla
                        </p>
                        <p className="text-2xl text-white/70 font-medium">
                            {versionReloadPending
                                ? 'Actualizando automáticamente a la versión vigente...'
                                : 'Recarga automática ya intentada. Cierra y vuelve a abrir el kiosco para completar la actualización.'}
                        </p>
                    </div>
                </div>
            )
        }

        if (state === 'ERROR_SERVER') {
            return (
                <div className="flex flex-col items-center justify-center text-rose-400 text-center animate-in fade-in slide-in-from-top-10 px-8">
                    <ServerCrash size={150} className="mb-8 text-rose-400 drop-shadow-lg" />
                    <h1 className="text-[5rem] leading-none font-black text-rose-400 mb-6 drop-shadow-md uppercase">
                        ERROR DEL SERVIDOR
                    </h1>
                    <div className="bg-zinc-900/90 px-12 py-8 rounded-3xl border-2 border-rose-500/40 flex flex-col items-center max-w-4xl">
                        <p className="text-4xl text-rose-200 font-semibold tracking-wide mb-4">
                            {result?.message || 'El servidor devolvió un error temporal al validar el acceso.'}
                        </p>
                        <p className="text-2xl text-white/60 font-medium">
                            El kiosco permanece activo. Intenta escanear tu código nuevamente en unos segundos.
                        </p>
                    </div>
                </div>
            )
        }

        if (state === 'ERROR_CONNECTION') {
            return (
                <div className="flex flex-col items-center justify-center text-amber-500 text-center animate-in fade-in slide-in-from-top-10 px-8">
                    <WifiOff size={150} className="mb-8 text-amber-400 drop-shadow-lg animate-pulse" />
                    <h1 className="text-[5.5rem] leading-none font-black text-amber-400 mb-6 drop-shadow-md">
                        SIN CONEXIÓN
                    </h1>
                    <div className="bg-zinc-900/90 px-12 py-8 rounded-3xl border-2 border-amber-500/40 flex flex-col items-center max-w-4xl">
                        <p className="text-4xl text-amber-200 font-semibold tracking-wide mb-4">
                            {result?.message || 'No se pudo conectar con el servidor'}
                        </p>
                        <p className="text-2xl text-white/60 font-medium">
                            Verifica la red del kiosco y vuelve a escanear tu código.
                        </p>
                    </div>
                </div>
            )
        }

        return (
            <div className="flex flex-col items-center justify-between text-center w-full min-h-screen max-w-[95vw] xl:max-w-[1720px] mx-auto px-4 md:px-8 py-5 md:py-8 lg:py-10 animate-in fade-in duration-500">
                <div className="flex items-center gap-3 md:gap-4 bg-zinc-950/75 backdrop-blur-md px-6 md:px-10 py-2.5 md:py-3.5 rounded-full border border-amber-200/20 shadow-[0_8px_32px_rgba(0,0,0,0.65)]">
                    <img
                        src="/icons/icon-512x512.png"
                        alt="Logo Mr. Gym"
                        className="w-8 h-8 md:w-11 md:h-11 object-contain shrink-0"
                    />
                    <h1 className="text-xl sm:text-2xl md:text-3xl lg:text-4xl font-bold text-white/95 tracking-widest uppercase drop-shadow-md">
                        Selecciona tu Acción
                    </h1>
                </div>
                
                <div className="flex flex-col sm:flex-row items-center justify-center sm:justify-between gap-6 sm:gap-8 w-full my-auto py-4">
                    <button
                        type="button"
                        data-testid="kiosco-btn-entrada"
                        data-selected={selectedMode === 'ENTRADA'}
                        aria-pressed={selectedMode === 'ENTRADA'}
                        disabled={isProcessingAction}
                        onPointerDown={(e) => handleModePointerDown('ENTRADA', e)}
                        onClick={(e) => handleModeClick('ENTRADA', e)}
                        className={`${KIOSK_ACTION_BTN_BASE} ${
                            selectedMode === 'ENTRADA'
                                ? 'bg-green-900/40 border-green-400/90 shadow-[0_0_24px_rgba(34,197,94,0.32),0_14px_38px_rgba(0,0,0,0.68)]'
                                : 'bg-zinc-950/65 border-green-500/45 hover:border-green-400/70 shadow-[0_12px_36px_rgba(0,0,0,0.62)]'
                        }`}
                    >
                        <h2
                            className={`text-4xl lg:text-5xl xl:text-6xl font-black tracking-wider drop-shadow-md ${
                                selectedMode === 'ENTRADA' ? 'text-white' : 'text-white/95'
                            }`}
                        >
                            ENTRADA
                        </h2>
                    </button>
                    
                    <button
                        type="button"
                        data-testid="kiosco-btn-salida"
                        data-selected={selectedMode === 'SALIDA'}
                        aria-pressed={selectedMode === 'SALIDA'}
                        disabled={isProcessingAction}
                        onPointerDown={(e) => handleModePointerDown('SALIDA', e)}
                        onClick={(e) => handleModeClick('SALIDA', e)}
                        className={`${KIOSK_ACTION_BTN_BASE} ${
                            selectedMode === 'SALIDA'
                                ? 'bg-blue-900/40 border-blue-400/90 shadow-[0_0_24px_rgba(59,130,246,0.34),0_14px_38px_rgba(0,0,0,0.68)]'
                                : 'bg-zinc-950/65 border-blue-500/45 hover:border-blue-400/70 shadow-[0_12px_36px_rgba(0,0,0,0.62)]'
                        }`}
                    >
                        <h2
                            className={`text-4xl lg:text-5xl xl:text-6xl font-black tracking-wider drop-shadow-md ${
                                selectedMode === 'SALIDA' ? 'text-white' : 'text-white/95'
                            }`}
                        >
                            SALIDA
                        </h2>
                    </button>
                </div>

                <div className="flex items-center justify-center gap-3.5 md:gap-5 bg-zinc-950/80 backdrop-blur-md px-7 md:px-12 py-3.5 md:py-5 rounded-full border border-white/20 shadow-[0_12px_40px_rgba(0,0,0,0.75)]">
                    <ScanLine size={44} className="text-amber-300/90 shrink-0" />
                    <p className="text-xl sm:text-2xl md:text-3xl lg:text-4xl font-bold text-white tracking-[0.16em] uppercase drop-shadow-sm">
                        Escanea tu Código
                    </p>
                </div>
            </div>
        )
    }

    const getBgColor = () => {
        if (state === 'SUCCESS') return 'bg-gradient-to-b from-green-950 via-green-900 to-black'
        if (state === 'SUCCESS_EXIT') return 'bg-gradient-to-b from-blue-950 via-indigo-950 to-black'
        if (state === 'ERROR_EXPIRED') return 'bg-gradient-to-b from-red-950 via-red-900 to-black'
        if (state === 'ERROR_NOT_FOUND') return 'bg-gradient-to-b from-orange-950 via-orange-900 to-black'
        if (state === 'ERROR_PASSBACK') return 'bg-gradient-to-b from-yellow-950 via-yellow-900 to-black'
        if (state === 'ERROR_VERSION_MISMATCH') return 'bg-gradient-to-b from-sky-950 via-slate-900 to-black'
        if (state === 'ERROR_SERVER') return 'bg-gradient-to-b from-rose-950 via-zinc-950 to-black'
        if (state === 'ERROR_CONNECTION') return 'bg-gradient-to-b from-amber-950 via-amber-900 to-black'
        if (state === 'SCREENSAVER') return 'bg-black'
        return 'bg-[#0a0502]'
    }

    const shortBuildTag = serverDeploymentId && serverDeploymentId !== 'local'
        ? serverDeploymentId.slice(-8)
        : 'local'

    return (
        <div className={`min-h-screen w-full relative flex flex-col items-center justify-center overflow-hidden transition-colors duration-1000 select-none ${getBgColor()}`}>
            
            {/* Fondo navideño oficial en doble capa (relleno panorámico + imagen original completa en contain) */}
            {state === 'IDLE' && (
                <div className="absolute inset-0 pointer-events-none overflow-hidden z-0 bg-[#0a0502]">
                    <img
                        src={fondoNavidadKiosco.src}
                        alt=""
                        aria-hidden="true"
                        className="absolute inset-0 w-full h-full object-cover object-center scale-110 blur-2xl brightness-[0.52] saturate-110"
                    />
                    <img
                        src={fondoNavidadKiosco.src}
                        alt="Fondo Navideño Mr. Gym"
                        className="relative w-full h-full object-contain object-center"
                        style={{
                            WebkitMaskImage: 'linear-gradient(to right, transparent 0%, black 5%, black 95%, transparent 100%)',
                            maskImage: 'linear-gradient(to right, transparent 0%, black 5%, black 95%, transparent 100%)',
                        }}
                    />
                    <div
                        aria-hidden="true"
                        className="absolute inset-0 bg-gradient-to-b from-black/50 via-black/15 to-black/60"
                    />
                </div>
            )}

            {/* Protector de pantalla autónomo con video MP4 oficial */}
            {state === 'SCREENSAVER' && (
                <div
                    data-testid="kiosco-screensaver-overlay"
                    className="fixed inset-0 z-50 bg-black flex items-center justify-center overflow-hidden animate-in fade-in duration-700"
                >
                    <video
                        ref={screensaverVideoRef}
                        src={KIOSK_SCREENSAVER_VIDEO_PATH}
                        autoPlay
                        muted
                        loop
                        playsInline
                        preload="auto"
                        tabIndex={-1}
                        aria-hidden="true"
                        onError={handleScreensaverVideoError}
                        className="w-full h-full object-cover object-center pointer-events-none select-none"
                    />
                </div>
            )}

            {/* Contenido principal en capa superior */}
            <div className="relative z-10 w-full flex flex-col items-center justify-center">
                
                {/* Countdown helper para el siguiente en la fila */}
                {timeLeft > 0 && state !== 'IDLE' && state !== 'SCREENSAVER' && state !== 'LOADING' && (
                    <div className="absolute top-4 right-10 bg-black/40 backdrop-blur-md px-8 py-4 rounded-3xl border border-white/10 flex items-center gap-4 text-white/50 z-50 animate-in fade-in slide-in-from-top-4">
                        <span className="text-2xl font-medium tracking-wide uppercase">Cerrando en</span>
                        <span className="text-5xl font-black font-mono w-10 text-center">{timeLeft}</span>
                    </div>
                )}

                {/* Indicador visual de entrada (Debug/Feedback) */}
                {inputFeedback && (
                    <div className="fixed top-4 left-4 bg-primary text-white p-3 rounded-full shadow-lg z-[60] animate-bounce">
                        <Keyboard size={24} />
                    </div>
                )}

                {renderContent()}
                
                {state !== 'SCREENSAVER' && (
                    <div className="fixed bottom-4 right-4 text-white/10 text-[10px] z-50 font-mono">
                        Modo Kiosco Activo | V1.4 ({shortBuildTag})
                    </div>
                )}

                {/* Input oculto para escaneo por hardware */}
                <input 
                    ref={inputRef}
                    type="text"
                    onKeyDown={handleInputKeyDown}
                    onBlur={handleInputBlur}
                    className="absolute opacity-0 w-0 h-0 pointer-events-none"
                    autoFocus
                />
            </div>
        </div>
    )
}

export default function KioscoClient({ serverDeploymentId }: KioscoClientProps) {
  return (
    <KioscoErrorBoundary>
      <KioscoClientContent serverDeploymentId={serverDeploymentId} />
    </KioscoErrorBoundary>
  )
}
