/**
 * Biblioteca centralizada de ilustraciones vectoriales MR. GYM para el catálogo oficial de ejercicios.
 *
 * REGLAS DE INTEGRIDAD:
 * - Cada ilustración se resuelve ESTRICTAMENTE por UUID exacto del ejercicio en catálogo (`ejercicioId`).
 * - Nunca se emparejan ilustraciones por similitud aproximada de nombres.
 * - Si un UUID no existe, está vacío o no está validado, se devuelve estado neutro "Ilustración en preparación".
 * - Para agregar un nuevo ejercicio al catálogo en el futuro:
 *   1) Añadir su SVG en `public/illustrations/ejercicios/<slug>.svg`.
 *   2) Registrar su entrada en `ILLUSTRATION_META_BY_SLUG`.
 *   3) Asociar el UUID exacto del ejercicio en `EXERCISE_UUID_TO_SLUG`.
 */

export interface ExerciseIllustrationEntry {
  slug: string;
  nombre: string;
  grupoMuscular: string;
  equipamientoCatalogo: string;
  equipoUtilizado: string;
  variante: string;
  svgPath: string;
  posicionInicial: string;
  posicionFinal: string;
  direccionMovimiento: string;
  indicacionesVisuales: string;
  fases: 2 | 3;
  validada: boolean;
  requiereVarianteVisualEspecifica: boolean;
}

export type ExerciseIllustrationResolution =
  | {
      status: "validated";
      ejercicioId: string;
      entry: ExerciseIllustrationEntry;
    }
  | {
      status: "pending";
      ejercicioId: string | null;
      fallbackLabel: "Ilustración en preparación";
      entry: null;
    };

export interface CatalogCoverageItem {
  id: string;
  nombre: string;
  grupoMuscular: string;
  equipamientoRequerido: string;
  estado: "completa" | "pendiente";
  requiereVarianteVisualEspecifica: boolean;
  svgPath: string | null;
}

export interface CatalogCoverageReport {
  totalCatalogo: number;
  completas: number;
  pendientes: number;
  conVarianteEspecifica: number;
  porcentajeCobertura: number;
  items: CatalogCoverageItem[];
}

export const ILLUSTRATION_FALLBACK_LABEL = "Ilustración en preparación" as const;

