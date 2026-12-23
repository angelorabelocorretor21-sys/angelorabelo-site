// api/_lib/github.js
// Helper compartilhado para ler/gravar o arquivo leads/leads.json no
// repositorio privado configurado em GITHUB_LEADS_REPO.
// (redeploy trigger: forca a Vercel reler as variaveis de ambiente)

const crypto = require("node:crypto");
const { criarLimite, ipDe } = require("./limite");

const LEADS_PATH = "leads/leads.json";

async function githubRequest(path, options = {}) {
  const token = process.env.GITHUB_TOKEN;
  const repo = process.env.GITHUB_LEADS_REPO;
  if (!token || !repo) {
    throw new Error("GITHUB_TOKEN ou GITHUB_LEADS_REPO nao configurados");
  }
  const url = `https://api.github.com/repos/${repo}/${path}`;
  const resp = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  return resp;
}

async function readLeads() {
  const resp = await githubRequest(`contents/${LEADS_PATH}`);
  if (resp.status === 404) {
    return { leads: [], sha: null };
  }
  if (!resp.ok) {
    throw new Error(`Falha ao ler leads.json: ${resp.status}`);
  }
  const data = await resp.json();
  let base64 = data.content;
  if (data.encoding === "none") {
    // Acima de 1 MB o GitHub devolve "content" vazio: o conteudo vem pelo blob.
    const blob = await githubRequest(`git/blobs/${data.sha}`);
    if (!blob.ok) {
      throw new Error(`Falha ao ler leads.json (blob): ${blob.status}`);
    }
    base64 = (await blob.json()).content;
  }
  // Arquivo ilegivel NUNCA pode virar lista vazia: a gravacao seguinte
  // apagaria todos os leads. Melhor falhar e avisar.
  let leads;
  try {
    leads = JSON.parse(Buffer.from(base64, "base64").toString("utf-8"));
  } catch (e) {
    throw new Error("leads.json ilegivel; nada foi gravado");
  }
  if (!Array.isArray(leads)) {
    throw new Error("leads.json fora do formato esperado; nada foi gravado");
  }
  return { leads, sha: data.sha };
}

async function writeLeads(leads, sha, message) {
  const content = Buffer.from(JSON.stringify(leads, null, 2), "utf-8").toString("base64");
  const body = {
    message,
    content,
    ...(sha ? { sha } : {}),
  };
  const resp = await githubRequest(`contents/${LEADS_PATH}`, {
    method: "PUT",
    body: JSON.stringify(body),
  });
  if (!resp.ok) {
    const text = await resp.text();
    throw new Error(`Falha ao gravar leads.json: ${resp.status} ${text}`);
  }
}

// 5 senhas erradas bloqueiam o IP por 15 minutos. Nao substitui senha forte.
const tentativas = criarLimite(5, 15 * 60 * 1000);

function senhaConfere(recebida, esperada) {
  const hash = (v) => crypto.createHash("sha256").update(String(v)).digest();
  return crypto.timingSafeEqual(hash(recebida), hash(esperada));
}

// Confere a senha do painel. Se nao puder seguir, ja responde (401 ou 429) e
// devolve false.
function exigirAdmin(req, res) {
  const ip = ipDe(req);
  const espera = tentativas.espera(ip);
  if (espera) {
    res.setHeader("Retry-After", String(espera));
    res.status(429).json({ ok: false, erro: "Muitas tentativas. Aguarde 15 minutos e tente de novo." });
    return false;
  }

  // Aceita ADMIN_PASSWORD (nome padrao) ou SENHA_DE_ADMINISTRADOR (caso o
  // autocompletar do navegador tenha salvo a variavel com esse nome na Vercel).
  const esperada = process.env.ADMIN_PASSWORD || process.env.SENHA_DE_ADMINISTRADOR;
  const recebida =
    req.headers["x-admin-password"] || (req.headers["authorization"] || "").replace(/^Bearer /, "");
  if (esperada && recebida && senhaConfere(recebida, esperada)) {
    tentativas.zerar(ip);
    return true;
  }

  // Sem senha enviada nao e tentativa: nao conta para o bloqueio.
  if (recebida) tentativas.contar(ip);
  res.status(401).json({ ok: false, erro: "Senha inválida" });
  return false;
}

module.exports = { readLeads, writeLeads, exigirAdmin, LEADS_PATH };
