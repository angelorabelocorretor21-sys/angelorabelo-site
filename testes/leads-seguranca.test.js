// Rodar: node --test testes/*.test.js   (não acessa a internet nem os leads reais)
const test = require("node:test");
const assert = require("node:assert");

process.env.GITHUB_TOKEN = "teste";
process.env.GITHUB_LEADS_REPO = "teste/teste";
process.env.ADMIN_PASSWORD = "senha-de-teste";
console.error = () => {};

const b64 = (s) => Buffer.from(s, "utf-8").toString("base64");
const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status });

// GitHub falso: responde às leituras e guarda o que foi gravado.
function githubFalso({ contents, blob }) {
  const gravados = [];
  global.fetch = async (url, op = {}) => {
    if (op.method === "PUT") {
      const b = JSON.parse(op.body);
      gravados.push({ sha: b.sha, leads: JSON.parse(Buffer.from(b.content, "base64").toString("utf-8")) });
      return json({});
    }
    if (String(url).includes("/git/blobs/")) return blob ? blob() : json({}, 404);
    return contents();
  };
  return gravados;
}

// Carrega o módulo do zero (zera o contador de tentativas).
function carregar(nome) {
  for (const k of Object.keys(require.cache)) if (k.includes("/api/")) delete require.cache[k];
  return require("../api/" + nome);
}

async function chamar(handler, { method = "GET", headers = {}, body } = {}) {
  const r = { code: 200, headers: {}, body: null };
  const res = {
    status(c) { r.code = c; return res; },
    setHeader(k, v) { r.headers[k.toLowerCase()] = v; return res; },
    json(o) { r.body = o; },
    end(s) { r.body = s ? JSON.parse(s) : null; },
  };
  await handler({ method, headers, body }, res);
  return r;
}

const doSite = { host: "www.exemplo.com.br", origin: "https://www.exemplo.com.br" };
const novo = { method: "POST", headers: doSite, body: { nome: "Teste", telefone: "81900000000" } };

test("lead novo é acrescentado à lista existente", async () => {
  const g = githubFalso({ contents: () => json({ content: b64('[{"id":"1"}]'), encoding: "base64", sha: "a", size: 12 }) });
  assert.equal((await chamar(carregar("lead"), novo)).code, 200);
  assert.equal(g[0].leads.length, 2);
  assert.equal(g[0].sha, "a");
});

test("primeiro lead cria o arquivo", async () => {
  const g = githubFalso({ contents: () => json({}, 404) });
  assert.equal((await chamar(carregar("lead"), novo)).code, 200);
  assert.equal(g[0].leads.length, 1);
});

test("arquivo ilegível: recusa e NÃO grava por cima", async () => {
  for (const ruim of ['[{"id":"1"', '{"id":"1"}', ""]) {
    const g = githubFalso({ contents: () => json({ content: b64(ruim), encoding: "base64", sha: "a", size: ruim.length }) });
    assert.equal((await chamar(carregar("lead"), novo)).code, 500);
    assert.equal(g.length, 0);
  }
});

test("arquivo acima de 1 MB: lê pelo blob e preserva os leads", async () => {
  const g = githubFalso({
    contents: () => json({ content: "", encoding: "none", sha: "a", size: 2000000 }),
    blob: () => json({ content: b64('[{"id":"1"},{"id":"2"}]'), encoding: "base64" }),
  });
  assert.equal((await chamar(carregar("lead"), novo)).code, 200);
  assert.equal(g[0].leads.length, 3);
});

test("arquivo acima de 1 MB com falha na leitura: não grava", async () => {
  const g = githubFalso({
    contents: () => json({ content: "", encoding: "none", sha: "a", size: 2000000 }),
    blob: () => json({}, 500),
  });
  assert.equal((await chamar(carregar("lead"), novo)).code, 500);
  assert.equal(g.length, 0);
});

const com = (senha, ip) => ({ headers: { "x-admin-password": senha, "x-real-ip": ip } });
const listaVazia = { contents: () => json({ content: b64("[]"), encoding: "base64", sha: "a", size: 2 }) };

test("senha certa entra; errada ou ausente não", async () => {
  githubFalso(listaVazia);
  const h = carregar("leads");
  assert.equal((await chamar(h, com("senha-de-teste", "1.1.1.1"))).code, 200);
  assert.equal((await chamar(h, com("errada", "1.1.1.1"))).code, 401);
  assert.equal((await chamar(h, { headers: { "x-real-ip": "1.1.1.1" } })).code, 401);
  assert.equal((await chamar(h, { headers: { authorization: "Bearer senha-de-teste" } })).code, 200);
});

for (const [nome, method] of [["leads", "GET"], ["lead-status", "POST"]]) {
  test(`${nome}: 5 erros bloqueiam o IP por 15 min, sem afetar os outros`, async (t) => {
    t.mock.timers.enable({ apis: ["Date"], now: 1e12 });
    githubFalso(listaVazia);
    const h = carregar(nome);
    const tenta = (s, ip) => chamar(h, { method, ...com(s, ip) });
    for (let i = 0; i < 5; i++) assert.equal((await tenta("errada", "2.2.2.2")).code, 401);
    const b = await tenta("senha-de-teste", "2.2.2.2");
    assert.equal(b.code, 429);
    assert.ok(Number(b.headers["retry-after"]) > 0);
    assert.ok(![401, 429].includes((await tenta("senha-de-teste", "3.3.3.3")).code));
    t.mock.timers.tick(15 * 60 * 1000 + 1);
    assert.ok(![401, 429].includes((await tenta("senha-de-teste", "2.2.2.2")).code));
  });
}

