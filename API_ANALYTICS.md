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
- `getBrawlerAnalysis(brawler, options?)`: picks, mapas, bans, counters e até três partidas de exemplo por matchup, com processamento assíncrono.
- `getPlayerProfile(tag, options?)`: perfil individual, picks, parceiros, dupla mais frequente e partida mais recente.
- `getHeadToHeadAnalysis(teamA, teamB, options?)`: vitórias por modo, desempenho acumulado, sequências e scrims recentes.
- `getBattlelog(options?)`: games recentes.
- `snapshot(options?)`: resumo agregado.

As opções `region`, `type`, `mode`, `map`, `team`, `player`, `from` e `to` refinam a consulta; `{ filtered: false }` consulta o histórico bruto carregado. Por padrão, os métodos respeitam os filtros ativos da página. Games com Brawler repetido dentro da mesma equipe são descartados em todas as consultas analíticas; espelhos entre equipes adversárias continuam válidos. Times, jogadores, bans, META e mapas usam somente games válidos. As taxas são calculadas no conjunto atualmente disponível, sem inventar Elo ou estatísticas oficiais que não existam nos dados locais.

**Contagem:** os campos `games` representam cada partida individual (`id_partida`) dentro das séries MD3/MD5. Os campos antigos `sets` continuam disponíveis como aliases de compatibilidade, mas as telas do sistema exibem e contabilizam GAMES. O placar da série (por exemplo, `2–1`) é independente da quantidade de games disputados.
