import crypto from "node:crypto";

export interface KnowledgeDocument {
  id: string;
  title: string;
  subject: string;
  grade: number;
  topic: string;
  learningObjective: string;
  source: string;
  version: string;
  format: "txt" | "pdf" | "docx";
  chunks: Array<{
    id: string;
    index: number;
    content: string;
    tokens: string[];
  }>;
  createdAt: string;
}

export interface KnowledgeSearchHit {
  documentId: string;
  title: string;
  subject: string;
  grade: number;
  topic: string;
  learningObjective: string;
  source: string;
  version: string;
  excerpt: string;
  score: number;
}

const documents = new Map<string, KnowledgeDocument>();

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2);
}

function chunkText(text: string, maxChars = 650): string[] {
  const paras = text
    .split(/\n{2,}/)
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  const chunks: string[] = [];
  let buf = "";
  for (const p of paras) {
    if (buf && buf.length + p.length + 1 > maxChars) {
      chunks.push(buf);
      buf = p;
    } else {
      buf = buf ? `${buf} ${p}` : p;
    }
  }
  if (buf) chunks.push(buf);
  return chunks.length ? chunks : text.trim() ? [text.trim().slice(0, maxChars)] : [];
}

/**
 * Қарапайым, нақты RAG индекстеу (жасанды дерек жоқ — тек нақты қосылған материалдар!).
 * PDF/DOCX бинар файлдарын өңдеу үшін болашақта pdf-parse / mammoth немесе сыртқы экстрактор қосылады;
 * қазір TXT және бөлініп алынған мәтінді тікелей индекстейді.
 */
export function indexKnowledgeMaterial(input: {
  title: string;
  subject: string;
  grade: number;
  topic: string;
  learningObjective: string;
  source: string;
  version?: string;
  format: "txt" | "pdf" | "docx";
  textContent: string;
}): KnowledgeDocument {
  const id = crypto.randomUUID();
  const rawChunks = chunkText(input.textContent);
  const doc: KnowledgeDocument = {
    id,
    title: input.title.trim(),
    subject: input.subject.trim(),
    grade: input.grade,
    topic: input.topic.trim(),
    learningObjective: input.learningObjective.trim(),
    source: input.source.trim(),
    version: (input.version || "1.0").trim(),
    format: input.format,
    chunks: rawChunks.map((content, index) => ({
      id: `${id}_${index}`,
      index,
      content,
      tokens: tokenize(content + " " + input.topic + " " + input.subject),
    })),
    createdAt: new Date().toISOString(),
  };
  documents.set(id, doc);
  return doc;
}

export function searchKnowledgeBase(params: {
  query: string;
  subject?: string;
  grade?: number;
  limit?: number;
}): KnowledgeSearchHit[] {
  if (documents.size === 0) return [];
  const qTokens = new Set(tokenize(params.query));
  if (qTokens.size === 0) return [];

  const hits: KnowledgeSearchHit[] = [];
  for (const doc of documents.values()) {
    if (params.subject && doc.subject !== params.subject && doc.subject !== "Жалпы") continue;
    for (const chunk of doc.chunks) {
      let overlap = 0;
      for (const t of qTokens) {
        if (chunk.tokens.includes(t)) overlap += 1;
      }
      if (overlap === 0) continue;
      let score = overlap / qTokens.size;
      if (params.grade && Math.abs(doc.grade - params.grade) <= 1) score += 0.2;
      hits.push({
        documentId: doc.id,
        title: doc.title,
        subject: doc.subject,
        grade: doc.grade,
        topic: doc.topic,
        learningObjective: doc.learningObjective,
        source: doc.source,
        version: doc.version,
        excerpt: chunk.content.slice(0, 380),
        score: Number(score.toFixed(3)),
      });
    }
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, params.limit ?? 3);
}

/**
 * Нақты статистика — қорда жоқ материалды БАР деп ешқашан көрсетпейміз!
 */
export function getKnowledgeBaseStats() {
  let totalChunks = 0;
  const subjects = new Set<string>();
  const formats: Record<string, number> = { txt: 0, pdf: 0, docx: 0 };
  for (const doc of documents.values()) {
    totalChunks += doc.chunks.length;
    subjects.add(doc.subject);
    formats[doc.format] = (formats[doc.format] || 0) + 1;
  }
  return {
    totalDocuments: documents.size,
    totalChunks,
    subjectsCovered: Array.from(subjects),
    formats,
    vectorSearchEnabled: false,
    note:
      documents.size === 0
        ? "Білім қорына әлі мектеп материалдары жүктелген жоқ. Мұғалім/әкімші кабинетінен рұқсат етілген TXT/PDF/DOCX материалдарды қоса аласыз."
        : `${documents.size} нақты құжат индекстелген (${totalChunks} үзінді).`,
  };
}

export function listKnowledgeDocuments() {
  return Array.from(documents.values()).map(({ chunks, ...meta }) => ({
    ...meta,
    chunkCount: chunks.length,
  }));
}

export function deleteKnowledgeDocument(id: string): boolean {
  return documents.delete(id);
}
