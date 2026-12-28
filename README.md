# Angelo Rabêlo Imóveis — site oficial

## Hospedagem na Cloudflare

- Worker `site-rabelo` (`wrangler.jsonc`): os arquivos do site são servidos direto; `nuvem/worker.js` cuida dos links curtos, do formulário e da página não encontrada.
- Cada envio para a `main` publica sozinho. `_headers` guarda os cabeçalhos e `.assetsignore` o que não vai ao ar.
- Durante a mudança, a Vercel continua publicando em paralelo.

## Três idiomas
- Bandeiras no topo (português, inglês, espanhol). `assets/idiomas.js` troca os textos na tela; o conteúdo original continua só em português, então o botão Publicar do CRM não muda.
- Traduções em `ferramentas/idiomas/textos/*.txt`. Depois de publicar um imóvel novo, rode `node ferramentas/idiomas/gerar.mjs`: ele lista as frases sem tradução e atualiza `assets/idiomas/{en,es}.json`.
- Link direto em outro idioma: acrescente `?lang=en` ou `?lang=es`.
