# BSCinfos — alterações desta versão

## O que fazer ANTES de subir para o GitHub (obrigatório)
1. **Secrets** (Settings > Secrets and variables > Actions > New repository secret):
   - `BRAWL_STARS_API_KEY_1` e `BRAWL_STARS_API_KEY_2` — suas duas keys da API do Brawl Stars
     (as duas precisam estar cadastradas no IP do proxy 45.79.218.79).
   - `DATA_KEY` — a chave que está no arquivo `SEGREDOS_NAO_COMMITAR.txt` (fora deste ZIP).
2. Suba o conteúdo desta pasta no repositório. O `data/historico_bruto.csv` em texto puro **não está mais no ZIP**:
   só existe o `data/historico_bruto.enc` (criptografado). O `.gitignore` impede o CSV puro de ser commitado.
3. **Apague o histórico antigo do Git.** Os commits antigos ainda contêm o CSV e as senhas em texto puro e
   continuam públicos. Opções: `git filter-repo --path data/historico_bruto.csv --path users.js --invert-paths`
   (e force push) ou criar um repositório novo só com estes arquivos.
4. **Troque as senhas.** As senhas antigas já foram expostas. Edite uma cópia de `data/usuarios_senhas.exemplo.json`
   (salve como `data/usuarios_senhas.json`, NUNCA commite), e rode:
   `DATA_KEY=<chave> python proteger_dados.py usuarios` — isso regera o `users.js`.
   Usuários com senha curta (menos de 8 caracteres) devem ganhar senhas de 12+ caracteres: o hash fica público
   e senhas curtas podem ser descobertas por força bruta offline.

## Bot (a cada 15 min, 2 keys em revezamento)
- `.github/workflows/bot.yml` roda a cada 15 min; `gerador.py` usa a key 1 numa janela de 15 min e a key 2 na
  seguinte. Cada key lê 1x a cada 30 min (nunca mais que 30). Se uma key for recusada (401/403/429), troca para a outra.
- Se só a key 1 existir, o bot usa só ela. O cron do GitHub pode atrasar alguns minutos.
- Gadget e Star Power foram removidos do `gerador.py` e do CSV. `data/status_bot.json` é gravado a cada execução.

## Site
- **Footer** colado embaixo e nos cantos (`platform.css`).
- **Torneio**: cards de partidas de torneio mostram `element/tournament.png`.
  Os ícones `tournament.png`, `scrim.png` e `matcherino.png` incluídos são PROVISÓRIOS: substitua pelos seus.
- **Unknow**: "Desconhecido" aparece como "Unknow" (site, CSV e gerador); logos quebradas usam `element/teams/unknow.png`.
- **META**: mostra os 3 mapas mais jogados de cada modo (contagem de id_partida: amistosas + torneio + matcherino).
- **Filtros** (botão no canto superior direito, aba lateral): data, intervalo, região, time, player, modo, mapa,
  game, set e limpar. Vale para META, BRAWLER, MAPS, TEAMS e BATTLELOG.
- **Menu lateral**: idiomas (pt-BR, pt-PT, en-US, en-GB, es, fr, de, ja) e telas renomeadas
  (META, BRAWLER, MAPS, TEAMS, BATTLELOG). Traduzidos: menu, filtros, index, draft e builds; as tabelas de dados
  continuam no idioma original.
- **index.html**: "Próxima leitura de dados em..." com contagem regressiva (lê `data/status_bot.json`).
- **builds.html**: armazenamento de builds de partidas do Matcherino (torneios Ouro e Prata). Só o admin registra;
  exporte o JSON e publique como `data/builds_matcherino.json`.
- **Draft**: menu BSCdraft (Torneio/Scrim > MD3/MD5/MD7 > região), placar da série com bans e picks por game,
  tabuleiro ajustado à tela, "?" abaixo do mapa (first pick, last pick e top 15) e sem "?" de sugestão na análise
  final e na imagem baixada. O first/last pick é uma ESTIMATIVA (o histórico não guarda a ordem dos picks).
- **Ícone** do sistema na aba do navegador (`favicon.png`, `favicon.ico`, `apple-touch-icon.png`).

## Proteção dos dados
- `data/historico_bruto.enc`: CSV criptografado (AES-256-GCM). `users.js`: só hashes (PBKDF2-SHA256, 200 mil iterações)
  e a chave dos dados embrulhada com a senha de cada usuário. O navegador decifra o CSV na memória após o login.
- Limites: o botão "Teste grátis" dá acesso aos dados por 30 min (a senha do teste é pública). Para bloquear dados
  no teste: `python proteger_dados.py --sem-teste usuarios` e remova o botão no `login.html`.
  Quem tem login válido continua podendo copiar os dados que enxerga. Os arquivos em `data/api/` e `data/rosters.json`
  continuam públicos.
