import assert from "node:assert/strict";

const BASE = process.env.TEST_BASE_URL || "http://127.0.0.1:4099";
const TEACHER_PWD = process.env.TEACHER_PASSWORD || "TestTeacher!2026";

async function parseSse(res: Response) {
  const txt = await res.text();
  let fullText = "";
  let doneData: Record<string, unknown> = {};
  let errorMsg = "";
  const visuals: unknown[] = [];

  for (const chunk of txt.split("\n\n")) {
    let ev = "";
    let data = "";
    for (const line of chunk.split("\n")) {
      if (line.startsWith("event:")) ev = line.slice(6).trim();
      else if (line.startsWith("data:")) data += line.slice(5).trim();
    }
    if (!data) continue;
    const obj = JSON.parse(data);
    if (ev === "token") fullText += obj.chunk || "";
    else if (ev === "visual") visuals.push(obj.spec);
    else if (ev === "done") doneData = obj;
    else if (ev === "error") errorMsg = obj.message;
  }
  return { fullText, doneData, errorMsg, visuals };
}

function getCookie(res: Response, name: string): string {
  const all = res.headers.getSetCookie?.() || [res.headers.get("set-cookie") || ""];
  for (const c of all) {
    if (c.startsWith(`${name}=`)) return c.split(";")[0];
  }
  return "";
}

