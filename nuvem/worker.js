// Só passa por aqui o que não é arquivo do site: links curtos, formulário e página não encontrada.
const CRM = 'https://crm-rabelo.angelorabelo-corretor21.workers.dev';
const SEGURANCA = {
  'strict-transport-security': 'max-age=63072000',
  'x-content-type-options': 'nosniff', 'x-frame-options': 'SAMEORIGIN', 'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  'content-security-policy': "script-src 'self' 'unsafe-inline' https://www.googletagmanager.com; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'",
};
const json = (s, b, h = {}) => new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow', ...SEGURANCA, ...h } });
const ir = (url, s = 307) => new Response(null, { status: s, headers: { location: url, ...SEGURANCA } });

export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    if (u.protocol === 'http:' && !/^(localhost|127\.0\.0\.1)$/.test(u.hostname)) { u.protocol = 'https:'; return ir(u.href, 308); }
    const ar = u.pathname.match(/^\/ar-(\d{4})\/?$/i);
    if (ar) return ir(comBusca(`/imovel/AR-${ar[1]}/`, { utm_source: 'instagram', utm_medium: 'legenda', utm_campaign: 'AR-' + ar[1] }, u));
    if (/^\/bio\/?$/.test(u.pathname)) return ir(comBusca('/links/', { utm_source: 'instagram', utm_medium: 'bio' }, u));
    if (/^\/leads(\/|$)/.test(u.pathname)) return ir(CRM + '/');
    if (u.pathname === '/api/lead') return contato(req, env, u);
    if (u.pathname.startsWith('/api/')) return json(404, { ok: false, erro: 'Não encontrado' });
    const p = await env.ASSETS.fetch(new URL('/404', u));
    return new Response(req.method === 'HEAD' ? null : p.body, { status: 404, headers: { 'content-type': 'text/html; charset=utf-8', ...SEGURANCA } });
  },
  async scheduled(ev, env) { await reenviar(env); },
};

// Mantém o que o visitante já trazia no link (ex.: identificador de anúncio).
function comBusca(caminho, extra, u) {
  const q = new URLSearchParams(u.search);
  for (const [k, v] of Object.entries(extra)) q.set(k, v);
  return caminho + '?' + q;
}

async function contato(req, env, u) {
  if (req.method !== 'POST') return json(405, { ok: false, erro: 'Método não permitido' }, { allow: 'POST' });
  if (req.headers.get('origin') !== u.origin) return json(403, { ok: false, erro: 'Envio não reconhecido. Use o formulário do site ou o WhatsApp.' });
  const txt = await req.text();
  if (txt.length > 20000) return json(413, { ok: false, erro: 'Mensagem muito grande.' });
  let b = {};
  try { b = JSON.parse(txt) || {}; } catch (e) { /* segue vazio e cai na validação */ }
  if (b.website) return json(200, { ok: true }); // campo escondido: só robô preenche
  const c = (v, n) => String(v || '').trim().slice(0, n), dig = String(b.telefone || '').replace(/\D/g, '');
  const lead = { nome: c(b.nome, 200), telefone: c(b.telefone, 40), email: c(b.email, 200), mensagem: c(b.mensagem, 2000), imovelCodigo: c(b.imovelCodigo, 20), optInMarketing: !!b.optInMarketing, imovelTitulo: c(b.imovelTitulo, 300), paginaOrigem: c(b.paginaOrigem, 500), utmSource: c(b.utmSource, 100), utmCampaign: c(b.utmCampaign, 100) };
  if (!lead.nome || dig.length < 10 || dig.length > 13) return json(400, { ok: false, erro: 'Nome e telefone/WhatsApp válidos são obrigatórios.' });
  if (/https?:|www\./i.test(lead.nome)) return json(400, { ok: false, erro: 'Escreva só o seu nome, sem links.' });

  // Reserva primeiro, CRM depois: se um dos dois falhar, o contato não se perde.
  let id = null;
  try {
    const ip = await resumo((req.headers.get('cf-connecting-ip') || '') + (env.LEAD_CHAVE || '')), agora = Date.now();
    const n = await env.DB.prepare('SELECT COUNT(*) n FROM contatos WHERE ip = ? AND em > ?').bind(ip, agora - 6e5).first('n');
    if (n >= 5) return json(429, { ok: false, erro: 'Recebemos vários envios seguidos. Aguarde 10 minutos ou fale pelo WhatsApp.' }, { 'retry-after': '600' });
    id = (await env.DB.prepare('INSERT INTO contatos (dados, ip, em) VALUES (?, ?, ?)').bind(JSON.stringify(lead), ip, agora).run()).meta.last_row_id;
  } catch (e) { console.error('Reserva fora do ar: ' + e.message); }
  const foi = await mandarAoCrm(env, lead);
  if (foi && id) await env.DB.prepare('UPDATE contatos SET no_crm = 1 WHERE id = ?').bind(id).run().catch(e => console.error(e.message));
  return foi || id ? json(200, { ok: true }) : json(500, { ok: false, erro: 'Não foi possível registrar seu contato agora. Tente novamente ou use o WhatsApp.' });
}

async function resumo(t) {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))].slice(0, 16).map(x => x.toString(16).padStart(2, '0')).join('');
}

async function mandarAoCrm(env, lead) {
  try {
    const r = await env.CRM.fetch(CRM + '/api/lead', { method: 'POST', headers: { 'content-type': 'application/json', 'x-lead-chave': env.LEAD_CHAVE || '' }, body: JSON.stringify(lead), signal: AbortSignal.timeout(6000) });
    if (!r.ok) console.error('CRM respondeu ' + r.status);
    return r.ok;
  } catch (e) { console.error('CRM fora do ar: ' + e.message); return false; }
}

// A cada 15 minutos: manda ao CRM o que ficou na reserva e limpa o que já não é preciso guardar.
async function reenviar(env) {
  const { results } = await env.DB.prepare('SELECT id, dados FROM contatos WHERE no_crm = 0 ORDER BY tentativas, em LIMIT 20').all();
  for (const r of results) {
    const foi = await mandarAoCrm(env, JSON.parse(r.dados));
    await env.DB.prepare('UPDATE contatos SET no_crm = ?, tentativas = tentativas + 1 WHERE id = ?').bind(foi ? 1 : 0, r.id).run();
  }
  await env.DB.batch([
    env.DB.prepare('UPDATE contatos SET ip = NULL WHERE ip IS NOT NULL AND em < ?').bind(Date.now() - 864e5),
    env.DB.prepare('DELETE FROM contatos WHERE no_crm = 1 AND em < ?').bind(Date.now() - 90 * 864e5),
  ]);
}
