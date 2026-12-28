// Gera assets/idiomas/{en,es}.json a partir de textos/*.txt.
// Cada linha: português ¦ inglês ¦ espanhol. Depois lista o que ainda não tem tradução.
// Uso: node ferramentas/idiomas/gerar.mjs
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const aqui = new URL('.', import.meta.url), raiz = new URL('../../', aqui);
const m = { exports: {} };
new Function('module', 'exports', readFileSync(new URL('assets/idiomas.js', raiz), 'utf8'))(m, m.exports);
const I = m.exports, saida = { en: { frases: {}, blocos: {} }, es: { frases: {}, blocos: {} } };
for (const f of ['frases', 'titulos', 'site', 'blocos']) {
  const grupo = f === 'blocos' ? 'blocos' : 'frases';
  readFileSync(new URL(`textos/${f}.txt`, aqui), 'utf8').split('\n').forEach((l, k) => {
    if (!l.trim() || l.startsWith('#')) return;
    const p = l.split('¦').map(x => x.trim());
    if (p.length !== 3 || p.some(x => !x)) throw new Error(`${f}.txt, linha ${k + 1}: precisa de três partes separadas por ¦`);
    const c = I.chave(p[0].replace(/<[^>]+>/g, ''));
    if (saida.en[grupo][c] && saida.en[grupo][c] !== p[1]) console.log('repetida com outra tradução:', f, k + 1, p[0].slice(0, 70));
    saida.en[grupo][c] = p[1]; saida.es[grupo][c] = p[2];
  });
}
for (const g of ['en', 'es']) writeFileSync(new URL(`assets/idiomas/${g}.json`, raiz), JSON.stringify(saida[g]));

// O que falta: títulos e descrições dos imóveis publicados.
const html = readFileSync(new URL('index.html', raiz), 'utf8');
const lista = JSON.parse(html.match(/const IMOVEIS = (\[.*?\]);?\n/s)[1]);
const textos = new Map();
const poe = (t, cod) => { t = t.replace(/&amp;/g, '&').replace(/&#x27;/g, "'").replace(/&quot;/g, '"').trim(); if (t && !textos.has(t)) textos.set(t, cod); };
for (const i of lista) {
  poe(i.titulo, i.codigoAR);
  const l = (i.descricao || '').split(/\n—/)[0].split('\n'); if (l[0] === l[0].toUpperCase()) l.shift();
  l.forEach(x => poe(x, i.codigoAR));
}
for (const d of readdirSync(new URL('imovel', raiz))) {
  let h; try { h = readFileSync(new URL(`imovel/${d}/index.html`, raiz), 'utf8'); } catch { continue; }
  if (!lista.some(i => i.codigoAR === d)) continue;
  for (const b of h.matchAll(/<(?:div class="(?:desc|cod|preco)"|ul class="feats"|h1)[^>]*>([\s\S]*?)<\/(?:div|ul|h1)>/g)) b[1].split(/<[^>]+>/).forEach(x => poe(x, d));
}
const lugares = new Set(lista.flatMap(i => [i.cidade, i.bairro]).filter(Boolean).map(I.chave)), falta = [];
for (const g of ['en', 'es']) {
  I.usar(g, saida[g]);
  for (const [t, c] of textos) if (/[a-zà-ú]{3}/i.test(t) && (I.busca(t) === null || / (em|à venda|quartos?|com) /i.test(I.busca(t))) && !lugares.has(I.chave(t))) falta.push(`${g} ${c} ${t}`);
}
console.log(`${Object.keys(saida.en.frases).length} frases, ${textos.size} textos conferidos, ${falta.length} sem tradução`);
falta.forEach(x => console.log(x));
