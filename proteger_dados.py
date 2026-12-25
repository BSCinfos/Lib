#!/usr/bin/env python3
"""
proteger_dados.py — protege data/historico_bruto.csv e users.js no repositório público.

COMO FUNCIONA
  * data/historico_bruto.csv fica no repositório apenas CRIPTOGRAFADO (data/historico_bruto.enc, AES-256-GCM).
    O formato BSC2 compacta com gzip antes da criptografia; BSC1 antigo continua sendo lido.
  * users.js não guarda mais senhas: guarda só o hash (PBKDF2-SHA256, 200 mil iterações) e uma cópia
    da chave dos dados "embrulhada" com a senha de cada usuário. Ao entrar no site, o navegador
    deriva a chave a partir da senha, abre a chave dos dados e decifra o CSV na memória.
  * O bot (GitHub Actions) decifra o CSV antes de rodar o gerador e cifra de novo antes do commit,
    usando o Secret DATA_KEY.

COMANDOS
  python proteger_dados.py chave                       gera uma chave nova (base64) para o Secret DATA_KEY
  python proteger_dados.py criptografar                data/historico_bruto.csv -> data/historico_bruto.enc
  python proteger_dados.py descriptografar             data/historico_bruto.enc -> data/historico_bruto.csv
  python proteger_dados.py usuarios                    data/usuarios_senhas.json -> users.js

A chave é lida da variável de ambiente DATA_KEY (nunca commite a chave nem data/usuarios_senhas.json).
"""
import argparse
import base64
import gzip
import hashlib
import json
import os
import sys

from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC

ITERACOES = 200_000
MAGIC_V1 = b"BSC1"
MAGIC = b"BSC2"  # gzip antes de AES-GCM para reduzir o histórico publicado
# Senha pública do período de teste grátis (30 min). Quem inicia o teste recebe acesso aos dados;
# para BLOQUEAR dados no teste, rode "usuarios --sem-teste" e remova o botão de teste do login.html.
SENHA_TESTE = "bsc-teste-gratis-v1"


def b64(b: bytes) -> str:
    return base64.b64encode(b).decode("ascii")


def ub64(s: str) -> bytes:
    return base64.b64decode(s.encode("ascii"))


def kdf(senha: str, sal: bytes) -> bytes:
    return PBKDF2HMAC(algorithm=hashes.SHA256(), length=32, salt=sal, iterations=ITERACOES).derive(senha.encode("utf-8"))


def carregar_chave() -> bytes:
    bruta = os.environ.get("DATA_KEY", "").strip()
    if not bruta:
        sys.exit("ERRO: defina a variável de ambiente DATA_KEY (rode 'chave' para gerar uma).")
    chave = ub64(bruta)
    if len(chave) != 32:
        sys.exit("ERRO: DATA_KEY deve ter 32 bytes em base64.")
    return chave


def uid(usuario: str) -> str:
    return hashlib.sha256(("bsc|" + usuario).encode("utf-8")).hexdigest()


def embrulhar(senha: str, chave_dados: bytes) -> dict:
    sal_w, iv = os.urandom(16), os.urandom(12)
    kw = kdf(senha, sal_w)
    return {"sw": b64(sal_w), "iv": b64(iv), "wk": b64(AESGCM(kw).encrypt(iv, chave_dados, None))}


def cmd_chave(_):
    print(b64(os.urandom(32)))


