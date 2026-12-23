// api/_lib/limite.js
// Contador por IP com prazo. Fica na memoria da funcao: cada instancia da
// Vercel conta em separado e zera ao reiniciar. E um freio, nao uma garantia.

function ipDe(req) {
  return req.headers["x-real-ip"] || "desconhecido"; // preenchido pela Vercel
}

function criarLimite(maximo, janelaMs) {
  const porIp = new Map();
  return {
    // Segundos que faltam para liberar; 0 = liberado.
    espera(ip) {
      const agora = Date.now();
      for (const [k, v] of porIp) if (v.expira <= agora) porIp.delete(k);
      const v = porIp.get(ip);
      return v && v.total >= maximo ? Math.ceil((v.expira - agora) / 1000) : 0;
    },
    contar(ip) {
      const v = porIp.get(ip);
      porIp.set(ip, { total: (v ? v.total : 0) + 1, expira: Date.now() + janelaMs });
    },
    zerar(ip) {
      porIp.delete(ip);
    },
  };
}

module.exports = { criarLimite, ipDe };
