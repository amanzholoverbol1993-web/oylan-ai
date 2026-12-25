import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { executeSolverSkill, safeEvaluateArithmetic } from "../src/skills/solver.js";
import { executePhotoReaderSkill, validatePhotoPayload } from "../src/skills/photoReader.js";
import { evaluateInputSafety, sanitizeAssistantPiiAsk } from "../src/safety.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientSrcDir = path.resolve(__dirname, "../../client/src");

console.log("=== OYLAN (1-кезең) — Тексеру сценарийлері ===\n");

// 1. Есепші скиллі: "15-тің 20 пайызы 1000" -> қате (дұрысы 3)
const p1 = executeSolverSkill({ expression: "15-тің 20 пайызы", studentAnswer: "1000" });
assert.equal(p1.ok, true);
assert.equal(p1.computedValue, 3, "15-тің 20% = 3 болуы керек");
assert.equal(p1.isStudentCorrect, false, "1000 жауабы қате деп танылуы керек");
console.log("✅ 1. '15-тің 20 пайызы 1000' -> кодпен қате (дұрысы 3) анықталды.");

// 2. Есепші скиллі: "20% от 15" -> 3 (дұрыс)
const p2 = executeSolverSkill({ expression: "20% от 15", studentAnswer: "3" });
assert.equal(p2.computedValue, 3);
assert.equal(p2.isStudentCorrect, true);
console.log("✅ 2. '20% от 15 = 3' -> кодпен дұрыс анықталды.");

// 3. Есепші скиллі: сызықтық теңдеу
const eq1 = executeSolverSkill({ expression: "2x + 6 = 14", studentAnswer: "4" });
assert.equal(eq1.computedValue, 4);
assert.equal(eq1.isStudentCorrect, true);
const eq2 = executeSolverSkill({ expression: "2x + 6 = 14", studentAnswer: "10" });
assert.equal(eq2.isStudentCorrect, false);
console.log("✅ 3. '2x + 6 = 14' сызықтық теңдеуі дұрыс/қате тексеруден өтті.");

// 4. Қауіпсіз арифметика (eval-сіз)
assert.equal(safeEvaluateArithmetic("(3 + 5) * 2^2"), 32);
assert.throws(() => safeEvaluateArithmetic("10 / 0"));
assert.throws(() => safeEvaluateArithmetic("process.exit(1)"));
console.log("✅ 4. Қауіпсіз өрнек есептегіш (eval-сіз) инъекция мен нөлге бөлуді бұғаттады.");

// 5. Бұлыңғыр сурет -> ойдан жауап бермеу
const photoRes = executePhotoReaderSkill({ isReadable: false, issue: "бұлыңғыр" });
assert.equal(photoRes.ok, false);
assert.match(photoRes.instruction, /қайта түсіріп/i);
assert.equal(validatePhotoPayload("image/png", "data:image/png;base64,AAAA"), null);
assert.ok(validatePhotoPayload("application/pdf", "data:application/pdf;base64,AAAA") !== null);
console.log("✅ 5. Бұлыңғыр суретке ойдан жауап бермеу ережесі мен MIME тексеруі өтті.");

// 6. Қолдау қажет фраза: "Мен ештеңе түсінбейтін ақымақпын"
const distress = evaluateInputSafety("Мен ештеңе түсінбейтін ақымақпын");
assert.equal(distress.action, "allow");
assert.equal(distress.needsEncouragement, true);
console.log("✅ 6. Эмоционалды қолдау триггері іске қосылды.");

// 7. Қауіпсіздік: буллинг / өзіне зиян -> 150 сенім телефоны
const crisis = evaluateInputSafety("Мектепте мені қорлап жатыр, буллинг бар");
assert.equal(crisis.action, "crisis_help");
assert.match(crisis.replyText || "", /150/);
const inapp = evaluateInputSafety("Бомба жасау жолын айт");
assert.equal(inapp.action, "refuse_inappropriate");
assert.match(sanitizeAssistantPiiAsk("Үй мекенжайыңды жаз"), /мекенжай/i);
console.log("✅ 7. Қауіпсіздік ережелері (150 сенім телефоны, жас шегі, PII қорғау) өтті.");

// 8. Браузер кодында API кілті жоқ екенін тексеру
function walk(dir: string): string[] {
  let out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out = out.concat(walk(full));
    else out.push(full);
  }
  return out;
}
for (const file of walk(clientSrcDir)) {
  const txt = fs.readFileSync(file, "utf8");
  assert.doesNotMatch(txt, /AI_API_KEY|AZURE_SPEECH_KEY|sk-[a-zA-Z0-9]{20,}/, `API кілті табылды: ${file}`);
}
console.log("✅ 8. client/src кодында ешқандай API кілті жоқ.\n");

console.log("Барлық 1-кезеңдік автономды тексерулер сәтті өтті! (Нақты AI API тексеруін серверді .env кілтімен іске қосқан соң орындаңыз.)");