def cmd_criptografar(a):
    chave = carregar_chave()
    if not os.path.exists(a.entrada):
        sys.exit(f"ERRO: {a.entrada} não encontrado.")
    with open(a.entrada, "rb") as f:
        texto = f.read()
    # Históricos CSV têm muitas repetições e são compactados antes da
    # criptografia. Registros JSON pequenos continuam no formato BSC1 para
    # manter compatibilidade com leitores de cadastro privado já publicados.
    compactar = a.entrada.lower().endswith(".csv")
    payload = gzip.compress(texto, compresslevel=6, mtime=0) if compactar else texto
    formato = MAGIC if compactar else MAGIC_V1
    iv = os.urandom(12)
    saida = formato + iv + AESGCM(chave).encrypt(iv, payload, None)
    tmp = a.saida + ".tmp"
    with open(tmp, "wb") as f:
        f.write(saida)
    os.replace(tmp, a.saida)
    print(f"[OK] {a.entrada} ({len(texto)} bytes) -> {a.saida} ({len(saida)} bytes)")


def cmd_descriptografar(a):
    chave = carregar_chave()
    if not os.path.exists(a.saida):
        print(f"[AVISO] {a.saida} não existe; nada para descriptografar.")
        return
    with open(a.saida, "rb") as f:
        bruto = f.read()
    formato = bruto[:4]
    if formato not in (MAGIC_V1, MAGIC):
        sys.exit("ERRO: arquivo criptografado inválido (cabeçalho).")
    iv, ct = bruto[4:16], bruto[16:]
    try:
        texto = AESGCM(chave).decrypt(iv, ct, None)
        if formato == MAGIC:
            texto = gzip.decompress(texto)
    except Exception:
        sys.exit("ERRO: DATA_KEY incorreta, arquivo corrompido ou compressão inválida.")
    tmp = a.entrada + ".tmp"
    with open(tmp, "wb") as f:
        f.write(texto)
    os.replace(tmp, a.entrada)
    print(f"[OK] {a.saida} -> {a.entrada} ({len(texto)} bytes)")


def cmd_usuarios(a):
    chave = carregar_chave()
    if not os.path.exists(a.usuarios):
        sys.exit(f"ERRO: {a.usuarios} não encontrado. Formato: {{\"usuario\": \"senha\", ...}}")
    with open(a.usuarios, encoding="utf-8") as f:
        contas = json.load(f)
    lista = []
    for usuario, senha in contas.items():
        if len(senha) < 8:
            print(f"[AVISO] senha curta para '{usuario}' (use 12+ caracteres).")
        sal_a = os.urandom(16)
        item = {"u": uid(usuario), "sa": b64(sal_a), "h": b64(kdf(senha, sal_a))}
        item.update(embrulhar(senha, chave))
        # nome do usuário cifrado com a chave dos dados: só quem já entrou consegue listar os nomes na página admin.html
        iv_n = os.urandom(12)
        item["n"] = {"iv": b64(iv_n), "ct": b64(AESGCM(chave).encrypt(iv_n, usuario.encode("utf-8"), None))}
        lista.append(item)
    conteudo = {"v": 2, "iter": ITERACOES, "users": lista}
    if not a.sem_teste:
        conteudo["trial"] = embrulhar(SENHA_TESTE, chave)
    js = (
        "// Gerado por proteger_dados.py — não contém senhas, só hashes e chaves embrulhadas.\n"
        "window.BSC_USERS_V2 = " + json.dumps(conteudo, indent=1) + ";\n"
    )
    with open(a.saida_users, "w", encoding="utf-8") as f:
        f.write(js)
    print(f"[OK] {a.saida_users} gerado com {len(lista)} usuário(s){' (sem teste grátis)' if a.sem_teste else ''}.")


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--entrada", default="data/historico_bruto.csv")
    p.add_argument("--saida", default="data/historico_bruto.enc")
    p.add_argument("--usuarios", default="data/usuarios_senhas.json")
    p.add_argument("--saida-users", default="users.js")
    p.add_argument("--sem-teste", action="store_true")
    p.add_argument("comando", choices=["chave", "criptografar", "descriptografar", "usuarios"])
    a = p.parse_args()
    {"chave": cmd_chave, "criptografar": cmd_criptografar, "descriptografar": cmd_descriptografar, "usuarios": cmd_usuarios}[a.comando](a)


if __name__ == "__main__":
    main()
