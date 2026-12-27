// api/lead.js
// Recebe o formulario de contato do site (home e fichas de imovel) e grava
// o lead no arquivo leads/leads.json do repositorio privado de leads.
//
// Variaveis de ambiente necessarias (Vercel > Project > Settings > Environment Variables):
//   GITHUB_TOKEN        - fine-grained PAT com Contents:read/write no repo de leads
//   GITHUB_LEADS_REPO   - "angelorabelocorretor21-sys/rabelo-leads-site"
//   CRM_LEAD_URL        - endereco do CRM que recebe o contato (.../api/lead)
//   CRM_LEAD_CHAVE      - chave combinada com o CRM

const { alterarLeads } = require("./_lib/github");
const { criarLimite, ipDe } = require("./_lib/limite");

// Ate 5 contatos por IP; libera 10 minutos depois do ultimo aceito.
const envios = criarLimite(5, 10 * 60 * 1000);
const REPETIDO_MS = 24 * 60 * 60 * 1000;

// O navegador sempre informa de qual site veio o envio. Robo simples que chama
// a API direto nao informa, ou informa outro site.
function veioDoSite(req) {
  try {
    return new URL(req.headers.origin).host === req.headers.host;
  } catch (e) {
    return false;
  }
}

// Mesmo contato, imovel e mensagem nas ultimas 24 h (clique duplo ou robo).
function ehRepetido(leads, lead) {
  const digitos = (v) => String(v || "").replace(/\D/g, "");
  const desde = new Date(Date.now() - REPETIDO_MS).toISOString();
  return leads.some(
    (l) =>
      l.criado_em > desde &&
      digitos(l.telefone) === digitos(lead.telefone) &&
      l.imovel_codigo === lead.imovel_codigo &&
      l.mensagem === lead.mensagem
  );
}

function jsonResponse(res, status, body) {
  res.status(status).setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(body));
}

// Manda o contato para o CRM. Se o CRM nao responder em 6 s, o arquivo de leads
// continua sendo a reserva e o cliente nao percebe nada.
async function mandarAoCrm(lead) {
  const url = process.env.CRM_LEAD_URL;
  const chave = process.env.CRM_LEAD_CHAVE;
  if (!url || !chave) return false;
  try {
    const r = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-lead-chave": chave },
      body: JSON.stringify({
        nome: lead.nome,
        telefone: lead.telefone,
        email: lead.email,
        mensagem: lead.mensagem,
        imovelCodigo: lead.imovel_codigo,
        optInMarketing: lead.opt_in_marketing,
      }),
      signal: AbortSignal.timeout(6000),
    });
    if (!r.ok) console.error("CRM respondeu " + r.status);
    return r.ok;
  } catch (e) {
    console.error("CRM fora do ar: " + e.message);
    return false;
  }
}

function isValidPhone(v) {
  const digits = String(v || "").replace(/\D/g, "");
  return digits.length >= 10 && digits.length <= 13;
}

module.exports = async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "https://www.angelorabeloimoveis.com.br");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    res.status(204).end();
    return;
  }
  if (req.method !== "POST") {
    jsonResponse(res, 405, { ok: false, erro: "Método não permitido" });
    return;
  }

  if (!veioDoSite(req)) {
    jsonResponse(res, 403, { ok: false, erro: "Envio não reconhecido. Use o formulário do site ou o WhatsApp." });
    return;
  }

  let body = req.body;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch (e) {
      body = {};
    }
  }
  body = body || {};

  // Honeypot: campo invisível para humanos — se vier preenchido, é bot.
  if (body.website) {
    jsonResponse(res, 200, { ok: true });
    return;
  }

  const nome = String(body.nome || "").trim().slice(0, 200);
  const telefone = String(body.telefone || "").trim().slice(0, 40);
  const email = String(body.email || "").trim().slice(0, 200);
  const mensagem = String(body.mensagem || "").trim().slice(0, 2000);
  const optInMarketing = Boolean(body.optInMarketing);
  const imovelCodigo = String(body.imovelCodigo || "").trim().slice(0, 20) || null;
  const imovelTitulo = String(body.imovelTitulo || "").trim().slice(0, 300) || null;
  const paginaOrigem = String(body.paginaOrigem || "").trim().slice(0, 500) || null;
  const utmSource = String(body.utmSource || "").trim().slice(0, 100) || null;
  const utmCampaign = String(body.utmCampaign || "").trim().slice(0, 100) || null;

  if (!nome || !isValidPhone(telefone)) {
    jsonResponse(res, 400, { ok: false, erro: "Nome e telefone/WhatsApp válidos são obrigatórios." });
    return;
  }

  if (/https?:|www\./i.test(nome)) {
    jsonResponse(res, 400, { ok: false, erro: "Escreva só o seu nome, sem links." });
    return;
  }

  const ip = ipDe(req);
  const espera = envios.espera(ip);
  if (espera) {
    res.setHeader("Retry-After", String(espera));
    jsonResponse(res, 429, { ok: false, erro: "Recebemos vários envios seguidos. Aguarde 10 minutos ou fale pelo WhatsApp." });
    return;
  }

  const lead = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    nome,
    telefone,
    email: email || null,
    mensagem: mensagem || null,
    opt_in_marketing: optInMarketing,
    imovel_codigo: imovelCodigo,
    imovel_titulo: imovelTitulo,
    pagina_origem: paginaOrigem,
    utm_source: utmSource,
    utm_campaign: utmCampaign,
    criado_em: new Date().toISOString(),
    status: "novo",
  };

  const noCrm = mandarAoCrm(lead);
  try {
    let gravou = false;
    await alterarLeads((leads) => {
      gravou = !ehRepetido(leads, lead);
      if (!gravou) return null;
      leads.push(lead);
      return `Novo lead: ${nome}${imovelCodigo ? " - " + imovelCodigo : ""}`;
    });
    if (gravou) envios.contar(ip);
    await noCrm;
    jsonResponse(res, 200, { ok: true });
  } catch (err) {
    console.error(err);
    if (await noCrm) {
      envios.contar(ip);
      jsonResponse(res, 200, { ok: true });
      return;
    }
    jsonResponse(res, 500, {
      ok: false,
      erro: "Não foi possível registrar seu contato agora. Tente novamente ou use o WhatsApp.",
    });
  }
};
