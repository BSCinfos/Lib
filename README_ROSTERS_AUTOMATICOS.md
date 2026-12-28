# Roster automático mensal — BSCinfos

O `gerador.py` é a fonte de verdade dos rosters automáticos e atualiza `data/rosters.json` durante o Bot Minerador.

## Regra de atualização

O player-chave permanece sendo a tag cadastrada em `MAPEAMENTO_PLAYERS`. Os dois parceiros são identificados pelas partidas válidas do mês corrente.

Cada integrante do roster recebe um campo `stats_since`, usado pela página TIMES para contar os picks individuais desde a data em que aquele integrante passou a fazer parte da composição atual:

- **Os dois parceiros permanecem:** mantém a data de início dos três jogadores e todo o histórico individual acumulado.
- **Um parceiro permanece:** mantém o histórico do player-chave e do parceiro que ficou; o novo parceiro começa em `01/MM/AAAA` do mês corrente.
- **Nenhum parceiro permanece:** reinicia a contagem dos três em `01/MM/AAAA` do mês corrente.
- **Ainda não há dados suficientes no mês:** conserva o último roster válido, sem apagar jogadores nem contagens.

A comparação é feita por tag, não pelo nick, para que alterações de nome não reiniciem estatísticas. A seleção mensal também é preservada quando o mês acabou de começar e ainda não há duas substituições confirmadas, evitando troca prematura do roster.

O processo roda junto com o Bot Minerador e também pode ser executado manualmente com:

```bash
python gerar_rosters_automaticos.py
```

O resultado continua no formato consumido pelo `app.js`, em `data/rosters.json`.


## Cadastro central aprovado pelo ADMIN

Os rosters registrados na tela TEAMS também entram no gerador automaticamente. O Bot Minerador baixa o snapshot aprovado pelo ADMIN em data/rosters_registrados.json e o gerador adiciona os três jogadores do roster ao MAPEAMENTO_PLAYERS antes de calcular as composições mensais.

A aba privada rosters_publicos é mantida pelo Apps Script. Somente ADMIN pode salvar o roster; o bot consulta o feed usando PRIVATE_TEAMS_FEED_TOKEN. Se o Apps Script ainda não tiver a ação rostersRegistry publicada, o bot preserva o último snapshot e continua a leitura normal.

