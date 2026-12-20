// Bewusste Rückmeldungen außerhalb des Swipens: Umfragen zu Auswahlen und Käufe mit Wasch-Bewertung.
export type Feedback = {
  mehr: string[]; // Teile mit „Künftig mehr davon“
  weniger: string[]; // Teile mit „Künftig weniger davon“
  texte: string[]; // Freitext aus den Umfragen, jüngster zuerst
  gekauft: string[]; // gekaufte Teile, ggf. mit Bewertung nach dem Waschen
};

export const EMPTY_FEEDBACK: Feedback = { mehr: [], weniger: [], texte: [], gekauft: [] };

export function hasFeedback(fb?: Feedback | null) {
  return !!fb && (fb.mehr.length + fb.weniger.length + fb.texte.length + fb.gekauft.length > 0);
}

// Textblock für die Prompts. Diese Rückmeldungen sind jünger und bewusster als Swipes und wiegen darum schwerer.
export function feedbackBlock(fb?: Feedback | null) {
  if (!hasFeedback(fb)) return "";
  const f = fb!;
  const lines = [
    "Rückmeldungen aus früheren Auswahlen (bewusst gegeben, wiegen schwerer als Swipes):",
    f.mehr.length ? `- Künftig MEHR in diese Richtung: ${f.mehr.slice(0, 20).join("; ")}` : null,
    f.weniger.length ? `- Künftig WENIGER in diese Richtung (meiden, nicht wiederholen): ${f.weniger.slice(0, 20).join("; ")}` : null,
    ...f.texte.slice(0, 5).map((t) => `- Seine Worte ${t}`),
    f.gekauft.length ? `- Tatsächlich gekauft: ${f.gekauft.slice(0, 15).join("; ")}` : null,
  ];
  return lines.filter(Boolean).join("\n");
}
