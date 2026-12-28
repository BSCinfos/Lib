import requests
import pandas as pd
import os
import json
import time
from datetime import datetime, timedelta, timezone
import re
from collections import Counter

# =============================================================================
# CONFIGURAÇÃO GERAL
# =============================================================================
# Duas chaves da API pública do Brawl Stars, revezadas a cada execução.
# Cadastre nos Secrets do repositório: BRAWL_STARS_API_KEY_1 e BRAWL_STARS_API_KEY_2
# (BRAWL_STARS_API_KEY continua aceita como chave 1 por compatibilidade).
# O GitHub Actions agenda uma leitura a cada 20 minutos, no horário de São Paulo.
# Execuções por push/manual sem força respeitam o intervalo desde o início da última leitura.
# Com duas chaves, alterna a chave a cada leitura.
INTERVALO_LEITURA_MIN = int(os.getenv("INTERVALO_LEITURA_MIN", "20") or 20)
ARQUIVO_STATUS_BOT = "data/status_bot.json"
INICIO_LEITURA_EPOCH = None
CHAVES_API = [
    k for k in (
        os.getenv("BRAWL_STARS_API_KEY_1", "").strip() or os.getenv("BRAWL_STARS_API_KEY", "").strip(),
        os.getenv("BRAWL_STARS_API_KEY_2", "").strip(),
    ) if k
]

def escolher_chave():
    """Alterna com base na última leitura concluída, não no relógio do runner."""
    if not CHAVES_API:
        return 0, ""
    if len(CHAVES_API) == 1:
        return 1, CHAVES_API[0]
    ultima_chave = 0
    try:
        with open(ARQUIVO_STATUS_BOT, "r", encoding="utf-8") as arquivo:
            status = json.load(arquivo)
            ultima_chave = int(status.get("chave", 0) or 0)
    except (OSError, ValueError, TypeError):
        pass
    proxima_chave = 2 if ultima_chave == 1 else 1
    return proxima_chave, CHAVES_API[proxima_chave - 1]

CHAVE_ATUAL_NUM, API_KEY = escolher_chave()

# IP FIXO via proxy da RoyaleAPI.
# Todas as requisições saem pelo IP fixo 45.79.218.79, que é o IP que deve estar
# cadastrado na chave (token) em https://developer.brawlstars.com.
# Assim o workflow roda em qualquer runner do GitHub Actions, mesmo com IP dinâmico.
PROXY_URL = "https://bsproxy.royaleapi.dev/v1"
IP_FIXO_PROXY = "45.79.218.79"

ARQUIVO_BRUTO = "data/historico_bruto.csv"
ARQUIVO_BANS = "bans_matcherino.csv"
ARQUIVO_ROSTERS = "data/rosters.json"
ARQUIVO_ROSTERS_REGISTRADOS = "data/rosters_registrados.json"

ARQUIVO_TIMES_PRIVADOS = "data/times_privados.json"
ARQUIVO_HISTORICO_PRIVADOS = "data/historico_bruto_privados.csv"

def carregar_times_privados():
    tags, times = {}, []
    if not os.path.exists(ARQUIVO_TIMES_PRIVADOS):
        print(f"[PRIVADOS] {ARQUIVO_TIMES_PRIVADOS} não encontrado.")
        return tags, times
    with open(ARQUIVO_TIMES_PRIVADOS, "r", encoding="utf-8") as arquivo:
        dados = json.load(arquivo)
    for time_info in dados.get("times", []):
        nome = str(time_info.get("nome") or time_info.get("nome_time") or "Time privado").strip()
        time_id = str(time_info.get("id") or time_info.get("id_time") or nome).strip()
        owner = str(time_info.get("owner") or "").strip().lower()
        regiao = str(time_info.get("regiao") or "SA").upper()
        anchor = str(time_info.get("anchor") or time_info.get("playerTag") or time_info.get("player_tag") or "").strip().upper()
        roster = time_info.get("roster") or time_info.get("jogadores") or []
        time_tags = []
        fontes = list(roster) if isinstance(roster, list) else []
        if anchor:
            fontes.append({"tag": anchor})
        for jogador in fontes:
            tag = str(jogador.get("tag") if isinstance(jogador, dict) else jogador).strip().upper()
            if tag and not tag.startswith("#"):
                tag = "#" + tag
            if tag:
                anterior = tags.get(tag)
                novo = {"id_time": time_id, "nome_time": nome, "regiao": regiao, "owner_time": owner}
                if anterior and (
                    str(anterior.get("id_time") or "") != time_id
                    or str(anterior.get("owner_time") or "").strip().lower() != owner
                ):
                    raise ValueError(
                        f"[PRIVADOS] A tag {tag} está vinculada a mais de um time/login: "
                        f"{anterior.get('owner_time')}/{anterior.get('id_time')} e {owner}/{time_id}."
                    )
                tags[tag] = novo
                if tag not in time_tags:
                    time_tags.append(tag)
        times.append({
            "id": time_id,
            "nome": nome,
            "owner": owner,
            "regiao": regiao,
            "anchor": anchor,
            "sigla": str(time_info.get("sigla") or time_info.get("abbreviation") or "").strip().upper(),
            "roster": roster if isinstance(roster, list) else [],
            "tags": time_tags,
            "ultima_leitura": dict(time_info.get("ultima_leitura") or {}) if isinstance(time_info.get("ultima_leitura"), dict) else {},
        })
    print(f"[PRIVADOS] {len(times)} time(s), {len(tags)} jogador(es) carregados.")
    return tags, times



def salvar_relatorio_dados_privados(times, stats_jogadores=None, nicks_atuais=None, leitura_executada=True):
    """Salva o resumo de times privados e métricas por ID consultado pelo leitor."""
    stats_jogadores = stats_jogadores or {}
    nicks_atuais = nicks_atuais or {}
    relatorio = []

    for time_info in (times or []):
        anchor = str(time_info.get("anchor") or "").strip().upper()
        if anchor and not anchor.startswith("#"):
            anchor = "#" + anchor
        dados_player = stats_jogadores.get(anchor, {})
        nick_anchor = str(dados_player.get("nome") or "").strip()
        if not nick_anchor:
            nick_registro = nicks_atuais.get(anchor)
            if isinstance(nick_registro, (tuple, list)) and len(nick_registro) > 1:
                nick_anchor = str(nick_registro[1] or "").strip()
        nick_anchor = nick_anchor or anchor or "Nick não identificado"

        sigla = str(time_info.get("sigla") or time_info.get("id") or "").strip().upper()
        roster = time_info.get("roster") or []
        companions = []
        seen = set()
        for player in roster if isinstance(roster, list) else []:
            if isinstance(player, dict):
                tag = str(player.get("tag") or "").strip().upper()
                nick = str(player.get("name") or player.get("nick") or player.get("nome") or "").strip()
            else:
                tag, nick = str(player or "").strip().upper(), ""
            if tag and not tag.startswith("#"):
                tag = "#" + tag
            if not tag or tag == anchor or tag in seen:
                continue
            seen.add(tag)
            if not nick:
                latest = nicks_atuais.get(tag)
                if isinstance(latest, (tuple, list)) and len(latest) > 1:
                    nick = str(latest[1] or "").strip()
            companions.append({"tag": tag, "nick": nick or tag})

        if leitura_executada:
            metricas_leitura = {
                "lidas": int(dados_player.get("lidas", 0) or 0),
                "validas_3v3": int(dados_player.get("validas_3v3", 0) or 0),
                "novas": int(dados_player.get("novas", 0) or 0),
                "existentes": int(dados_player.get("existentes", 0) or 0),
                "erros": int(dados_player.get("erros", 0) or 0),
            }
            time_info["ultima_leitura"] = {
                "em": datetime.now(timezone.utc).isoformat(),
                **metricas_leitura,
            }
        else:
            metricas_leitura = time_info.get("ultima_leitura") or {}
            if not isinstance(metricas_leitura, dict):
                metricas_leitura = {}

        record = {
            "anchor": anchor,
            "nick": nick_anchor,
            "id_time": str(time_info.get("id") or "").strip(),
            "owner": str(time_info.get("owner") or "").strip().lower(),
            "regiao": str(time_info.get("regiao") or "SA").strip().upper(),
            "sigla": sigla,
            "nome_time": str(time_info.get("nome") or "Time privado").strip(),
            "tags_consultadas": list(time_info.get("tags") or []),
            "companheiros": companions,
            "leitura_executada": bool(leitura_executada),
            "ultima_leitura_em": str(time_info.get("ultima_leitura", {}).get("em") or "") if isinstance(time_info.get("ultima_leitura"), dict) else "",
        }
        for source, target in (
            ("lidas", "lidas"),
            ("validas_3v3", "validas_3v3"),
            ("novas", "novas"),
            ("existentes", "existentes"),
            ("erros", "erros"),
        ):
            value = metricas_leitura.get(source, 0)
            record[target] = int(value or 0)
        relatorio.append(record)

    # Guarda os últimos contadores dentro do registro protegido de cada time.
    # Assim, ciclos sem nova leitura exibem números anteriores em vez de traços.
    if leitura_executada and os.path.exists(ARQUIVO_TIMES_PRIVADOS):
        try:
            with open(ARQUIVO_TIMES_PRIVADOS, "r", encoding="utf-8") as arquivo:
                registro = json.load(arquivo)
            times_registro = registro.get("times", [])
            por_chave = {
                (
                    str(item.get("id") or item.get("id_time") or "").strip(),
                    str(item.get("owner") or "").strip().lower(),
                ): item
                for item in times_registro
            }
            for time_info in (times or []):
                chave = (
                    str(time_info.get("id") or "").strip(),
                    str(time_info.get("owner") or "").strip().lower(),
                )
                destino_time = por_chave.get(chave)
                ultima = time_info.get("ultima_leitura")
                if destino_time is not None and isinstance(ultima, dict) and ultima:
                    destino_time["ultima_leitura"] = ultima
            temporario_registro = ARQUIVO_TIMES_PRIVADOS + ".stats.tmp"
            with open(temporario_registro, "w", encoding="utf-8") as arquivo:
                json.dump(registro, arquivo, ensure_ascii=False, indent=2)
                arquivo.write("\n")
            os.replace(temporario_registro, ARQUIVO_TIMES_PRIVADOS)
        except Exception as erro:
            print(f"[PRIVADOS] Aviso: não foi possível persistir os últimos contadores: {erro}")

    destino = "data/relatorio_dados_privados.json"
    temporario = destino + ".tmp"
    with open(temporario, "w", encoding="utf-8") as arquivo:
        json.dump(relatorio, arquivo, ensure_ascii=False, indent=2)
        arquivo.write("\n")
    os.replace(temporario, destino)


def sincronizar_owner_historico_privado(df, times):
    """Reclassifica IDs e proprietários com base nos tags privados cadastrados."""
    if df is None or df.empty or "id_time" not in df.columns:
        return df
    if "owner_time" not in df.columns:
        df["owner_time"] = ""
    if "player_tag" not in df.columns or "id_partida" not in df.columns:
        return df

    ids_por_tag = {}
    for team in (times or []):
        team_id = str(team.get("id") or "").strip()
        owner = str(team.get("owner") or "").strip().lower()
        name = str(team.get("nome") or "").strip()
        region = str(team.get("regiao") or "SA").upper()
        if not team_id:
            continue
        for tag in team.get("tags", []):
            ids_por_tag[str(tag).strip().upper()] = {
                "id_time": team_id, "owner": owner, "nome_time": name, "regiao": region
            }

    # Se um ID já aparecia como público antes do cadastro privado, atualiza
    # todas as linhas daquele lado para o ID privado e preserva o jogo.
    id_partidas = df["id_partida"].astype(str).str.strip()
    player_tags = df["player_tag"].astype(str).str.strip().str.upper()
    for tag, info in ids_por_tag.items():
        mask_tag = player_tags.eq(tag)
        for match_id in id_partidas[mask_tag].dropna().unique():
            rows_tag = mask_tag & id_partidas.eq(str(match_id))
            old_team_ids = set(df.loc[rows_tag, "id_time"].astype(str).str.strip())
            for old_team_id in old_team_ids:
                mask_side = id_partidas.eq(str(match_id)) & df["id_time"].astype(str).str.strip().eq(old_team_id)
                df.loc[mask_side, "id_time"] = info["id_time"]
                df.loc[mask_side, "nome_time"] = info["nome_time"]
                df.loc[mask_side, "regiao"] = info["regiao"]
                df.loc[mask_side, "owner_time"] = info["owner"]

    owners = {str(t.get("id") or "").strip(): str(t.get("owner") or "").strip().lower()
              for t in (times or []) if str(t.get("id") or "").strip()}
    ids = df["id_time"].astype(str).str.strip()
    novos = ids.map(owners).fillna("")
    df["owner_time"] = novos
    return df


