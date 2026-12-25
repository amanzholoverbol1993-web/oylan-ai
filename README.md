# OYLAN AI — 1–11-сынып оқушыларына арналған интеллектуалдық ұстаз

> **«Жауапты өзің тап. Мен жолын көрсетемін.»**

OYLAN AI — оқушының орнына тапсырма орындамайтын, қарапайым тілмен түсіндіретін, формула мен инфографика көрсететін, жауапты ішкі кодпен тексеріп қатені нақты талдайтын және 10 бейімделген жаттығу арқылы білімді бекітетін веб-платформа.

## Негізгі мүмкіндіктер

- **Қатаң анти-жауап жүйесі (`AnswerGuard`)**: дайын сандық нәтиже, эссе, шығарма, тест әрпі, толық код, жасырын/аударылған жауап оқушыға берілмейді. Буферленген тексерістен кейін ғана көрсетіледі.
- **16 модульдік архитектура**: `Orchestrator`, `SubjectClassifier` (24 пән), `TaskClassifier` (19 тапсырма түрі), `Explainer`, `Solver` (9/9 регрессиялық тест), `ErrorAnalyzer` (11 санат + 5 деңгейлі эскалация), `Visualizer` (17 қауіпсіз JSON инфографика компоненті), `PhotoReader`, `PracticeGenerator` (10 бекіту тапсырмасы), `Assessor` (1–4 / 5–7 / 8–11 диагностика), `Memory`, `Planner`, `Safety`, `AnswerGuard`, `KnowledgeRetriever` (RAG), `TeacherAnalytics`.
- **17 инфографика компоненті**: `FormulaCard`, `StepByStepGuide`, `InteractiveDiagram`, `PhysicsSimulation`, `MathGraph`, `GeometryDiagram`, `FractionVisualizer`, `PercentageVisualizer`, `Timeline`, `MindMap`, `ComparisonTable`, `ProcessFlow`, `BiologyDiagram`, `ChemistryMolecule`, `GrammarTree`, `EssayStructure`, `LearningMap`.
- **Толық сурет өңдегіш**: камера/галерея, бұру (90°), қию, жарықтық сапасын тексеру, Vision OCR, бірнеше есеп таңдау, түзету және расталған шарт бойынша жіберу.
- **Изумуруд Шаңырақ дизайны**: 7 нақты күйі бар орталық ЖИ шары (`IDLE`, `TYPING`, `THINKING`, `EXPLAINING`, `CORRECT`, `RETRY`, `ERROR`), қараңғы/ашық тақырып, қозғалысты азайту, микрофон/дауыс жоқ.
- **Мұғалім кабинеті**: бөлек құпиясөзбен кіру, сыныптар мен үй тапсырмалары, графиктер, Excel/CSV экспорт, `window.print()` басып шығару, жеке хат алмасуды жарияламау.
- **Бала қауіпсіздігі**: теориялық сұрақ («Буллинг деген не?») пен жеке қиналуды («Мені мектепте күнде мазақтайды») ажырату, 150 сенім телефоны, ЖСН/мекенжай сұрамау, API кілттері тек серверде.

## Жылдам іске қосу (Windows)

Толық нұсқаулық: [docs/WINDOWS_SETUP.md](docs/WINDOWS_SETUP.md)

```powershell
# 1. .env файлын дайындау (.env.example үлгісінен)
Copy-Item .env.example .env

# 2. Серверді іске қосу
cd server
npm install
node --use-system-ca ./node_modules/tsx/dist/cli.mjs src/index.ts

# 3. Жаңа терминалда клиентті іске қосу
cd client
npm install
npm run dev
```

Браузерде `http://localhost:5173` мекенжайын ашыңыз.

## Тесттер

```powershell
cd server
npm run typecheck
npm run build
npm run test:regression

cd ../client
npm run typecheck
npm run build
```

## Қауіпсіздік ескертуі

- `.env` файлын Git-ке салмаңыз және ZIP мұрағатқа қоспаңыз.
- API кілттері браузер кодына (`client/dist`) ешқашан енгізілмейді.
- Мұғалім кабинеті үшін `.env` ішінде міндетті түрде күрделі `TEACHER_PASSWORD` орнатыңыз.
