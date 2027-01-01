// O plano perfeito — API da nuvem (Cloudflare Pages Function + D1 próprio,
// separado do Casa Cheia). POST /api/actions { action, args, token? }
// Senhas: PBKDF2-SHA256 com salt, nunca guardadas em texto. Sessões: token
// aleatório guardado só como hash. Muse não vê senhas nem dados dos usuários.

const enc = new TextEncoder();
const SESSION_DAYS = 180;
const MAX_VALUE = 2_000_000; // por chave (foto do perfil/jogo pode ser grande)
const MAX_BATCH = 6_000_000;

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}
function fail(error, code, status = 400) {
  return json({ ok: false, error, code: code || "ERROR" }, status);
}
function toHex(buf) {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function fromHex(hex) {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.substr(i * 2, 2), 16);
  return out;
}
async function sha256(text) {
  return toHex(await crypto.subtle.digest("SHA-256", enc.encode(text)));
}
async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: 100_000, hash: "SHA-256" }, key, 256);
  return `pbkdf2$100000$${toHex(salt)}$${toHex(bits)}`;
}
async function verifyPassword(password, stored) {
  const parts = String(stored || "").split("$");
  if (parts.length !== 4) return false;
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: fromHex(parts[2]), iterations: +parts[1] || 100_000, hash: "SHA-256" }, key, 256);
  const got = toHex(bits);
  if (got.length !== parts[3].length) return false;
  let diff = 0;
  for (let i = 0; i < got.length; i++) diff |= got.charCodeAt(i) ^ parts[3].charCodeAt(i);
  return diff === 0;
}
function newToken() {
  return toHex(crypto.getRandomValues(new Uint8Array(32)));
}
function cleanLogin(v) {
  // Normalização única do login (1.26.3): contas antigas podiam ter espaço,
  // acento e maiúscula ("@leonardo assis"). A chave na nuvem vira
  // "leonardo.assis" e digitar com espaço, ponto ou maiúscula entra na
  // mesma conta. Cadastro, login, recuperação e painel usam esta função.
  return String(v || "")
    .trim()
    .replace(/^@+/, "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, ".")
    .replace(/\.{2,}/g, ".")
    .replace(/^[._-]+|[._-]+$/g, "")
    .slice(0, 40)
    .replace(/[._-]+$/g, "");
}
function validLogin(login) {
  return /^[a-z0-9._-]{3,40}$/.test(login);
}
async function createSession(db, userId) {
  const token = newToken();
  const now = Date.now();
  await db.prepare("INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?,?,?,?)")
    .bind(await sha256(token), userId, now, now + SESSION_DAYS * 86400_000).run();
  return token;
}
async function requireUser(db, token) {
  if (!token || typeof token !== "string") return null;
  const row = await db.prepare(
    `SELECT u.id, u.login, u.name, u.is_owner FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > ?`).bind(await sha256(token), Date.now()).first();
  return row || null;
}
async function getSetting(db, key) {
  const row = await db.prepare("SELECT value FROM settings WHERE key = ?").bind(key).first();
  return row ? row.value : null;
}
async function requireOwner(db, token, masterKey) {
  const user = await requireUser(db, token);
  if (!user || !user.is_owner) return null;
  const hash = await getSetting(db, "owner_master_key_hash");
  if (!hash || !(await verifyPassword(String(masterKey || ""), hash))) return null;
  return user;
}
function publicUser(u) {
  return { login: u.login, name: u.name, isOwner: !!u.is_owner };
}

const actions = {
  async register(db, args) {
    const name = String(args.name || "").trim();
    const login = cleanLogin(args.login);
    const password = String(args.password || "");
    if (name.length < 2) return fail("Me conta seu nome com pelo menos 2 letras.");
    if (!validLogin(login)) return fail("Crie um login com pelo menos 3 caracteres. Espaço vira ponto: leonardo assis entra como @leonardo.assis.");
    if (password.length < 4) return fail("Sua senha precisa de pelo menos 4 caracteres.");
    const existing = await db.prepare("SELECT id FROM users WHERE login = ?").bind(login).first();
    if (existing) return fail("Esse login já existe na nuvem. Tente entrar com ele.", "LOGIN_EXISTS", 409);
    const id = crypto.randomUUID();
    await db.prepare("INSERT INTO users (id, login, name, password_hash, is_owner, created_at) VALUES (?,?,?,?,0,?)")
      .bind(id, login, name, await hashPassword(password), Date.now()).run();
    const token = await createSession(db, id);
    return json({ ok: true, result: { token, user: { login, name, isOwner: false } } });
  },

  async login(db, args) {
    const login = cleanLogin(args.login);
    const password = String(args.password || "");
    const now = Date.now();
    const fails = await db.prepare("SELECT COUNT(*) AS n FROM failed_logins WHERE login = ? AND ts > ?")
      .bind(login, now - 15 * 60_000).first();
    if (fails && fails.n >= 10) return fail("Muitas tentativas. Espere alguns minutos e tente de novo.", "RATE_LIMIT", 429);
    const user = await db.prepare("SELECT * FROM users WHERE login = ?").bind(login).first();
    if (!user) return fail("Não encontrei esse login na nuvem.", "USER_NOT_FOUND", 404);
    if (!(await verifyPassword(password, user.password_hash))) {
      await db.prepare("INSERT INTO failed_logins (login, ts) VALUES (?,?)").bind(login, now).run();
      return fail("Senha incorreta. Tente de novo.", "WRONG_PASSWORD", 401);
    }
    await db.prepare("DELETE FROM failed_logins WHERE login = ?").bind(login).run();
    const token = await createSession(db, user.id);
    return json({ ok: true, result: { token, user: publicUser(user) } });
  },

  async me(db, args, token) {
    const user = await requireUser(db, token);
    if (!user) return fail("Sessão expirada. Entre de novo.", "SESSION_EXPIRED", 401);
    return json({ ok: true, result: { user: publicUser(user) } });
  },

  async logout(db, args, token) {
    if (token) await db.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(await sha256(token)).run();
    return json({ ok: true, result: {} });
  },

  async changePassword(db, args, token) {
    const user = await requireUser(db, token);
    if (!user) return fail("Sessão expirada. Entre de novo.", "SESSION_EXPIRED", 401);
    const row = await db.prepare("SELECT password_hash FROM users WHERE id = ?").bind(user.id).first();
    if (!(await verifyPassword(String(args.currentPassword || ""), row.password_hash)))
      return fail("A senha atual não confere.", "WRONG_PASSWORD", 401);
    const next = String(args.newPassword || "");
    if (next.length < 4) return fail("A nova senha precisa de pelo menos 4 caracteres.");
    await db.prepare("UPDATE users SET password_hash = ? WHERE id = ?")
      .bind(await hashPassword(next), user.id).run();
    // Encerra as outras sessões; mantém a atual.
    await db.prepare("DELETE FROM sessions WHERE user_id = ? AND token_hash != ?")
      .bind(user.id, await sha256(token)).run();
    return json({ ok: true, result: {} });
  },

  async updateName(db, args, token) {
    const user = await requireUser(db, token);
    if (!user) return fail("Sessão expirada. Entre de novo.", "SESSION_EXPIRED", 401);
    const name = String(args.name || "").trim();
    if (name.length < 2) return fail("Nome muito curto.");
    await db.prepare("UPDATE users SET name = ? WHERE id = ?").bind(name, user.id).run();
    return json({ ok: true, result: { user: { login: user.login, name, isOwner: !!user.is_owner } } });
  },

  // Baixa todas as chaves sincronizadas do usuário.
  async pull(db, args, token) {
    const user = await requireUser(db, token);
    if (!user) return fail("Sessão expirada. Entre de novo.", "SESSION_EXPIRED", 401);
    const { results } = await db.prepare("SELECT key, value, updated_at FROM kv WHERE user_id = ?")
      .bind(user.id).all();
    return json({ ok: true, result: { items: results } });
  },

  // Sobe chaves alteradas. Conflito: por chave, vence o salvamento mais
  // recente (updated_at do cliente, limitado ao relógio do servidor).
  async push(db, args, token) {
    const user = await requireUser(db, token);
    if (!user) return fail("Sessão expirada. Entre de novo.", "SESSION_EXPIRED", 401);
    const items = Array.isArray(args.items) ? args.items : [];
    if (items.length > 100) return fail("Muitos itens de uma vez.");
    let total = 0;
    const accepted = [];
    const now = Date.now();
    for (const item of items) {
      const key = String(item.key || "");
      const value = typeof item.value === "string" ? item.value : null;
      let updatedAt = Math.floor(+item.updatedAt || 0);
      if (!/^opp_[a-z0-9_.]+$/.test(key)) continue; // login normalizado pode ter ponto (leonardo.assis)
      if (key === "opp_accounts_v1" || key === "opp_session_v1") continue;
      if (!key.endsWith("_" + user.login)) continue; // só as chaves do próprio usuário
      if (value !== null && value.length > MAX_VALUE) continue;
      total += value ? value.length : 0;
      if (total > MAX_BATCH) break;
      if (updatedAt > now + 5 * 60_000) updatedAt = now;
      if (updatedAt <= 0) updatedAt = now;
      const current = await db.prepare("SELECT updated_at FROM kv WHERE user_id = ? AND key = ?")
        .bind(user.id, key).first();
      if (current && current.updated_at > updatedAt) continue; // nuvem tem versão mais nova
      if (value === null) {
        await db.prepare("DELETE FROM kv WHERE user_id = ? AND key = ?").bind(user.id, key).run();
      } else {
        await db.prepare(
          `INSERT INTO kv (user_id, key, value, updated_at) VALUES (?,?,?,?)
           ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`)
          .bind(user.id, key, value, updatedAt).run();
      }
      accepted.push(key);
    }
    return json({ ok: true, result: { accepted, serverTime: now } });
  },

  // Recuperação: código de uso único liberado pelo Leonardo (dono do sistema).
  async redeemRecovery(db, args) {
    const login = cleanLogin(args.login);
    const code = String(args.code || "").trim().toUpperCase();
    const newPassword = String(args.newPassword || "");
    if (newPassword.length < 4) return fail("A nova senha precisa de pelo menos 4 caracteres.");
    const user = await db.prepare("SELECT * FROM users WHERE login = ?").bind(login).first();
    if (!user) return fail("Não encontrei esse login na nuvem.", "USER_NOT_FOUND", 404);
    const row = await db.prepare(
      "SELECT * FROM recovery_codes WHERE code_hash = ? AND user_id = ?")
      .bind(await sha256(code), user.id).first();
    if (!row || row.used_at || row.expires_at < Date.now())
      return fail("Código inválido, já usado ou vencido. Peça um novo ao suporte.", "BAD_CODE", 401);
    await db.prepare("UPDATE recovery_codes SET used_at = ? WHERE code_hash = ?")
      .bind(Date.now(), row.code_hash).run();
    await db.prepare("UPDATE users SET password_hash = ? WHERE id = ?")
      .bind(await hashPassword(newPassword), user.id).run();
    await db.prepare("DELETE FROM sessions WHERE user_id = ?").bind(user.id).run();
    const token = await createSession(db, user.id);
    return json({ ok: true, result: { token, user: publicUser(user) } });
  },

  // Leonardo assume o painel do dono com o código único de instalação e
  // cria a senha-mestra do painel.
  async ownerClaim(db, args, token) {
    const user = await requireUser(db, token);
    if (!user) return fail("Sessão expirada. Entre de novo.", "SESSION_EXPIRED", 401);
    const anyOwner = await db.prepare("SELECT id FROM users WHERE is_owner = 1").first();
    if (anyOwner) return fail("O painel do dono já foi assumido.", "ALREADY_CLAIMED", 409);
    const setupHash = await getSetting(db, "owner_setup_code_hash");
    const code = String(args.setupCode || "").trim().toUpperCase();
    if (!setupHash || (await sha256(code)) !== setupHash)
      return fail("Código de instalação não confere.", "BAD_CODE", 401);
    const master = String(args.masterKey || "");
    if (master.length < 6) return fail("A senha-mestra do painel precisa de pelo menos 6 caracteres.");
    await db.prepare("UPDATE users SET is_owner = 1 WHERE id = ?").bind(user.id).run();
    await db.prepare(
      `INSERT INTO settings (key, value) VALUES ('owner_master_key_hash', ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`)
      .bind(await hashPassword(master)).run();
    await db.prepare("DELETE FROM settings WHERE key = 'owner_setup_code_hash'").run();
    return json({ ok: true, result: { user: { login: user.login, name: user.name, isOwner: true } } });
  },

  async ownerListUsers(db, args, token) {
    const owner = await requireOwner(db, token, args.masterKey);
    if (!owner) return fail("Senha-mestra não confere ou você não é o dono do sistema.", "FORBIDDEN", 403);
    const { results } = await db.prepare(
      `SELECT u.login, u.name, u.is_owner, u.created_at,
              (SELECT MAX(updated_at) FROM kv WHERE user_id = u.id) AS last_sync
       FROM users u ORDER BY u.created_at`).all();
    return json({ ok: true, result: { users: results } });
  },

  async ownerReleaseRecovery(db, args, token) {
    const owner = await requireOwner(db, token, args.masterKey);
    if (!owner) return fail("Senha-mestra não confere ou você não é o dono do sistema.", "FORBIDDEN", 403);
    const login = cleanLogin(args.login);
    const user = await db.prepare("SELECT id, login, name FROM users WHERE login = ?").bind(login).first();
    if (!user) return fail("Não encontrei esse login na nuvem.", "USER_NOT_FOUND", 404);
    // Invalida códigos anteriores ainda não usados dessa pessoa.
    await db.prepare("UPDATE recovery_codes SET used_at = ? WHERE user_id = ? AND used_at IS NULL")
      .bind(Date.now(), user.id).run();
    const code = "OPP-" + toHex(crypto.getRandomValues(new Uint8Array(4))).toUpperCase();
    const now = Date.now();
    await db.prepare(
      "INSERT INTO recovery_codes (code_hash, user_id, created_at, expires_at) VALUES (?,?,?,?)")
      .bind(await sha256(code), user.id, now, now + 24 * 3600_000).run();
    return json({ ok: true, result: { code, login: user.login, name: user.name, expiresAt: now + 24 * 3600_000 } });
  },
};

export const onRequestPost = async ({ request, env }) => {
  let payload;
  try {
    payload = await request.json();
  } catch {
    return fail("Pedido inválido.", "BAD_REQUEST", 400);
  }
  const name = typeof payload.action === "string" ? payload.action : "";
  const handler = actions[name];
  if (!handler) return fail("Ação não encontrada.", "NOT_FOUND", 404);
  try {
    return await handler(env.DB, payload.args || {}, payload.token || null);
  } catch (error) {
    console.error("actions error", name, error);
    return fail("Algo deu errado. Tente de novo.", "INTERNAL", 500);
  }
};