def atualizar_rosters_privados(times):
    """Usa o jogo mais recente de cada ID privado para manter os três jogadores atuais."""
    if not os.path.exists(ARQUIVO_HISTORICO_PRIVADOS) or not os.path.exists(ARQUIVO_TIMES_PRIVADOS):
        return False
    try:
        df = pd.read_csv(ARQUIVO_HISTORICO_PRIVADOS, dtype=str).fillna("")
        if df.empty or not {"id_partida", "id_time", "owner_time", "player_tag"}.issubset(df.columns):
            return False
        df["_priv_date"] = pd.to_datetime(df.get("data_adicao", ""), errors="coerce", dayfirst=True)
        with open(ARQUIVO_TIMES_PRIVADOS, "r", encoding="utf-8") as arquivo:
            registry = json.load(arquivo)
        changed = False
        for team in registry.get("times", []):
            team_id = str(team.get("id") or team.get("id_time") or "").strip()
            owner = str(team.get("owner") or "").strip().lower()
            if not team_id or not owner:
                continue
            own = df[
                (df["id_time"].astype(str).str.strip() == team_id)
                & (df["owner_time"].astype(str).str.strip().str.lower() == owner)
            ].copy()
            if own.empty:
                continue
            own = own.sort_values("_priv_date", ascending=False, kind="stable")
            latest_id = str(own.iloc[0].get("id_partida") or "").strip()
            if not latest_id:
                continue
            latest = own[own["id_partida"].astype(str).str.strip() == latest_id]
            roster, seen = [], set()
            for _, row in latest.iterrows():
                tag = str(row.get("player_tag") or "").strip().upper()
                if not tag or tag in seen:
                    continue
                seen.add(tag)
                roster.append({
                    "tag": tag,
                    "name": str(row.get("player_name") or tag).strip()
                })
                if len(roster) == 3:
                    break
            if len(roster) < 3:
                continue

            # O jogador informado no cadastro é sempre o PLAYER 1 do perfil.
            # Mantém sua tag e seu nick na primeira posição, mesmo quando a API
            # devolver os integrantes em outra ordem no battlelog mais recente.
            anchor = str(team.get("anchor") or team.get("playerTag") or team.get("player_tag") or "").strip().upper()
            if anchor and not anchor.startswith("#"):
                anchor = "#" + anchor
            if anchor:
                main_player = next((p for p in roster if str(p.get("tag") or "").strip().upper() == anchor), None)
                if not main_player:
                    previous_roster = team.get("roster") or team.get("jogadores") or []
                    previous_main = next((
                        p for p in previous_roster
                        if str(p.get("tag") if isinstance(p, dict) else p or "").strip().upper() == anchor
                    ), None)
                    main_name = str(
                        previous_main.get("name") or previous_main.get("nick") or previous_main.get("nome") or anchor
                    ).strip() if isinstance(previous_main, dict) else anchor
                    main_player = {"tag": anchor, "name": main_name or anchor}
                roster = [main_player] + [
                    p for p in roster
                    if str(p.get("tag") or "").strip().upper() != anchor
                ][:2]

            atual = team.get("roster") or team.get("jogadores") or []
            atual_tags = [
                str(p.get("tag") if isinstance(p, dict) else p).strip().upper()
                for p in atual
            ]
            novos_tags = [p["tag"] for p in roster]
            if atual_tags != novos_tags:
                team["roster"] = roster
                team["roster_atualizado_em"] = datetime.now(timezone.utc).isoformat()
                changed = True
        if changed:
            registry["versao"] = max(1, int(registry.get("versao") or 1))
            temporario = ARQUIVO_TIMES_PRIVADOS + ".tmp"
            with open(temporario, "w", encoding="utf-8") as arquivo:
                json.dump(registry, arquivo, ensure_ascii=False, indent=2)
                arquivo.write("\n")
            os.replace(temporario, ARQUIVO_TIMES_PRIVADOS)
            print("[PRIVADOS] Roster atual dos times sincronizado com o histórico mais recente.")
        return changed
    except Exception as erro:
        raise RuntimeError(f"Falha ao atualizar rosters privados: {erro}")


COLUNAS_PICKS = ["id_partida", "regiao", "id_players", "name_players", "pick", "win", "win_rate", "modo", "mapa", "data_adicao", "player_tag", "player_name", "id_time", "nome_time", "tipo", "star_player_tag", "star_player_name"]
COLUNAS_PICKS_PRIVADOS = COLUNAS_PICKS + ["owner_time"]
COLUNAS_REMOVIDAS = ["gadget", "star_power", "gadget_image", "star_power_image"]  # removidas do gerador
COLUNAS_BANS = ["id_partida", "regiao", "mapa", "modo", "id_time", "nome_time", "brawler_banido", "data_adicao", "tipo"]

def publicar_bans_publicos():
    """Publica somente bans públicos, sem campos/linhas de times privados."""
    try:
        if os.path.exists(ARQUIVO_BANS):
            df_bans = pd.read_csv(ARQUIVO_BANS, dtype=str).fillna("")
            for coluna in COLUNAS_BANS:
                if coluna not in df_bans.columns:
                    df_bans[coluna] = ""
            registros_novos = df_bans[COLUNAS_BANS].to_dict(orient="records")
        else:
            registros_novos = []

        os.makedirs("api", exist_ok=True)
        destino = "data/api/bans_battlelog.json"
        temporario = destino + ".tmp"

        # O CSV de bans é produzido no runner e não fica versionado.
        # Por isso, o JSON público mantém o histórico entre leituras do bot.
        registros_anteriores = []
        if os.path.exists(destino):
            try:
                with open(destino, "r", encoding="utf-8") as anterior:
                    payload_anterior = json.load(anterior)
                if isinstance(payload_anterior, dict) and isinstance(payload_anterior.get("bans"), list):
                    registros_anteriores = payload_anterior["bans"]
            except (OSError, ValueError, TypeError):
                print("[BANS PUBLICOS] Feed anterior ilegível; será reconstruído com os registros atuais.")

        unicos = {}
        for registro in registros_anteriores + registros_novos:
            if not isinstance(registro, dict):
                continue
            chave = (
                str(registro.get("id_partida") or ""),
                str(registro.get("id_time") or registro.get("nome_time") or "").strip().upper(),
                str(registro.get("brawler_banido") or "").strip().upper(),
            )
            if chave[0] and chave[2]:
                unicos[chave] = {coluna: str(registro.get(coluna) or "") for coluna in COLUNAS_BANS}
        registros = list(unicos.values())
        with open(temporario, "w", encoding="utf-8") as arquivo:
            json.dump({
                "version": 1,
                "updated_at": datetime.now(timezone.utc).isoformat(),
                "source": "Brawl Stars public battlelog ban records",
                "total_bans": len(registros),
                "bans": registros,
            }, arquivo, ensure_ascii=False, separators=(",", ":"))
            arquivo.write("\n")
        os.replace(temporario, destino)
        print(f"[BANS PUBLICOS] {len(registros)} bans publicados em {destino}.")
    except Exception as erro:
        raise RuntimeError(f"Falha ao publicar bans públicos: {erro}") from erro


# Mapeamento de Tags para identificação automática de Região, Time e Nick
#
# OBS: quando um time "Unknow" é registrado pelo site (aba TIMES -> Registrar Equipe Desconhecida),
# o app.js gera automaticamente um botão "COPIAR" com as linhas prontas no formato abaixo para você
# colar aqui dentro de MAPEAMENTO_PLAYERS. Isso é necessário porque o navegador não tem permissão
# para escrever em arquivos do servidor/repositório — então a sincronização desse arquivo .py
# (que roda separadamente, minerando dados via API) precisa desse passo manual de copiar/colar.
MAPEAMENTO_PLAYERS = {
#        "#TAG": {"id_time": "", "nome_time": "", "regiao": ""},
        
# SA  
        "#PLLRJC2V": {"id_time": "BH", "nome_time": "BH ESPORTS", "regiao": "SA"},
        "#R2LR2QLG": {"id_time": "RED", "nome_time": "RED CANIDS", "regiao": "SA"},
        "#JQ8LLLY": {"id_time": "LOUD", "nome_time": "LOUD", "regiao": "SA"},    
        "#JVRCVJ9Q": {"id_time": "TTPD", "nome_time": "F/A TOPA TUDO POR DINHEIRO", "regiao": "SA"},
        "#CQLR0Y80": {"id_time": "NS", "nome_time": "NINGUÉM SEGURA", "regiao": "SA"},
        "#9QCJPL20": {"id_time": "TS", "nome_time": "TEAM SOLID", "regiao": "SA"},
        "#89PVJG9R0": {"id_time": "KRU", "nome_time": "KRU ESPORTS", "regiao": "SA"},
        "#2GV09VJJP": {"id_time": "AL", "nome_time": "F/A ACRE LOVERS", "regiao": "SA"},
        "#YGQYGCR": {"id_time": "PML", "nome_time": "F/A PML", "regiao": "SA"},
        "#22PGQU98R": {"id_time": "QQQ", "nome_time": "F/A QUIERO QUE QUE", "regiao": "SA"},
        "#9LVLYL2G": {"id_time": "67", "nome_time": "F/A SIX SEVEN", "regiao": "SA"},
        "#RVL0RPR9": {"id_time": "GDT", "nome_time": "F/A GORDITOS", "regiao": "SA"},
# NA
        "#LVRRYPV": {"id_time": "KDS", "nome_time": "KDS", "regiao": "NA"},
        "#U9GC8G02": {"id_time": "TRB", "nome_time": "TRIBE GAMING", "regiao": "NA"},
        "#YUJ8PJ0LR": {"id_time": "LVT", "nome_time": "LEVIATAN", "regiao": "NA"},
        "#GCJCRVQ8": {"id_time": "AMN", "nome_time": "AMNESIA", "regiao": "NA"},
        "#VPVLG2": {"id_time": "HML", "nome_time": "F/A HOMELESS", "regiao": "NA"},
        "#GVLRUG9Q": {"id_time": "NOVA", "nome_time": "NOVA", "regiao": "NA"},
        "#QURVLPG": {"id_time": "VTC", "nome_time": "VATIC", "regiao": "NA"},
        "#2Q028GQQP": {"id_time": "LGCY", "nome_time": "LEGACY", "regiao": "NA"},
        "#8UL0U08V": {"id_time": "UTP", "nome_time": "UTOPIA", "regiao": "NA"},
        "#990VQVPLY": {"id_time": "TWL", "nome_time": "F/A TWILIGHT", "regiao": "NA"},
        #"#": {"id_time": "", "nome_time": "", "regiao": "NA"},
# EMEA
        "#P2808PRC": {"id_time": "FUT", "nome_time": "FUT ESPORTS", "regiao": "EMEA"},
        "#2VJCCCQGP": {"id_time": "NAVI", "nome_time": "NAVI", "regiao": "EMEA"},
        "#8V92UYCJ": {"id_time": "HMB", "nome_time": "HMBLE", "regiao": "EMEA"},
        "#29VRJU08C": {"id_time": "SK", "nome_time": "SK GAMING", "regiao": "EMEA"},
        "#88Y8UGPG": {"id_time": "MAD", "nome_time": "F/A MADRID", "regiao": "EMEA"},
        "#PCPRPJV": {"id_time": "TH", "nome_time": "TEAM HERETICS", "regiao": "EMEA"},
        "#2Q892QVU": {"id_time": "TTM", "nome_time": "REPLY TOTEM", "regiao": "EMEA"},
        "#9PQQ8GQQ": {"id_time": "NOVO", "nome_time": "NOVO ESPORTS", "regiao": "EMEA"},
        "#PLV89CGP": {"id_time": "BIG", "nome_time": "BIG", "regiao": "EMEA"},
        "#8RVLRVYYP": {"id_time": "TLB", "nome_time": "TALENTS LAB", "regiao": "EMEA"},
        "#82GG2RLQG": {"id_time": "FUTA", "nome_time": "FUT ACADEMY", "regiao": "EMEA"},
        "#2YYJYPCL": {"id_time": "KBP", "nome_time": "F/A KEBAP", "regiao": "EMEA"},
        "#LLV82LQPU": {"id_time": "REV", "nome_time": "REVERSO HIVE", "regiao": "EMEA"},
        "#20L88L2J": {"id_time": "CGN", "nome_time": "CGN", "regiao": "EMEA"},
        "#2RR2RU8UL": {"id_time": "MZP", "nome_time": "EX - METIZ SPORT", "regiao": "EMEA"},
        "#V888YPGU": {"id_time": "CMM", "nome_time": "F/A CMM", "regiao": "EMEA"},    
# EA
        "#UR2UL8YR": {"id_time": "CR", "nome_time": "CRAZY RACCOON", "regiao": "EA"},
        "#P90RJQ8C": {"id_time": "ZETA", "nome_time": "ZETA DIVISION", "regiao": "EA"},
        "#2P0V0CQQ2": {"id_time": "SKCEA", "nome_time": "EX - SKC EA", "regiao": "EA"},
        "#2RQQ9PGC": {"id_time": "IGM", "nome_time": "IGNUM", "regiao": "EA"},
        "#LJ0288PRG": {"id_time": "RVL", "nome_time": "RIVAL", "regiao": "EA"},
        "#29UGLJV2G": {"id_time": "RC", "nome_time": "REJECT", "regiao": "EA"},
        "#8Y2Y0GYYG": {"id_time": "FL", "nome_time": "FENNEL", "regiao": "EA"},
        "#28VP0G808": {"id_time": "INS", "nome_time": "INSOMNIA", "regiao": "EA"},
        "#99GGUPY2U": {"id_time": "FZ", "nome_time": "FRENZY", "regiao": "EA"},
        "#QCLV9CL": {"id_time": "AXIS", "nome_time": "AXIS E-SPORTS", "regiao": "EA"},
        "#L0PQLCLY": {"id_time": "WWL", "nome_time": "WWL", "regiao": "EA"},
        "#9ULYPV8": {"id_time": "TAS", "nome_time": "F/A TAS", "regiao": "EA"},
        #"#": {"id_time": "", "nome_time": "", "regiao": "EA"},
# CN
        "#2V9P9Q82YJ": {"id_time": "AXR", "nome_time": "ACE XERO", "regiao": "CN"},
        "#2V2LUU99QY": {"id_time": "TOC", "nome_time": "EX - TOC", "regiao": "CN"},
        "#2QR09U8UJQ": {"id_time": "TL", "nome_time": "TOXIC LOTUS", "regiao": "CN"},
        "#8CQURRJJY": {"id_time": "RNTX", "nome_time": "REVENANT", "regiao": "CN"},
        "#9GGU9C9Y": {"id_time": "SLG", "nome_time": "SLG", "regiao": "CN"},
        "#2C9R2RCY9Y": {"id_time": "BGT", "nome_time": "BIG TALENTS", "regiao": "CN"},
        "#U8GPQU8P": {"id_time": "SI", "nome_time": "SKILL ISSUE?", "regiao": "CN"},
        #"#": {"id_time": "", "nome_time": "", "regiao": "CN"},

}