export const ILLUSTRATION_META_BY_SLUG: Record<string, ExerciseIllustrationEntry> = {
  "curl-alterno-mancuernas-supinacion": {
    "slug": "curl-alterno-mancuernas-supinacion",
    "nombre": "Curl Alterno con Mancuernas y Supinación",
    "grupoMuscular": "BRAZOS",
    "equipamientoCatalogo": "MANCUERNAS_BANCOS",
    "equipoUtilizado": "Par de mancuernas",
    "variante": "Alterno de pie con rotación externa (supinación)",
    "svgPath": "/illustrations/ejercicios/curl-alterno-mancuernas-supinacion.svg",
    "posicionInicial": "De pie, brazos extendidos a los lados con agarre neutro.",
    "posicionFinal": "Sube un brazo rotando la palma hacia el hombro mientras el otro estabiliza.",
    "direccionMovimiento": "Flexión alterna de codo con giro de muñeca hacia arriba",
    "indicacionesVisuales": "Codos fijos pegados al costado sin balancear el torso.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "curl-biceps-barra-de-pie": {
    "slug": "curl-biceps-barra-de-pie",
    "nombre": "Curl de Bíceps con Barra de Pie",
    "grupoMuscular": "BRAZOS",
    "equipamientoCatalogo": "GIMNASIO_COMPLETO",
    "equipoUtilizado": "Barra recta o barra Z",
    "variante": "Agarre supino bilateral de pie",
    "svgPath": "/illustrations/ejercicios/curl-biceps-barra-de-pie.svg",
    "posicionInicial": "De pie con barra frente a los muslos y brazos extendidos.",
    "posicionFinal": "Flexiona ambos codos llevando la barra al pecho alto.",
    "direccionMovimiento": "Arco ascendente de antebrazos con codos fijos",
    "indicacionesVisuales": "Mantén espalda erguida, hombros atrás y bajada lenta.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "curl-biceps-concentrado-banco": {
    "slug": "curl-biceps-concentrado-banco",
    "nombre": "Curl de Bíceps Concentrado en Banco con Mancuerna (Concentration Curl)",
    "grupoMuscular": "BRAZOS",
    "equipamientoCatalogo": "MANCUERNAS_BANCOS",
    "equipoUtilizado": "Mancuerna y banco plano",
    "variante": "Unilateral sentado con codo apoyado en muslo interno",
    "svgPath": "/illustrations/ejercicios/curl-biceps-concentrado-banco.svg",
    "posicionInicial": "Sentado al borde del banco, codo apoyado en el muslo y brazo extendido.",
    "posicionFinal": "Flexiona la mancuerna hacia el hombro sin despegar el codo del muslo.",
    "direccionMovimiento": "Flexión vertical aislada de antebrazo",
    "indicacionesVisuales": "Controla la bajada sin usar impulso de espalda.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "curl-biceps-spider-barra-ez": {
    "slug": "curl-biceps-spider-barra-ez",
    "nombre": "Curl de Bíceps Spider en Banco Inclinado (Spider Curl con Barra EZ)",
    "grupoMuscular": "BRAZOS",
    "equipamientoCatalogo": "MANCUERNAS_BANCOS",
    "equipoUtilizado": "Banco inclinado a 45° y barra EZ",
    "variante": "Pecho apoyado boca abajo sobre banco inclinado",
    "svgPath": "/illustrations/ejercicios/curl-biceps-spider-barra-ez.svg",
    "posicionInicial": "Pecho apoyado en banco inclinado y brazos colgando verticales.",
    "posicionFinal": "Flexiona la barra EZ hacia el mentón manteniendo brazos verticales.",
    "direccionMovimiento": "Flexión vertical al frente sin retroceder los codos",
    "indicacionesVisuales": "Mantén hombros fijos sobre el respaldo y aprieta arriba.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "curl-muneca-barra-en-banco": {
    "slug": "curl-muneca-barra-en-banco",
    "nombre": "Curl de Muñeca con Barra en Banco (Flexión y Extensión de Antebrazo)",
    "grupoMuscular": "BRAZOS",
    "equipamientoCatalogo": "MANCUERNAS_BANCOS",
    "equipoUtilizado": "Barra ligera y banco plano",
    "variante": "Antebrazos apoyados sobre banco",
    "svgPath": "/illustrations/ejercicios/curl-muneca-barra-en-banco.svg",
    "posicionInicial": "Sentado, antebrazos apoyados en el banco con muñecas extendidas por fuera.",
    "posicionFinal": "Flexiona únicamente las muñecas elevando la barra con rango completo.",
    "direccionMovimiento": "Flexión localizada de muñeca hacia arriba",
    "indicacionesVisuales": "No despegues los antebrazos del banco durante la serie.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "curl-banco-scott-barra-ez": {
    "slug": "curl-banco-scott-barra-ez",
    "nombre": "Curl en Banco Scott (Predicador) con Barra EZ",
    "grupoMuscular": "BRAZOS",
    "equipamientoCatalogo": "GIMNASIO_COMPLETO",
    "equipoUtilizado": "Banco Scott (predicador) y barra EZ",
    "variante": "Tríceps fijos sobre almohadilla inclinada",
    "svgPath": "/illustrations/ejercicios/curl-banco-scott-barra-ez.svg",
    "posicionInicial": "Sentado en banco Scott, brazos apoyados casi extendidos sobre el cojín.",
    "posicionFinal": "Flexiona la barra hacia los hombros sin levantar los codos del apoyo.",
    "direccionMovimiento": "Flexión guiada en ángulo inclinado",
    "indicacionesVisuales": "Evita extender bruscamente el codo en la parte más baja.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "curl-polea-alta-doble-biceps": {
    "slug": "curl-polea-alta-doble-biceps",
    "nombre": "Curl en Polea Alta (Doble Bíceps / Spider Cable)",
    "grupoMuscular": "BRAZOS",
    "equipamientoCatalogo": "GIMNASIO_COMPLETO",
    "equipoUtilizado": "Estación de cruce de poleas altas",
    "variante": "Doble bíceps frontal",
    "svgPath": "/illustrations/ejercicios/curl-polea-alta-doble-biceps.svg",
    "posicionInicial": "De pie entre ambas poleas con brazos abiertos a la altura de los hombros.",
    "posicionFinal": "Flexiona los codos llevando ambos manerales hacia los lados de la cabeza.",
    "direccionMovimiento": "Flexión bilateral horizontal hacia los hombros",
    "indicacionesVisuales": "Mantén los codos altos a la altura del hombro en todo momento.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "curl-inclinado-mancuernas-banco": {
    "slug": "curl-inclinado-mancuernas-banco",
    "nombre": "Curl Inclinado con Mancuernas en Banco",
    "grupoMuscular": "BRAZOS",
    "equipamientoCatalogo": "MANCUERNAS_BANCOS",
    "equipoUtilizado": "Banco inclinado a 55° y mancuernas",
    "variante": "Hombros en extensión detrás del torso",
    "svgPath": "/illustrations/ejercicios/curl-inclinado-mancuernas-banco.svg",
    "posicionInicial": "Recostado en banco inclinado, brazos colgando hacia atrás en estiramiento.",
    "posicionFinal": "Flexiona los codos sin adelantarlos hasta contraer el bíceps.",
    "direccionMovimiento": "Flexión de codos desde máximo estiramiento",
    "indicacionesVisuales": "Mantén la parte posterior del brazo fija perpendicular al suelo.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "curl-martillo-mancuernas": {
    "slug": "curl-martillo-mancuernas",
    "nombre": "Curl Martillo con Mancuernas (Hammer Curl)",
    "grupoMuscular": "BRAZOS",
    "equipamientoCatalogo": "MANCUERNAS_BANCOS",
    "equipoUtilizado": "Par de mancuernas",
    "variante": "Agarre neutro (palmas enfrentadas)",
    "svgPath": "/illustrations/ejercicios/curl-martillo-mancuernas.svg",
    "posicionInicial": "De pie con palmas mirando hacia los muslos.",
    "posicionFinal": "Sube las mancuernas manteniendo el agarre neutro vertical como un martillo.",
    "direccionMovimiento": "Flexión vertical manteniendo pulgares apuntando arriba",
    "indicacionesVisuales": "Controla el descenso evitando rotar las muñecas.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "extension-triceps-copa-mancuerna": {
    "slug": "extension-triceps-copa-mancuerna",
    "nombre": "Extensión de Tríceps sobre la Cabeza con Mancuerna (Copa)",
    "grupoMuscular": "BRAZOS",
    "equipamientoCatalogo": "MANCUERNAS_BANCOS",
    "equipoUtilizado": "Mancuerna y banco (o de pie)",
    "variante": "Bilateral sobre la cabeza",
    "svgPath": "/illustrations/ejercicios/extension-triceps-copa-mancuerna.svg",
    "posicionInicial": "Sentado, codos flexionados sosteniendo la mancuerna detrás de la nuca.",
    "posicionFinal": "Extiende ambos codos hacia el techo sin abrirlos hacia afuera.",
    "direccionMovimiento": "Extensión vertical ascendente sobre la cabeza",
    "indicacionesVisuales": "Mantén brazos próximos a las orejas y abdomen firme.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "extensiones-triceps-polea-cuerda": {
    "slug": "extensiones-triceps-polea-cuerda",
    "nombre": "Extensiones de Tríceps en Polea Alta con Cuerda (Pushdown)",
    "grupoMuscular": "BRAZOS",
    "equipamientoCatalogo": "GIMNASIO_COMPLETO",
    "equipoUtilizado": "Torre de polea alta con cuerda",
    "variante": "Empuje hacia abajo abriendo la cuerda al final",
    "svgPath": "/illustrations/ejercicios/extensiones-triceps-polea-cuerda.svg",
    "posicionInicial": "De pie frente a la polea, codos pegados al cuerpo a 90°.",
    "posicionFinal": "Extiende completamente los codos empujando hacia abajo y abriendo la cuerda.",
    "direccionMovimiento": "Extensión descendente de antebrazos con codos fijos",
    "indicacionesVisuales": "No muevas los hombros ni separes los codos de las costillas.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "extensiones-katana-triceps-polea": {
    "slug": "extensiones-katana-triceps-polea",
    "nombre": "Extensiones Katana para Tríceps en Polea (Overhead Cable Katana Extension)",
    "grupoMuscular": "BRAZOS",
    "equipamientoCatalogo": "GIMNASIO_COMPLETO",
    "equipoUtilizado": "Doble polea baja cruzada",
    "variante": "Extensión diagonal sobre la cabeza",
    "svgPath": "/illustrations/ejercicios/extensiones-katana-triceps-polea.svg",
    "posicionInicial": "De espaldas a las poleas bajas, codos altos con manos detrás de la nuca.",
    "posicionFinal": "Extiende ambos brazos en diagonal hacia arriba y afuera como desenfundando.",
    "direccionMovimiento": "Extensión diagonal ascendente alineada con el hombro",
    "indicacionesVisuales": "Mantén la inclinación estable del torso y abdomen contraído.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "extensiones-unilaterales-triceps-polea-invertido": {
    "slug": "extensiones-unilaterales-triceps-polea-invertido",
    "nombre": "Extensiones Unilaterales de Tríceps en Polea con Agarre Invertido",
    "grupoMuscular": "BRAZOS",
    "equipamientoCatalogo": "GIMNASIO_COMPLETO",
    "equipoUtilizado": "Polea alta con maneral D unilateral",
    "variante": "Unilateral agarre supino (palma hacia arriba)",
    "svgPath": "/illustrations/ejercicios/extensiones-unilaterales-triceps-polea-invertido.svg",
    "posicionInicial": "De pie frente a polea, un brazo a 90° sujetando el maneral con palma arriba.",
    "posicionFinal": "Extiende el brazo hacia el suelo manteniendo el codo pegado al costado.",
    "direccionMovimiento": "Extensión unilateral vertical descendente",
    "indicacionesVisuales": "Controla la vuelta lenta sin girar el tronco.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "fondos-en-paralelas-triceps": {
    "slug": "fondos-en-paralelas-triceps",
    "nombre": "Fondos en Paralelas para Tríceps (Dips)",
    "grupoMuscular": "BRAZOS",
    "equipamientoCatalogo": "PESO_CORPORAL",
    "equipoUtilizado": "Estación de barras paralelas",
    "variante": "Torso vertical enfocado en tríceps",
    "svgPath": "/illustrations/ejercicios/fondos-en-paralelas-triceps.svg",
    "posicionInicial": "Suspendido con brazos extendidos sobre las paralelas y torso erguido.",
    "posicionFinal": "Flexiona codos hacia atrás hasta 90° y empuja arriba sin balanceo.",
    "direccionMovimiento": "Descenso y empuje vertical entre barras paralelas",
    "indicacionesVisuales": "Mantén hombros descendidos lejos de las orejas.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": false
  },
  "fondos-entre-bancos": {
    "slug": "fondos-entre-bancos",
    "nombre": "Fondos entre Bancos (Bench Dips)",
    "grupoMuscular": "BRAZOS",
    "equipamientoCatalogo": "MANCUERNAS_BANCOS",
    "equipoUtilizado": "Dos bancos planos",
    "variante": "Manos en banco posterior y pies elevados al frente",
    "svgPath": "/illustrations/ejercicios/fondos-entre-bancos.svg",
    "posicionInicial": "Manos al borde del banco con brazos estirados y talones apoyados al frente.",
    "posicionFinal": "Desciende verticalmente flexionando codos a 90° y empuja arriba.",
    "direccionMovimiento": "Descenso y extensión vertical guiada por el banco",
    "indicacionesVisuales": "Mantén la espalda próxima al banco sin adelantar hombros.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "press-banca-agarre-cerrado": {
    "slug": "press-banca-agarre-cerrado",
    "nombre": "Press de Banca con Agarre Cerrado",
    "grupoMuscular": "BRAZOS",
    "equipamientoCatalogo": "GIMNASIO_COMPLETO",
    "equipoUtilizado": "Barra olímpica y banco plano",
    "variante": "Agarre a anchura de hombros con codos cercanos al torso",
    "svgPath": "/illustrations/ejercicios/press-banca-agarre-cerrado.svg",
    "posicionInicial": "Tumbado en banco plano, barra bajada al pecho con codos cerrados.",
    "posicionFinal": "Empuja la barra verticalmente extendiendo ambos codos.",
    "direccionMovimiento": "Empuje vertical enfatizando tríceps",
    "indicacionesVisuales": "Mantén los codos cerca de las costillas sin abrirlos.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": false
  },
  "press-frances-barra-ez": {
    "slug": "press-frances-barra-ez",
    "nombre": "Press Francés con Barra EZ en Banco Plano (Skull Crushers)",
    "grupoMuscular": "BRAZOS",
    "equipamientoCatalogo": "GIMNASIO_COMPLETO",
    "equipoUtilizado": "Barra EZ y banco plano",
    "variante": "Extensión acostada sobre la cabeza/frente",
    "svgPath": "/illustrations/ejercicios/press-frances-barra-ez.svg",
    "posicionInicial": "Tumbado con brazos verticales; flexiona codos bajando barra EZ hacia la frente.",
    "posicionFinal": "Extiende los codos manteniendo los húmeros fijos hacia arriba.",
    "direccionMovimiento": "Extensión de antebrazo hacia arriba en arco",
    "indicacionesVisuales": "Solo se mueven los codos; mantén los hombros inmóviles.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "bird-dog-core": {
    "slug": "bird-dog-core",
    "nombre": "Bird-Dog (Pájaro-Perro)",
    "grupoMuscular": "CORE",
    "equipamientoCatalogo": "PESO_CORPORAL",
    "equipoUtilizado": "Colchoneta (peso corporal)",
    "variante": "Estabilidad cruzada en cuadrupedia",
    "svgPath": "/illustrations/ejercicios/bird-dog-core.svg",
    "posicionInicial": "En cuatro apoyos con columna neutra.",
    "posicionFinal": "Extiende un brazo al frente y la pierna contraria hacia atrás.",
    "direccionMovimiento": "Extensión cruzada horizontal manteniendo cadera nivelada",
    "indicacionesVisuales": "No arquees la zona lumbar ni rotes la pelvis al elevar extremidades.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": false
  },
  "crunch-polea-alta-cuerda": {
    "slug": "crunch-polea-alta-cuerda",
    "nombre": "Crunch en Polea Alta con Cuerda (Cable Crunch)",
    "grupoMuscular": "CORE",
    "equipamientoCatalogo": "GIMNASIO_COMPLETO",
    "equipoUtilizado": "Polea alta con cuerda y colchoneta",
    "variante": "De rodillas con flexión torácica",
    "svgPath": "/illustrations/ejercicios/crunch-polea-alta-cuerda.svg",
    "posicionInicial": "De rodillas sosteniendo la cuerda a los lados de la cabeza con torso vertical.",
    "posicionFinal": "Enrolla el torso hacia abajo acercando los codos hacia los muslos.",
    "direccionMovimiento": "Flexión vertebral controlada hacia abajo",
    "indicacionesVisuales": "Mantén las caderas fijas atrás; el movimiento parte del abdomen.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "dead-bug-core": {
    "slug": "dead-bug-core",
    "nombre": "Dead Bug (Bicho Muerto)",
    "grupoMuscular": "CORE",
    "equipamientoCatalogo": "PESO_CORPORAL",
    "equipoUtilizado": "Colchoneta (peso corporal)",
    "variante": "Supino disociación brazo/pierna opuestos",
    "svgPath": "/illustrations/ejercicios/dead-bug-core.svg",
    "posicionInicial": "Boca arriba con espalda baja pegada al piso, brazos al techo y rodillas a 90°.",
    "posicionFinal": "Extiende brazo y pierna opuestos cerca del suelo sin despegar la lumbar.",
    "direccionMovimiento": "Extensión alterna y controlada sin perder apoyo lumbar",
    "indicacionesVisuales": "Mantén presión constante del abdomen contra la colchoneta.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": false
  },
  "elevacion-pelvis-suelo-reverse-crunch": {
    "slug": "elevacion-pelvis-suelo-reverse-crunch",
    "nombre": "Elevación de Pelvis en Suelo (Reverse Crunch / Elevación Inversa)",
    "grupoMuscular": "CORE",
    "equipamientoCatalogo": "PESO_CORPORAL",
    "equipoUtilizado": "Colchoneta (peso corporal)",
    "variante": "Retroversión pélvica sin impulso",
    "svgPath": "/illustrations/ejercicios/elevacion-pelvis-suelo-reverse-crunch.svg",
    "posicionInicial": "Boca arriba con rodillas flexionadas y pies despegados del suelo.",
    "posicionFinal": "Enrolla la pelvis despegando los glúteos hacia arriba acercando rodillas al pecho.",
    "direccionMovimiento": "Rotación pélvica controlada hacia el pecho",
    "indicacionesVisuales": "Baja lentamente sin balancear las piernas.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": false
  },
  "elevaciones-piernas-colgado-barra": {
    "slug": "elevaciones-piernas-colgado-barra",
    "nombre": "Elevaciones de Piernas Colgado en Barra (Hanging Leg Raise)",
    "grupoMuscular": "CORE",
    "equipamientoCatalogo": "PESO_CORPORAL",
    "equipoUtilizado": "Barra fija alta",
    "variante": "Suspensión completa con elevación pélvica",
    "svgPath": "/illustrations/ejercicios/elevaciones-piernas-colgado-barra.svg",
    "posicionInicial": "Colgado de la barra con brazos y piernas extendidos verticalmente.",
    "posicionFinal": "Eleva las piernas rectas al frente superando la horizontal con control.",
    "direccionMovimiento": "Flexión ascendente de piernas y pelvis en barra",
    "indicacionesVisuales": "Evita balancearte usando impulso; controla la bajada.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "giros-rusos-balon-disco": {
    "slug": "giros-rusos-balon-disco",
    "nombre": "Giros Rusos con Disco o Balón Medicinal (Russian Twists)",
    "grupoMuscular": "CORE",
    "equipamientoCatalogo": "MANCUERNAS_BANCOS",
    "equipoUtilizado": "Balón medicinal o disco sobre colchoneta",
    "variante": "Sentado en equilibrio rotando a ambos lados",
    "svgPath": "/illustrations/ejercicios/giros-rusos-balon-disco.svg",
    "posicionInicial": "Sentado con torso inclinado atrás, talones elevados sosteniendo el balón al centro.",
    "posicionFinal": "Gira hombros y torso llevando el peso alternadamente a cada lado.",
    "direccionMovimiento": "Rotación controlada del tronco a derecha e izquierda",
    "indicacionesVisuales": "Gira desde los hombros y la caja torácica, no solo los brazos.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": false
  },
  "hollow-body-hold-core": {
    "slug": "hollow-body-hold-core",
    "nombre": "Hollow Body Hold (Postura Hueca Gimnástica)",
    "grupoMuscular": "CORE",
    "equipamientoCatalogo": "PESO_CORPORAL",
    "equipoUtilizado": "Colchoneta (peso corporal)",
    "variante": "Postura hueca isométrica con zona lumbar pegada",
    "svgPath": "/illustrations/ejercicios/hollow-body-hold-core.svg",
    "posicionInicial": "Boca arriba agrupado presionando firmemente la espalda baja al piso.",
    "posicionFinal": "Extiende brazos y piernas a pocos centímetros del suelo sosteniendo la tensión.",
    "direccionMovimiento": "Extensión isométrica manteniendo abdomen sellado al suelo",
    "indicacionesVisuales": "Si se arquea la zona lumbar, eleva un poco más las piernas.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": false
  },
  "pallof-press-polea": {
    "slug": "pallof-press-polea",
    "nombre": "Pallof Press en Polea o Banda",
    "grupoMuscular": "CORE",
    "equipamientoCatalogo": "GIMNASIO_COMPLETO",
    "equipoUtilizado": "Polea a altura media con maneral D",
    "variante": "Empuje frontal resistiendo tracción lateral",
    "svgPath": "/illustrations/ejercicios/pallof-press-polea.svg",
    "posicionInicial": "De lado a la polea, manos al pecho sosteniendo tensión lateral.",
    "posicionFinal": "Extiende los brazos al frente en línea recta sin dejar que el torso gire.",
    "direccionMovimiento": "Empuje horizontal hacia el frente manteniendo hombros cuadrados",
    "indicacionesVisuales": "Rodillas semiflexionadas, glúteos activos y pelvis estable.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "plancha-abdominal-frontal-isometrica": {
    "slug": "plancha-abdominal-frontal-isometrica",
    "nombre": "Plancha Abdominal Frontal Isométrica (Plank)",
    "grupoMuscular": "CORE",
    "equipamientoCatalogo": "PESO_CORPORAL",
    "equipoUtilizado": "Colchoneta (peso corporal)",
    "variante": "Isométrica sobre antebrazos",
    "svgPath": "/illustrations/ejercicios/plancha-abdominal-frontal-isometrica.svg",
    "posicionInicial": "Apoyado en antebrazos bajo los hombros, preparando alineación.",
    "posicionFinal": "Sostén el cuerpo completamente alineado de cabeza a talones sin hundir cadera.",
    "direccionMovimiento": "Estabilización isométrica con tensión abdominal continua",
    "indicacionesVisuales": "Aprieta abdomen y glúteos manteniendo cuello largo.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": false
  },
  "plancha-con-toques-hombro": {
    "slug": "plancha-con-toques-hombro",
    "nombre": "Plancha con Toques de Hombro (Shoulder Taps)",
    "grupoMuscular": "CORE",
    "equipamientoCatalogo": "PESO_CORPORAL",
    "equipoUtilizado": "Colchoneta (peso corporal)",
    "variante": "Plancha alta con apoyo alterno",
    "svgPath": "/illustrations/ejercicios/plancha-con-toques-hombro.svg",
    "posicionInicial": "Plancha alta sobre ambas manos con pies al ancho de hombros.",
    "posicionFinal": "Lleva una mano al hombro opuesto sin que la cadera se balancee.",
    "direccionMovimiento": "Toque alterno de hombro resistiendo giro lateral",
    "indicacionesVisuales": "Mantén la pelvis paralela al piso al cambiar de mano.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": false
  },
  "plancha-lateral-core": {
    "slug": "plancha-lateral-core",
    "nombre": "Plancha Lateral (Side Plank)",
    "grupoMuscular": "CORE",
    "equipamientoCatalogo": "PESO_CORPORAL",
    "equipoUtilizado": "Colchoneta (peso corporal)",
    "variante": "Apoyo lateral sobre un antebrazo",
    "svgPath": "/illustrations/ejercicios/plancha-lateral-core.svg",
    "posicionInicial": "De costado apoyando un antebrazo y pies apilados.",
    "posicionFinal": "Eleva la cadera formando una línea diagonal firme de cabeza a pies.",
    "direccionMovimiento": "Elevación y sostén lateral de pelvis",
    "indicacionesVisuales": "No dejes caer la cadera hacia el suelo.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": false
  },
  "rueda-abdominal-ab-wheel": {
    "slug": "rueda-abdominal-ab-wheel",
    "nombre": "Rueda Abdominal (Ab Wheel Rollout)",
    "grupoMuscular": "CORE",
    "equipamientoCatalogo": "PESO_CORPORAL",
    "equipoUtilizado": "Rueda abdominal y colchoneta",
    "variante": "Extensión controlada desde rodillas",
    "svgPath": "/illustrations/ejercicios/rueda-abdominal-ab-wheel.svg",
    "posicionInicial": "De rodillas sujetando la rueda bajo los hombros.",
    "posicionFinal": "Rueda hacia adelante extendiendo torso y caderas sin hundir la espalda baja.",
    "direccionMovimiento": "Desplazamiento frontal ida y vuelta manteniendo abdomen firme",
    "indicacionesVisuales": "Regresa traccionando desde el abdomen, no doblando primero la cadera.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": false
  },
  "burpees-con-salto": {
    "slug": "burpees-con-salto",
    "nombre": "Burpees con Salto",
    "grupoMuscular": "CUERPO_COMPLETO",
    "equipamientoCatalogo": "PESO_CORPORAL",
    "equipoUtilizado": "Peso corporal",
    "variante": "Plancha + flexión + salto vertical explosivo",
    "svgPath": "/illustrations/ejercicios/burpees-con-salto.svg",
    "posicionInicial": "De pie listo para agacharse o desde flexión en plancha.",
    "posicionFinal": "Salto vertical explosivo con brazos arriba y aterrizaje suave flexionando rodillas.",
    "direccionMovimiento": "Flexión en plancha -> recogida rápida de pies -> salto vertical",
    "indicacionesVisuales": "Mantén abdomen firme en la plancha sin hundir la espalda baja.",
    "fases": 3,
    "validada": true,
    "requiereVarianteVisualEspecifica": false
  },
  "farmers-walk-paseo-granjero": {
    "slug": "farmers-walk-paseo-granjero",
    "nombre": "Farmer’s Walk (Paseo del Granjero)",
    "grupoMuscular": "CUERPO_COMPLETO",
    "equipamientoCatalogo": "MANCUERNAS_BANCOS",
    "equipoUtilizado": "Par de mancuernas pesadas o kettlebells",
    "variante": "Caminata erguida con carga lateral pesada",
    "svgPath": "/illustrations/ejercicios/farmers-walk-paseo-granjero.svg",
    "posicionInicial": "De pie erguido con hombros atrás sosteniendo una mancuerna pesada en cada mano.",
    "posicionFinal": "Camina con pasos cortos y controlados evitando inclinar o balancear el tronco.",
    "direccionMovimiento": "Desplazamiento frontal manteniendo postura alta y abdomen firme",
    "indicacionesVisuales": "Mantén la mirada al frente y evita que el peso golpee los muslos.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": false
  },
  "kettlebell-swing-pesa-rusa": {
    "slug": "kettlebell-swing-pesa-rusa",
    "nombre": "Kettlebell Swing / Balanceo con Pesa Rusa",
    "grupoMuscular": "CUERPO_COMPLETO",
    "equipamientoCatalogo": "MANCUERNAS_BANCOS",
    "equipoUtilizado": "Kettlebell / pesa rusa",
    "variante": "Balanceo ruso balístico por extensión de cadera",
    "svgPath": "/illustrations/ejercicios/kettlebell-swing-pesa-rusa.svg",
    "posicionInicial": "Bisagra de cadera con torso inclinado y kettlebell pasando entre las piernas atrás.",
    "posicionFinal": "Extiende explosivamente cadera y rodillas proyectando la pesa rusa hasta el nivel del pecho.",
    "direccionMovimiento": "Impulso de cadera hacia adelante proyectando brazos flotantes",
    "indicacionesVisuales": "La fuerza nace de glúteos y cadera, no de levantar con los hombros.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "manmaker-mancuernas": {
    "slug": "manmaker-mancuernas",
    "nombre": "Manmaker con Mancuernas (Flexión + Remo + Clean + Press)",
    "grupoMuscular": "CUERPO_COMPLETO",
    "equipamientoCatalogo": "MANCUERNAS_BANCOS",
    "equipoUtilizado": "Par de mancuernas hexagonales",
    "variante": "Complejo de flexión, remo alterno, cargada y press vertical",
    "svgPath": "/illustrations/ejercicios/manmaker-mancuernas.svg",
    "posicionInicial": "En plancha sobre mancuernas realizando flexión y remo unilateral con cada brazo.",
    "posicionFinal": "Salta a cuclillas, carga las mancuernas a hombros y ejecuta un press vertical completo.",
    "direccionMovimiento": "Plancha + remo -> cargada explosiva a hombros -> press sobre cabeza",
    "indicacionesVisuales": "Mantén espalda neutra al recoger los pies antes de subir el peso.",
    "fases": 3,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "peso-muerto-convencional-barra": {
    "slug": "peso-muerto-convencional-barra",
    "nombre": "Peso Muerto Convencional con Barra (Deadlift)",
    "grupoMuscular": "CUERPO_COMPLETO",
    "equipamientoCatalogo": "GIMNASIO_COMPLETO",
    "equipoUtilizado": "Barra olímpica con discos grandes desde el suelo",
    "variante": "Tracción completa desde el suelo",
    "svgPath": "/illustrations/ejercicios/peso-muerto-convencional-barra.svg",
    "posicionInicial": "Agachado sobre barra en mitad del pie, pecho alto, espalda recta y caderas firmes.",
    "posicionFinal": "Extiende rodillas y cadera al unísono levantando la barra pegada a las piernas hasta bloquear arriba.",
    "direccionMovimiento": "Tracción vertical pegada a tibias y muslos",
    "indicacionesVisuales": "Mantén brazos estirados como ganchos y activa dorsales antes de despegar el peso.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "thruster-mancuernas-barra": {
    "slug": "thruster-mancuernas-barra",
    "nombre": "Thruster con Mancuernas o Barra (Sentadilla con Empuje)",
    "grupoMuscular": "CUERPO_COMPLETO",
    "equipamientoCatalogo": "MANCUERNAS_BANCOS",
    "equipoUtilizado": "Par de mancuernas o barra en front rack",
    "variante": "Sentadilla frontal enlazada con empuje vertical",
    "svgPath": "/illustrations/ejercicios/thruster-mancuernas-barra.svg",
    "posicionInicial": "De pie con mancuernas apoyadas sobre los hombros.",
    "posicionFinal": "Desciende en sentadilla profunda y usa la subida para empujar verticalmente sobre la cabeza.",
    "direccionMovimiento": "Sentadilla -> extensión rápida de piernas -> empuje vertical",
    "indicacionesVisuales": "Coordina el impulso de cadera para lanzar el peso con fluidez sin pausa abajo.",
    "fases": 3,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "wall-balls-balon-medicinal": {
    "slug": "wall-balls-balon-medicinal",
    "nombre": "Wall Balls con Balón Medicinal (Lanzamiento a la Pared)",
    "grupoMuscular": "CUERPO_COMPLETO",
    "equipamientoCatalogo": "OTRO",
    "equipoUtilizado": "Balón medicinal y pared objetivo",
    "variante": "Sentadilla frontal con lanzamiento vertical a diana",
    "svgPath": "/illustrations/ejercicios/wall-balls-balon-medicinal.svg",
    "posicionInicial": "De pie frente a la pared sosteniendo el balón medicinal a la altura del pecho.",
    "posicionFinal": "Desciende en sentadilla y al extender cadera lanza el balón hacia la marca alta y recíbelo.",
    "direccionMovimiento": "Sentadilla -> impulso vertical -> lanzamiento a diana y recepción amortiguada",
    "indicacionesVisuales": "Mantén manos altas para recibir el balón amortiguando directamente hacia la siguiente sentadilla.",
    "fases": 3,
    "validada": true,
    "requiereVarianteVisualEspecifica": false
  },
  "dominadas-pronas-pull-ups": {
    "slug": "dominadas-pronas-pull-ups",
    "nombre": "Dominadas Pronas (Pull-Ups)",
    "grupoMuscular": "ESPALDA",
    "equipamientoCatalogo": "PESO_CORPORAL",
    "equipoUtilizado": "Barra fija de dominadas",
    "variante": "Agarre prono amplio (palmas al frente)",
    "svgPath": "/illustrations/ejercicios/dominadas-pronas-pull-ups.svg",
    "posicionInicial": "Colgado con brazos extendidos, agarre prono más ancho que hombros.",
    "posicionFinal": "Tracciona llevando el pecho hacia la barra hasta superar con la barbilla.",
    "direccionMovimiento": "Tracción vertical hacia arriba con codos hacia abajo y atrás",
    "indicacionesVisuales": "Inicia deprimiendo escápulas y evita balancear las piernas.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": false
  },
  "dominadas-supinas-chin-ups": {
    "slug": "dominadas-supinas-chin-ups",
    "nombre": "Dominadas Supinas (Chin-Ups)",
    "grupoMuscular": "ESPALDA",
    "equipamientoCatalogo": "PESO_CORPORAL",
    "equipoUtilizado": "Barra fija de dominadas",
    "variante": "Agarre supino (palmas hacia el rostro, anchura de hombros)",
    "svgPath": "/illustrations/ejercicios/dominadas-supinas-chin-ups.svg",
    "posicionInicial": "Colgado con palmas hacia ti al ancho de hombros y brazos extendidos.",
    "posicionFinal": "Eleva el cuerpo acercando el pecho superior a la barra.",
    "direccionMovimiento": "Tracción vertical con codos cerrados al frente",
    "indicacionesVisuales": "Controla la bajada completa sin dejar caer los hombros de golpe.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": false
  },
  "encogimientos-hombros-shrugs": {
    "slug": "encogimientos-hombros-shrugs",
    "nombre": "Encogimientos de Hombros con Mancuernas o Barra (Shrugs)",
    "grupoMuscular": "ESPALDA",
    "equipamientoCatalogo": "MANCUERNAS_BANCOS",
    "equipoUtilizado": "Par de mancuernas o barra recta",
    "variante": "Encogimiento vertical sin rotación",
    "svgPath": "/illustrations/ejercicios/encogimientos-hombros-shrugs.svg",
    "posicionInicial": "De pie erguido con brazos extendidos sosteniendo mancuernas a los costados.",
    "posicionFinal": "Eleva los hombros directamente hacia las orejas y sostén 1 segundo.",
    "direccionMovimiento": "Ascenso y descenso vertical puro de cintura escapular",
    "indicacionesVisuales": "Brazos rectos como ganchos; no gires ni redondees los hombros.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "jalon-pecho-agarre-neutro-estrecho": {
    "slug": "jalon-pecho-agarre-neutro-estrecho",
    "nombre": "Jalón al Pecho con Agarre Neutro Estrecho (Close-Grip Lat Pulldown)",
    "grupoMuscular": "ESPALDA",
    "equipamientoCatalogo": "GIMNASIO_COMPLETO",
    "equipoUtilizado": "Máquina de polea alta con agarre estrecho tipo V",
    "variante": "Tracción vertical en agarre neutro cerrado",
    "svgPath": "/illustrations/ejercicios/jalon-pecho-agarre-neutro-estrecho.svg",
    "posicionInicial": "Sentado con rodillas aseguradas, brazos extendidos sujetando el maneral V arriba.",
    "posicionFinal": "Lleva los codos pegados al torso trayendo el maneral V hacia el esternón.",
    "direccionMovimiento": "Descenso vertical del maneral V hacia la parte alta del pecho",
    "indicacionesVisuales": "Saca ligeramente el pecho sin balancear la espalda baja hacia atrás.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": false
  },
  "jalon-pecho-polea": {
    "slug": "jalon-pecho-polea",
    "nombre": "Jalón al Pecho en Polea (Lat Pulldown)",
    "grupoMuscular": "ESPALDA",
    "equipamientoCatalogo": "GIMNASIO_COMPLETO",
    "equipoUtilizado": "Máquina de polea alta con barra larga recta",
    "variante": "Agarre prono abierto",
    "svgPath": "/illustrations/ejercicios/jalon-pecho-polea.svg",
    "posicionInicial": "Sentado con muslos fijos, sujetando la barra ancha por encima de la cabeza.",
    "posicionFinal": "Tira de la barra hasta la zona clavicular abriendo codos hacia el costado.",
    "direccionMovimiento": "Descenso frontal de barra hasta clavículas",
    "indicacionesVisuales": "Desciende los hombros antes de doblar los codos para activar dorsales.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "pullover-polea-alta-brazos-rectos": {
    "slug": "pullover-polea-alta-brazos-rectos",
    "nombre": "Pullover con Polea Alta (Brazos Rectos)",
    "grupoMuscular": "ESPALDA",
    "equipamientoCatalogo": "GIMNASIO_COMPLETO",
    "equipoUtilizado": "Polea alta con barra recta",
    "variante": "Brazos casi extendidos con ligera inclinación de torso",
    "svgPath": "/illustrations/ejercicios/pullover-polea-alta-brazos-rectos.svg",
    "posicionInicial": "De pie frente a la polea alta, brazos elevados hacia el frente casi rectos.",
    "posicionFinal": "Baja la barra en arco manteniendo codos semiflexionados hasta tocar los muslos.",
    "direccionMovimiento": "Arco amplio descendente desde frente hacia los muslos",
    "indicacionesVisuales": "Mantén abdomen firme y mueve únicamente la articulación del hombro.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "remo-barra-inclinado": {
    "slug": "remo-barra-inclinado",
    "nombre": "Remo con Barra Inclinado (Bent-Over Row)",
    "grupoMuscular": "ESPALDA",
    "equipamientoCatalogo": "GIMNASIO_COMPLETO",
    "equipoUtilizado": "Barra olímpica o recta con discos",
    "variante": "Torso inclinado a 45°",
    "svgPath": "/illustrations/ejercicios/remo-barra-inclinado.svg",
    "posicionInicial": "De pie con torso inclinado a 45°, espalda recta y barra colgando frente a rodillas.",
    "posicionFinal": "Tira de la barra hacia el ombligo llevando codos atrás y juntando escápulas.",
    "direccionMovimiento": "Tracción diagonal de la barra hacia la zona abdominal",
    "indicacionesVisuales": "Evita redondear la espalda lumbar o impulsarte con las piernas.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "remo-mancuerna-una-mano": {
    "slug": "remo-mancuerna-una-mano",
    "nombre": "Remo con Mancuerna a una Mano (One-Arm DB Row)",
    "grupoMuscular": "ESPALDA",
    "equipamientoCatalogo": "MANCUERNAS_BANCOS",
    "equipoUtilizado": "Banco plano y una mancuerna",
    "variante": "Apoyo unilateral en banco",
    "svgPath": "/illustrations/ejercicios/remo-mancuerna-una-mano.svg",
    "posicionInicial": "Rodilla y mano apoyadas en el banco, brazo libre colgando verticalmente con mancuerna.",
    "posicionFinal": "Tracciona llevando el codo arriba junto al costado hasta que la mancuerna llegue a la cadera.",
    "direccionMovimiento": "Trayectoria en arco corto hacia la cadera",
    "indicacionesVisuales": "Mantén columna neutra sin rotar excesivamente los hombros.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "remo-barra-t-apoyo-pecho": {
    "slug": "remo-barra-t-apoyo-pecho",
    "nombre": "Remo en Barra T con Apoyo de Pecho",
    "grupoMuscular": "ESPALDA",
    "equipamientoCatalogo": "GIMNASIO_COMPLETO",
    "equipoUtilizado": "Máquina de Remo en Barra T con almohadilla pectoral",
    "variante": "Pecho apoyado en soporte inclinado",
    "svgPath": "/illustrations/ejercicios/remo-barra-t-apoyo-pecho.svg",
    "posicionInicial": "Pecho apoyado en la almohadilla inclinada, brazos extendidos hacia las agarraderas.",
    "posicionFinal": "Tracciona llevando los codos atrás por detrás del tronco juntando escápulas.",
    "direccionMovimiento": "Tracción lineal inclinada hacia el torso",
    "indicacionesVisuales": "Mantén el pecho pegado al apoyo en todo momento para aislar espalda.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "remo-maquina-palanca-unilateral": {
    "slug": "remo-maquina-palanca-unilateral",
    "nombre": "Remo en Máquina de Palanca / Placas Unilateral",
    "grupoMuscular": "ESPALDA",
    "equipamientoCatalogo": "GIMNASIO_COMPLETO",
    "equipoUtilizado": "Máquina de remo guiado de palanca unilateral",
    "variante": "Sentado con pecho apoyado, tracción brazo por brazo",
    "svgPath": "/illustrations/ejercicios/remo-maquina-palanca-unilateral.svg",
    "posicionInicial": "Sentado con pecho en el respaldo, brazo de trabajo extendido hacia la palanca.",
    "posicionFinal": "Lleva el codo atrás pegado al costado retrayendo la escápula.",
    "direccionMovimiento": "Tracción horizontal unilateral de palanca hacia la cadera",
    "indicacionesVisuales": "Controla el regreso de la palanca sin adelantar el hombro en exceso.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "remo-invertido-barra-trx": {
    "slug": "remo-invertido-barra-trx",
    "nombre": "Remo Invertido en Barra / TRX (Inverted Row)",
    "grupoMuscular": "ESPALDA",
    "equipamientoCatalogo": "PESO_CORPORAL",
    "equipoUtilizado": "Barra fija baja o correas de suspensión TRX",
    "variante": "Cuerpo recto inclinado sobre talones",
    "svgPath": "/illustrations/ejercicios/remo-invertido-barra-trx.svg",
    "posicionInicial": "Colgado boca arriba bajo la barra con brazos extendidos y cuerpo recto.",
    "posicionFinal": "Tracciona el pecho hacia la barra manteniendo abdomen y glúteos contraídos.",
    "direccionMovimiento": "Tracción del pecho hacia el agarre manteniendo alineación",
    "indicacionesVisuales": "No dejes caer la cadera ni adelantes la cabeza al llegar arriba.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "remo-sentado-polea-baja": {
    "slug": "remo-sentado-polea-baja",
    "nombre": "Remo Sentado en Polea Baja (Seated Cable Row)",
    "grupoMuscular": "ESPALDA",
    "equipamientoCatalogo": "GIMNASIO_COMPLETO",
    "equipoUtilizado": "Máquina de remo sentado en polea baja con maneral V",
    "variante": "Agarre neutro sentado",
    "svgPath": "/illustrations/ejercicios/remo-sentado-polea-baja.svg",
    "posicionInicial": "Sentado con espalda erguida, rodillas semiflexionadas y brazos extendidos al frente.",
    "posicionFinal": "Tira del agarre V hacia el abdomen llevando los codos atrás sin balancearte.",
    "direccionMovimiento": "Tracción horizontal hacia el abdomen bajo",
    "indicacionesVisuales": "Junta los omóplatos al final manteniendo los hombros bajos.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "elevaciones-frontales-disco-mancuerna": {
    "slug": "elevaciones-frontales-disco-mancuerna",
    "nombre": "Elevaciones Frontales con Disco o Mancuerna",
    "grupoMuscular": "HOMBROS",
    "equipamientoCatalogo": "MANCUERNAS_BANCOS",
    "equipoUtilizado": "Disco olímpico o mancuernas",
    "variante": "Elevación frontal de pie",
    "svgPath": "/illustrations/ejercicios/elevaciones-frontales-disco-mancuerna.svg",
    "posicionInicial": "De pie sosteniendo el disco o mancuernas frente a los muslos con brazos estirados.",
    "posicionFinal": "Eleva hacia adelante hasta la altura de los ojos controlando la bajada.",
    "direccionMovimiento": "Arco frontal ascendente hasta la línea visual",
    "indicacionesVisuales": "No te inclines hacia atrás ni subas el peso con impulso de cadera.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "elevaciones-laterales-mancuernas": {
    "slug": "elevaciones-laterales-mancuernas",
    "nombre": "Elevaciones Laterales con Mancuernas",
    "grupoMuscular": "HOMBROS",
    "equipamientoCatalogo": "MANCUERNAS_BANCOS",
    "equipoUtilizado": "Par de mancuernas",
    "variante": "Abducción bilateral en plano escapular",
    "svgPath": "/illustrations/ejercicios/elevaciones-laterales-mancuernas.svg",
    "posicionInicial": "De pie con ligera inclinación al frente y mancuernas a los costados.",
    "posicionFinal": "Eleva ambos brazos lateralmente en cruz hasta quedar paralelos al suelo.",
    "direccionMovimiento": "Apertura lateral ascendente formando una T controlada",
    "indicacionesVisuales": "Mantén codos ligeramente flexionados sin superar la altura de los hombros.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "elevaciones-laterales-banco-inclinado": {
    "slug": "elevaciones-laterales-banco-inclinado",
    "nombre": "Elevaciones Laterales en Banco Inclinado (Decúbito Lateral)",
    "grupoMuscular": "HOMBROS",
    "equipamientoCatalogo": "MANCUERNAS_BANCOS",
    "equipoUtilizado": "Banco inclinado 45° y una mancuerna",
    "variante": "Decúbito lateral unilateral para máxima tensión inicial",
    "svgPath": "/illustrations/ejercicios/elevaciones-laterales-banco-inclinado.svg",
    "posicionInicial": "Recostado de lado sobre banco inclinado con la mancuerna frente a la cadera.",
    "posicionFinal": "Eleva la mancuerna lateralmente hasta quedar paralela al suelo.",
    "direccionMovimiento": "Arco lateral ascendente en apoyo inclinado",
    "indicacionesVisuales": "Controla la bajada despacio evitando balanceos de espalda.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "elevaciones-laterales-polea-baja": {
    "slug": "elevaciones-laterales-polea-baja",
    "nombre": "Elevaciones Laterales en Polea Baja",
    "grupoMuscular": "HOMBROS",
    "equipamientoCatalogo": "GIMNASIO_COMPLETO",
    "equipoUtilizado": "Máquina de polea baja con estribo unilateral",
    "variante": "Tensión constante lateral",
    "svgPath": "/illustrations/ejercicios/elevaciones-laterales-polea-baja.svg",
    "posicionInicial": "De costado a la polea baja, mano cruzada frente a la cadera sujetando el cable.",
    "posicionFinal": "Eleva lateralmente el brazo exterior hasta la altura del hombro.",
    "direccionMovimiento": "Tracción diagonal ascendente hacia el lateral",
    "indicacionesVisuales": "Mantén el torso quieto durante todo el recorrido y controla el regreso.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "face-pull-polea-alta": {
    "slug": "face-pull-polea-alta",
    "nombre": "Face Pull en Polea Alta",
    "grupoMuscular": "HOMBROS",
    "equipamientoCatalogo": "GIMNASIO_COMPLETO",
    "equipoUtilizado": "Polea alta con accesorio de cuerda",
    "variante": "Tracción horizontal al rostro con rotación externa",
    "svgPath": "/illustrations/ejercicios/face-pull-polea-alta.svg",
    "posicionInicial": "De pie frente a la polea a la altura del rostro con brazos extendidos.",
    "posicionFinal": "Tracciona la cuerda hacia los ojos separando manos y llevando codos arriba y atrás.",
    "direccionMovimiento": "Tracción hacia la cara con rotación externa",
    "indicacionesVisuales": "Aprieta la espalda alta y deltoides posteriores evitando balancear el cuerpo.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "pajaros-mancuernas": {
    "slug": "pajaros-mancuernas",
    "nombre": "Pájaros con Mancuernas (Elevaciones Posteriores)",
    "grupoMuscular": "HOMBROS",
    "equipamientoCatalogo": "MANCUERNAS_BANCOS",
    "equipoUtilizado": "Par de mancuernas",
    "variante": "Torso flexionado hacia el frente",
    "svgPath": "/illustrations/ejercicios/pajaros-mancuernas.svg",
    "posicionInicial": "Torso inclinado casi horizontal con mancuernas colgando debajo del pecho.",
    "posicionFinal": "Abre los brazos lateralmente hacia afuera apretando deltoides posteriores.",
    "direccionMovimiento": "Abducción horizontal de brazos hacia los lados",
    "indicacionesVisuales": "Mantén columna neutra y no impulses el peso levantando el torso.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "pajaros-maquina-contractora-inversa": {
    "slug": "pajaros-maquina-contractora-inversa",
    "nombre": "Pájaros en Máquina Contractora Inversa (Reverse Pec Deck)",
    "grupoMuscular": "HOMBROS",
    "equipamientoCatalogo": "GIMNASIO_COMPLETO",
    "equipoUtilizado": "Máquina contractora en configuración inversa",
    "variante": "Sentado mirando hacia el respaldo",
    "svgPath": "/illustrations/ejercicios/pajaros-maquina-contractora-inversa.svg",
    "posicionInicial": "Sentado con pecho apoyado en el respaldo y brazos al frente sujetando manerales.",
    "posicionFinal": "Abre los brazos hacia atrás y afuera formando una cruz amplia.",
    "direccionMovimiento": "Apertura horizontal posterior con brazos casi rectos",
    "indicacionesVisuales": "Evita elevar los hombros hacia las orejas; enfoca el movimiento atrás.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "press-arnold-mancuernas": {
    "slug": "press-arnold-mancuernas",
    "nombre": "Press Arnold con Mancuernas",
    "grupoMuscular": "HOMBROS",
    "equipamientoCatalogo": "MANCUERNAS_BANCOS",
    "equipoUtilizado": "Banco vertical y par de mancuernas",
    "variante": "Empuje vertical con rotación completa de muñeca",
    "svgPath": "/illustrations/ejercicios/press-arnold-mancuernas.svg",
    "posicionInicial": "Sentado con mancuernas frente al pecho y palmas mirando hacia el rostro.",
    "posicionFinal": "Empuja sobre la cabeza mientras rotas las muñecas hasta que las palmas miren al frente.",
    "direccionMovimiento": "Empuje vertical con giro progresivo de 180°",
    "indicacionesVisuales": "Mantén espalda firme contra el respaldo sin arquear la lumbar.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "press-hombros-maquina-palancas": {
    "slug": "press-hombros-maquina-palancas",
    "nombre": "Press de Hombros en Máquina de Palancas (Shoulder Press Machine)",
    "grupoMuscular": "HOMBROS",
    "equipamientoCatalogo": "GIMNASIO_COMPLETO",
    "equipoUtilizado": "Máquina guiada de Shoulder Press",
    "variante": "Empuje guiado sentado con espalda apoyada",
    "svgPath": "/illustrations/ejercicios/press-hombros-maquina-palancas.svg",
    "posicionInicial": "Sentado con espalda apoyada y manos en las agarraderas a la altura de las orejas.",
    "posicionFinal": "Empuja verticalmente extendiendo brazos sin bloquear bruscamente los codos.",
    "direccionMovimiento": "Empuje vertical guiado sobre la cabeza",
    "indicacionesVisuales": "Mantén pies firmes y nuca alineada con el respaldo.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "press-hombros-polea-cuerda": {
    "slug": "press-hombros-polea-cuerda",
    "nombre": "Press de Hombros en Polea con Cuerda",
    "grupoMuscular": "HOMBROS",
    "equipamientoCatalogo": "GIMNASIO_COMPLETO",
    "equipoUtilizado": "Polea baja con accesorio de cuerda",
    "variante": "Empuje vertical de pie con tensión continua",
    "svgPath": "/illustrations/ejercicios/press-hombros-polea-cuerda.svg",
    "posicionInicial": "De pie de espaldas a la polea baja, manos sosteniendo la cuerda junto a los hombros.",
    "posicionFinal": "Empuja la cuerda directamente arriba sobre la cabeza activando abdomen y glúteos.",
    "direccionMovimiento": "Empuje vertical en línea sobre los hombros",
    "indicacionesVisuales": "Evita hiperextender la espalda baja durante el empuje.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "press-militar-barra-pie": {
    "slug": "press-militar-barra-pie",
    "nombre": "Press Militar con Barra de Pie (Overhead Press)",
    "grupoMuscular": "HOMBROS",
    "equipamientoCatalogo": "GIMNASIO_COMPLETO",
    "equipoUtilizado": "Barra recta / olímpica",
    "variante": "Empuje estricto de pie",
    "svgPath": "/illustrations/ejercicios/press-militar-barra-pie.svg",
    "posicionInicial": "De pie con abdomen y glúteos firmes, barra apoyada sobre las clavículas.",
    "posicionFinal": "Empuja verticalmente por encima de la cabeza manteniendo trayectoria recta.",
    "direccionMovimiento": "Trayectoria vertical de la barra sobre la coronilla",
    "indicacionesVisuales": "Despeja levemente el mentón al subir la barra y alinea brazos arriba.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "press-militar-sentado-mancuernas": {
    "slug": "press-militar-sentado-mancuernas",
    "nombre": "Press Militar Sentado con Mancuernas",
    "grupoMuscular": "HOMBROS",
    "equipamientoCatalogo": "MANCUERNAS_BANCOS",
    "equipoUtilizado": "Banco con respaldo vertical y par de mancuernas",
    "variante": "Empuje bilateral sentado",
    "svgPath": "/illustrations/ejercicios/press-militar-sentado-mancuernas.svg",
    "posicionInicial": "Sentado con espalda firme y mancuernas a la altura de las orejas.",
    "posicionFinal": "Empuja ambas mancuernas hacia arriba sin juntarlas con golpe arriba.",
    "direccionMovimiento": "Empuje vertical ligeramente convergente",
    "indicacionesVisuales": "Mantén codos ligeramente por delante del plano del cuerpo.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "remo-menton-barra-polea": {
    "slug": "remo-menton-barra-polea",
    "nombre": "Remo al Mentón con Barra Z o Polea (Upright Row)",
    "grupoMuscular": "HOMBROS",
    "equipamientoCatalogo": "GIMNASIO_COMPLETO",
    "equipoUtilizado": "Barra Z o polea baja con barra recta",
    "variante": "Tracción vertical pegada al cuerpo",
    "svgPath": "/illustrations/ejercicios/remo-menton-barra-polea.svg",
    "posicionInicial": "De pie sujetando la barra a anchura de hombros frente a los muslos.",
    "posicionFinal": "Eleva los codos hacia los lados y arriba llevando la barra a la parte alta del pecho.",
    "direccionMovimiento": "Tracción vertical guiada por los codos",
    "indicacionesVisuales": "Mantén la barra cerca del torso y detén la subida a la altura pectoral si sientes molestia.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "aperturas-mancuernas-banco-plano": {
    "slug": "aperturas-mancuernas-banco-plano",
    "nombre": "Aperturas con Mancuernas en Banco Plano",
    "grupoMuscular": "PECHO",
    "equipamientoCatalogo": "MANCUERNAS_BANCOS",
    "equipoUtilizado": "Banco plano y par de mancuernas",
    "variante": "Apertura amplia con codos semiflexionados",
    "svgPath": "/illustrations/ejercicios/aperturas-mancuernas-banco-plano.svg",
    "posicionInicial": "Tumbado en banco plano con brazos casi verticales arriba y palmas enfrentadas.",
    "posicionFinal": "Abre los brazos en arco amplio lateral hasta sentir estiramiento en el pecho.",
    "direccionMovimiento": "Apertura y cierre en arco amplio sobre el pecho",
    "indicacionesVisuales": "Mantén una ligera flexión fija en los codos como abrazando un árbol.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "aperturas-inclinadas-mancuernas-30": {
    "slug": "aperturas-inclinadas-mancuernas-30",
    "nombre": "Aperturas Inclinadas con Mancuernas en Banco a 30°",
    "grupoMuscular": "PECHO",
    "equipamientoCatalogo": "MANCUERNAS_BANCOS",
    "equipoUtilizado": "Banco inclinado a 30° y par de mancuernas",
    "variante": "Apertura enfocada en pectoral clavicular",
    "svgPath": "/illustrations/ejercicios/aperturas-inclinadas-mancuernas-30.svg",
    "posicionInicial": "Recostado en banco a 30°, brazos elevados sobre la parte alta del pecho.",
    "posicionFinal": "Abre los brazos en arco amplio lateral sin bajar por debajo de la línea de hombros.",
    "direccionMovimiento": "Apertura semicircular sobre el pectoral superior",
    "indicacionesVisuales": "Controla el descenso sin golpear ni extender los codos por completo.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "contractora-pecho-pec-deck": {
    "slug": "contractora-pecho-pec-deck",
    "nombre": "Contractora de Pecho en Máquina (Pec Deck / Butterfly)",
    "grupoMuscular": "PECHO",
    "equipamientoCatalogo": "GIMNASIO_COMPLETO",
    "equipoUtilizado": "Máquina contractora de pecho (Pec Deck)",
    "variante": "Aducción horizontal sentado",
    "svgPath": "/illustrations/ejercicios/contractora-pecho-pec-deck.svg",
    "posicionInicial": "Sentado con espalda apoyada y brazos abiertos sosteniendo las almohadillas laterales.",
    "posicionFinal": "Cierra ambos brazos al centro frente al pecho manteniendo hombros bajos.",
    "direccionMovimiento": "Cierre horizontal convergente hacia el centro",
    "indicacionesVisuales": "Mantén la espalda pegada al respaldo sin adelantar la cabeza.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "cruces-poleas-altas": {
    "slug": "cruces-poleas-altas",
    "nombre": "Cruces de Poleas Altas (Cable Crossover)",
    "grupoMuscular": "PECHO",
    "equipamientoCatalogo": "GIMNASIO_COMPLETO",
    "equipoUtilizado": "Estación doble de poleas altas",
    "variante": "Cruce descendente convergente",
    "svgPath": "/illustrations/ejercicios/cruces-poleas-altas.svg",
    "posicionInicial": "De pie en el centro con ligera inclinación, brazos abiertos sujetando ambas poleas altas.",
    "posicionFinal": "Lleva los manerales hacia abajo y al centro cruzando ligeramente frente a la cadera.",
    "direccionMovimiento": "Arco descendente y convergente hacia el abdomen bajo",
    "indicacionesVisuales": "Evita que los hombros se adelanten al abrir; controla todo el recorrido.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "cruces-polea-baja-pectoral-superior": {
    "slug": "cruces-polea-baja-pectoral-superior",
    "nombre": "Cruces en Polea Baja para Pectoral Superior",
    "grupoMuscular": "PECHO",
    "equipamientoCatalogo": "GIMNASIO_COMPLETO",
    "equipoUtilizado": "Estación doble de poleas bajas",
    "variante": "Cruce ascendente hacia el mentón",
    "svgPath": "/illustrations/ejercicios/cruces-polea-baja-pectoral-superior.svg",
    "posicionInicial": "De pie en el centro, brazos abajo y ligeramente atrás sujetando las poleas bajas.",
    "posicionFinal": "Eleva en arco ascendente juntando las manos frente a la parte superior del pecho.",
    "direccionMovimiento": "Trayectoria diagonal ascendente hacia el mentón",
    "indicacionesVisuales": "Mantén codos suavemente flexionados sin encoger los trapecios.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "flexiones-pecho-push-ups": {
    "slug": "flexiones-pecho-push-ups",
    "nombre": "Flexiones de Pecho (Push-Ups)",
    "grupoMuscular": "PECHO",
    "equipamientoCatalogo": "PESO_CORPORAL",
    "equipoUtilizado": "Peso corporal sobre colchoneta o suelo",
    "variante": "Plancha alineada con codos a 45°",
    "svgPath": "/illustrations/ejercicios/flexiones-pecho-push-ups.svg",
    "posicionInicial": "Plancha alta sobre manos y puntas de pies con cuerpo completamente alineado.",
    "posicionFinal": "Desciende el pecho hasta cerca del suelo flexionando codos a 45° y empuja arriba.",
    "direccionMovimiento": "Descenso y empuje vertical del cuerpo como bloque rígido",
    "indicacionesVisuales": "Evita que la cadera se hunda manteniendo abdomen y glúteos firmes.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": false
  },
  "press-banca-plano-barra": {
    "slug": "press-banca-plano-barra",
    "nombre": "Press de Banca Plano con Barra",
    "grupoMuscular": "PECHO",
    "equipamientoCatalogo": "GIMNASIO_COMPLETO",
    "equipoUtilizado": "Banco plano con soporte y barra olímpica",
    "variante": "Empuje horizontal bilateral",
    "svgPath": "/illustrations/ejercicios/press-banca-plano-barra.svg",
    "posicionInicial": "Tumbado en banco plano sosteniendo la barra a la altura de la línea media del pecho.",
    "posicionFinal": "Empuja verticalmente extendiendo los codos hasta alinear la barra sobre los hombros.",
    "direccionMovimiento": "Empuje vertical desde el esternón hasta extensión controlada",
    "indicacionesVisuales": "Pies firmes en el suelo, escápulas retraídas y muñecas neutras.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "press-pecho-maquina-convergente": {
    "slug": "press-pecho-maquina-convergente",
    "nombre": "Press de Pecho en Máquina Convergente (Chest Press Machine)",
    "grupoMuscular": "PECHO",
    "equipamientoCatalogo": "GIMNASIO_COMPLETO",
    "equipoUtilizado": "Máquina guiada de Chest Press convergente",
    "variante": "Empuje frontal guiado sentado",
    "svgPath": "/illustrations/ejercicios/press-pecho-maquina-convergente.svg",
    "posicionInicial": "Sentado con espalda pegada al respaldo y manos en agarraderas junto al pecho.",
    "posicionFinal": "Empuja las empuñaduras hacia adelante extendiendo los brazos sin bloquear bruscamente.",
    "direccionMovimiento": "Empuje horizontal convergente hacia adelante",
    "indicacionesVisuales": "Ajusta el asiento para que los agarres queden a la altura media del pecho.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "press-declinado-barra": {
    "slug": "press-declinado-barra",
    "nombre": "Press Declinado con Barra",
    "grupoMuscular": "PECHO",
    "equipamientoCatalogo": "GIMNASIO_COMPLETO",
    "equipoUtilizado": "Banco declinado con soporte para piernas y barra",
    "variante": "Empuje desde pecho inferior",
    "svgPath": "/illustrations/ejercicios/press-declinado-barra.svg",
    "posicionInicial": "Recostado con cabeza más baja que rodillas, pies anclados y barra sobre el pecho bajo.",
    "posicionFinal": "Empuja verticalmente hacia arriba alineando muñecas y codos sobre los hombros.",
    "direccionMovimiento": "Empuje vertical desde la zona esternal inferior",
    "indicacionesVisuales": "Mantén control completo al bajar la barra sin rebotar.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "press-inclinado-barra": {
    "slug": "press-inclinado-barra",
    "nombre": "Press Inclinado con Barra",
    "grupoMuscular": "PECHO",
    "equipamientoCatalogo": "GIMNASIO_COMPLETO",
    "equipoUtilizado": "Banco inclinado 30-45° y barra olímpica",
    "variante": "Empuje inclinado para pectoral superior",
    "svgPath": "/illustrations/ejercicios/press-inclinado-barra.svg",
    "posicionInicial": "Recostado en banco inclinado sosteniendo la barra cerca de las clavículas.",
    "posicionFinal": "Empuja verticalmente hacia arriba sin despegar hombros ni glúteos del banco.",
    "direccionMovimiento": "Empuje vertical desde pectoral superior",
    "indicacionesVisuales": "Mantén codos a 45° respecto al torso para proteger los hombros.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "press-inclinado-mancuernas": {
    "slug": "press-inclinado-mancuernas",
    "nombre": "Press Inclinado con Mancuernas",
    "grupoMuscular": "PECHO",
    "equipamientoCatalogo": "MANCUERNAS_BANCOS",
    "equipoUtilizado": "Banco inclinado 30-45° y par de mancuernas",
    "variante": "Empuje convergente con mancuernas",
    "svgPath": "/illustrations/ejercicios/press-inclinado-mancuernas.svg",
    "posicionInicial": "Recostado en banco inclinado con mancuernas junto a la parte externa del pecho alto.",
    "posicionFinal": "Empuja hacia arriba acercando suavemente las mancuernas sin chocarlas.",
    "direccionMovimiento": "Empuje vertical convergente sobre pectoral superior",
    "indicacionesVisuales": "Controla la bajada 2-3 segundos manteniendo antebrazos perpendiculares al suelo.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "press-plano-mancuernas": {
    "slug": "press-plano-mancuernas",
    "nombre": "Press Plano con Mancuernas",
    "grupoMuscular": "PECHO",
    "equipamientoCatalogo": "MANCUERNAS_BANCOS",
    "equipoUtilizado": "Banco plano y par de mancuernas",
    "variante": "Mayor rango de movimiento con mancuernas",
    "svgPath": "/illustrations/ejercicios/press-plano-mancuernas.svg",
    "posicionInicial": "Tumbado en banco plano con mancuernas a los costados del pecho.",
    "posicionFinal": "Empuja verticalmente extendiendo brazos en arco suave hasta juntarlas arriba.",
    "direccionMovimiento": "Empuje vertical convergente desde el pecho",
    "indicacionesVisuales": "Desciende controlando hasta que las manos queden al nivel del pecho.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "abduccion-cadera-maquina": {
    "slug": "abduccion-cadera-maquina",
    "nombre": "Abducción de Cadera en Máquina (Seated Hip Abduction)",
    "grupoMuscular": "PIERNAS",
    "equipamientoCatalogo": "GIMNASIO_COMPLETO",
    "equipoUtilizado": "Máquina de abducción de cadera sentado",
    "variante": "Almohadillas externas en muslos",
    "svgPath": "/illustrations/ejercicios/abduccion-cadera-maquina.svg",
    "posicionInicial": "Sentado con rodillas juntas y almohadillas apoyadas en la cara externa de los muslos.",
    "posicionFinal": "Abre ambas piernas al máximo hacia afuera empujando desde glúteo medio.",
    "direccionMovimiento": "Apertura bilateral de piernas hacia los costados",
    "indicacionesVisuales": "Mantén espalda apoyada y realiza una pausa de 1 segundo con piernas abiertas.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "aduccion-cadera-maquina": {
    "slug": "aduccion-cadera-maquina",
    "nombre": "Aducción de Cadera en Máquina (Seated Hip Adduction)",
    "grupoMuscular": "PIERNAS",
    "equipamientoCatalogo": "GIMNASIO_COMPLETO",
    "equipoUtilizado": "Máquina de aducción de cadera sentado",
    "variante": "Almohadillas internas en muslos",
    "svgPath": "/illustrations/ejercicios/aduccion-cadera-maquina.svg",
    "posicionInicial": "Sentado con piernas abiertas y almohadillas en la cara interna de los muslos.",
    "posicionFinal": "Cierra ambas piernas hacia el centro apretando los aductores.",
    "direccionMovimiento": "Cierre controlado de piernas hacia la línea media",
    "indicacionesVisuales": "Controla la apertura al regresar sin golpear los topes.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "curl-femoral-sentado-maquina": {
    "slug": "curl-femoral-sentado-maquina",
    "nombre": "Curl Femoral Sentado en Máquina (Seated Leg Curl)",
    "grupoMuscular": "PIERNAS",
    "equipamientoCatalogo": "GIMNASIO_COMPLETO",
    "equipoUtilizado": "Máquina de curl femoral sentado",
    "variante": "Sujeción superior sobre muslos",
    "svgPath": "/illustrations/ejercicios/curl-femoral-sentado-maquina.svg",
    "posicionInicial": "Sentado con espalda apoyada, piernas extendidas al frente sobre el rodillo.",
    "posicionFinal": "Flexiona las rodillas llevando el rodillo hacia abajo y debajo del asiento.",
    "direccionMovimiento": "Flexión de rodilla en arco descendente hacia atrás",
    "indicacionesVisuales": "Mantén muslos firmes bajo la almohadilla sin levantar la cadera.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "curl-femoral-tumbado-maquina": {
    "slug": "curl-femoral-tumbado-maquina",
    "nombre": "Curl Femoral Tumbado en Máquina (Lying Leg Curl)",
    "grupoMuscular": "PIERNAS",
    "equipamientoCatalogo": "GIMNASIO_COMPLETO",
    "equipoUtilizado": "Máquina de curl femoral tumbado",
    "variante": "Boca abajo en banco inclinado",
    "svgPath": "/illustrations/ejercicios/curl-femoral-tumbado-maquina.svg",
    "posicionInicial": "Tumbado boca abajo con rodillas al borde del banco y tobillos bajo el rodillo.",
    "posicionFinal": "Flexiona las rodillas acercando los talones hacia los glúteos sin despegar la cadera.",
    "direccionMovimiento": "Arco ascendente de tobillos hacia glúteos",
    "indicacionesVisuales": "Mantén la pelvis pegada al banco y controla la bajada.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "curl-nordico-isquiosurales": {
    "slug": "curl-nordico-isquiosurales",
    "nombre": "Curl Nórdico de Isquiosurales (Nordic Hamstring Curl)",
    "grupoMuscular": "PIERNAS",
    "equipamientoCatalogo": "PESO_CORPORAL",
    "equipoUtilizado": "Anclaje de tobillos o compañero",
    "variante": "Descenso excéntrico controlado de rodillas",
    "svgPath": "/illustrations/ejercicios/curl-nordico-isquiosurales.svg",
    "posicionInicial": "De rodillas con tobillos fijos, tronco completamente erguido y alineado.",
    "posicionFinal": "Desciende lentamente hacia el suelo extendiendo rodillas frenando con isquiosurales.",
    "direccionMovimiento": "Descenso frontal controlado manteniendo cadera neutra",
    "indicacionesVisuales": "Evita flexionar la cadera; apoya manos suavemente al final si lo necesitas.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": false
  },
  "elevacion-talones-pie-maquina": {
    "slug": "elevacion-talones-pie-maquina",
    "nombre": "Elevación de Talones de Pie en Máquina (Calf Raises)",
    "grupoMuscular": "PIERNAS",
    "equipamientoCatalogo": "GIMNASIO_COMPLETO",
    "equipoUtilizado": "Máquina de gemelos de pie con hombreras",
    "variante": "Extensión de tobillo con piernas rectas",
    "svgPath": "/illustrations/ejercicios/elevacion-talones-pie-maquina.svg",
    "posicionInicial": "De pie sobre el escalón con punteras apoyadas y talones descendidos en estiramiento.",
    "posicionFinal": "Sube hasta el punto máximo sobre las puntas de los pies y pausa 1 segundo.",
    "direccionMovimiento": "Flexión plantar vertical amplia",
    "indicacionesVisuales": "Rodillas rectas sin rebotar abajo; recorrido completo en cada repetición.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "elevacion-talones-sentado-maquina": {
    "slug": "elevacion-talones-sentado-maquina",
    "nombre": "Elevación de Talones Sentado en Máquina (Soleus Calf Raise)",
    "grupoMuscular": "PIERNAS",
    "equipamientoCatalogo": "GIMNASIO_COMPLETO",
    "equipoUtilizado": "Máquina de elevación de talones sentado",
    "variante": "Rodillas a 90° con carga sobre muslos",
    "svgPath": "/illustrations/ejercicios/elevacion-talones-sentado-maquina.svg",
    "posicionInicial": "Sentado con almohadillas sobre muslos y talones abajo por debajo del escalón.",
    "posicionFinal": "Eleva las rodillas empujando con el metatarso hasta la máxima contracción.",
    "direccionMovimiento": "Ascenso y descenso vertical desde los tobillos",
    "indicacionesVisuales": "Controla la bajada 2 segundos sintiendo estiramiento completo de pantorrilla.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "extension-cadera-hiperextensiones-45-gluteos": {
    "slug": "extension-cadera-hiperextensiones-45-gluteos",
    "nombre": "Extensión de Cadera en Banco de Hiperextensiones a 45° con Enfoque en Glúteos (Glute-Focused 45° Back Extension)",
    "grupoMuscular": "PIERNAS",
    "equipamientoCatalogo": "GIMNASIO_COMPLETO",
    "equipoUtilizado": "Banco romano / hiperextensiones a 45°",
    "variante": "Espalda alta redondeada y empuje desde glúteos",
    "svgPath": "/illustrations/ejercicios/extension-cadera-hiperextensiones-45-gluteos.svg",
    "posicionInicial": "Sobre el banco a 45°, torso descendido hacia el suelo dejando caer los brazos.",
    "posicionFinal": "Sube extendiendo la cadera y apretando glúteos hasta alinear piernas y tronco.",
    "direccionMovimiento": "Bisagra de cadera controlada sin hiperextender la zona lumbar",
    "indicacionesVisuales": "Gira puntas ligeramente a 45° y mantén mentón recogido hacia el pecho.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "extensiones-cuadriceps-maquina": {
    "slug": "extensiones-cuadriceps-maquina",
    "nombre": "Extensiones de Cuádriceps en Máquina (Leg Extension)",
    "grupoMuscular": "PIERNAS",
    "equipamientoCatalogo": "GIMNASIO_COMPLETO",
    "equipoUtilizado": "Máquina de extensión de cuádriceps",
    "variante": "Sentado bilateral en máquina",
    "svgPath": "/illustrations/ejercicios/extensiones-cuadriceps-maquina.svg",
    "posicionInicial": "Sentado con rodillas en el eje del banco y tobillos detrás del rodillo inferior.",
    "posicionFinal": "Extiende ambas piernas hasta quedar paralelas al suelo y sostén 1 segundo arriba.",
    "direccionMovimiento": "Extensión de rodillas en arco ascendente",
    "indicacionesVisuales": "Ajusta el respaldo para no despegar la cadera del asiento al subir.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "frog-pumps-suelo-mancuerna": {
    "slug": "frog-pumps-suelo-mancuerna",
    "nombre": "Frog Pumps en Suelo con Mancuerna",
    "grupoMuscular": "PIERNAS",
    "equipamientoCatalogo": "MANCUERNAS_BANCOS",
    "equipoUtilizado": "Colchoneta y una mancuerna sobre la pelvis",
    "variante": "Plantas juntas y rodillas abiertas tipo mariposa",
    "svgPath": "/illustrations/ejercicios/frog-pumps-suelo-mancuerna.svg",
    "posicionInicial": "Boca arriba en el suelo con plantas de pies juntas, rodillas abiertas y cadera abajo.",
    "posicionFinal": "Eleva la pelvis empujando con los bordes externos de los pies apretando glúteos.",
    "direccionMovimiento": "Empuje pélvico vertical manteniendo mentón al pecho",
    "indicacionesVisuales": "Evita arquear la espalda baja al subir; concentra la tensión en glúteos.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "hip-thrust-barra-banco": {
    "slug": "hip-thrust-barra-banco",
    "nombre": "Hip Thrust con Barra en Banco",
    "grupoMuscular": "PIERNAS",
    "equipamientoCatalogo": "GIMNASIO_COMPLETO",
    "equipoUtilizado": "Banco horizontal y barra con almohadilla",
    "variante": "Empuje de cadera bilateral con espalda apoyada",
    "svgPath": "/illustrations/ejercicios/hip-thrust-barra-banco.svg",
    "posicionInicial": "Escápulas apoyadas al borde del banco, barra sobre pliegue de cadera y pelvis baja.",
    "posicionFinal": "Empuja con talones hasta alinear hombros, pelvis y rodillas en 90° arriba.",
    "direccionMovimiento": "Extensión completa de cadera hacia arriba",
    "indicacionesVisuales": "Mantén mirada al frente y tibias verticales en la parte alta.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "hip-thrust-unilateral": {
    "slug": "hip-thrust-unilateral",
    "nombre": "Hip Thrust Unilateral con Mancuerna o Peso Corporal",
    "grupoMuscular": "PIERNAS",
    "equipamientoCatalogo": "MANCUERNAS_BANCOS",
    "equipoUtilizado": "Banco y mancuerna opcional",
    "variante": "Empuje con una sola pierna de apoyo",
    "svgPath": "/illustrations/ejercicios/hip-thrust-unilateral.svg",
    "posicionInicial": "Espalda apoyada en banco, una pierna flexionada al suelo y la otra elevada al frente.",
    "posicionFinal": "Empuja con el talón de apoyo alineando cadera y tronco con estabilidad pélvica.",
    "direccionMovimiento": "Ascenso pélvico unilateral sin rotar la cadera",
    "indicacionesVisuales": "Evita que caiga el lado de la pierna libre manteniendo core activo.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "paseos-banda-elastica-monster-walk": {
    "slug": "paseos-banda-elastica-monster-walk",
    "nombre": "Paseos con Banda Elástica en Tobillos (Monster Walk)",
    "grupoMuscular": "PIERNAS",
    "equipamientoCatalogo": "BANDAS_RESISTENCIA",
    "equipoUtilizado": "Mini-banda elástica de resistencia",
    "variante": "Desplazamiento lateral en semi-sentadilla",
    "svgPath": "/illustrations/ejercicios/paseos-banda-elastica-monster-walk.svg",
    "posicionInicial": "En media sentadilla con banda tensa en tobillos o rodillas, pies al ancho de hombros.",
    "posicionFinal": "Da un paso lateral amplio manteniendo tensión constante sin juntar los pies.",
    "direccionMovimiento": "Desplazamiento lateral con rodillas alineadas hacia afuera",
    "indicacionesVisuales": "Evita que las rodillas colapsen hacia adentro durante los pasos.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "patada-gluteo-polea-baja": {
    "slug": "patada-gluteo-polea-baja",
    "nombre": "Patada de Glúteo en Polea Baja (Cable Kickback)",
    "grupoMuscular": "PIERNAS",
    "equipamientoCatalogo": "GIMNASIO_COMPLETO",
    "equipoUtilizado": "Polea baja con tobillera",
    "variante": "Extensión de cadera hacia atrás",
    "svgPath": "/illustrations/ejercicios/patada-gluteo-polea-baja.svg",
    "posicionInicial": "De pie sujeto a la torre con tobillera colocada, pierna de trabajo ligeramente adelantada.",
    "posicionFinal": "Extiende la pierna hacia atrás contrayendo el glúteo sin arquear la espalda baja.",
    "direccionMovimiento": "Extensión posterior de cadera manteniendo tronco estable",
    "indicacionesVisuales": "Controla el regreso de la pierna evitando golpear las placas.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "peso-muerto-rumano-barra": {
    "slug": "peso-muerto-rumano-barra",
    "nombre": "Peso Muerto Rumano con Barra (RDL)",
    "grupoMuscular": "PIERNAS",
    "equipamientoCatalogo": "GIMNASIO_COMPLETO",
    "equipoUtilizado": "Barra olímpica con discos",
    "variante": "Bisagra de cadera con rodillas semiflexionadas fijas",
    "svgPath": "/illustrations/ejercicios/peso-muerto-rumano-barra.svg",
    "posicionInicial": "De pie sosteniendo la barra al frente de los muslos con espalda recta y pecho alto.",
    "posicionFinal": "Desliza la barra pegada a las piernas empujando la cadera atrás hasta media tibia.",
    "direccionMovimiento": "Bisagra pélvica atrás y empuje de cadera al frente al subir",
    "indicacionesVisuales": "Mantén la barra rozando las piernas y columna neutra todo el tiempo.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "prensa-piernas-45-leg-press": {
    "slug": "prensa-piernas-45-leg-press",
    "nombre": "Prensa de Piernas Inclinada a 45° (Leg Press)",
    "grupoMuscular": "PIERNAS",
    "equipamientoCatalogo": "GIMNASIO_COMPLETO",
    "equipoUtilizado": "Prensa de piernas inclinada a 45°",
    "variante": "Empuje bilateral en plataforma",
    "svgPath": "/illustrations/ejercicios/prensa-piernas-45-leg-press.svg",
    "posicionInicial": "Sentado en la prensa con pies al ancho de hombros en plataforma y piernas casi extendidas.",
    "posicionFinal": "Flexiona las rodillas controladamente hasta 90° llevando el carro hacia el pecho.",
    "direccionMovimiento": "Descenso y empuje diagonal a 45° sin despegar glúteos",
    "indicacionesVisuales": "No bloquees completamente las rodillas arriba ni levantes el sacro del asiento.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": false
  },
  "puente-gluteos-suelo-mancuerna-disco": {
    "slug": "puente-gluteos-suelo-mancuerna-disco",
    "nombre": "Puente de Glúteos en Suelo con Mancuerna o Disco (Glute Bridge)",
    "grupoMuscular": "PIERNAS",
    "equipamientoCatalogo": "MANCUERNAS_BANCOS",
    "equipoUtilizado": "Colchoneta y mancuerna o disco",
    "variante": "Puente con pies firmes en el suelo",
    "svgPath": "/illustrations/ejercicios/puente-gluteos-suelo-mancuerna-disco.svg",
    "posicionInicial": "Boca arriba con rodillas flexionadas, pies apoyados al suelo y mancuerna sobre pelvis.",
    "posicionFinal": "Eleva la pelvis formando una línea recta de rodillas a hombros apretando glúteos.",
    "direccionMovimiento": "Ascenso pélvico vertical empujando desde talones",
    "indicacionesVisuales": "Mantén costillas abajo para no hiperextender la zona lumbar.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "sentadilla-bulgara-mancuernas": {
    "slug": "sentadilla-bulgara-mancuernas",
    "nombre": "Sentadilla Búlgara con Mancuernas (Bulgarian Split Squat)",
    "grupoMuscular": "PIERNAS",
    "equipamientoCatalogo": "MANCUERNAS_BANCOS",
    "equipoUtilizado": "Banco y par de mancuernas",
    "variante": "Sentadilla unilateral con pie trasero elevado",
    "svgPath": "/illustrations/ejercicios/sentadilla-bulgara-mancuernas.svg",
    "posicionInicial": "De pie con empeine trasero apoyado en el banco y mancuernas colgando a los costados.",
    "posicionFinal": "Desciende verticalmente hasta que el muslo delantero quede paralelo al suelo.",
    "direccionMovimiento": "Descenso y ascenso vertical sobre pierna delantera",
    "indicacionesVisuales": "Rodilla delantera alineada con el pie; inclina levemente el torso si buscas mayor énfasis glúteo.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "sentadilla-frontal-barra": {
    "slug": "sentadilla-frontal-barra",
    "nombre": "Sentadilla Frontal con Barra (Front Squat)",
    "grupoMuscular": "PIERNAS",
    "equipamientoCatalogo": "GIMNASIO_COMPLETO",
    "equipoUtilizado": "Barra olímpica con discos",
    "variante": "Barra apoyada en deltoides anteriores con torso erguido",
    "svgPath": "/illustrations/ejercicios/sentadilla-frontal-barra.svg",
    "posicionInicial": "De pie con barra apoyada sobre hombros anteriores, codos altos al frente.",
    "posicionFinal": "Desciende profundo manteniendo torso lo más vertical posible y codos arriba.",
    "direccionMovimiento": "Descenso y ascenso vertical preservando verticalidad del tronco",
    "indicacionesVisuales": "Mantén codos apuntando adelante durante todo el recorrido para que la barra no ruede.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "sentadilla-goblet-mancuerna-kettlebell": {
    "slug": "sentadilla-goblet-mancuerna-kettlebell",
    "nombre": "Sentadilla Goblet con Mancuerna o Kettlebell",
    "grupoMuscular": "PIERNAS",
    "equipamientoCatalogo": "MANCUERNAS_BANCOS",
    "equipoUtilizado": "Una mancuerna o kettlebell frente al pecho",
    "variante": "Carga frontal tipo copa",
    "svgPath": "/illustrations/ejercicios/sentadilla-goblet-mancuerna-kettlebell.svg",
    "posicionInicial": "De pie sosteniendo verticalmente la mancuerna frente al pecho con ambas manos.",
    "posicionFinal": "Desciende manteniendo pecho alto hasta llevar los codos entre las rodillas.",
    "direccionMovimiento": "Sentadilla vertical con carga frontal estabilizadora",
    "indicacionesVisuales": "Mantén talones completamente apoyados y rodillas alineadas con punteras.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "sentadilla-hack-maquina": {
    "slug": "sentadilla-hack-maquina",
    "nombre": "Sentadilla Hack en Máquina (Hack Squat)",
    "grupoMuscular": "PIERNAS",
    "equipamientoCatalogo": "GIMNASIO_COMPLETO",
    "equipoUtilizado": "Máquina Hack Squat inclinada con hombreras",
    "variante": "Espalda apoyada en carro guiado",
    "svgPath": "/illustrations/ejercicios/sentadilla-hack-maquina.svg",
    "posicionInicial": "Espalda apoyada en respaldo inclinado, hombros bajo las hombreras y piernas extendidas.",
    "posicionFinal": "Desciende flexionando rodillas a 90° o más antes de empujar a través de toda la planta.",
    "direccionMovimiento": "Descenso y empuje diagonal guiado sobre rieles",
    "indicacionesVisuales": "No despegues talones ni zona lumbar del carro al descender.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "sentadilla-sissy-squat": {
    "slug": "sentadilla-sissy-squat",
    "nombre": "Sentadilla Sissy (Sissy Squat) en Soporte o Libre",
    "grupoMuscular": "PIERNAS",
    "equipamientoCatalogo": "PESO_CORPORAL",
    "equipoUtilizado": "Soporte Sissy Squat o peso corporal",
    "variante": "Rodillas al frente inclinando cuerpo hacia atrás en bloque",
    "svgPath": "/illustrations/ejercicios/sentadilla-sissy-squat.svg",
    "posicionInicial": "Pies anclados en el soporte sissy con piernas y torso completamente rectos.",
    "posicionFinal": "Proyecta las rodillas adelante inclinando tronco atrás en una línea recta rodilla-hombro.",
    "direccionMovimiento": "Flexión pura de rodillas manteniendo cadera extendida",
    "indicacionesVisuales": "Evita doblar la cintura; mantén glúteos y abdomen firmes.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "sentadilla-sumo-mancuerna-kettlebell": {
    "slug": "sentadilla-sumo-mancuerna-kettlebell",
    "nombre": "Sentadilla Sumo con Mancuerna / Kettlebell (Sumo Squat)",
    "grupoMuscular": "PIERNAS",
    "equipamientoCatalogo": "MANCUERNAS_BANCOS",
    "equipoUtilizado": "Una mancuerna o kettlebell pesada",
    "variante": "Postura amplia con puntas a 45°",
    "svgPath": "/illustrations/ejercicios/sentadilla-sumo-mancuerna-kettlebell.svg",
    "posicionInicial": "De pie con pies bien separados, puntas hacia afuera y mancuerna colgando al centro.",
    "posicionFinal": "Desciende verticalmente abriendo rodillas en línea con los pies sin encorvar espalda.",
    "direccionMovimiento": "Sentadilla vertical amplia hacia el centro",
    "indicacionesVisuales": "Empuja desde talones y bordes externos de pies al subir.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "sentadilla-trasera-barra": {
    "slug": "sentadilla-trasera-barra",
    "nombre": "Sentadilla Trasera con Barra (Back Squat)",
    "grupoMuscular": "PIERNAS",
    "equipamientoCatalogo": "GIMNASIO_COMPLETO",
    "equipoUtilizado": "Barra olímpica en trapecios con rack",
    "variante": "Sentadilla clásica bilateral",
    "svgPath": "/illustrations/ejercicios/sentadilla-trasera-barra.svg",
    "posicionInicial": "De pie con barra apoyada sobre los trapecios, pies a anchura de hombros.",
    "posicionFinal": "Flexiona cadera y rodillas simultáneamente hasta que muslos alcancen el paralelo.",
    "direccionMovimiento": "Descenso y empuje vertical con pecho alto y mirada al frente",
    "indicacionesVisuales": "Reparte el peso en todo el pie y evita que las rodillas caigan hacia adentro.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "step-up-banco-mancuernas": {
    "slug": "step-up-banco-mancuernas",
    "nombre": "Step-Up en Banco con Mancuernas",
    "grupoMuscular": "PIERNAS",
    "equipamientoCatalogo": "MANCUERNAS_BANCOS",
    "equipoUtilizado": "Cajón o banco estable y par de mancuernas",
    "variante": "Subida unilateral controlada",
    "svgPath": "/illustrations/ejercicios/step-up-banco-mancuernas.svg",
    "posicionInicial": "Frente al banco con un pie completamente apoyado arriba y mancuernas a los costados.",
    "posicionFinal": "Empuja únicamente con la pierna elevada hasta extender cadera y rodilla arriba del banco.",
    "direccionMovimiento": "Subida y bajada controlada sin impulsarte con el pie del suelo",
    "indicacionesVisuales": "Desciende lentamente en 2-3 segundos controlando con la pierna superior.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": true
  },
  "zancada-inversa-deficit": {
    "slug": "zancada-inversa-deficit",
    "nombre": "Zancada Inversa en Déficit desde Disco / Escalón (Deficit Reverse Lunge)",
    "grupoMuscular": "PIERNAS",
    "equipamientoCatalogo": "MANCUERNAS_BANCOS",
    "equipoUtilizado": "Disco o escalón bajo y par de mancuernas",
    "variante": "Paso atrás desde plataforma elevada",
    "svgPath": "/illustrations/ejercicios/zancada-inversa-deficit.svg",
    "posicionInicial": "De pie sobre un disco o escalón sosteniendo mancuernas a los costados.",
    "posicionFinal": "Da un paso largo atrás descendiendo la rodilla trasera por debajo del nivel del escalón.",
    "direccionMovimiento": "Descenso profundo en mayor rango sobre pierna de apoyo",
    "indicacionesVisuales": "Empuja fuerte con el talón delantero apoyado en el escalón para subir.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": false
  },
  "zancadas-caminando-walking-lunges": {
    "slug": "zancadas-caminando-walking-lunges",
    "nombre": "Zancadas / Desplantes Caminando (Walking Lunges)",
    "grupoMuscular": "PIERNAS",
    "equipamientoCatalogo": "MANCUERNAS_BANCOS",
    "equipoUtilizado": "Par de mancuernas o peso corporal",
    "variante": "Paso amplio hacia adelante alternando piernas",
    "svgPath": "/illustrations/ejercicios/zancadas-caminando-walking-lunges.svg",
    "posicionInicial": "De pie erguido con mancuernas a los costados listo para dar un paso largo.",
    "posicionFinal": "Da una zancada amplia adelante bajando ambas rodillas a 90° sin golpear el suelo.",
    "direccionMovimiento": "Avance alterno con descenso vertical controlado",
    "indicacionesVisuales": "Mantén torso erguido y empuja con la pierna delantera para avanzar.",
    "fases": 2,
    "validada": true,
    "requiereVarianteVisualEspecifica": false
  }
};

export const EXERCISE_UUID_TO_SLUG: Record<string, string> = {
  "1c024458-7ef8-43e7-8f64-292adc63eea2": "curl-alterno-mancuernas-supinacion", // dev
  "ccc4d721-a9fb-44f5-b92f-205a30701f40": "curl-alterno-mancuernas-supinacion", // prod
  "04d0ae6b-ebaa-4f55-8c56-393530a49fda": "curl-biceps-barra-de-pie", // dev
  "b96af7c6-3f9e-48f7-a537-89df5405e5f3": "curl-biceps-barra-de-pie", // prod
  "00ac5993-d135-4ab1-a896-a131d2bf4f23": "curl-biceps-concentrado-banco", // dev
  "0b9a62ee-7089-4213-9565-445b6661bc9a": "curl-biceps-concentrado-banco", // prod
  "59ff0d53-0743-4c08-9dc2-f47c361e312c": "curl-biceps-spider-barra-ez", // dev
  "d7bce45b-f964-4d51-90ab-133f7b99bfab": "curl-biceps-spider-barra-ez", // prod
  "b4d8c02f-6c95-4be5-8d92-54940b083f11": "curl-muneca-barra-en-banco", // dev
  "f697f7e8-d65b-4f75-8751-e4bbd13f56b9": "curl-muneca-barra-en-banco", // prod
  "e298e8d5-f58a-4921-9026-b0982fb1a72b": "curl-banco-scott-barra-ez", // dev
  "db823757-ebdd-439f-8f1b-3a1c6a87fb5d": "curl-banco-scott-barra-ez", // prod
  "c1d7b200-1629-4f10-b137-525c651015cc": "curl-polea-alta-doble-biceps", // dev
  "56c9a19d-2848-4a8f-bcae-dd2fac38e6b2": "curl-polea-alta-doble-biceps", // prod
  "4122a374-c5f6-44f8-b56d-8f415fe06a3c": "curl-inclinado-mancuernas-banco", // dev
  "cd39cc61-a84a-488d-aeb0-e8eb2055193b": "curl-inclinado-mancuernas-banco", // prod
  "e056f549-46d0-446f-91f8-7650ec3d98a8": "curl-martillo-mancuernas", // dev
  "9da85d7b-2c21-49c7-be03-31dbbac4c5a2": "curl-martillo-mancuernas", // prod
  "03faba43-1b66-435f-af50-03acbfbbc34a": "extension-triceps-copa-mancuerna", // dev
  "b3e43447-35cc-4c2b-ad25-d9ada180eecd": "extension-triceps-copa-mancuerna", // prod
  "a5afaf1d-2270-4a08-857c-5b222dfa1d91": "extensiones-triceps-polea-cuerda", // dev
  "524e99fc-a86a-4b4a-a213-8009dd7fc698": "extensiones-triceps-polea-cuerda", // prod
  "8d689028-3ee2-4f7a-96f7-5f815f850974": "extensiones-katana-triceps-polea", // dev
  "fad6510c-3f9d-4bdd-8f29-e5dae780dd86": "extensiones-katana-triceps-polea", // prod
  "b93857c7-9de1-468a-9e03-6bed21c15740": "extensiones-unilaterales-triceps-polea-invertido", // dev
  "bed8ace9-2612-4b1b-929f-4745732d34bf": "extensiones-unilaterales-triceps-polea-invertido", // prod
  "bfa68a76-edc4-4449-8c1e-96814171329f": "fondos-en-paralelas-triceps", // dev
  "4f132a50-4d6f-4321-8a67-44ba9febc2a2": "fondos-en-paralelas-triceps", // prod
  "0caee6bd-7b83-4831-986a-a49449f69eea": "fondos-entre-bancos", // dev
  "56de0cf0-f0e7-4b4f-9a97-a44418ddb71b": "fondos-entre-bancos", // prod
  "8b6f8589-dd86-4fc3-a48e-e188bbaf7660": "press-banca-agarre-cerrado", // dev
  "c60be899-ae25-48b8-b8b8-6d2cd7d9c7c7": "press-banca-agarre-cerrado", // prod
  "d1d0194f-2ea8-4408-9537-ecc66c5b12b9": "press-frances-barra-ez", // dev
  "bce4fe55-0efb-4d3b-b4c9-ad8ffde750c6": "press-frances-barra-ez", // prod
  "692d2a06-34f7-4d94-8076-f66d924ff157": "bird-dog-core", // dev
  "54d8721e-f5ab-49c9-8822-bdafdad8600d": "bird-dog-core", // prod
  "826e660d-592c-44d7-b233-9703a57d436a": "crunch-polea-alta-cuerda", // dev
  "0dca00db-e1b5-41ed-abaa-023cb603c7d3": "crunch-polea-alta-cuerda", // prod
  "8c7c6970-85cb-4e0b-ad67-2380482de371": "dead-bug-core", // dev
  "da9ba545-2ef7-4ed0-a4cf-0d771fc8f945": "dead-bug-core", // prod
  "e5024158-b562-4898-a3f7-804794c8fc16": "elevacion-pelvis-suelo-reverse-crunch", // dev
  "0e6bb755-39a6-414c-8f32-05b29ab72bb3": "elevacion-pelvis-suelo-reverse-crunch", // prod
  "79bcf540-1764-4464-8731-9c8fc34e64d1": "elevaciones-piernas-colgado-barra", // dev
  "169fec75-3ee7-4a4d-9cb8-90b57e7dac89": "elevaciones-piernas-colgado-barra", // prod
  "d35819f6-e3b0-4b01-a4d3-64c2ce975885": "giros-rusos-balon-disco", // dev
  "ece80906-b36f-4c9c-bf43-a704a90930b5": "giros-rusos-balon-disco", // prod
  "b82caee6-ce70-4be3-879a-8b4bcd28203a": "hollow-body-hold-core", // dev
  "17550397-0820-41f9-9ace-f6e42424d82f": "hollow-body-hold-core", // prod
  "3c40feb0-ff32-421f-8f65-03745c749d4a": "pallof-press-polea", // dev
  "244bc5db-5010-4be3-920a-120c02cf718e": "pallof-press-polea", // prod
  "61b26b39-db80-4cb1-a130-69873e4aa4f0": "plancha-abdominal-frontal-isometrica", // dev
  "a7848533-039c-46bb-8993-06808753487c": "plancha-abdominal-frontal-isometrica", // prod
  "91eeaffc-7f66-476d-943c-a026ef3c5d9d": "plancha-con-toques-hombro", // dev
  "94bd954e-38ef-4b09-8144-290e94236332": "plancha-con-toques-hombro", // prod
  "1837be1e-bb21-47a0-b0b0-e41ad64a2a40": "plancha-lateral-core", // dev
  "b6c8bda1-4932-4d82-9267-c2dceca16c00": "plancha-lateral-core", // prod
  "9a44ba37-d671-4440-9666-f6fd124c6676": "rueda-abdominal-ab-wheel", // dev
  "77d39808-17af-4c84-8183-a11fd61814c4": "rueda-abdominal-ab-wheel", // prod
  "7cf60029-3009-4850-a596-da4a21741579": "burpees-con-salto", // dev
  "c4bc73f1-1cd4-44c2-9f98-193e7f1056b6": "burpees-con-salto", // prod
  "8158c73d-7715-49c2-a3f8-de0b805be142": "farmers-walk-paseo-granjero", // dev
  "9f6d91e5-5758-43ea-83bd-0301fbf78824": "farmers-walk-paseo-granjero", // prod
  "a235350e-e056-4d1c-9ed7-3577c5bf99d6": "kettlebell-swing-pesa-rusa", // dev
  "4b4811be-2570-4ca3-b766-c91dc6b4ccd5": "kettlebell-swing-pesa-rusa", // prod
  "dcff77c3-1de1-4b9b-aec4-9bd74c501cbb": "manmaker-mancuernas", // dev
  "aea19a12-b88e-49b0-a6b3-f71e9cea7dfd": "manmaker-mancuernas", // prod
  "e0ec675c-b95a-482c-a05e-bd44d230ef0a": "peso-muerto-convencional-barra", // dev
  "bb631c06-1757-4489-a6b8-3e296e07fb06": "peso-muerto-convencional-barra", // prod
  "5653b314-74fe-43e4-9238-2849bb61520b": "thruster-mancuernas-barra", // dev
  "8b76f126-8920-464a-9f66-9afa72c02e35": "thruster-mancuernas-barra", // prod
  "40a6b929-1204-409a-a9e9-67bea7d32b60": "wall-balls-balon-medicinal", // dev
  "dd79cbb0-4e2f-4b1d-9b2a-4ca8c5fcd928": "wall-balls-balon-medicinal", // prod
  "f898e6cd-514e-4e9d-a8cc-3f7a0c00c37a": "dominadas-pronas-pull-ups", // dev
  "61fb9d0f-7e70-4b92-9ebd-f0c391a13eda": "dominadas-pronas-pull-ups", // prod
  "9065dc56-ca93-4650-9d48-da06b94b010f": "dominadas-supinas-chin-ups", // dev
  "72d2c9aa-ba20-4bbf-9d95-bb3d079ddcc4": "dominadas-supinas-chin-ups", // prod
  "51c5d61e-2edc-4d1b-9f09-7fb21e5effe9": "encogimientos-hombros-shrugs", // dev
  "45eb9821-3f8e-4b86-bb65-df5902cdf1dc": "encogimientos-hombros-shrugs", // prod
  "6069f02c-d19c-46e6-b18b-796615e87c55": "jalon-pecho-agarre-neutro-estrecho", // dev
  "18e87902-20e4-4637-be39-f0ec2ec5a23b": "jalon-pecho-agarre-neutro-estrecho", // prod
  "a56a8417-ac5b-4590-9907-81bbc6f8bb7d": "jalon-pecho-polea", // dev
  "9639ac93-b388-4687-9607-262a970fc218": "jalon-pecho-polea", // prod
  "5eb8a87b-4618-4676-b775-b5ebc05bc3b7": "pullover-polea-alta-brazos-rectos", // dev
  "912048b9-362d-4695-ad72-628ec613efbb": "pullover-polea-alta-brazos-rectos", // prod
  "96c97323-cc8a-467f-88ac-cdd086d69401": "remo-barra-inclinado", // dev
  "c518e482-6a51-4c11-9f2a-71d5ee4808e3": "remo-barra-inclinado", // prod
  "6446a99e-f207-4ded-887d-c3d2b347ddfc": "remo-mancuerna-una-mano", // dev
  "e3cab43b-a770-4d3b-9aa7-a2d974a5a964": "remo-mancuerna-una-mano", // prod
  "f5c2042e-2665-4e96-a4bb-8f349b796914": "remo-barra-t-apoyo-pecho", // dev
  "1cb62c1b-dfe8-4b78-9eab-97609a55cceb": "remo-barra-t-apoyo-pecho", // prod
  "6455a4e5-d621-4aab-afed-c32ec00c604e": "remo-maquina-palanca-unilateral", // dev
  "2bc6044c-dee4-4ffc-9db8-b045f6cb8dde": "remo-maquina-palanca-unilateral", // prod
  "42071576-00e5-4e4c-b4f0-9aad7781646e": "remo-invertido-barra-trx", // dev
  "1c827ea7-872b-4209-b7ef-01b06b2f64ed": "remo-invertido-barra-trx", // prod
  "5443f84b-75d8-4706-87cf-77c98a0c410c": "remo-sentado-polea-baja", // dev
  "634d59d3-f09f-4155-b90c-d5e44b6488e3": "remo-sentado-polea-baja", // prod
  "c6a8c079-e12b-4036-89fc-5a84977675a5": "elevaciones-frontales-disco-mancuerna", // dev
  "5a91c736-76da-4b54-b64b-3353708a5dd7": "elevaciones-frontales-disco-mancuerna", // prod
  "3c1082f6-d3b9-4022-9d66-d35e984f5a71": "elevaciones-laterales-mancuernas", // dev
  "f87fb192-e988-43de-8966-be9f056f76d4": "elevaciones-laterales-mancuernas", // prod
  "d0510d99-e94f-44cf-a53d-3857ded4e273": "elevaciones-laterales-banco-inclinado", // dev
  "8e8263ec-2add-451a-acec-0a78535f3dd8": "elevaciones-laterales-banco-inclinado", // prod
  "e834f9ef-2d93-44c2-bc36-b510e9f7c71a": "elevaciones-laterales-polea-baja", // dev
  "324bce0b-bc21-4dbe-9ef6-a197b4c7344b": "elevaciones-laterales-polea-baja", // prod
  "9f21a049-7d92-4198-b078-ade095e7c5a0": "face-pull-polea-alta", // dev
  "e76a7b55-207f-47b5-9246-b24533f47b09": "face-pull-polea-alta", // prod
  "ef8861fa-045d-4f53-947a-b1a0cbee2730": "pajaros-mancuernas", // dev
  "a11b77ea-b45a-474d-9300-15d750f08a12": "pajaros-mancuernas", // prod
  "376873cf-658b-4403-b304-93a6a79ca51d": "pajaros-maquina-contractora-inversa", // dev
  "6e1fb830-f564-4aa7-9cf8-a074022e4df1": "pajaros-maquina-contractora-inversa", // prod
  "692579e0-65f6-470e-95ff-9522742855b6": "press-arnold-mancuernas", // dev
  "7c130cc0-5eb2-4982-8e9e-fb1303f97155": "press-arnold-mancuernas", // prod
  "5ece7cbf-41a4-4ace-b375-268f1c81d6f9": "press-hombros-maquina-palancas", // dev
  "6c6fbadb-fedd-4800-841e-7a55253ffbda": "press-hombros-maquina-palancas", // prod
  "a23f661c-e0d7-40f5-86ee-8091547eb6ff": "press-hombros-polea-cuerda", // dev
  "3cb26fca-bf85-4754-9bda-4aa7f91401e7": "press-hombros-polea-cuerda", // prod
  "1c1fc9b8-b700-4ea1-9fbc-a3f5a23ea1ac": "press-militar-barra-pie", // dev
  "8b7f9af1-fb64-44fe-836a-6d9df02ea5d6": "press-militar-barra-pie", // prod
  "57144898-c62c-44df-97fe-d4f92c23566c": "press-militar-sentado-mancuernas", // dev
  "65dfd7a6-87db-4915-834d-c2ada2077822": "press-militar-sentado-mancuernas", // prod
  "dcb6424a-b7a8-4e17-8b8d-0add0ce84b8f": "remo-menton-barra-polea", // dev
  "98984e9d-901a-47df-baf1-d259493a2cb3": "remo-menton-barra-polea", // prod
  "b20f08c3-4d5d-48c7-835f-4f7cce65bab0": "aperturas-mancuernas-banco-plano", // dev
  "30b43490-1f61-4897-aa99-096e2563b23a": "aperturas-mancuernas-banco-plano", // prod
  "a5164440-6338-444c-96ad-9b97b35c6221": "aperturas-inclinadas-mancuernas-30", // dev
  "d6457189-ce63-4623-bcea-d4a5f034833a": "aperturas-inclinadas-mancuernas-30", // prod
  "82114f92-686b-4152-8651-8397f96f6096": "contractora-pecho-pec-deck", // dev
  "d5b02304-98f6-4846-9a35-08613742eec4": "contractora-pecho-pec-deck", // prod
  "53775c7d-015f-4e00-8f14-4127303c7369": "cruces-poleas-altas", // dev
  "98c05104-4ae5-4a36-99b7-231154cfb8f4": "cruces-poleas-altas", // prod
  "e67aee4c-eef5-45d9-b7b4-cf5cdf7285bc": "cruces-polea-baja-pectoral-superior", // dev
  "fbe4b7f9-a3ef-448b-81ae-169ef3c6555c": "cruces-polea-baja-pectoral-superior", // prod
  "9fa165d3-d13a-4ef8-8e00-0e5c501d7ce8": "flexiones-pecho-push-ups", // dev
  "37ee3cd5-d7da-45c3-9eb1-eebba866c25c": "flexiones-pecho-push-ups", // prod
  "984177a4-28b1-4a1f-9f0c-75a11cffb594": "press-banca-plano-barra", // dev
  "f4b3d482-708a-4436-8eaa-75a7c1ddd8c6": "press-banca-plano-barra", // prod
  "30af2062-c959-45cf-89e6-69222f00e2b2": "press-pecho-maquina-convergente", // dev
  "674e0ef8-9dbc-45d1-b2d1-a33fa5908bf6": "press-pecho-maquina-convergente", // prod
  "30e4250e-d8f0-4d3d-9de7-9d578a05164d": "press-declinado-barra", // dev
  "07831108-b7f9-4e85-b19d-953e3577b099": "press-declinado-barra", // prod
  "7af55769-d363-461e-bcf2-f535ec44cc57": "press-inclinado-barra", // dev
  "69ca0490-a1c3-4025-86fe-c773efb021f5": "press-inclinado-barra", // prod
  "2dc853d6-0ff0-4c88-b37e-04c210cb7794": "press-inclinado-mancuernas", // dev
  "46c152eb-f735-4c21-be1c-3a3da55f77c8": "press-inclinado-mancuernas", // prod
  "9f2de997-c664-4cfa-8b7c-64fda22b6673": "press-plano-mancuernas", // dev
  "4eb16513-f6c9-49da-b9fd-33ecf67d00b0": "press-plano-mancuernas", // prod
  "bd4471e7-6695-4a2a-8e48-78862e8eede0": "abduccion-cadera-maquina", // dev
  "d512219b-d43f-4f23-9708-038c86729f0f": "abduccion-cadera-maquina", // prod
  "ff0d2b14-2559-40b2-be58-a7332c750ac8": "aduccion-cadera-maquina", // dev
  "7d17592d-75c9-426b-a2e0-5305a69bbdc3": "aduccion-cadera-maquina", // prod
  "46c7d989-88c1-4c07-ae30-43c5af2f5804": "curl-femoral-sentado-maquina", // dev
  "51365434-2ede-49fa-8a7e-c1ba9944b56d": "curl-femoral-sentado-maquina", // prod
  "44bbfcda-3d45-4339-9b1a-fad31ecf20b9": "curl-femoral-tumbado-maquina", // dev
  "d4f28d45-3f50-440a-9efe-959a38e53d38": "curl-femoral-tumbado-maquina", // prod
  "d684595b-33ee-4547-8331-7c8104c3b02a": "curl-nordico-isquiosurales", // dev
  "5fb6ccb9-9352-4670-83ad-bec1cdbe0ab4": "curl-nordico-isquiosurales", // prod
  "cdab9741-5920-44a8-83c5-99386dd336d4": "elevacion-talones-pie-maquina", // dev
  "3d9f7e74-6e60-4a26-8c61-79ce1219fdf7": "elevacion-talones-pie-maquina", // prod
  "2cc2113a-24d3-44a9-bf9f-8716a5e6d7e3": "elevacion-talones-sentado-maquina", // dev
  "59b83fe1-d229-4151-ac9f-f1006ed70c08": "elevacion-talones-sentado-maquina", // prod
  "51f1118a-260f-4181-bfc0-a34e1cf53f45": "extension-cadera-hiperextensiones-45-gluteos", // dev
  "8750cf4c-c8a0-4319-aaf1-5276a2f8fa12": "extension-cadera-hiperextensiones-45-gluteos", // prod
  "d4368d6b-5c34-4cb8-bd9a-c3f620bfcbb4": "extensiones-cuadriceps-maquina", // dev
  "f7ca9080-83a0-4a75-a1e0-d18f4ca197c7": "extensiones-cuadriceps-maquina", // prod
  "5b63194d-f6b3-4c0e-ba00-54415944be7d": "frog-pumps-suelo-mancuerna", // dev
  "7ed438bc-68f7-4f7f-9d2a-6720f7cb60db": "frog-pumps-suelo-mancuerna", // prod
  "0dcae9b2-6599-48af-a826-59838895cb92": "hip-thrust-barra-banco", // dev
  "cf463470-f470-47f6-8fc6-e74250e9b9ef": "hip-thrust-barra-banco", // prod
  "eb0478b7-4a7c-44c8-a5f3-ee78e35659c0": "hip-thrust-unilateral", // dev
  "7bffcf97-66a0-47b7-a944-95ed8e68d5fc": "hip-thrust-unilateral", // prod
  "a72d292f-5697-4863-89e1-007832b86ac6": "paseos-banda-elastica-monster-walk", // dev
  "e32b36fb-4072-4cce-b97f-85e9a161098c": "paseos-banda-elastica-monster-walk", // prod
  "ff1e00a7-8bda-46d6-aa94-13dee761670f": "patada-gluteo-polea-baja", // dev
  "2f673cc1-794f-4064-b83b-f8396368bb35": "patada-gluteo-polea-baja", // prod
  "9c510a17-9f76-4795-a597-41358ab7a8f8": "peso-muerto-rumano-barra", // dev
  "b8447697-0775-40a0-b238-af8c8cf61239": "peso-muerto-rumano-barra", // prod
  "21b5d00e-b9c7-4dab-9bce-12436b4d02da": "prensa-piernas-45-leg-press", // dev
  "28f3dcb7-7d65-4479-b608-191bd3871601": "prensa-piernas-45-leg-press", // prod
  "2163a290-e9d4-4b71-948d-d389fa58daf5": "puente-gluteos-suelo-mancuerna-disco", // dev
  "a10026c7-48b8-41ca-8d42-4b29c6e16448": "puente-gluteos-suelo-mancuerna-disco", // prod
  "2ebe2720-8c68-477d-82b7-92c1db3c4eb8": "sentadilla-bulgara-mancuernas", // dev
  "a549eaf6-3f54-48c2-97cb-2964478bb000": "sentadilla-bulgara-mancuernas", // prod
  "f5b22ab4-994a-4fc6-9037-ed03dc143392": "sentadilla-frontal-barra", // dev
  "719d0c00-c2d2-4533-ab18-65e34d6572ff": "sentadilla-frontal-barra", // prod
  "ac338e94-391c-4b5c-8097-55de67c05c84": "sentadilla-goblet-mancuerna-kettlebell", // dev
  "3af29f03-e7d3-43c5-98b0-927cf80c7b1e": "sentadilla-goblet-mancuerna-kettlebell", // prod
  "c0049cc6-16a0-4444-b543-2e4f30f05e43": "sentadilla-hack-maquina", // dev
  "6eb6ca04-f445-4211-8337-e468c280df51": "sentadilla-hack-maquina", // prod
  "c5ca9894-c352-4028-bb2d-e00b39532d6b": "sentadilla-sissy-squat", // dev
  "f14d3018-1612-44be-832c-9850b1959ecb": "sentadilla-sissy-squat", // prod
  "a7d4beef-b33d-433b-aae1-54f10a2ec90d": "sentadilla-sumo-mancuerna-kettlebell", // dev
  "9c5dc82d-461c-4d9c-abc0-b2d1583caf35": "sentadilla-sumo-mancuerna-kettlebell", // prod
  "b94f0872-5dcc-4cf2-b3e0-1ebd7b077663": "sentadilla-trasera-barra", // dev
  "ff51bc1d-e56e-4ecc-91a2-beef2ac350c5": "sentadilla-trasera-barra", // prod
  "09e392ab-caf7-415e-a272-4a0995442e25": "step-up-banco-mancuernas", // dev
  "6175b029-39e2-4fc0-8ed4-8de9c9d067ad": "step-up-banco-mancuernas", // prod
  "9643e6b0-aa81-4de1-acd6-658ba81b77c8": "zancada-inversa-deficit", // dev
  "c8dd7729-66f0-4b3d-9087-da758f0fa3f1": "zancada-inversa-deficit", // prod
  "178540de-8bcc-4925-8dc4-c0ae88d38417": "zancadas-caminando-walking-lunges", // dev
  "4cac13f6-e5bc-4732-a2c3-c94db21384e4": "zancadas-caminando-walking-lunges", // prod
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * Resuelve estrictamente por UUID exacto. No utiliza búsqueda difusa ni coincidencia por texto.
 */
export function resolveExerciseIllustrationByUuid(
  ejercicioId?: string | null
): ExerciseIllustrationResolution {
  const normalized = typeof ejercicioId === "string" ? ejercicioId.trim().toLowerCase() : "";
  if (!normalized || !UUID_REGEX.test(normalized)) {
    return {
      status: "pending",
      ejercicioId: normalized || null,
      fallbackLabel: ILLUSTRATION_FALLBACK_LABEL,
      entry: null,
    };
  }

  const slug = EXERCISE_UUID_TO_SLUG[normalized];
  if (!slug) {
    return {
      status: "pending",
      ejercicioId: normalized,
      fallbackLabel: ILLUSTRATION_FALLBACK_LABEL,
      entry: null,
    };
  }

  const entry = ILLUSTRATION_META_BY_SLUG[slug];
  if (!entry || !entry.validada) {
    return {
      status: "pending",
      ejercicioId: normalized,
      fallbackLabel: ILLUSTRATION_FALLBACK_LABEL,
      entry: null,
    };
  }

  return {
    status: "validated",
    ejercicioId: normalized,
    entry,
  };
}

/**
 * Mecanismo controlado para registrar dinámicamente nuevos UUIDs validados (ej. entornos nuevos o altas futuras).
 */
export function registerExerciseIllustrationUuid(
  ejercicioId: string,
  slug: string
): boolean {
  const normalized = typeof ejercicioId === "string" ? ejercicioId.trim().toLowerCase() : "";
  if (!UUID_REGEX.test(normalized)) return false;
  if (!ILLUSTRATION_META_BY_SLUG[slug]) return false;
  EXERCISE_UUID_TO_SLUG[normalized] = slug;
  return true;
}

/**
 * Genera el mapa de cobertura real para auditar los 100 ejercicios activos del catálogo.
 */
export function buildCatalogIllustrationCoverageReport(
  catalogExercises: Array<{
    id: string;
    nombre: string;
    grupoMuscular?: string | null;
    equipamientoRequerido?: string | null;
    activo?: boolean | null;
  }>
): CatalogCoverageReport {
  const active = catalogExercises.filter((e) => e.activo !== false);
  const items: CatalogCoverageItem[] = active.map((ex) => {
    const resolved = resolveExerciseIllustrationByUuid(ex.id);
    if (resolved.status === "validated") {
      return {
        id: ex.id,
        nombre: ex.nombre,
        grupoMuscular: ex.grupoMuscular || resolved.entry.grupoMuscular,
        equipamientoRequerido: ex.equipamientoRequerido || resolved.entry.equipamientoCatalogo,
        estado: "completa",
        requiereVarianteVisualEspecifica: resolved.entry.requiereVarianteVisualEspecifica,
        svgPath: resolved.entry.svgPath,
      };
    }
    return {
      id: ex.id,
      nombre: ex.nombre,
      grupoMuscular: ex.grupoMuscular || "GENERAL",
      equipamientoRequerido: ex.equipamientoRequerido || "NO_ESPECIFICADO",
      estado: "pendiente",
      requiereVarianteVisualEspecifica: true,
      svgPath: null,
    };
  });

  const completas = items.filter((i) => i.estado === "completa").length;
  const pendientes = items.length - completas;
  const conVarianteEspecifica = items.filter((i) => i.requiereVarianteVisualEspecifica).length;

  return {
    totalCatalogo: items.length,
    completas,
    pendientes,
    conVarianteEspecifica,
    porcentajeCobertura: items.length > 0 ? Math.round((completas / items.length) * 100) : 0,
    items,
  };
}

/**
 * Traduce el valor numérico de RPE (escala 1 a 10) a lenguaje sencillo para el socio.
 */
export function explainRpeScale(rpe?: number | string | null): {
  value: number;
  label: string;
  formatted: string;
  shortNote: string;
} | null {
  if (rpe === null || rpe === undefined) return null;
  const raw = typeof rpe === "number" ? rpe : Number(String(rpe).replace(",", "."));
  if (!Number.isFinite(raw) || raw <= 0 || raw > 10) return null;
  const rounded = Math.round(raw * 10) / 10;

  let label = "Moderado";
  let shortNote = "Sientes trabajo constante manteniendo buena técnica y 3-4 repeticiones en reserva.";
  if (rounded < 4) {
    label = "Muy ligero / Técnico";
    shortNote = "Ideal para aprender el movimiento y calentar con total control.";
  } else if (rounded < 5.5) {
    label = "Ligero a moderado";
    shortNote = "Esfuerzo cómodo; podrías hacer varias repeticiones más sin perder forma.";
  } else if (rounded < 7) {
    label = "Moderado";
    shortNote = "Reto controlado; terminas la serie firme con 3 o 4 repeticiones en reserva.";
  } else if (rounded < 8.5) {
    label = "Firme / Exigente";
    shortNote = "Esfuerzo intenso; te quedan cerca de 2 repeticiones bien hechas antes del límite.";
  } else if (rounded < 9.5) {
    label = "Muy intenso";
    shortNote = "Casi al máximo esfuerzo con técnica estricta (1 repetición en reserva).";
  } else {
    label = "Máximo controlado";
    shortNote = "Esfuerzo máximo supervisado respetando siempre la seguridad articular.";
  }

  const numStr = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  return {
    value: rounded,
    label,
    formatted: `Esfuerzo: ${numStr}/10 — ${label}`,
    shortNote,
  };
}

/**
 * Explica en lenguaje sencillo el código de Tempo (4 o 3 dígitos separados por guiones).
 */
export function explainTempoCode(tempo?: string | null): {
  raw: string;
  explanation: string;
} | null {
  if (typeof tempo !== "string") return null;
  const cleaned = tempo.trim();
  if (!cleaned || cleaned === "-") return null;

  const hyphenParts = cleaned.split(/[-/]/).map((p) => p.trim()).filter(Boolean);
  const parts =
    hyphenParts.length === 1 && /^\d{4}$/.test(hyphenParts[0])
      ? hyphenParts[0].split("")
      : hyphenParts;
  if (parts.length === 4) {
    return {
      raw: cleaned,
      explanation: `${parts[0]}s bajada · ${parts[1]}s pausa abajo · ${parts[2]}s subida · ${parts[3]}s pausa arriba`,
    };
  }
  if (parts.length === 3) {
    return {
      raw: cleaned,
      explanation: `${parts[0]}s bajada controlada · ${parts[1]}s pausa · ${parts[2]}s subida`,
    };
  }
  return {
    raw: cleaned,
    explanation: `Ritmo controlado (${cleaned})`,
  };
}