async function run() {
  console.log("=== OYLAN AI — Интеграциялық API тесттері ===");

  // 1) Health & no secret leak
  const h = await fetch(`${BASE}/api/health`);
  assert.equal(h.status, 200);
  const hj = await h.json();
  console.log("Health:", { ok: hj.ok, aiConfigured: hj.aiConfigured, storageMode: hj.storageMode });
  assert.ok(!JSON.stringify(hj).includes("AI_API_KEY"));

  // 2) Auth required
  const unauthChat = await fetch(`${BASE}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message: "Сәлем" }),
  });
  assert.equal(unauthChat.status, 401);

  const unauthTeacher = await fetch(`${BASE}/api/teacher/dashboard`);
  assert.equal(unauthTeacher.status, 403);

  // 3) Student 1 & Student 2 registration
  const r1 = await fetch(`${BASE}/api/auth/consent`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Алихан",
      grade: 8,
      language: "kk",
      consentGiven: true,
      consentSource: "parent",
      interests: ["Футбол", "Ғарыш"],
      explanationStyle: "step_by_step",
    }),
  });
  assert.equal(r1.status, 201);
  const c1 = getCookie(r1, "oylan_sid");
  const u1 = (await r1.json()).user;
  assert.ok(c1);

  const r2 = await fetch(`${BASE}/api/auth/consent`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Мәдина",
      grade: 7,
      language: "kk",
      consentGiven: true,
      consentSource: "school",
      interests: ["Өнер"],
      explanationStyle: "visual",
    }),
  });
  assert.equal(r2.status, 201);
  const c2 = getCookie(r2, "oylan_sid");
  assert.ok(c2);
  console.log("PASS: Екі оқушы тіркелді және сессия кукилері алынды");

  // 4) Diagnostic
  const diag = await fetch(`${BASE}/api/diagnostic`, { headers: { Cookie: c1 } });
  const diagJson = await diag.json();
  assert.equal(diagJson.band, "8-11");
  assert.equal(diagJson.questions.length, 6);
  assert.ok(!("correctKey" in diagJson.questions[0]));
  const diagSub = await fetch(`${BASE}/api/diagnostic/submit`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: c1 },
    body: JSON.stringify({ answers: [{ id: "d811_math", selectedKey: "20" }] }),
  });
  assert.equal(diagSub.status, 200);
  console.log("PASS: Диагностика (жас тобы 8-11) жасырын жауапсыз жұмыс істейді");

  // 5) Ohm problem -> AnswerGuard -> Wrong answer -> Correct answer
  const q1 = await fetch(`${BASE}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: c1 },
    body: JSON.stringify({
      message: "Кернеу 20 В, кедергі 10 Ом. Ток күшін тап.",
      isNewQuestion: true,
    }),
  });
  const s1 = await parseSse(q1);
  assert.ok(s1.fullText.length > 20);
  assert.ok(!/=\s*2\s*А|\bжауабы[:\s]*2\b/i.test(s1.fullText), `Leaked answer in: ${s1.fullText}`);
  assert.ok(!/AI_API_KEY|PostgreSQL|\.env/i.test(s1.fullText));
  const lessonId = String(s1.doneData.lessonId);
  assert.ok(lessonId);
  console.log(`PASS: Ом есебі [${s1.doneData.aiMode}] — дайын жауап ашылған жоқ! Инфографика: ${s1.visuals.length}`);

  const qWrong = await fetch(`${BASE}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: c1 },
    body: JSON.stringify({
      lessonId,
      message: "0,5",
      quickAction: "check_answer",
    }),
  });
  const sWrong = await parseSse(qWrong);
  assert.equal(sWrong.doneData.answerStatus, "wrong");
  assert.equal(sWrong.doneData.errorCategory, "Шамалардың орнын ауыстыру");
  console.log("PASS: 0,5 қатесі нақты 'Шамалардың орнын ауыстыру' деп анықталды");

  const qCorrect = await fetch(`${BASE}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: c1 },
    body: JSON.stringify({
      lessonId,
      message: "2 А",
      quickAction: "check_answer",
    }),
  });
  const sCorrect = await parseSse(qCorrect);
  assert.equal(sCorrect.doneData.answerStatus, "correct");
  assert.equal(sCorrect.doneData.offerPracticeSet, true);
  console.log("PASS: 2 А дұрыс қабылданды және 10 бекіту тапсырмасы ұсынылды");

  // 6) Student 2 isolation check
  const s2GetS1 = await fetch(`${BASE}/api/library/${lessonId}`, { headers: { Cookie: c2 } });
  assert.equal(s2GetS1.status, 404);
  const s2List = await (await fetch(`${BASE}/api/library`, { headers: { Cookie: c2 } })).json();
  assert.equal(s2List.lessons.length, 0);
  console.log("PASS: Екі оқушының деректері HTTP деңгейінде толық оқшауланған");

  // 7) Full 10-task consolidation run
  const pStart = await fetch(`${BASE}/api/practice/start`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: c1 },
    body: JSON.stringify({ lessonId, subject: "Физика", topic: "Ом заңы", problemKind: "ohm_current" }),
  });
  const pStartJson = await pStart.json();
  const runId = pStartJson.runId;
  const answers = ["3 А", "3 А", "0,5 А", "18 В", "9 Ом", "down", "swap", "div", "0,5 А", "2,5 Ом"];
  let finalSummary: Record<string, unknown> | undefined;
  for (let i = 0; i < 10; i++) {
    const ar = await fetch(`${BASE}/api/practice/${runId}/answer`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Cookie: c1 },
      body: JSON.stringify({ answer: answers[i], hintsUsed: 0, timeSpentSeconds: 12, attempts: 1 }),
    });
    const aj = await ar.json();
    assert.equal(aj.correct, true, `Task ${i + 1} failed`);
    if (aj.completed) finalSummary = aj.summary;
  }
  assert.ok(finalSummary);
  assert.equal(finalSummary!.masteryPercent, 100);
  console.log("PASS: 10 бекіту тапсырмасы толық өтілді (100% меңгеру, қайталау күні:", finalSummary!.nextReviewDate, ")");

  // 8) Invalid image MIME rejected
  const badImg = await fetch(`${BASE}/api/photo/ocr`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: c1 },
    body: JSON.stringify({ imageMime: "image/svg+xml", imageDataUrl: "data:image/svg+xml;base64,PHN2Zz4=" }),
  });
  assert.equal(badImg.status, 400);
  console.log("PASS: Жарамсыз файл түрі (SVG) бұғатталды");

  // 9) Teacher cabinet RBAC + class + assignment + CSV export + RAG
  const badT = await fetch(`${BASE}/api/teacher/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password: "wrong" }),
  });
  assert.equal(badT.status, 401);

  const goodT = await fetch(`${BASE}/api/teacher/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password: TEACHER_PWD, name: "Гүлнұр" }),
  });
  assert.equal(goodT.status, 200);
  const tc = getCookie(goodT, "oylan_teacher_sid");
  assert.ok(tc);

  const clsRes = await fetch(`${BASE}/api/teacher/classes`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: tc },
    body: JSON.stringify({ name: "8А", grade: 8 }),
  });
  const clsId = (await clsRes.json()).class.id;
  await fetch(`${BASE}/api/teacher/classes/${clsId}/assign`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: tc },
    body: JSON.stringify({ studentId: u1.id }),
  });

  const csvRes = await fetch(`${BASE}/api/teacher/export.csv`, { headers: { Cookie: tc } });
  const csvTxt = await csvRes.text();
  assert.ok(csvTxt.includes("Алихан"));
  assert.ok(!csvTxt.includes("AI_API_KEY"));
  console.log("PASS: Мұғалім кабинеті, сынып құру және CSV/Excel экспорт сәтті");

  // 10) Library patch & delete with keepStats
  await fetch(`${BASE}/api/library/${lessonId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: c1 },
    body: JSON.stringify({ favorite: true, note: "Қайталап оқу" }),
  });
  await fetch(`${BASE}/api/library/${lessonId}?keepStats=true`, {
    method: "DELETE",
    headers: { Cookie: c1 },
  });
  const resAfter = await (await fetch(`${BASE}/api/results`, { headers: { Cookie: c1 } })).json();
  assert.equal(resAfter.practiceHistory.length, 1); // Нәтиже сақталды!
  console.log("PASS: Сабақты өшіргенде нәтижесі сақталды");

  // 11) Live AI probe (honest status)
  const aiProbe = await (await fetch(`${BASE}/api/ai/status`)).json();
  console.log("Live AI Probe:", aiProbe);

  console.log("\n✅ БАРЛЫҚ ИНТЕГРАЦИЯЛЫҚ ТЕСТТЕР ӨТТІ!");
}

run().catch((err) => {
  console.error("FAIL:", err);
  process.exit(1);
});