def integrar_rosters_registrados():
    """
    Usa o cadastro central aprovado pelo ADMIN como fonte de times no gerador.
    Os três jogadores de cada roster tornam-se âncoras válidas do mesmo time.
    """
    if not os.path.exists(ARQUIVO_ROSTERS_REGISTRADOS):
        return 0
    try:
        with open(ARQUIVO_ROSTERS_REGISTRADOS, "r", encoding="utf-8") as arquivo:
            payload = json.load(arquivo)
    except Exception as erro:
        raise RuntimeError(f"[ROSTERS] Cadastro central inválido: {erro}") from erro

    teams = payload.get("teams", []) if isinstance(payload, dict) else []
    if not isinstance(teams, list):
        raise RuntimeError("[ROSTERS] O cadastro central não contém uma lista de times.")

    adicionados = 0
    for team in teams:
        if not isinstance(team, dict):
            continue
        team_id = str(team.get("id") or "").strip().upper()
        team_name = str(team.get("nome") or "").strip()
        region = str(team.get("regiao") or "").strip().upper()
        players = team.get("jogadores") or []
        if not team_id or not team_name or region not in {"SA", "NA", "EMEA", "EA", "CN"} or len(players) != 3:
            raise RuntimeError(f"[ROSTERS] Cadastro incompleto: {region}/{team_id or '(sem ID)'}.")
        tags = []
        names = {}
        for player in players:
            raw_tag = str(player.get("tag") or player.get("player_tag") or "").strip().upper()
            tag = raw_tag if raw_tag.startswith("#") else "#" + raw_tag
            nick = str(player.get("name") or player.get("nick") or player.get("nome") or "").strip()
            if not re.fullmatch(r"#[A-Z0-9]{3,15}", tag) or not nick:
                raise RuntimeError(f"[ROSTERS] Jogador inválido no time {team_id}: {raw_tag or '(sem tag)'}.")
            if tag in tags:
                raise RuntimeError(f"[ROSTERS] Tag repetida no time {team_id}: {tag}.")
            tags.append(tag)
            names[tag] = nick

        if len(set(tags)) != 3:
            raise RuntimeError(f"[ROSTERS] O time {team_id} precisa de 3 tags diferentes.")

        expected = {"id_time": team_id, "nome_time": team_name, "regiao": region}
        for tag in tags:
            previous = MAPEAMENTO_PLAYERS.get(tag)
            if previous:
                same_team = (
                    str(previous.get("id_time") or "").strip().upper() == team_id
                    and str(previous.get("regiao") or "").strip().upper() == region
                )
                if not same_team:
                    raise RuntimeError(
                        f"[ROSTERS] A tag {tag} já está mapeada para "
                        f"{previous.get('id_time')}/{previous.get('regiao')}; "
                        f"não pode ser cadastrada também em {team_id}/{region}."
                    )
            if previous is None:
                MAPEAMENTO_PLAYERS[tag] = dict(expected, nome=names[tag])
                adicionados += 1
            else:
                previous.update(expected)
                previous["nome"] = names[tag]

    print(f"[ROSTERS] Cadastro ADMIN integrado: {len(teams)} time(s), {adicionados} nova(s) tag(s) principal(is).")
    return len(teams)


ROSTERS_ADMIN_INTEGRADOS = integrar_rosters_registrados()


# Rosters oficiais confirmados manualmente. Essas composições têm prioridade
# sobre a contagem automática de parceiros e não podem ser trocadas pelo bot.
ROSTERS_OFICIAIS_FIXOS = {
    "#GGUQCG0G": {
        "nome": "KaioDog",
        "stats_since": "2026-12-18",
        "jogadores": [
            {"tag": "#PLLRJC2V", "nome": "BH| Wesley"},
            {"tag": "#GVYLVUGR", "nome": "RED| Jubileu"},
        ],
    },
}

def aplicar_rosters_registrados_fixos():
    """
    Fixa no gerador exatamente o trio aprovado pelo ADMIN.
    O roster só muda quando o ADMIN salva uma nova composição na tela TEAMS.
    """
    if not os.path.exists(ARQUIVO_ROSTERS_REGISTRADOS):
        return 0
    with open(ARQUIVO_ROSTERS_REGISTRADOS, "r", encoding="utf-8") as arquivo:
        payload = json.load(arquivo)
    teams = payload.get("teams", []) if isinstance(payload, dict) else []
    total = 0
    for team in teams:
        if not isinstance(team, dict):
            continue
        team_id = str(team.get("id") or "").strip().upper()
        players = team.get("jogadores") or []
        if not team_id or len(players) != 3:
            continue
        normalized = []
        for player in players:
            raw_tag = str(player.get("tag") or "").strip().upper()
            tag = raw_tag if raw_tag.startswith("#") else "#" + raw_tag
            name = str(player.get("name") or player.get("nick") or "").strip()
            if not re.fullmatch(r"#[A-Z0-9]{3,15}", tag) or not name:
                raise RuntimeError(f"[ROSTERS] Jogador inválido no roster fixo {team_id}: {raw_tag}.")
            normalized.append({"tag": tag, "nome": name})
        if len({player["tag"] for player in normalized}) != 3:
            raise RuntimeError(f"[ROSTERS] O time {team_id} precisa de 3 tags diferentes.")

        updated = str(team.get("updated_at") or "").strip()
        try:
            instante = datetime.fromisoformat(updated.replace("Z", "+00:00"))
            if instante.tzinfo:
                instante = instante.astimezone(timezone(timedelta(hours=-3)))
            stats_since = instante.strftime("%Y-%m-%d")
        except Exception:
            stats_since = datetime.now(timezone(timedelta(hours=-3))).strftime("%Y-%m-%d")

        for player in normalized:
            companions = [
                {"tag": other["tag"], "nome": other["nome"]}
                for other in normalized if other["tag"] != player["tag"]
            ]
            ROSTERS_OFICIAIS_FIXOS[player["tag"]] = {
                "nome": player["nome"],
                "stats_since": stats_since,
                "jogadores": companions,
            }
        total += 1
    print(f"[ROSTERS] {total} time(s) do ADMIN fixados com os mesmos 3 jogadores cadastrados em TEAMS.")
    return total


ROSTERS_ADMIN_FIXOS = aplicar_rosters_registrados_fixos()



def obter_fuso_brasilia():
    return timezone(timedelta(hours=-3))

def formatar_data_brawl(battle_time_str):
    try:
        dt = datetime.strptime(battle_time_str, "%Y%m%dT%H%M%S.%fZ").replace(tzinfo=timezone.utc)
        return dt.astimezone(obter_fuso_brasilia()).strftime("%d/%m/%Y %H:%M:%S")
    except:
        return datetime.now(obter_fuso_brasilia()).strftime("%d/%m/%Y %H:%M:%S")

def nome_brawler(b):
    if isinstance(b, str): return b.upper()
    if isinstance(b, dict): return str(b.get('brawler') or b.get('brawlerName') or b.get('name') or 'UNKNOWN').upper()
    return 'UNKNOWN'


def buscar_battlelog(tag_url, headers_api):
    """
    Busca o battlelog SEMPRE via proxy RoyaleAPI (IP fixo 45.79.218.79).
    Não há fallback direto: a chave só é válida para o IP do proxy, então uma
    chamada direta pela Supercell seria sempre recusada (403).
    Retorna (resposta, origem, erro). Se falhar, resposta vem None.
    """
    url = f"{PROXY_URL}/players/{tag_url}/battlelog"
    try:
        resp = requests.get(url, headers=headers_api, timeout=15)
        if resp.status_code == 200:
            return resp, "proxy", None
        erro = f"HTTP {resp.status_code} via proxy -> {resp.text[:150]}"
        if resp.status_code == 403:
            erro += f" | Confira se a chave foi criada com o IP {IP_FIXO_PROXY}"
        return None, None, erro
    except Exception as e:
        return None, None, f"Exceção via proxy -> {e}"




