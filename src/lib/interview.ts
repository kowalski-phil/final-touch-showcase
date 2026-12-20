import type { Gender } from "./person";

// Antwortmöglichkeiten für den Stil-Fragebogen. Immer etwas zum Antippen – nie ein leeres Feld.

export const AGE_GROUPS = ["20er", "30er", "40er", "50er", "60er", "70+"] as const;

export const WIRKUNG: Record<Gender, string[]> = {
  damen: ["elegant", "zeitlos", "feminin", "lässig", "modern", "dezent", "gepflegt", "selbstbewusst", "kreativ", "entspannt", "erwachsen", "jugendlich-frisch"],
  herren: ["dezent", "gepflegt", "erwachsen", "stimmig", "lässig", "elegant", "modern", "zeitlos", "selbstbewusst", "entspannt", "markant", "jugendlich-frisch"],
};

export const RAUS: Record<Gender, string[]> = {
  damen: [
    "Zu sportliche Teile",
    "Hoodies und Sweatjacken",
    "Formlose, zu weite Sachen",
    "Ausgewaschenes und Abgetragenes",
    "Zu jugendliche Teile",
    "Zu brave, altbackene Teile",
    "Leggings als Hose",
    "Funktionskleidung im Alltag",
  ],
  herren: [
    "Hoodies und Sweatjacken",
    "Kapuzenjacken",
    "Zu sportliche Teile",
    "Formlose, zu weite Sachen",
    "Ausgewaschenes und Abgetragenes",
    "Zu jugendliche Teile",
    "Zu brave, altbackene Teile",
    "Funktionskleidung im Alltag",
  ],
};

export const ANLAESSE = ["Alltag", "Büro und Arbeit", "Freizeit und Wochenende", "Ausgehen und Abendessen", "Reisen", "Besondere Anlässe (Feiern, Hochzeiten)"];

export const FARBEN = ["Gedeckt und erdig", "Schwarz, Grau, Weiß", "Blau und Navy", "Beige und Camel", "Grün und Oliv", "Pastelltöne", "Kräftige Farben", "Muster und Prints"];

export const BRAND_SUGGESTIONS: Record<Gender, string[]> = {
  damen: ["s.Oliver", "Esprit", "Marc O'Polo", "Tommy Hilfiger", "Tom Tailor", "Opus", "Comma", "Mango", "Massimo Dutti", "COS", "Arket", "Zara", "Vero Moda", "Street One", "Armedangels", "Levi's"],
  herren: ["Jack & Jones", "Tom Tailor", "Tommy Hilfiger", "s.Oliver", "Marc O'Polo", "Selected Homme", "Camel Active", "Olymp", "Esprit", "Levi's", "Scotch & Soda", "Lacoste", "COS", "Arket", "Massimo Dutti", "Hugo"],
};

export const BUDGETS = [100, 150, 200, 300];
export const DELIVERY_DAYS = [1, 15];
