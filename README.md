# Angelo Rabêlo Imóveis — site oficial

## Hospedagem na Cloudflare

- Worker `site-rabelo` (`wrangler.jsonc`): os arquivos do site são servidos direto; `nuvem/worker.js` cuida dos links curtos, do formulário e da página não encontrada.
- Cada envio para a `main` publica sozinho. `_headers` guarda os cabeçalhos e `.assetsignore` o que não vai ao ar.
- Durante a mudança, a Vercel continua publicando em paralelo.
