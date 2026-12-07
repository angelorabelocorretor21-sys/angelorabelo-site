#!/usr/bin/env python3
"""Copia os Reels para o site (assets/reels/).

Para cada vídeo recebido: comprime para 720x1280 (H.264, ~2-4 MB), tira uma capa JPG
e atualiza assets/reels/reels.json — a lista que o site lê (assets/reels.js).
Um vídeo por imóvel: um Reel novo do mesmo código substitui o anterior.

Vídeos no Cloudinary: com a variável CLOUDINARY_URL (cloudinary://chave:segredo@nuvem, guardada
como secret do GitHub), o MP4 vai para o Cloudinary (pasta reels/) e só a capa JPG fica no site.
Assim os vídeos não entram em cada publicação da Vercel. Sem a variável, tudo continua como antes.
--migrar envia para o Cloudinary os MP4 que ainda estão em assets/reels/ e tira-os do site.

Uso:
  site_videos.py --pasta <dir com reel.mp4 e resultado.json> [--pasta ...]
  site_videos.py --extra "AR-0060 2026-09-25 https://.../reel.mp4" [--extra ...]
  site_videos.py --migrar
"""
import argparse, hashlib, json, os, re, subprocess, sys, tempfile, time, urllib.error, urllib.parse, urllib.request, uuid

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DESTINO = os.path.join(RAIZ, "assets", "reels")
LISTA = os.path.join(DESTINO, "reels.json")
MAXIMO = 150  # guarda no máximo este número de vídeos (os mais antigos saem)
COD = re.compile(r"^AR-\d{4}$")
DATA = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def ler_lista():
    try:
        with open(LISTA, encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return []


def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError(" ".join(cmd[:3]) + ": " + r.stderr[-400:])
    return r.stdout


def _valor_chave():
    """CLOUDINARY_URL limpo: sem espaços, aspas ou 'CLOUDINARY_URL=' colado na frente."""
    v = re.sub(r"\s+", "", os.environ.get("CLOUDINARY_URL", "")).strip("\"'")
    if v.upper().startswith("CLOUDINARY_URL="):
        v = v[len("CLOUDINARY_URL="):].strip("\"'")
    return v


def nuvem():
    """(nuvem, chave, segredo) de CLOUDINARY_URL, ou None se não estiver configurado."""
    u = urllib.parse.urlparse(_valor_chave())
    if u.scheme.lower() != "cloudinary" or not (u.hostname and u.username and u.password):
        return None
    return u.hostname, urllib.parse.unquote(u.username), urllib.parse.unquote(u.password)


def o_que_falta():
    """Diz qual parte da chave falta, sem mostrar nenhum valor."""
    v = _valor_chave()
    if not v:
        return "a chave está vazia"
    if not v.lower().startswith("cloudinary://"):
        return "falta o começo cloudinary://"
    resto = v[len("cloudinary://"):]
    if "@" not in resto:
        return "falta o @ e o nome da nuvem no final"
    credenciais, nome = resto.rsplit("@", 1)
    if not nome:
        return "falta o nome da nuvem depois do @"
    if ":" not in credenciais:
        return "falta o dois-pontos entre a chave e o segredo"
    chave, segredo = credenciais.split(":", 1)
    if not chave:
        return "falta a Chave da API (antes do dois-pontos)"
    if not segredo:
        return "falta o Segredo da API (depois do dois-pontos)"
    return f"o formato não foi reconhecido ({len(v)} caracteres)"


def _assinar(params, segredo):
    base = "&".join(f"{k}={params[k]}" for k in sorted(params))
    return hashlib.sha1((base + segredo).encode()).hexdigest()


def _post(url, campos, arquivo=None):
    fronteira = uuid.uuid4().hex
    partes = []
    for k, v in campos.items():
        partes.append(f'--{fronteira}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode())
    if arquivo:
        with open(arquivo, "rb") as f:
            dados = f.read()
        partes.append((f'--{fronteira}\r\nContent-Disposition: form-data; name="file"; filename="{os.path.basename(arquivo)}"\r\n'
                       'Content-Type: video/mp4\r\n\r\n').encode() + dados + b"\r\n")
    corpo = b"".join(partes) + f"--{fronteira}--\r\n".encode()
    req = urllib.request.Request(url, data=corpo, headers={"Content-Type": f"multipart/form-data; boundary={fronteira}"})
    try:
        with urllib.request.urlopen(req, timeout=300) as r:
            return json.loads(r.read().decode())
    except urllib.error.HTTPError as e:
        try:
            msg = json.loads(e.read().decode()).get("error", {}).get("message", "")
        except Exception:
            msg = ""
        msg = re.sub(r"\d{6,}", "***", msg)  # não mostra números da chave no log
        raise Recusado(f"HTTP {e.code}: {msg or e.reason}") if e.code in (400, 401, 403) else e


class Recusado(Exception):
    """O Cloudinary recusou o pedido (chave ou assinatura erradas); tentar de novo não adianta."""


def enviar_cloudinary(mp4, codigo):
    """Envia o MP4 para o Cloudinary (reels/AR-XXXX) e devolve o link https, ou None."""
    cfg = nuvem()
    if not cfg:
        return None
    nome, chave, segredo = cfg
    params = {"public_id": f"reels/{codigo}", "overwrite": "true", "invalidate": "true",
              "timestamp": str(int(time.time()))}
    campos = dict(params, api_key=chave, signature=_assinar(params, segredo))
    for tentativa in (1, 2, 3):
        try:
            r = _post(f"https://api.cloudinary.com/v1_1/{nome}/video/upload", campos, mp4)
            url = r.get("secure_url", "")
            if url.startswith("https://"):
                return url
            print(f"{codigo}: Cloudinary não devolveu o link ({str(r)[:200]})")
        except Recusado:
            raise
        except Exception as e:
            print(f"{codigo}: envio ao Cloudinary falhou (tentativa {tentativa}): {e}")
        time.sleep(5 * tentativa)
    return None


def apagar_cloudinary(codigo):
    cfg = nuvem()
    if not cfg:
        return
    nome, chave, segredo = cfg
    params = {"public_id": f"reels/{codigo}", "invalidate": "true", "timestamp": str(int(time.time()))}
    try:
        _post(f"https://api.cloudinary.com/v1_1/{nome}/video/destroy",
              dict(params, api_key=chave, signature=_assinar(params, segredo)))
    except Exception as e:
        print(f"{codigo}: não consegui apagar do Cloudinary: {e}")


def para_nuvem(item):
    """Se o vídeo do item ainda está no site, manda para o Cloudinary e apaga o MP4 local."""
    mp4 = os.path.join(DESTINO, item["codigo"] + ".mp4")
    if not item.get("video", "").startswith("/assets/reels/") or not os.path.exists(mp4):
        return False
    try:
        url = enviar_cloudinary(mp4, item["codigo"])
    except Recusado as e:
        print(f"{item['codigo']}: o Cloudinary recusou o envio ({e}); o vídeo continua no site")
        return False
    if not url:
        return False
    item["video"] = url
    os.remove(mp4)
    return True


def converter(origem, codigo):
    os.makedirs(DESTINO, exist_ok=True)
    mp4 = os.path.join(DESTINO, codigo + ".mp4")
    jpg = os.path.join(DESTINO, codigo + ".jpg")
    tmp = mp4 + ".tmp.mp4"
    run(["ffmpeg", "-y", "-loglevel", "error", "-i", origem,
         "-vf", "scale=720:1280:force_original_aspect_ratio=decrease,pad=720:1280:(ow-iw)/2:(oh-ih)/2,fps=30",
         "-c:v", "libx264", "-preset", "slow", "-crf", "28", "-profile:v", "high", "-pix_fmt", "yuv420p",
         "-c:a", "aac", "-b:a", "96k", "-ac", "2", "-movflags", "+faststart", tmp])
    os.replace(tmp, mp4)
    run(["ffmpeg", "-y", "-loglevel", "error", "-ss", "1.2", "-i", mp4, "-frames:v", "1",
         "-vf", "scale=540:-2", "-q:v", "5", jpg])
    dur = float(run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", mp4]).strip() or 0)
    return round(dur, 1), os.path.getsize(mp4)


def adicionar(lista, codigo, data, origem):
    if not COD.match(codigo or "") or not DATA.match(data or ""):
        print(f"ignorado (código/data inválidos): {codigo} {data}")
        return False
    atual = next((x for x in lista if x["codigo"] == codigo), None)
    if atual and atual.get("data", "") >= data:
        print(f"{codigo}: já está no site (Reel de {atual['data']})")
        return False
    dur, tam = converter(origem, codigo)
    lista[:] = [x for x in lista if x["codigo"] != codigo]
    item = {"codigo": codigo, "data": data, "video": f"/assets/reels/{codigo}.mp4",
            "capa": f"/assets/reels/{codigo}.jpg", "duracao": dur}
    onde = "no Cloudinary" if para_nuvem(item) else "no site"
    lista.append(item)
    print(f"{codigo}: Reel de {data} adicionado ({dur}s, {tam/1e6:.1f} MB, vídeo {onde})")
    return True


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--pasta", action="append", default=[])
    ap.add_argument("--extra", action="append", default=[])
    ap.add_argument("--migrar", action="store_true", help="envia ao Cloudinary os MP4 que ainda estão no site")
    a = ap.parse_args()
    lista = ler_lista()
    mudou = False
    if a.migrar:
        if not nuvem():
            print(f"::error::A chave CLOUDINARY_URL está incompleta: {o_que_falta()}. Nada foi migrado.")
            return 1
        feitos = 0
        for item in lista:
            mp4 = os.path.join(DESTINO, item["codigo"] + ".mp4")
            if not item.get("video", "").startswith("/assets/reels/") or not os.path.exists(mp4):
                continue
            try:
                url = enviar_cloudinary(mp4, item["codigo"])
            except Recusado as e:
                print(f"::error::O Cloudinary recusou a chave ({e}). Confira o valor do CLOUDINARY_URL; nada foi migrado.")
                return 1
            if not url:
                if feitos == 0:
                    print("::error::O primeiro vídeo não subiu para o Cloudinary; parei sem mudar o site.")
                    return 1
                continue
            item["video"] = url
            os.remove(mp4)
            feitos += 1
            print(f"{item['codigo']}: vídeo migrado para o Cloudinary", flush=True)
        restantes = sum(1 for x in lista if x.get("video", "").startswith("/assets/reels/"))
        print(f"Migração: {feitos} vídeos enviados, {restantes} ainda no site")
        mudou |= feitos > 0
    for p in a.pasta:
        try:
            r = json.load(open(os.path.join(p, "resultado.json")))
            video = os.path.join(p, "reel.mp4")
            if r.get("ok") and os.path.exists(video):
                mudou |= adicionar(lista, r.get("codigo"), r.get("data"), video)
            else:
                print(f"{p}: sem Reel pronto")
        except Exception as e:
            print(f"{p}: {e}")
    for linha in a.extra:
        for item in re.split(r"[\n;]+", linha):
            partes = item.split()
            if len(partes) != 3:
                continue
            codigo, data, url = partes
            if not url.startswith("https://"):
                print(f"ignorado (link inválido): {item}")
                continue
            try:
                with tempfile.NamedTemporaryFile(suffix=".mp4", delete=False) as t:
                    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
                    t.write(urllib.request.urlopen(req, timeout=120).read())
                mudou |= adicionar(lista, codigo, data, t.name)
                os.unlink(t.name)
            except Exception as e:
                print(f"{codigo}: falhou ({e})")
    lista.sort(key=lambda x: (x["data"], x["codigo"]), reverse=True)
    for velho in lista[MAXIMO:]:
        if not velho.get("video", "").startswith("/"):
            apagar_cloudinary(velho["codigo"])
        for ext in (".mp4", ".jpg"):
            try:
                os.remove(os.path.join(DESTINO, velho["codigo"] + ext))
            except FileNotFoundError:
                pass
        mudou = True
    lista = lista[:MAXIMO]
    if mudou or not os.path.exists(LISTA):
        os.makedirs(DESTINO, exist_ok=True)
        with open(LISTA, "w", encoding="utf-8") as f:
            json.dump(lista, f, ensure_ascii=False, indent=1)
    print(f"{len(lista)} vídeos no site")


if __name__ == "__main__":
    sys.exit(main())
