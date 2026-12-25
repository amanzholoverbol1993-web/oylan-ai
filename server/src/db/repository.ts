import { getDbPool } from "./pool.js";
import type { HistoryItem } from "../orchestrator.js";

export interface UserRecord {
  id: string;
  name: string;
  grade: number;
  consentSource: "parent" | "school";
}

export async function createUserWithConsent(params: {
  name: string;
  grade: number;
  consentSource: "parent" | "school";
}): Promise<UserRecord> {
  const pool = getDbPool();
  const res = await pool.query(
    `insert into users (name, grade, consent_given, consent_source)
     values ($1, $2, true, $3)
     returning id, name, grade, consent_source`,
    [params.name.trim(), params.grade, params.consentSource]
  );
  const r = res.rows[0];
  return {
    id: r.id,
    name: r.name,
    grade: r.grade,
    consentSource: r.consent_source,
  };
}

export async function findUserById(id: string): Promise<UserRecord | null> {
  const pool = getDbPool();
  const res = await pool.query(
    `select id, name, grade, consent_source from users where id = $1`,
    [id]
  );
  if (res.rows.length === 0) return null;
  const r = res.rows[0];
  return {
    id: r.id,
    name: r.name,
    grade: r.grade,
    consentSource: r.consent_source,
  };
}

export async function getOrCreateConversation(
  userId: string,
  conversationId?: string
): Promise<{ id: string; failedAttempts: number }> {
  const pool = getDbPool();
  if (conversationId) {
    const existing = await pool.query(
      `select id, failed_attempts from conversations where id = $1 and user_id = $2`,
      [conversationId, userId]
    );
    if (existing.rows.length > 0) {
      return {
        id: existing.rows[0].id,
        failedAttempts: existing.rows[0].failed_attempts,
      };
    }
  }
  const created = await pool.query(
    `insert into conversations (user_id) values ($1) returning id, failed_attempts`,
    [userId]
  );
  return {
    id: created.rows[0].id,
    failedAttempts: created.rows[0].failed_attempts,
  };
}

export async function getConversationHistory(
  conversationId: string,
  userId: string,
  limit = 12
): Promise<HistoryItem[]> {
  const pool = getDbPool();
  const res = await pool.query(
    `select role, content from (
       select role, content, created_at
       from messages
       where conversation_id = $1 and user_id = $2
       order by created_at desc
       limit $3
     ) sub
     order by created_at asc`,
    [conversationId, userId, limit]
  );
  return res.rows.map((r) => ({ role: r.role, content: r.content }));
}

export async function saveMessage(params: {
  conversationId: string;
  userId: string;
  role: "user" | "assistant";
  content: string;
  hasImage?: boolean;
  skillsUsed?: string[];
}): Promise<void> {
  const pool = getDbPool();
  await pool.query(
    `insert into messages (conversation_id, user_id, role, content, has_image, skills_used)
     values ($1, $2, $3, $4, $5, $6)`,
    [
      params.conversationId,
      params.userId,
      params.role,
      params.content,
      Boolean(params.hasImage),
      params.skillsUsed ?? [],
    ]
  );
  await pool.query(`update conversations set updated_at = now() where id = $1`, [
    params.conversationId,
  ]);
}

export async function updateFailedAttempts(
  conversationId: string,
  userId: string,
  delta: number
): Promise<void> {
  const pool = getDbPool();
  if (delta === 0) {
    await pool.query(
      `update conversations set failed_attempts = 0 where id = $1 and user_id = $2`,
      [conversationId, userId]
    );
  } else {
    await pool.query(
      `update conversations set failed_attempts = greatest(0, failed_attempts + $1) where id = $2 and user_id = $3`,
      [delta, conversationId, userId]
    );
  }
}

export async function deleteUserHistory(userId: string): Promise<number> {
  const pool = getDbPool();
  const res = await pool.query(`delete from conversations where user_id = $1`, [userId]);
  return res.rowCount ?? 0;
}

export async function consumeDailyQuota(
  userId: string,
  limit: number
): Promise<{ allowed: boolean; used: number; remaining: number }> {
  const pool = getDbPool();
  const res = await pool.query(
    `insert into daily_usage (user_id, usage_date, request_count)
     values ($1, current_date, 1)
     on conflict (user_id, usage_date)
     do update set request_count = daily_usage.request_count + 1
     where daily_usage.request_count < $2
     returning request_count`,
    [userId, limit]
  );
  if (res.rows.length === 0) {
    return { allowed: false, used: limit, remaining: 0 };
  }
  const used = Number(res.rows[0].request_count);
  return { allowed: true, used, remaining: Math.max(0, limit - used) };
}

export async function getUserHistoryList(userId: string) {
  const pool = getDbPool();
  const res = await pool.query(
    `select c.id as conversation_id, m.role, m.content, m.has_image, m.skills_used, m.created_at
     from conversations c
     join messages m on m.conversation_id = c.id
     where c.user_id = $1
     order by m.created_at asc
     limit 100`,
    [userId]
  );
  return res.rows;
}
