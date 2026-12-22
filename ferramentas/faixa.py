# -*- coding: utf-8 -*-
"""Remove a faixa verde de telefones antigos que vem gravada no rodapé das fotos do cadastro.
A faixa ocupa cerca de 6% da altura e só aparece nos imóveis mais novos. Sem faixa, a foto volta igual."""


def tem_faixa(im):
    im = im.convert("RGB")
    w, h = im.size
    y = int(h * .975)  # meio da faixa
    linhas = [y - max(1, h // 100), y, y + max(1, h // 100)]
    pts = [im.getpixel((int(w * k / 100), l)) for l in linhas for k in range(2, 62, 2)]
    verdes = sum(1 for r, g, b in pts if g > r + 30 and g > b + 12)
    brancos = sum(1 for r, g, b in pts if min(r, g, b) > 170)
    return (verdes + brancos) / len(pts) > .8 and verdes / len(pts) > .35 and brancos > 0


def sem_faixa(im):
    if not tem_faixa(im):
        return im
    w, h = im.size
    return im.crop((0, 0, w, int(h * .938)))