test("acertar a senha zera os erros", async () => {
  githubFalso(listaVazia);
  const h = carregar("leads");
  for (let r = 0; r < 2; r++) {
    for (let i = 0; i < 4; i++) assert.equal((await chamar(h, com("errada", "4.4.4.4"))).code, 401);
    assert.equal((await chamar(h, com("senha-de-teste", "4.4.4.4"))).code, 200);
  }
});

// GitHub falso que guarda o que foi gravado e devolve na leitura seguinte.
function githubComMemoria() {
  let leads = [];
  global.fetch = async (url, op = {}) => {
    if (op.method === "PUT") {
      leads = JSON.parse(Buffer.from(JSON.parse(op.body).content, "base64").toString("utf-8"));
      return json({});
    }
    return json({ content: b64(JSON.stringify(leads)), encoding: "base64", sha: "a" });
  };
  return () => leads;
}
const envio = (extra = {}, ip = "5.5.5.5") => ({
  method: "POST",
  headers: { ...doSite, "x-real-ip": ip },
  body: { ...novo.body, ...extra },
});

test("formulário: recusa envio que não veio do site", async () => {
  const leads = githubComMemoria();
  const h = carregar("lead");
  for (const origin of [undefined, "null", "https://outro.com"]) {
    assert.equal((await chamar(h, { ...novo, headers: { ...doSite, origin } })).code, 403);
  }
  assert.equal(leads().length, 0);
});

test("formulário: recusa link no lugar do nome", async () => {
  const leads = githubComMemoria();
  assert.equal((await chamar(carregar("lead"), envio({ nome: "Ganhe https://x.com" }))).code, 400);
  assert.equal(leads().length, 0);
});

test("formulário: repetido não duplica; outro imóvel ou mensagem é gravado", async () => {
  const leads = githubComMemoria();
  const h = carregar("lead");
  await chamar(h, envio());
  assert.equal((await chamar(h, envio({ telefone: "(81) 90000-0000" }))).code, 200);
  assert.equal(leads().length, 1);
  await chamar(h, envio({ imovelCodigo: "AR-0001" }));
  await chamar(h, envio({ mensagem: "Quero visitar" }));
  assert.equal(leads().length, 3);
});

test("formulário: 6º envio seguido do mesmo IP espera 10 min; outros IPs seguem", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: 1e12 });
  const leads = githubComMemoria();
  const h = carregar("lead");
  for (let i = 0; i < 5; i++) assert.equal((await chamar(h, envio({ mensagem: "m" + i }))).code, 200);
  assert.equal((await chamar(h, envio({ mensagem: "m5" }))).code, 429);
  assert.equal((await chamar(h, envio({ mensagem: "m6" }, "6.6.6.6"))).code, 200);
  t.mock.timers.tick(10 * 60 * 1000 + 1);
  assert.equal((await chamar(h, envio({ mensagem: "m5" }))).code, 200);
  assert.equal(leads().length, 7);
});

test("dois contatos no mesmo instante: tenta de novo e preserva os dois", async () => {
  let lidas = 0, puts = 0, salvo;
  global.fetch = async (url, op = {}) => {
    if (op.method === "PUT") {
      if (++puts === 1) return json({}, 409);
      salvo = JSON.parse(op.body);
      return json({});
    }
    return json(++lidas === 1
      ? { content: b64("[]"), encoding: "base64", sha: "a" }
      : { content: b64('[{"id":"outro"}]'), encoding: "base64", sha: "b" });
  };
  assert.equal((await chamar(carregar("lead"), novo)).code, 200);
  const l = JSON.parse(Buffer.from(salvo.content, "base64").toString("utf-8"));
  assert.equal(salvo.sha, "b");
  assert.deepEqual([l.length, l[0].id, l[1].nome], [2, "outro", "Teste"]);
});

test("mudança de status grava só o contato certo; código inexistente não grava", async () => {
  const lista = { contents: () => json({ content: b64('[{"id":"1","nome":"A","status":"novo"},{"id":"2","nome":"B","status":"novo"}]'), encoding: "base64", sha: "a" }) };
  const pede = (id) => ({ method: "POST", headers: { "x-admin-password": "senha-de-teste", "x-real-ip": "9.9.9.9" }, body: { id, status: "contatado" } });
  let g = githubFalso(lista);
  assert.equal((await chamar(carregar("lead-status"), pede("2"))).code, 200);
  assert.deepEqual(g[0].leads.map((l) => l.status), ["novo", "contatado"]);
  g = githubFalso(lista);
  assert.equal((await chamar(carregar("lead-status"), pede("9"))).code, 404);
  assert.equal(g.length, 0);
});