def validar_resultado_batalha(battle, teams, tag_consultada):
    """
    Valida o resultado no ponto de vista do jogador consultado pela API.
    O campo battle.result (victory/defeat) é relativo ao jogador consultado,
    NÃO ao primeiro time retornado em battle.teams.

    Retorna o índice do time vencedor (0 ou 1). Rejeita partidas ambíguas.
    """
    if not isinstance(teams, list) or len(teams) != 2:
        return None, "times_invalidos"

    tags_por_time = []
    todas_tags = []
    for time in teams:
        if not isinstance(time, list) or len(time) != 3:
            return None, "nao_3v3"
        tags = []
        for jogador in time:
            if not isinstance(jogador, dict):
                return None, "jogador_invalido"
            tag = str(jogador.get("tag") or "").strip().upper()
            if not tag or not tag.startswith("#"):
                return None, "tag_ausente"
            tags.append(tag)
            todas_tags.append(tag)
        tags_por_time.append(tags)

    # Exige seis jogadores distintos e a presença única do jogador consultado.
    if len(set(todas_tags)) != 6:
        return None, "tags_duplicadas"
    consultada = str(tag_consultada or "").strip().upper()
    ocorrencias = [i for i, tags in enumerate(tags_por_time) if consultada in tags]
    if len(ocorrencias) != 1:
        return None, "jogador_consultado_fora_da_partida"

    resultado = str((battle or {}).get("result") or "").strip().lower()
    if resultado not in {"victory", "defeat"}:
        # Empate, ausência ou qualquer valor desconhecido não vira derrota.
        return None, f"resultado_nao_confirmado:{resultado or 'vazio'}"

    lado_jogador = ocorrencias[0]
    vencedor = lado_jogador if resultado == "victory" else 1 - lado_jogador
    return vencedor, "confirmado"


def normalizar_chave_partida(valor):
    return re.sub(r"\s+", " ", str(valor or "").strip()).casefold()


def assinatura_partida(battle_time, modo, mapa, teams):
    """
    Assinatura independente da ordem em que a API devolve os lados/jogadores.
    Mantém a separação entre os dois times para não colapsar partidas diferentes.
    """
    timestamp = str(battle_time or "").strip().split(".")[0].rstrip("Z")
    lados = []
    for time in teams or []:
        participantes = []
        for jogador in time or []:
            tag = str(jogador.get("tag") or "").strip().upper()
            pick = nome_brawler(jogador.get("brawler", {}))
            if tag:
                participantes.append(tag + ":" + normalizar_chave_partida(pick))
        lados.append("&".join(sorted(participantes)))
    return "|".join([
        timestamp,
        normalizar_chave_partida(modo),
        normalizar_chave_partida(mapa),
        "||".join(sorted(lados))
    ])


def assinatura_historica(pid, grupo):
    """Reconstrói a mesma assinatura a partir das seis linhas já armazenadas."""
    if grupo is None or grupo.empty:
        return ""
    linhas = grupo.drop_duplicates(subset=["player_tag"], keep="last")
    if len(linhas) != 6:
        return ""
    timestamp = str(pid or "").split("_", 1)[0].strip().rstrip("Z")
    primeira = linhas.iloc[0]
    modo = primeira.get("modo", "")
    mapa = primeira.get("mapa", "")
    lados_por_time = {}
    for _, linha in linhas.iterrows():
        id_time = str(linha.get("id_time") or "").strip().upper()
        tag = str(linha.get("player_tag") or "").strip().upper()
        pick = normalizar_chave_partida(linha.get("pick", ""))
        if not id_time or not tag:
            return ""
        lados_por_time.setdefault(id_time, []).append(tag + ":" + pick)
    grupos = list(lados_por_time.values())
    if len(grupos) != 2 or any(len(participantes) != 3 for participantes in grupos):
        return ""
    lados = ["&".join(sorted(participantes)) for participantes in grupos]
    return "|".join([
        timestamp,
        normalizar_chave_partida(modo),
        normalizar_chave_partida(mapa),
        "||".join(sorted(lados))
    ])


def atualizar_nicks_historicos(nicks_atuais):
    """Aplica o nick mais recente obtido nos battlelogs em todas as linhas históricas."""
    if not nicks_atuais or not os.path.exists(ARQUIVO_BRUTO):
        return 0
    try:
        df = pd.read_csv(ARQUIVO_BRUTO, dtype=str).fillna("")
    except Exception as erro:
        raise RuntimeError(f"Não foi possível atualizar os nicks históricos: {erro}")
    if df.empty:
        return 0

    nomes = {}
    for tag, registro in nicks_atuais.items():
        nick = str(registro[1] if isinstance(registro, (tuple, list)) else registro or "").strip()
        chave = str(tag or "").strip().upper()
        if chave and nick:
            nomes[chave if chave.startswith("#") else "#" + chave] = nick

    alteracoes = 0
    if "player_tag" in df.columns and "player_name" in df.columns:
        tags_coluna = df["player_tag"].astype(str).str.strip().str.upper()
        for tag, nick in nomes.items():
            mask = tags_coluna == tag
            alteracoes += int((df.loc[mask, "player_name"] != nick).sum())
            df.loc[mask, "player_name"] = nick

    if "id_players" in df.columns and "name_players" in df.columns:
        atualizados = []
        for _, linha in df.iterrows():
            tags = [x.strip().upper() for x in str(linha.get("id_players", "")).split(";")]
            nicks = [x.strip() for x in str(linha.get("name_players", "")).split(";")]
            if len(nicks) < len(tags):
                nicks.extend([""] * (len(tags) - len(nicks)))
            mudou = False
            for index, tag in enumerate(tags):
                chave = tag if tag.startswith("#") else "#" + tag
                if chave in nomes and nicks[index] != nomes[chave]:
                    nicks[index] = nomes[chave]
                    mudou = True
            atualizados.append(";".join(nicks))
            if mudou:
                alteracoes += 1
        df["name_players"] = atualizados

    if alteracoes:
        tmp = ARQUIVO_BRUTO + ".tmp"
        df.to_csv(tmp, index=False)
        os.replace(tmp, ARQUIVO_BRUTO)
    print(f"[NICKS] Nomes atuais sincronizados no histórico: {alteracoes} alterações.")
    return alteracoes


def atualizar_rosters_automaticos():
    """
    Atualiza o roster mensal usando sempre o player-chave cadastrado em
    MAPEAMENTO_PLAYERS. Cada player tem sua própria data inicial de estatísticas.

    Regras:
      - dois parceiros permanecem: mantém as datas dos três jogadores;
      - um parceiro permanece: mantém principal + parceiro que ficou; o novo
        parceiro começa em 01 do mês atual;
      - nenhum parceiro permanece: reinicia os três em 01 do mês atual.

    A seleção dos parceiros usa partidas válidas do mês corrente. Até haver
    amostra suficiente, o último roster válido é preservado.
    """
    def normalizar_tag_roster(valor):
        tag = str(valor or "").strip().upper()
        if not tag or tag.lower() == "nan":
            return ""
        return tag if tag.startswith("#") else "#" + tag

    def data_iso(valor, fallback=""):
        texto = str(valor or "").strip()
        if not texto or texto.lower() == "nan":
            return fallback
        try:
            parsed = pd.to_datetime(texto, dayfirst=True, errors="coerce")
            if pd.isna(parsed):
                return fallback
            return parsed.strftime("%Y-%m-%d")
        except Exception:
            return fallback

    agora = datetime.now(timezone(timedelta(hours=-3)))
    mes_atual = agora.strftime("%Y-%m")
    inicio_mes = agora.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    inicio_mes_iso = inicio_mes.strftime("%Y-%m-%d")

    rosters_existentes = {}
    if os.path.exists(ARQUIVO_ROSTERS):
        try:
            with open(ARQUIVO_ROSTERS, "r", encoding="utf-8") as arquivo:
                rosters_existentes = json.load(arquivo)
            if not isinstance(rosters_existentes, dict):
                rosters_existentes = {}
        except Exception as erro:
            raise RuntimeError(f"[ROSTERS] Não foi possível ler o roster anterior: {erro}")

    if os.path.exists(ARQUIVO_BRUTO):
        try:
            df = pd.read_csv(ARQUIVO_BRUTO, dtype=str).fillna("")
        except Exception as erro:
            raise RuntimeError(f"[ROSTERS] Não foi possível ler o histórico: {erro}")
    else:
        df = pd.DataFrame()

    if not df.empty and {"id_partida", "player_tag", "id_time"}.issubset(df.columns):
        if "data_adicao" not in df.columns:
            df["data_adicao"] = ""
        if "player_name" not in df.columns:
            df["player_name"] = ""
        df["_roster_dt"] = pd.to_datetime(df["data_adicao"], dayfirst=True, errors="coerce")
    else:
        df = pd.DataFrame()

    primeira_aparicao = {}
    if not df.empty:
        for tag_raw, grupo in df.groupby(df["player_tag"].astype(str).str.strip().str.upper(), sort=False):
            tag = normalizar_tag_roster(tag_raw)
            datas = grupo["_roster_dt"].dropna()
            if tag and not datas.empty:
                primeira_aparicao[tag] = datas.min().strftime("%Y-%m-%d")

    parceiros_todos = {}
    parceiros_mes = {}
    nicks = {}
    nick_principal = {}
    if not df.empty:
        for partida_id, grupo_original in df.groupby("id_partida", sort=False):
            if not str(partida_id or "").strip():
                continue
            grupo = grupo_original.drop_duplicates(subset=["player_tag"], keep="last")
            if len(grupo) != 6:
                continue

            lados = {}
            for _, linha in grupo.iterrows():
                time_id = str(linha.get("id_time") or "").strip().upper()
                tag = normalizar_tag_roster(linha.get("player_tag"))
                if not time_id or not tag or time_id.startswith(("UNK", "OPONENTE_", "MIX_")):
                    continue
                lados.setdefault(time_id, {})[tag] = str(linha.get("player_name") or tag).strip() or tag
            if len(lados) != 2 or any(len(players) != 3 for players in lados.values()):
                continue

            datas = grupo["_roster_dt"].dropna()
            mes_partida = datas.min().strftime("%Y-%m") if not datas.empty else ""
            for tag_principal_raw in MAPEAMENTO_PLAYERS.keys():
                tag_principal = normalizar_tag_roster(tag_principal_raw)
                if not tag_principal:
                    continue
                lado_principal = next((players for players in lados.values() if tag_principal in players), None)
                if not lado_principal:
                    continue

                registro = parceiros_todos.setdefault(tag_principal, Counter())
                registro_mes = parceiros_mes.setdefault(tag_principal, Counter()) if mes_partida == mes_atual else None
                nick_principal[tag_principal] = lado_principal.get(tag_principal, tag_principal)
                for companheiro, nome in lado_principal.items():
                    nicks[companheiro] = nome
                    if companheiro == tag_principal:
                        continue
                    registro[companheiro] += 1
                    if registro_mes is not None:
                        registro_mes[companheiro] += 1

    saida = {}
    relatorio = []
    for tag_principal_raw, info in MAPEAMENTO_PLAYERS.items():
        tag_principal = normalizar_tag_roster(tag_principal_raw)
        if not tag_principal:
            continue
        antigo = rosters_existentes.get(tag_principal, {})
        if not isinstance(antigo, dict):
            antigo = {}

        parceiros_antigos = []
        for jogador in antigo.get("jogadores", []) if isinstance(antigo.get("jogadores"), list) else []:
            tag = normalizar_tag_roster(jogador.get("tag") if isinstance(jogador, dict) else jogador)
            if tag and tag != tag_principal and tag not in parceiros_antigos:
                parceiros_antigos.append(tag)
        parceiros_antigos = parceiros_antigos[:2]

        contagem_mes = parceiros_mes.get(tag_principal, Counter())
        contagem_todos = parceiros_todos.get(tag_principal, Counter())
        top_mes = [
            tag for tag, quantidade in sorted(contagem_mes.items(), key=lambda item: (-item[1], item[0]))
            if quantidade > 0
        ][:2]
        top_historico = [
            tag for tag, quantidade in sorted(contagem_todos.items(), key=lambda item: (-item[1], item[0]))
            if quantidade > 0
        ][:2]

        roster_fixo = ROSTERS_OFICIAIS_FIXOS.get(tag_principal, {})
        parceiros_fixos = [
            normalizar_tag_roster(jogador.get("tag"))
            for jogador in roster_fixo.get("jogadores", [])
            if isinstance(jogador, dict) and normalizar_tag_roster(jogador.get("tag"))
        ][:2]

        if len(parceiros_fixos) == 2:
            parceiros_novos = parceiros_fixos
        elif len(top_mes) == 2:
            parceiros_novos = top_mes
        elif len(parceiros_antigos) == 2:
            parceiros_novos = parceiros_antigos
        else:
            parceiros_novos = top_historico

        if len(parceiros_novos) < 2:
            if len(parceiros_antigos) == 2:
                parceiros_novos = parceiros_antigos
            else:
                continue

        antigo_por_tag = {}
        for jogador in antigo.get("jogadores", []) if isinstance(antigo.get("jogadores"), list) else []:
            if isinstance(jogador, dict):
                tag = normalizar_tag_roster(jogador.get("tag"))
                if tag:
                    antigo_por_tag[tag] = jogador

        if len(parceiros_fixos) == 2:
            data_inicio_fixo = data_iso(roster_fixo.get("stats_since"), inicio_mes_iso)
            stats_since_principal = data_inicio_fixo
            stats_since_parceiros = {tag: data_inicio_fixo for tag in parceiros_novos}
        elif not parceiros_antigos:
            stats_since_principal = inicio_mes_iso
            stats_since_parceiros = {tag: inicio_mes_iso for tag in parceiros_novos}
        else:
            comuns = set(parceiros_antigos).intersection(parceiros_novos)
            if len(comuns) == 2:
                stats_since_principal = data_iso(
                    antigo.get("stats_since"),
                    primeira_aparicao.get(tag_principal, inicio_mes_iso)
                )
                stats_since_parceiros = {
                    tag: data_iso(
                        antigo_por_tag.get(tag, {}).get("stats_since"),
                        primeira_aparicao.get(tag, inicio_mes_iso)
                    )
                    for tag in parceiros_novos
                }
            elif len(comuns) == 1:
                parceiro_mantido = next(iter(comuns))
                stats_since_principal = data_iso(
                    antigo.get("stats_since"),
                    primeira_aparicao.get(tag_principal, inicio_mes_iso)
                )
                stats_since_parceiros = {}
                for tag in parceiros_novos:
                    if tag == parceiro_mantido:
                        stats_since_parceiros[tag] = data_iso(
                            antigo_por_tag.get(tag, {}).get("stats_since"),
                            primeira_aparicao.get(tag, inicio_mes_iso)
                        )
                    else:
                        stats_since_parceiros[tag] = inicio_mes_iso
            else:
                stats_since_principal = inicio_mes_iso
                stats_since_parceiros = {tag: inicio_mes_iso for tag in parceiros_novos}

        nomes_fixos = {
            normalizar_tag_roster(jogador.get("tag")): str(jogador.get("nome") or "").strip()
            for jogador in roster_fixo.get("jogadores", [])
            if isinstance(jogador, dict) and normalizar_tag_roster(jogador.get("tag"))
        }
        nome_principal = (
            str(roster_fixo.get("nome") or "").strip()
            or nick_principal.get(tag_principal)
            or str(antigo.get("nome") or info.get("nome") or tag_principal)
        )
        jogadores = []
        for tag in parceiros_novos:
            jogador_antigo = antigo_por_tag.get(tag, {})
            jogadores.append({
                "tag": tag,
                "nome": nomes_fixos.get(tag) or nicks.get(tag) or str(jogador_antigo.get("nome") or jogador_antigo.get("nick") or tag),
                "stats_since": stats_since_parceiros.get(tag, inicio_mes_iso),
            })

        entrada = {
            "nome": nome_principal,
            "id_time": str(info.get("id_time") or antigo.get("id_time") or "UNK").strip().upper(),
            "nome_time": str(info.get("nome_time") or antigo.get("nome_time") or "Unknow").strip(),
            "regiao": str(info.get("regiao") or antigo.get("regiao") or "SA").strip().upper(),
            "stats_since": stats_since_principal,
            "mes_referencia": mes_atual,
            "jogadores": jogadores,
            "contagem_mes": {tag: int(contagem_mes.get(tag, 0)) for tag in parceiros_novos},
            "atualizado_em": agora.isoformat(),
        }
        saida[tag_principal] = entrada
        relatorio.append((tag_principal, entrada["id_time"], parceiros_novos,
                          int(contagem_mes.get(parceiros_novos[0], 0)),
                          int(contagem_mes.get(parceiros_novos[1], 0))))

    # Preserva cadastros antigos que não aparecem mais no mapeamento automático.
    for tag_antiga, registro in rosters_existentes.items():
        if str(tag_antiga).startswith("#") and tag_antiga not in saida and isinstance(registro, dict):
            saida[tag_antiga] = registro

    caminho_tmp = ARQUIVO_ROSTERS + ".tmp"
    with open(caminho_tmp, "w", encoding="utf-8") as arquivo:
        json.dump(saida, arquivo, ensure_ascii=False, indent=2)
        arquivo.write("\n")
    os.replace(caminho_tmp, ARQUIVO_ROSTERS)

    total_com_roster = sum(1 for item in saida.values() if isinstance(item, dict) and len(item.get("jogadores", [])) == 2)
    print(f"[ROSTERS] {len(saida)} players-chave; {total_com_roster} com 2 parceiros. "
          f"Referência mensal: {mes_atual}; início do mês: {inicio_mes_iso}.")
    for tag, team_id, partners, c1, c2 in relatorio:
        print(f"  {tag} | {team_id} | parceiros: {partners[0]} ({c1}) + {partners[1]} ({c2})")

