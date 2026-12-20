// Erzeugt einmalig den Schlüssel für den monatlichen Zeitplan-Job (Rolle ft_scheduler).
// Aufruf:  node scripts/mint-scheduler-token.mjs
// Fragt nach dem JWT_SECRET deiner Supabase-Instanz (verdeckte Eingabe), trägt den Schlüssel
// in .env.local ein und zeigt ihn an, damit du ihn bei Vercel eintragen kannst.
// Das JWT_SECRET selbst wird nirgends gespeichert.
import { createHmac } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import readline from "node:readline";

function askHidden(question) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl._writeToOutput = (s) => {
      if (s.startsWith(question)) rl.output.write(question);
      else rl.output.write("*");
    };
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write("\n");
      resolve(answer.trim());
    });
  });
}

const b64 = (obj) => Buffer.from(JSON.stringify(obj)).toString("base64url");

const secret = await askHidden("JWT_SECRET deiner Supabase-Instanz: ");
if (secret.length < 32) {
  console.error("Das sieht nicht nach dem JWT_SECRET aus (zu kurz). Abgebrochen.");
  process.exit(1);
}

const now = Math.floor(Date.now() / 1000);
const header = b64({ alg: "HS256", typ: "JWT" });
const payload = b64({ role: "ft_scheduler", iss: "supabase", iat: now, exp: now + 10 * 365 * 24 * 3600 });
const signature = createHmac("sha256", secret).update(`${header}.${payload}`).digest("base64url");
const token = `${header}.${payload}.${signature}`;

const envFile = new URL("../.env.local", import.meta.url);
if (existsSync(envFile)) {
  const lines = readFileSync(envFile, "utf8").split(/\r?\n/).filter((l) => !l.startsWith("SUPABASE_SCHEDULER_TOKEN="));
  while (lines.length && lines[lines.length - 1] === "") lines.pop();
  lines.push(`SUPABASE_SCHEDULER_TOKEN=${token}`, "");
  writeFileSync(envFile, lines.join("\n"));
  console.log("✓ In .env.local eingetragen (SUPABASE_SCHEDULER_TOKEN).");
}
console.log("\nDiesen Schlüssel bei Vercel als SUPABASE_SCHEDULER_TOKEN eintragen (gültig 10 Jahre):\n");
console.log(token);
