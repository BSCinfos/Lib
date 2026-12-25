# BSCinfos Analytics API v1

Camada JavaScript somente leitura disponível nas páginas regionais por meio de `window.BSC_ANALYSIS_API`.

## Origem dos dados

A API calcula estatísticas a partir do histórico de partidas e dos registros de ban que o próprio BSCinfos já carrega. Ela não faz scraping nem chama endpoints privados ou não documentados de CoreStats/GUSCO; também não expõe tokens da API oficial da Supercell.

## Métodos

- `getOverview(options?)`: games válidos, equipes, players, mapas e modos.
- `getDataQuality(options?)`: cobertura do histórico, games válidos, incompletos e descartados por Brawler duplicado.
- `getMeta(options?)`: picks, Pick Rate (denominador = todos os picks de games válidos), Win Rate, Ban Rate, tamanho da amostra e Meta Score por Brawler.
- `getMaps(options?)`: volume por modo/mapa, Brawlers mais utilizados, composições e equipes com desempenho por mapa.
- `getCounters(brawler, options?)`: confrontos entre o Brawler escolhido e escolhas adversárias, com até três partidas de exemplo.
- `getClassCounters(className, options?)`: resultados por classe, quando o catálogo de classes estiver carregado.
- `getBans(options?)`: bans, frequência, mapas e modos.
- `getTeams(options?)`, `getPlayers(options?)`: estatísticas de equipes e jogadores.
- `getHeadToHead(teamA, teamB, options?)`: histórico direto entre duas equipes.
- `getBrawlerAnalysis(brawler, options?)`: perfil competitivo do Brawler com picks, Pick Rate, WR bruto e ajustado (prior de 20 picks a 50%), Ban Rate integrado de Battlelog + Matcherino, desempenho por mapa/modo/tipo de partida, counters, sinergias, trios com mapa/modo principal, jogadores de destaque e até três partidas de exemplo por matchup. Inclui médias de kills, deaths, K/D, dano, DPS, cura e dano recebido quando os relatórios individuais fornecem esses campos; cada métrica informa sua própria amostra.
  - `loadouts`: top Gadgets e Star Powers, com usos, WR quando houver resultado, modo e mapa principal. Combina relatórios públicos de partida com `data/builds_matcherino.json` quando esse arquivo contém builds publicadas. A ausência de dados não é interpretada como zero uso.
- `getMatcherinoBans(options?)`: bans agregados por Brawler, com Ban Rate, games, mapas e modos.
- `getMatcherinoBrawlerLoadouts(options?)`: Gadgets e Star Powers mais usados por Brawler, com mapa/modo principal.
- `getMatcherinoTeamBans(options?)`: registros de bans Matcherino por equipe, região e período.
- `getMatcherinoMapBrawlerStats(options?)`: picks/bans por Brawler, mapa e modo, para os filtros de MAPS e a análise de mapas em BRAWLERS.

- `getPlayerProfile(tag, options?)`: perfil individual, picks, parceiros, dupla mais frequente e partida mais recente.
- `getHeadToHeadAnalysis(teamA, teamB, options?)`: vitórias por modo, desempenho acumulado, sequências e scrims recentes.
- `getBattlelog(options?)`: games recentes.
- `snapshot(options?)`: resumo agregado.

As opções `region`, `type`, `mode`, `map`, `team`, `player`, `from` e `to` refinam a consulta; `{ filtered: false }` consulta o histórico bruto carregado. Por padrão, os métodos respeitam os filtros ativos da página. Games com Brawler repetido dentro da mesma equipe são descartados em todas as consultas analíticas; espelhos entre equipes adversárias continuam válidos. Times, jogadores, bans, META e mapas usam somente games válidos. As taxas são calculadas no conjunto atualmente disponível, sem inventar Elo ou estatísticas oficiais que não existam nos dados locais.

**Contagem:** os campos `games` representam cada partida individual (`id_partida`) dentro das séries MD3/MD5. Os campos antigos `sets` continuam disponíveis como aliases de compatibilidade, mas as telas do sistema exibem e contabilizam GAMES. O placar da série (por exemplo, `2–1`) é independente da quantidade de games disputados.

## Estatísticas de Brawlers

O perfil competitivo combina o histórico de picks/bans do BSCinfos com os relatórios individuais públicos do Matcherino. Pick Rate e Ban Rate usam o mesmo recorte analítico válido da página. O WR ajustado aplica um prior fixo de 20 picks com 50% de aproveitamento para reduzir distorções em amostras pequenas; o WR bruto permanece disponível lado a lado.

Kills, deaths, dano causado, cura, dano recebido e DPS são médias apenas dos relatórios que contêm cada campo. O K/D é calculado somente em registros que contêm kills e deaths simultaneamente. Quando o relatório não publica DPS direto, ele é calculado como dano dividido pela duração da partida.

Gadget, Star Power e Hipercarga são contabilizados apenas quando o relatório identifica o equipamento selecionado. Os registros históricos anteriores à ampliação do coletor podem não conter esses campos; eles serão preenchidos gradualmente nas próximas execuções do Bot Minerador. Não se deve interpretar ausência de registros como zero uso ou como evidência de que o item não foi equipado.

As análises por modo, tipo de partida e trio usam os jogos válidos no recorte aplicado. O recorte de origem distingue scrims e torneios somente quando o histórico identifica o tipo da partida.

## Índices compactos do Matcherino

O histórico bruto é armazenado em partes numeradas, como `data/api/matcherino_player_stats1.json`, `data/api/matcherino_player_stats2.json` e assim por diante. O índice `data/api/matcherino_player_stats_index.json` lista todas as partes e informa a quantidade total de registros. Cada parte tem limite padrão de 95 MiB (configurável por `BSC_MATCHERINO_STATS_MAX_BYTES`). Os workflows leem o índice, mesclam registros antigos e novos sem duplicar a mesma linha de partida/jogador e criam novas partes automaticamente quando necessário; o arquivo legado sem número é aceito durante a migração. O navegador carrega todas as partes pelo índice. O fluxo `.github/workflows/matcherino-bracket-sync.yml` gera `data/api/matcherino_player_brawler_stats.json` a partir do histórico combinado, agregando por região, modo, mapa, data e Brawler, sem exigir que os perfis baixem todos os relatórios individuais.

Os confrontos diretos são publicados em arquivos individuais por Brawler (`data/api/matcherino_brawler_matchups_<brawler>.json`) e localizados por `data/api/matcherino_brawler_matchups_index.json`. A tela de Head to Head carrega apenas os arquivos dos dois Brawlers selecionados, sem baixar a base completa de confrontos.

O coletor grava `kills`, `deaths`, `damage`, `healing`, `damage_received`, `dps`, `duration`, `win`, `gadget` e `star_power` quando o relatório público fornece esses valores. O índice compacto inclui amostras separadas para cada métrica e conta K/D apenas quando kills e deaths estão presentes no mesmo registro.

A lista pública de builds também é consultada em `data/builds_matcherino.json`. Esse arquivo precisa conter builds publicadas para complementar os relatórios; se estiver vazio, o painel utiliza apenas os dados de partida disponíveis. Equipamento sem mapa ou modo no registro de origem não recebe um contexto inventado.