def diagnosticar_historico_por_regiao():
    """
    Diagnóstico leve para separar falha de coleta de falha de exibição.
    Não altera o histórico: apenas conta partidas por região e valida 3v3.
    """
    if not os.path.exists(ARQUIVO_BRUTO):
        print("[REGIÕES] Histórico bruto ainda não existe.")
        return
    try:
        df = pd.read_csv(ARQUIVO_BRUTO, dtype=str).fillna("")
    except Exception as erro:
        print(f"[REGIÕES] Não foi possível ler o histórico para diagnóstico: {erro}")
        return
    campos = {"id_partida", "player_tag", "id_time", "regiao", "tipo", "win"}
    if not campos.issubset(df.columns):
        print("[REGIÕES] Histórico sem as colunas necessárias para diagnóstico.")
        return

    resumo = {
        regiao: {"partidas": 0, "linhas": 0, "3v3": 0, "resultado_valido": 0, "scrim": 0, "tournament": 0}
        for regiao in ("SA", "NA", "EMEA", "EA", "CN")
    }
    for _, grupo_original in df.groupby("id_partida", sort=False):
        grupo = grupo_original.drop_duplicates(subset=["player_tag"], keep="last")
        regioes = set()
        for valor in grupo["regiao"].astype(str):
            regioes.update(
                parte.strip().upper()
                for parte in re.split(r"[/|,;\s]+", valor)
                if parte.strip()
            )
        tags = set(grupo["player_tag"].astype(str).str.strip().str.upper())
        lados = {}
        for _, linha in grupo.iterrows():
            time_id = str(linha.get("id_time") or "").strip().upper()
            tag = str(linha.get("player_tag") or "").strip().upper()
            if time_id and tag:
                lados.setdefault(time_id, {})[tag] = str(linha.get("win") or "").strip()

        estrutura_3v3 = len(tags) == 6 and len(lados) == 2 and all(len(players) == 3 for players in lados.values())
        resultado_valido = False
        if estrutura_3v3:
            votos = [sum(1 for resultado in players.values() if resultado == "1") for players in lados.values()]
            resultado_valido = sorted(votos) == [0, 3]

        tipos = set(grupo["tipo"].astype(str).str.strip().str.lower())
        for regiao in regioes.intersection(resumo.keys()):
            item = resumo[regiao]
            item["partidas"] += 1
            item["linhas"] += len(grupo)
            item["3v3"] += 1 if estrutura_3v3 else 0
            item["resultado_valido"] += 1 if resultado_valido else 0
            item["scrim"] += 1 if "scrim" in tipos else 0
            item["tournament"] += 1 if "tournament" in tipos else 0

    print("[REGIÕES] Diagnóstico do histórico publicado:")
    for regiao, item in resumo.items():
        print(
            f"  {regiao}: {item['partidas']} partidas | {item['linhas']} linhas | "
            f"{item['3v3']} 3v3 completos | {item['resultado_valido']} com resultado válido | "
            f"{item['scrim']} scrims | {item['tournament']} torneios"
        )


