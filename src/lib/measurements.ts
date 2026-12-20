// Körpermaße mit Messanleitung (Quellen Herren: OTTO Größentabellen Herren, outdoor-renner.de „Richtig messen“,
// Charles Tyrwhitt „So nehmen Sie richtig Maß beim Hemd“, size.ly, Shoepassion-Anleitung Fußvermessung).

import { ALL_CATEGORIES, type Gender } from "./person";

export type MeasurementKey = "height_cm" | "chest_cm" | "waist_cm" | "hip_cm" | "inseam_cm" | "collar_cm" | "arm_cm" | "foot_cm";

export type Measurement = {
  key: MeasurementKey;
  label: string;
  short: string; // Kurzform für die Prompts
  how: string;
  forWhat: string;
  min: number;
  max: number;
};

// Damen-Maße nach den Größentabellen von OTTO (Oberweite, Taille, Hüfte, Schrittlänge, Fußlänge) sowie Mango-/Ottobre-Messanleitungen.
// Halsweite und Armlänge kommen in Damen-Größentabellen nicht vor.
export const MEASUREMENTS_BY_GENDER: Record<Gender, Measurement[]> = {
  herren: [
    { key: "height_cm", label: "Körpergröße", short: "Körpergröße", how: "Barfuß, Rücken an der Wand, gerade stehen.", forWhat: "Alle Größen, Hosenlänge", min: 140, max: 220 },
    { key: "chest_cm", label: "Brustumfang", short: "Brust", how: "Maßband waagerecht unter den Achseln über die stärkste Stelle der Brust führen. Normal ausatmen, nicht einziehen.", forWhat: "Oberteile, Jacken", min: 70, max: 160 },
    { key: "waist_cm", label: "Bundweite", short: "Bundweite", how: "Dort messen, wo deine Hose sitzt – meist etwa auf Höhe des Bauchnabels. Maßband locker anliegend, nicht einschnüren.", forWhat: "Hosen", min: 60, max: 160 },
    { key: "inseam_cm", label: "Innenbeinlänge", short: "Innenbein", how: "Ohne Schuhe: vom Schritt innen am Bein bis zum Boden. Am einfachsten mit einer gut sitzenden Hose nachmessen.", forWhat: "Hosen (Länge)", min: 60, max: 100 },
    { key: "collar_cm", label: "Halsweite", short: "Halsweite", how: "Maßband flach um den Hals legen, unterhalb des Adamsapfels. Zeige- und Mittelfinger darunterschieben, damit etwas Luft bleibt.", forWhat: "Hemden, Kragen", min: 34, max: 52 },
    { key: "arm_cm", label: "Armlänge", short: "Armlänge", how: "Arm leicht angewinkelt: von der Schulterkante über den Ellbogen bis zum Handgelenk. Am besten mit Hilfe messen.", forWhat: "Hemden, Pullover, Jacken (Ärmel)", min: 50, max: 80 },
    { key: "foot_cm", label: "Fußlänge", short: "Fußlänge", how: "Barfuß auf ein Blatt Papier stellen, Ferse an die Wand. Längsten Zeh markieren und messen. Beide Füße messen, am besten nachmittags – der größere Wert zählt.", forWhat: "Schuhe", min: 20, max: 34 },
  ],
  damen: [
    { key: "height_cm", label: "Körpergröße", short: "Körpergröße", how: "Ohne Schuhe, Rücken an der Wand, gerade stehen – vom Scheitel bis zur Sohle.", forWhat: "Kleider, Jacken, Hosenlänge", min: 140, max: 200 },
    { key: "chest_cm", label: "Oberweite", short: "Oberweite", how: "Maßband waagerecht um den Körper an der vollsten Stelle der Brust führen. Am besten mit dem BH messen, den du meistens trägst.", forWhat: "Oberteile, Kleider, Jacken", min: 70, max: 130 },
    { key: "waist_cm", label: "Taillenumfang", short: "Taille", how: "An der schmalsten Stelle der Taille messen, meist etwas oberhalb des Bauchnabels. Maßband locker anliegend, nicht festziehen.", forWhat: "Hosen, Röcke, Kleider", min: 55, max: 120 },
    { key: "hip_cm", label: "Hüftumfang", short: "Hüfte", how: "Maßband waagerecht um die stärkste Stelle des Pos führen – etwa 20 cm unterhalb der Taille. Füße dabei zusammen.", forWhat: "Hosen, Röcke, Kleider", min: 75, max: 135 },
    { key: "inseam_cm", label: "Innenbeinlänge", short: "Innenbein", how: "Ohne Schuhe: vom Schritt innen am Bein bis zum Boden. Am einfachsten mit einer gut sitzenden Hose nachmessen.", forWhat: "Hosen (Länge)", min: 60, max: 95 },
    { key: "foot_cm", label: "Fußlänge", short: "Fußlänge", how: "Barfuß auf ein Blatt Papier stellen, Stift senkrecht halten und den Fuß umranden. Von der Ferse bis zum längsten Zeh messen – der größere Fuß zählt.", forWhat: "Schuhe", min: 20, max: 30 },
  ],
};

// Alle Maß-Spalten (für Speichern und Prompts); welche angezeigt werden, hängt von Damen/Herren ab.
export const ALL_MEASUREMENT_KEYS: MeasurementKey[] = ["height_cm", "chest_cm", "waist_cm", "hip_cm", "inseam_cm", "collar_cm", "arm_cm", "foot_cm"];

export const SIZE_HINTS: Record<Gender, { top: string; pants: string; shoe: string }> = {
  herren: { top: "z. B. L", pants: "z. B. W33/L32", shoe: "z. B. 43" },
  damen: { top: "z. B. 38 oder M", pants: "z. B. 38 oder W29/L32", shoe: "z. B. 39" },
};

// Für Beschriftungen; welche Kategorien jemand sieht, liefert categoriesFor(gender) aus person.ts.
export const CATEGORIES = ALL_CATEGORIES;
export type { Category } from "./person";

export const SWIPE_REASONS = [
  "Farbe",
  "Schnitt",
  "Muster",
  "Material",
  "Zu jung",
  "Zu bieder",
  "Zu auffällig",
  "Zu langweilig",
  "Preis",
  "Marke",
] as const;

export const INITIAL_SWIPE_TARGET = 60;