def gravar_status_bot(novas_partidas=0):
    """Registra a conclusão e agenda a próxima leitura 20 min após o início desta leitura."""
    passo = INTERVALO_LEITURA_MIN * 60
    agora = int(time.time())
    inicio = int(INICIO_LEITURA_EPOCH or agora)
    proxima = inicio + passo
    iso = lambda t: datetime.fromtimestamp(t, tz=timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    dados = {
        "ultima_leitura": iso(agora),
        "inicio_ultima_leitura": iso(inicio),
        "proxima_leitura": iso(proxima),
        "intervalo_minutos": INTERVALO_LEITURA_MIN,
        "chave": CHAVE_ATUAL_NUM,
        "chaves_configuradas": len(CHAVES_API),
        "novas_partidas": int(novas_partidas),
    }
    tmp = ARQUIVO_STATUS_BOT + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(dados, f, ensure_ascii=False, indent=2)
        f.write("\n")
    os.replace(tmp, ARQUIVO_STATUS_BOT)
    print(f"[STATUS] {ARQUIVO_STATUS_BOT} atualizado. Próxima leitura prevista: {dados['proxima_leitura']}")


def gerar_base_found():
    """
    Publica um índice de FOUND a partir do histórico que o próprio bot já leu.
    Não depende mais de APIs comunitárias externas para mostrar partidas,
    modos e companheiros conhecidos pelo BSC.
    """
    if not os.path.exists(ARQUIVO_BRUTO):
        print("[FOUND] Histórico ainda não existe; índice não foi gerado.")
        return
    try:
        df = pd.read_csv(ARQUIVO_BRUTO, dtype=str).fillna("")
    except Exception as e:
        print(f"[FOUND] Não foi possível ler o histórico: {e}")
        return
    obrigatorias = {"id_partida", "player_tag", "player_name", "modo", "mapa"}
    if df.empty or not obrigatorias.issubset(df.columns):
        print("[FOUND] Histórico sem as colunas necessárias; índice preservado.")
        return

    jogadores = {}
    for pid, grupo in df.groupby("id_partida", sort=False):
        primeira = grupo.iloc[0]
        tags = [x.strip().upper() for x in str(primeira.get("id_players", "")).split(";") if x.strip()]
        nomes = [x.strip() for x in str(primeira.get("name_players", "")).split(";")]
        if len(tags) != 6:
            linhas = grupo.drop_duplicates(subset=["player_tag"], keep="last")
            tags = [str(x).strip().upper() for x in linhas["player_tag"].tolist()[:6] if str(x).strip()]
            nomes = [str(x).strip() for x in linhas["player_name"].tolist()[:6]]
        if len(tags) != 6:
            continue

        modo = str(primeira.get("modo", "") or "Modo não identificado")
        mapa = str(primeira.get("mapa", "") or "Mapa não identificado")
        time_id = str(pid).split("_", 1)[0]
        regiao = str(primeira.get("regiao", "") or "")
        tipo = str(primeira.get("tipo", "") or "")
        win_por_tag = {
            str(row.get("player_tag", "")).strip().upper(): str(row.get("win", ""))
            for _, row in grupo.iterrows()
        }

        for idx, tag in enumerate(tags):
            if not tag.startswith("#"):
                tag = "#" + tag
            nome = nomes[idx] if idx < len(nomes) and nomes[idx] else tag
            item = jogadores.setdefault(tag, {
                "tag": tag, "nick": nome, "region": regiao,
                "totalGames": 0, "winsInBSC": 0,
                "modeCounts": {}, "teammates": {},
                "recentMatch": None, "_latest": ""
            })
            item["totalGames"] += 1
            item["nick"] = nome or item["nick"]
            if regiao:
                item["region"] = regiao
            if win_por_tag.get(tag) == "1":
                item["winsInBSC"] += 1
            item["modeCounts"][modo] = item["modeCounts"].get(modo, 0) + 1

            lado_inicio = 0 if idx < 3 else 3
            for outro_idx in range(lado_inicio, lado_inicio + 3):
                if outro_idx == idx or outro_idx >= len(tags):
                    continue
                outro_tag = tags[outro_idx]
                if not outro_tag.startswith("#"):
                    outro_tag = "#" + outro_tag
                outro_nome = nomes[outro_idx] if outro_idx < len(nomes) and nomes[outro_idx] else outro_tag
                companheiro = item["teammates"].setdefault(outro_tag, {"tag": outro_tag, "name": outro_nome, "games": 0})
                companheiro["games"] += 1
                companheiro["name"] = outro_nome or companheiro["name"]

            if time_id >= item["_latest"]:
                item["_latest"] = time_id
                item["recentMatch"] = {
                    "time": time_id, "mode": modo, "map": mapa,
                    "result": "Vitória" if win_por_tag.get(tag) == "1" else ("Derrota" if win_por_tag.get(tag) == "0" else ""),
                    "type": tipo
                }

    saida = {}
    for tag, item in jogadores.items():
        modes = [{"name": name, "count": count} for name, count in item["modeCounts"].items()]
        modes.sort(key=lambda x: x["count"], reverse=True)
        mates = list(item["teammates"].values())
        mates.sort(key=lambda x: x["games"], reverse=True)
        saida[tag] = {
            "tag": tag, "nick": item["nick"], "region": item["region"],
            "totalGames": item["totalGames"], "winsInBSC": item["winsInBSC"],
            "topModes": modes[:5], "topPlayers": mates[:5],
            "recentMatch": item["recentMatch"]
        }

    os.makedirs("api", exist_ok=True)
    destino = "data/api/found_players.json"
    temporario = destino + ".tmp"
    with open(temporario, "w", encoding="utf-8") as arquivo:
        json.dump({
            "updatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "players": saida
        }, arquivo, ensure_ascii=False, separators=(",", ":"))
        arquivo.write("\n")
    os.replace(temporario, destino)
    print(f"[FOUND] Índice atualizado: {len(saida)} tags com partidas do histórico BSC.")


def leitura_esta_pendente():
    """Verifica o intervalo mínimo desde o início da última leitura registrada."""
    if not os.path.exists(ARQUIVO_STATUS_BOT):
        return True
    try:
        with open(ARQUIVO_STATUS_BOT, "r", encoding="utf-8") as arquivo:
            status = json.load(arquivo)
        ultima_inicio = str(status.get("inicio_ultima_leitura") or status.get("ultima_leitura") or "").strip()
        if not ultima_inicio:
            return True
        instante = datetime.fromisoformat(ultima_inicio.replace("Z", "+00:00"))
        if instante.tzinfo is None:
            instante = instante.replace(tzinfo=timezone.utc)
        decorrido = (datetime.now(timezone.utc) - instante.astimezone(timezone.utc)).total_seconds()
        restante = INTERVALO_LEITURA_MIN * 60 - decorrido
        if restante > 0:
            print(f"[AGENDA] Última leitura concluída há {int(decorrido // 60)} min. Nova coleta ainda não venceu; próxima tentativa em até 5 min.")
            return False
        return True
    except Exception as erro:
        # Status inválido nunca deve bloquear a coleta; registra e tenta recuperar.
        print(f"[AGENDA] Não foi possível interpretar {ARQUIVO_STATUS_BOT}: {erro}. Iniciando leitura para recuperar.")
        return True


def minerar_dados(forcar=False):
    global MAPEAMENTO_PLAYERS, CHAVE_ATUAL_NUM, API_KEY, INICIO_LEITURA_EPOCH
    if forcar:
        print("[AGENDA] Leitura manual forçada; ignorando o intervalo mínimo.")
    elif not leitura_esta_pendente():
        # A execução do Actions pode ocorrer antes dos 20 minutos. Crie um
        # relatório explícito sem inventar contadores nem consultar a API.
        _, times_aguardando = carregar_times_privados()
        salvar_relatorio_dados_privados(
            times_aguardando,
            stats_jogadores={},
            nicks_atuais={},
            leitura_executada=False,
        )
        return
    if not API_KEY:
        raise RuntimeError("Nenhuma chave da API configurada. Cadastre BRAWL_STARS_API_KEY_1 (e BRAWL_STARS_API_KEY_2) nos Secrets do GitHub e disponibilize-as no workflow.")
    INICIO_LEITURA_EPOCH = int(time.time())
    tags_torneio = set()

    # Automatização do Matcherino via arquivo 'torneios.txt'
    if os.path.exists('torneios.txt'):
        with open('torneios.txt', 'r') as f:
            for linha in f:
                t_id = linha.strip()
                if t_id.isdigit():
                    try:
                        url = f"https://matcherino.com/__api/bounties/{t_id}/participants"
                        req = requests.get(url, headers={'User-Agent': 'Mozilla/5.0'}, timeout=10)
                        if req.status_code == 200:
                            for player in req.json().get('body', []):
                                game_accs = str(player.get('gameAccounts', ''))
                                tags = re.findall(r'#[A-Z0-9]{6,10}', game_accs)
                                for tag in tags:
                                    if tag not in MAPEAMENTO_PLAYERS:
                                        MAPEAMENTO_PLAYERS[tag] = {"id_time": f"TRN_{t_id}", "nome_time": "Time Torneio", "regiao": "SA"}
                                    tags_torneio.add(tag)
                    except Exception as e:
                        print(f"Erro Matcherino {t_id}: {e}")

    # Participantes dos brackets públicos Matcherino: a tag só marca uma partida
    # como Matcherino quando o battleTime cai dentro da janela daquele torneio.
    matcherino_tag_periods = {}
    try:
        matcherino_tags_path = os.path.join("api", "matcherino_tournament_tags.json")
        if os.path.exists(matcherino_tags_path):
            with open(matcherino_tags_path, "r", encoding="utf-8") as arquivo_tags:
                payload_tags = json.load(arquivo_tags)
            for entry in payload_tags.get("entries", []):
                tag = str(entry.get("tag") or "").strip().upper()
                if not tag:
                    continue
                start_raw = str(entry.get("start_at") or "").strip()
                end_raw = str(entry.get("end_at") or "").strip()
                try:
                    start_dt = datetime.fromisoformat(start_raw.replace("Z", "+00:00")) if start_raw else None
                except Exception:
                    start_dt = None
                try:
                    end_dt = datetime.fromisoformat(end_raw.replace("Z", "+00:00")) if end_raw else None
                except Exception:
                    end_dt = None
                if start_dt and start_dt.tzinfo is None:
                    start_dt = start_dt.replace(tzinfo=timezone.utc)
                if end_dt and end_dt.tzinfo is None:
                    end_dt = end_dt.replace(tzinfo=timezone.utc)
                if start_dt:
                    matcherino_tag_periods.setdefault(tag, []).append((start_dt, end_dt))
            print(f"[MATCHERINO] {len(matcherino_tag_periods)} tags públicas com janela de torneio carregadas.")
    except Exception as erro_tags:
        print(f"[MATCHERINO][AVISO] Não foi possível carregar o índice de participantes: {erro_tags}")

    def partida_pertence_matcherino(tags_partida, battle_time):
        if not matcherino_tag_periods or not battle_time:
            return False
        try:
            instante = datetime.strptime(str(battle_time), "%Y%m%dT%H%M%S.%fZ").replace(tzinfo=timezone.utc)
        except Exception:
            return False
        for tag in tags_partida:
            chave = str(tag or "").strip().upper()
            for inicio, fim in matcherino_tag_periods.get(chave, []):
                limite = fim or (inicio + timedelta(days=21))
                if inicio <= instante <= limite:
                    return True
        return False

    tags_privados, times_privados = carregar_times_privados()
    if not os.path.exists(ARQUIVO_HISTORICO_PRIVADOS):
        pd.DataFrame(columns=COLUNAS_PICKS_PRIVADOS).to_csv(ARQUIVO_HISTORICO_PRIVADOS, index=False)
    MAPEAMENTO_PLAYERS.update(tags_privados)
    TAG_PARA_REGIAO = {t: i.get("regiao", "SA") for t, i in MAPEAMENTO_PLAYERS.items()}

    ids_registrados, ids_bans, ids_privados = set(), set(), set()
    assinaturas_registradas = {}
    if os.path.exists(ARQUIVO_BRUTO):
        try:
            df = pd.read_csv(ARQUIVO_BRUTO, dtype=str).fillna("")
            if "id_partida" in df.columns:
                duplicados_por_assinatura = set()
                for pid, grupo in df.groupby("id_partida", sort=False):
                    assinatura = assinatura_historica(pid, grupo)
                    if not assinatura:
                        continue
                    if assinatura in assinaturas_registradas:
                        pid_original = assinaturas_registradas[assinatura]
                        if str(pid) != str(pid_original):
                            duplicados_por_assinatura.add(str(pid))
                    else:
                        assinaturas_registradas[assinatura] = str(pid)

                # O mesmo battlelog pode aparecer com ordem diferente em cada
                # jogador consultado. Removemos apenas grupos com assinatura
                # idêntica (mesmos seis jogadores, picks, modo, mapa e horário).
                if duplicados_por_assinatura:
                    antes = len(df)
                    df = df[~df["id_partida"].astype(str).isin(duplicados_por_assinatura)].copy()
                    removidas = antes - len(df)
                    tmp = ARQUIVO_BRUTO + ".tmp"
                    df.to_csv(tmp, index=False)
                    os.replace(tmp, ARQUIVO_BRUTO)
                    print(f"[HISTÓRICO] Removidas {len(duplicados_por_assinatura)} partidas duplicadas por assinatura ({removidas} linhas).")

                ids_registrados = set(df["id_partida"].dropna().astype(str).unique())
        except Exception as erro:
            print(f"[HISTÓRICO] Não foi possível reconstruir as assinaturas existentes: {erro}")

    if os.path.exists(ARQUIVO_HISTORICO_PRIVADOS):
        df_priv_existente = pd.read_csv(ARQUIVO_HISTORICO_PRIVADOS, dtype=str).fillna("")
        df_priv_original = df_priv_existente.copy()
        df_priv_corrigido = sincronizar_owner_historico_privado(df_priv_existente, times_privados)
        if not df_priv_corrigido.equals(df_priv_original):
            tmp_owner = ARQUIVO_HISTORICO_PRIVADOS + ".owner.tmp"
            df_priv_corrigido.to_csv(tmp_owner, index=False)
            os.replace(tmp_owner, ARQUIVO_HISTORICO_PRIVADOS)
            df_priv_existente = df_priv_corrigido
        if "id_partida" in df_priv_existente.columns:
            ids_privados = set(df_priv_existente["id_partida"].dropna().astype(str).unique())

    if os.path.exists(ARQUIVO_BANS):
        try:
            dfb = pd.read_csv(ARQUIVO_BANS)
            if "id_partida" in dfb.columns: ids_bans = set(dfb["id_partida"].dropna().astype(str).unique())
        except: pass

    novas_picks, novas_picks_privados, novos_bans = [], [], []
    # Starr Player deve ser reconciliado também em partidas já presentes no CSV.
    # O bot relê battlelogs existentes, mas não cria novas linhas para IDs conhecidos.
    star_players_publicos, star_players_privados = {}, {}
    star_players_conflitantes_publicos, star_players_conflitantes_privados = set(), set()
    resultados_verificados = {}
    resultados_conflitantes = set()
    nicks_atuais = {}
    headers_api = {"Authorization": f"Bearer {API_KEY}"}
    print(f"[CHAVE] Usando a chave {CHAVE_ATUAL_NUM} de {len(CHAVES_API)} configurada(s) (revezamento a cada {INTERVALO_LEITURA_MIN} min).")
    falhas_de_chave = 0
    trocou_chave = False

    # --- Contadores de diagnóstico ---
    stats = {
        'total_players': 0, 'status_ok': 0, 'falhas_conexao': 0,
        'origem_sucesso': {}, 'total_items_lidos': 0, 'items_nao_3v3': 0,
        'items_tipo_nao_permitido': 0,
        'items_ja_existentes': 0, 'items_novos': 0, 'erros_processamento': 0,
    }

    # Diagnóstico individual por jogador.
    # Deve existir antes do loop para evitar NameError.
    stats_jogadores = {}

    for tag_busca, info_busca in list(MAPEAMENTO_PLAYERS.items()):
        sigla_busca = info_busca.get("regiao", "SA")
        tag_url = tag_busca.replace("#", "%23")
        stats['total_players'] += 1

        stats_jogadores[tag_busca] = {
            'nome': tag_busca,
            'lidas': 0,
            'validas_3v3': 0,
            'novas': 0,
            'existentes': 0,
            'erros': 0,
        }

        resp, origem, erro = buscar_battlelog(tag_url, headers_api)
        if resp is None and erro and any(c in erro for c in ("HTTP 401", "HTTP 403", "HTTP 429")):
            falhas_de_chave += 1
            # Chave recusada/limitada: troca uma única vez para a outra chave e tenta de novo.
            if falhas_de_chave >= 3 and not trocou_chave and len(CHAVES_API) > 1:
                trocou_chave = True
                CHAVE_ATUAL_NUM = 2 if CHAVE_ATUAL_NUM == 1 else 1
                API_KEY = CHAVES_API[CHAVE_ATUAL_NUM - 1]
                headers_api = {"Authorization": f"Bearer {API_KEY}"}
                print(f"[CHAVE] Chave recusada. Trocando para a chave {CHAVE_ATUAL_NUM}.")
                resp, origem, erro = buscar_battlelog(tag_url, headers_api)
        if resp is None:
            stats['falhas_conexao'] += 1
            stats_jogadores[tag_busca]['erros'] += 1
            if stats['falhas_conexao'] <= 8:
                print(f"  [FALHA] {tag_busca}: {erro}")
            continue

        stats['status_ok'] += 1
        stats['origem_sucesso'][origem] = stats['origem_sucesso'].get(origem, 0) + 1

        try:
            items = resp.json().get("items", [])
        except Exception:
            items = []
        stats['total_items_lidos'] += len(items)
        stats_jogadores[tag_busca]['lidas'] = len(items)

        for item in items:
            try:
                battle = item.get("battle", {})
                teams = battle.get("teams", [])
                if len(teams) != 2 or len(teams[0]) != 3 or len(teams[1]) != 3:
                    stats['items_nao_3v3'] += 1
                    continue

                mapa = item.get("event", {}).get("map", "Unknown")
                modo = item.get("event", {}).get("mode", "Unknown")
                b_time = item.get("battleTime")
                all_p = teams[0] + teams[1]
                tags_list = [p.get('tag', '') for p in all_p]
                nicks_list = [p.get('name', 'Unknown') for p in all_p]
                brawlers_list = [nome_brawler(p.get('brawler', {})) for p in all_p]

                is_matcherino = (
                    any(str(t).strip().upper() in tags_torneio for t in tags_list)
                    or partida_pertence_matcherino(tags_list, b_time)
                )
                tipo_raw = str(battle.get('type') or '').strip().lower()
                bans_raw = battle.get('bannedBrawlers') or battle.get('bans') or []

                # Só entram amistosos (friendly) e torneios (tournament).
                # O mesmo filtro vale para IDs privados e públicos.
                tipos_nao_permitidos = {
                    'ranked', 'soloranked', 'teamranked',
                    'challenge', 'championshipchallenge'
                }
                if tipo_raw in tipos_nao_permitidos:
                    stats['items_tipo_nao_permitido'] += 1
                    continue
                if tipo_raw == 'tournament':
                    tipo_final = 'matcherino' if is_matcherino else 'tournament'
                elif tipo_raw == 'friendly':
                    # Só marca como Matcherino quando a tag e a data coincidem com o torneio.
                    tipo_final = 'matcherino' if is_matcherino else ('tournament' if len(bans_raw) > 0 else 'scrim')
                else:
                    stats['items_tipo_nao_permitido'] += 1
                    continue

                battle_time_name = str(item.get("battleTime") or "")
                tag_consultada = str(tag_busca or "").strip().upper()
                for lado in teams:
                    for jogador in lado:
                        tag_jogador = str(jogador.get("tag") or "").strip().upper()
                        nick_jogador = str(jogador.get("name") or "").strip()
                        if not tag_jogador or not nick_jogador:
                            continue
                        anterior_nick = nicks_atuais.get(tag_jogador)
                        if not anterior_nick or battle_time_name >= anterior_nick[0]:
                            nicks_atuais[tag_jogador] = (battle_time_name, nick_jogador)
                        if tag_jogador == tag_consultada:
                            stats_jogadores[tag_busca]["nome"] = nick_jogador

                vencedor_idx, status_resultado = validar_resultado_batalha(
                    battle, teams, tag_busca
                )
                if vencedor_idx is None:
                    stats.setdefault("resultados_rejeitados", {})
                    stats["resultados_rejeitados"][status_resultado] = (
                        stats["resultados_rejeitados"].get(status_resultado, 0) + 1
                    )
                    continue

                # A métrica considera somente partidas 3v3 amistosas/torneio
                # com resultado confirmado, que são as únicas gravadas.
                stats_jogadores[tag_busca]['validas_3v3'] += 1
                momento = formatar_data_brawl(b_time)

                time_str = b_time.split(".")[0] if b_time else "00000000T000000"
                pid_legado = f"{time_str}_{mapa}_{'_'.join(tags_list)}_{'_'.join(brawlers_list)}"
                assinatura = assinatura_partida(b_time, modo, mapa, teams)
                pid = assinaturas_registradas.get(assinatura, pid_legado)
                tags_normalizadas = [str(t).strip().upper() for t in tags_list]
                tags_vencedoras = sorted(
                    str(p.get("tag") or "").strip().upper()
                    for p in teams[vencedor_idx]
                    if str(p.get("tag") or "").strip()
                )

                observacao = {
                    "vencedores": tags_vencedoras,
                    "tags": sorted(tags_normalizadas),
                    "resultado": str(battle.get("result") or "").strip().lower(),
                }
                anterior = resultados_verificados.get(pid)
                if anterior and (
                    anterior["vencedores"] != observacao["vencedores"]
                    or anterior["tags"] != observacao["tags"]
                ):
                    resultados_conflitantes.add(pid)
                else:
                    resultados_verificados[pid] = observacao
                assinaturas_registradas[assinatura] = pid

                # Resultado já foi validado considerando o lado do jogador consultado.
                reg_final = "/".join(sorted({TAG_PARA_REGIAO.get(t, sigla_busca) for t in tags_list}))

                t0_id, t0_nome = "OPONENTE_T0", "Unknow T0"
                t1_id, t1_nome = "OPONENTE_T1", "Unknow T1"

                def identificar_lado_privado(lado):
                    for jogador in lado:
                        tag = str(jogador.get("tag") or "").strip().upper()
                        if tag in tags_privados:
                            info = tags_privados[tag]
                            return info["id_time"], info["nome_time"]
                    return None

                privado_t0 = identificar_lado_privado(teams[0])
                privado_t1 = identificar_lado_privado(teams[1])
                if privado_t0:
                    t0_id, t0_nome = privado_t0
                else:
                    for p in teams[0]:
                        if p.get('tag') in MAPEAMENTO_PLAYERS:
                            t0_id, t0_nome = MAPEAMENTO_PLAYERS[p['tag']]["id_time"], MAPEAMENTO_PLAYERS[p['tag']]["nome_time"]
                            break
                if privado_t1:
                    t1_id, t1_nome = privado_t1
                else:
                    for p in teams[1]:
                        if p.get('tag') in MAPEAMENTO_PLAYERS:
                            t1_id, t1_nome = MAPEAMENTO_PLAYERS[p['tag']]["id_time"], MAPEAMENTO_PLAYERS[p['tag']]["nome_time"]
                            break

                star_player = battle.get("starPlayer") or battle.get("star_player") or {}
                if isinstance(star_player, dict):
                    star_tag = str(star_player.get("tag") or "").strip().upper()
                    star_name = str(star_player.get("name") or "").strip()
                else:
                    star_tag = str(star_player or "").strip().upper()
                    star_name = ""
                if star_tag and not star_name:
                    star_name = next((str(p.get("name") or "") for lado in teams for p in lado if str(p.get("tag") or "").strip().upper() == star_tag), "")
                owner_t0 = str(privado_t0 and tags_privados.get(next(
                    (str(p.get("tag") or "").strip().upper() for p in teams[0]
                     if str(p.get("tag") or "").strip().upper() in tags_privados), ""), {}).get("owner_time") or "")
                owner_t1 = str(privado_t1 and tags_privados.get(next(
                    (str(p.get("tag") or "").strip().upper() for p in teams[1]
                     if str(p.get("tag") or "").strip().upper() in tags_privados), ""), {}).get("owner_time") or "")
                partida_privada = bool(owner_t0 or owner_t1)
                ids_destino = ids_privados if partida_privada else ids_registrados

                # Guarda o Starr Player mesmo quando o ID já existe: assim o
                # histórico antigo, que tinha as colunas vazias, é preenchido.
                if star_tag:
                    updates_star = star_players_privados if partida_privada else star_players_publicos
                    conflicts_star = star_players_conflitantes_privados if partida_privada else star_players_conflitantes_publicos
                    previous_star = updates_star.get(pid)
                    if previous_star and previous_star.get("tag") and previous_star["tag"] != star_tag:
                        conflicts_star.add(pid)
                    elif pid not in conflicts_star:
                        updates_star[pid] = {
                            "tag": star_tag,
                            "name": star_name or (previous_star or {}).get("name", "")
                        }
                if pid not in ids_destino:
                    stats['items_novos'] += 1
                    stats_jogadores[tag_busca]['novas'] += 1
                    for i in range(6):
                        venceu = 1 if str(tags_list[i]).strip().upper() in set(tags_vencedoras) else 0
                        id_t, nm_t = (t0_id, t0_nome) if i < 3 else (t1_id, t1_nome)
                        linha = [
                            pid, reg_final, ";".join(tags_list), ";".join(nicks_list),
                            brawlers_list[i], venceu, f"{venceu*100}.0%", modo, mapa,
                            momento, tags_list[i], nicks_list[i], id_t, nm_t, tipo_final
                        ]
                        if partida_privada:
                            owner = owner_t0 if i < 3 else owner_t1
                            novas_picks_privados.append(linha + [star_tag, star_name, owner])
                        else:
                            novas_picks.append(linha + [star_tag, star_name])
                    ids_destino.add(pid)
                else:
                    stats['items_ja_existentes'] += 1
                    stats_jogadores[tag_busca]['existentes'] += 1

                if bans_raw and pid not in ids_bans and not partida_privada:
                    bans_a, bans_b = [], []
                    if isinstance(bans_raw, list):
                        if len(bans_raw) <= 2:
                            if len(bans_raw) > 0: bans_a.append(bans_raw[0])
                            if len(bans_raw) > 1: bans_b.append(bans_raw[1])
                        else:
                            m = len(bans_raw)//2
                            bans_a, bans_b = bans_raw[:m], bans_raw[m:]

                    for b in bans_a:
                        bb = nome_brawler(b)
                        if bb != 'UNKNOWN': novos_bans.append([pid, reg_final, mapa, modo, t0_id, t0_nome, bb, momento, tipo_final])
                    for b in bans_b:
                        bb = nome_brawler(b)
                        if bb != 'UNKNOWN': novos_bans.append([pid, reg_final, mapa, modo, t1_id, t1_nome, bb, momento, tipo_final])
                    ids_bans.add(pid)

            except Exception as e:
                stats['erros_processamento'] += 1
                stats_jogadores[tag_busca]['erros'] += 1
                if stats['erros_processamento'] <= 5:
                    print(f"  [ERRO processamento] {tag_busca}: {e}")

    if novas_picks:
        # Migra o CSV antigo adicionando colunas novas sem perder o histórico.
        if os.path.exists(ARQUIVO_BRUTO):
            try:
                df_existente = pd.read_csv(ARQUIVO_BRUTO, dtype=str).fillna("")
                alterou_schema = False
                legadas = [c for c in COLUNAS_REMOVIDAS if c in df_existente.columns]
                if legadas:
                    df_existente = df_existente.drop(columns=legadas)
                    alterou_schema = True
                for coluna in COLUNAS_PICKS:
                    if coluna not in df_existente.columns:
                        df_existente[coluna] = ""
                        alterou_schema = True
                if alterou_schema:
                    df_existente = df_existente.reindex(columns=COLUNAS_PICKS, fill_value="")
                    df_existente.to_csv(ARQUIVO_BRUTO, index=False)
            except Exception as e:
                raise RuntimeError(f"Não foi possível migrar o schema de {ARQUIVO_BRUTO}: {e}")
        df_p = pd.DataFrame(novas_picks, columns=COLUNAS_PICKS)
        df_p.to_csv(ARQUIVO_BRUTO, mode='a', header=not os.path.exists(ARQUIVO_BRUTO), index=False)
        print(f"Salvo: {len(df_p)//6} jogos no {ARQUIVO_BRUTO}")

    if novas_picks_privados:
        df_novas_privadas = pd.DataFrame(novas_picks_privados, columns=COLUNAS_PICKS_PRIVADOS)
        if os.path.exists(ARQUIVO_HISTORICO_PRIVADOS):
            df_antigo_privado = pd.read_csv(ARQUIVO_HISTORICO_PRIVADOS, dtype=str).fillna("")
            for coluna in COLUNAS_PICKS_PRIVADOS:
                if coluna not in df_antigo_privado.columns:
                    df_antigo_privado[coluna] = ""
            df_novas_privadas = pd.concat([df_antigo_privado[COLUNAS_PICKS_PRIVADOS], df_novas_privadas], ignore_index=True)
        df_novas_privadas = df_novas_privadas.drop_duplicates(subset=["id_partida", "player_tag"], keep="first")
        temporario_privado = ARQUIVO_HISTORICO_PRIVADOS + ".tmp"
        df_novas_privadas.to_csv(temporario_privado, index=False)
        os.replace(temporario_privado, ARQUIVO_HISTORICO_PRIVADOS)
        print(f"[PRIVADOS] Histórico atualizado: {len(novas_picks_privados)//6} partida(s) nova(s).")

    if os.path.exists(ARQUIVO_HISTORICO_PRIVADOS):
        df_relatorio_privado = pd.read_csv(ARQUIVO_HISTORICO_PRIVADOS, dtype=str).fillna("")
        roster_alterado = atualizar_rosters_privados(times_privados)
        if roster_alterado:
            tags_privados, times_privados = carregar_times_privados()
            MAPEAMENTO_PLAYERS.update(tags_privados)
            TAG_PARA_REGIAO = {t: i.get("regiao", "SA") for t, i in MAPEAMENTO_PLAYERS.items()}
            # Inclui as três tags do roster recém-descoberto nas próximas leituras.
            print("[PRIVADOS] Roster atual será consultado na próxima execução do leitor.")
        print("\\n========== RELATÓRIO DOS TIMES PRIVADOS ==========")
        for time_info in times_privados:
            team_id = str(time_info["id"])
            owner = str(time_info["owner"]).strip().lower()
            mask = (
                df_relatorio_privado["id_time"].astype(str).str.strip().eq(team_id)
                & df_relatorio_privado["owner_time"].astype(str).str.strip().str.lower().eq(owner)
            )
            partidas_time = df_relatorio_privado.loc[mask, "id_partida"].nunique()
            roster_now = len(time_info.get("tags", []))
            roster_names = df_relatorio_privado.loc[mask].sort_values("data_adicao", ascending=False).drop_duplicates("player_tag")
            players_text = ", ".join(
                str(row.get("player_name") or row.get("player_tag") or "")
                for _, row in roster_names.head(3).iterrows()
            )
            print(f"{time_info['nome']} | Owner: {owner or 'não informado'} | ID: {team_id} | Região: {time_info['regiao']} | Roster cadastrado: {roster_now} | Partidas coletadas: {partidas_time}")
            if players_text:
                print(f"  Roster atual identificado: {players_text}")
        print(f"[PRIVADOS] Total: {df_relatorio_privado['id_partida'].nunique()} partidas, {len(df_relatorio_privado)} linhas.")
        print("===================================================")

    # Corrige partidas já existentes quando a API fornece uma observação válida.
    # Se jogadores consultados produzirem vencedores diferentes para o mesmo ID,
    # a partida é preservada sem alteração e reportada para auditoria.
    if resultados_verificados and os.path.exists(ARQUIVO_BRUTO):
        try:
            df_hist = pd.read_csv(ARQUIVO_BRUTO, dtype=str).fillna("")
            alteracoes = 0
            for pid, obs in resultados_verificados.items():
                if pid in resultados_conflitantes:
                    continue
                mask = df_hist["id_partida"].astype(str) == str(pid)
                if not mask.any():
                    continue
                tags = obs["tags"]
                vencedores = set(obs.get("vencedores", []))
                idxs = df_hist.index[mask]
                for idx in idxs:
                    tag_linha = str(df_hist.at[idx, "player_tag"]).strip().upper()
                    if not tag_linha:
                        continue
                    novo_win = "1" if tag_linha in vencedores else "0"
                    if str(df_hist.at[idx, "win"]) != novo_win:
                        df_hist.at[idx, "win"] = novo_win
                        df_hist.at[idx, "win_rate"] = "100.0%" if novo_win == "1" else "0.0%"
                        alteracoes += 1
            if alteracoes:
                tmp_hist = ARQUIVO_BRUTO + ".tmp"
                df_hist.to_csv(tmp_hist, index=False)
                os.replace(tmp_hist, ARQUIVO_BRUTO)
            print(f"[RESULTADOS] Linhas históricas corrigidas com confirmação da API: {alteracoes}")
            if resultados_conflitantes:
                print(f"[RESULTADOS][ALERTA] {len(resultados_conflitantes)} partidas com observações conflitantes não foram alteradas.")
        except Exception as e:
            raise RuntimeError(f"Falha ao reconciliar resultados já registrados: {e}")

    def reconciliar_starr_players(arquivo, atualizacoes, conflitantes, descricao):
        if not atualizacoes or not os.path.exists(arquivo):
            return 0
        try:
            df_star = pd.read_csv(arquivo, dtype=str).fillna("")
            if "id_partida" not in df_star.columns:
                return 0
            for coluna in ("star_player_tag", "star_player_name"):
                if coluna not in df_star.columns:
                    df_star[coluna] = ""
            alteracoes = 0
            for pid, jogador in atualizacoes.items():
                if pid in conflitantes:
                    continue
                mask_id = df_star["id_partida"].astype(str) == str(pid)
                if not mask_id.any():
                    continue
                valores = {
                    "star_player_tag": str(jogador.get("tag") or "").strip().upper(),
                    "star_player_name": str(jogador.get("name") or "").strip()
                }
                for coluna, valor in valores.items():
                    if not valor:
                        continue
                    mask_vazia = mask_id & df_star[coluna].astype(str).str.strip().eq("")
                    indices = df_star.index[mask_vazia]
                    if len(indices):
                        df_star.loc[indices, coluna] = valor
                        alteracoes += len(indices)
            if alteracoes:
                temporario = arquivo + ".star-player.tmp"
                df_star.to_csv(temporario, index=False)
                os.replace(temporario, arquivo)
            print(f"[STAR PLAYER] {descricao}: {alteracoes} campo(s) histórico(s) preenchido(s).")
            if conflitantes:
                print(f"[STAR PLAYER][ALERTA] {len(conflitantes)} partida(s) com Starr Player conflitante(s) foram preservadas sem alteração.")
            return alteracoes
        except Exception as erro:
            raise RuntimeError(f"Falha ao reconciliar Starr Player em {arquivo}: {erro}")

    reconciliar_starr_players(
        ARQUIVO_BRUTO,
        star_players_publicos,
        star_players_conflitantes_publicos,
        "Histórico público"
    )
    reconciliar_starr_players(
        ARQUIVO_HISTORICO_PRIVADOS,
        star_players_privados,
        star_players_conflitantes_privados,
        "Histórico privado"
    )

    atualizar_nicks_historicos(nicks_atuais)

    if novos_bans:
        df_b = pd.DataFrame(novos_bans, columns=COLUNAS_BANS)
        df_b.to_csv(ARQUIVO_BANS, mode='a', header=not os.path.exists(ARQUIVO_BANS), index=False)
        print(f"Salvo: {len(novos_bans)} bans no {ARQUIVO_BANS}")

    publicar_bans_publicos()

    if not novas_picks and not novos_bans:
        print("Nenhum dado novo.")

    # O roster é recalculado sempre a partir do histórico completo.
    # Portanto, ele não depende de mês/data e continua correto mesmo quando
    # a execução atual não adiciona partidas novas.
    atualizar_rosters_automaticos()
    gerar_base_found()
    diagnosticar_historico_por_regiao()

    gravar_status_bot(stats.get('items_novos', 0))

    print("\n========== DIAGNOSTICO DA EXECUCAO ==========")
    print(f"Jogadores consultados: {stats['total_players']}")
    print(f"  Respostas OK: {stats['status_ok']}  (via proxy IP fixo: {stats['origem_sucesso'].get('proxy',0)})")
    print(f"  Falhas de conexao/autenticacao: {stats['falhas_conexao']}")
    print(f"Partidas brutas lidas nos battlelogs: {stats['total_items_lidos']}")
    print(f"  Descartadas (nao eram 3v3): {stats['items_nao_3v3']}")
    print(f"  Descartadas (tipo nao amistoso/torneio): {stats['items_tipo_nao_permitido']}")
    print(f"  Ja existentes no historico: {stats['items_ja_existentes']}")
    print(f"  Novas partidas: {stats['items_novos']}")
    print(f"  Erros ao processar item: {stats['erros_processamento']}")
    rejeitados = stats.get("resultados_rejeitados", {})
    print(f"  Resultados rejeitados por falta de confirmação: {sum(rejeitados.values())}")
    for motivo, quantidade in sorted(rejeitados.items()):
        print(f"    - {motivo}: {quantidade}")

    print("\n========== PARTIDAS POR JOGADOR ==========")
    for tag, dados in stats_jogadores.items():
        print(
            f"{tag} | {dados['nome']} | "
            f"Lidas: {dados['lidas']} | "
            f"3v3: {dados['validas_3v3']} | "
            f"Novas: {dados['novas']} | "
            f"Existentes: {dados['existentes']} | "
            f"Erros: {dados['erros']}"
        )
    print("===========================================")
    print("==============================================\\n")

    salvar_relatorio_dados_privados(
        times_privados,
        stats_jogadores=stats_jogadores,
        nicks_atuais=nicks_atuais,
        leitura_executada=True,
    )

if __name__ == "__main__":
    import argparse

    parser = argparse.ArgumentParser(description="Leitor automático de partidas do Brawl Stars.")
    parser.add_argument(
        "--forcar",
        "--force",
        action="store_true",
        dest="forcar",
        help="Executa a leitura imediatamente, ignorando o intervalo mínimo de 20 minutos."
    )
    argumentos = parser.parse_args()
    minerar_dados(forcar=argumentos.forcar)
