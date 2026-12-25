# BSCinfos — o que mudou nesta versão e o que você precisa fazer

## 1. Apagar o Builds (o ZIP não consegue apagar arquivos)
No terminal, na pasta do repositório:
```
git rm builds.html builds.css builds.js data/builds_matcherino.json
git commit -m "Remove Builds"
git push origin main
```
O link BUILDS já saiu do menu.

## 2. Logins sem terminal (nova página ADMIN)
- Entre como `admin`: aparece **ADMIN** no menu (ou abra `admin.html`).
- Lista os usuários, cria novo, redefine senha e exclui. A senha vale só depois de **Publicar**.
- **Publicar no GitHub** usa um token pessoal que você cola na página (fica só na memória da aba):
  GitHub > Settings > Developer settings > Personal access tokens > Fine-grained tokens > Generate new token >
  só este repositório > permissões **Contents: Read and write** e **Actions: Read and write** > validade curta.
- Sem token: **Baixar users.js** e enviar pelo GitHub (Add file > Upload files).
- O `users.js` deste ZIP mantém as senhas que já funcionam hoje. **Troque todas pela página ADMIN assim que publicar.**
- O botão **Executar o bot agora** dispara o workflow na hora (precisa do token com Actions).

## 3. Bot e contador
- O workflow agora acorda a cada 5 min e só lê quando chega o horário (`data/status_bot.json`), a cada 15 min, alternando as
  2 keys (cada key lê a cada 30 min). Isso reduz o atraso do agendamento do GitHub, que não é pontual.
- O contador da página inicial lê o `data/status_bot.json` direto do GitHub e mostra o atraso se houver.
- O `bot.yml` agora não usa mais o `data/estatisticas_finais.csv` (arquivo que você removeu).

## 4. Login com vídeo
- O login já usava `logos_loop.mp4`; agora há também `logos_loop.webm` e uma imagem de reserva (`logos_loop_poster.jpg`),
  e o vídeo é iniciado por script. Se ainda aparecer vazio, abra `https://SEU-SITE/Lib/logos_loop.mp4` no navegador:
  se não tocar, o arquivo não chegou ao GitHub Pages.

## 5. Visual novo
- `bsc-theme.css` (todas as páginas): mesma logo e azul, superfícies e bordas novas, tabelas mais calmas.
- A logo do sistema agora é `favicon.png` (menu, login, draft e aba do navegador). Este ZIP **não** inclui o
  `favicon.png`: vale o seu.
- Imagens de brawlers e mapas: vêm da API Brawlify (`api.brawlapi.com`) com cache de 24 h; se a API falhar, usa as imagens
  locais. Cada brawler ganha moldura na cor da raridade. O draft continua com imagens locais (a exportação precisa delas).
  Não consegui testar a API ao vivo neste ambiente (sem internet); a lógica foi testada com respostas simuladas.
- Rodapé: Instagram à esquerda, X no centro, Discord à direita. Troque `https://discord.com/` pelo seu convite em
  `bsc-footer.js`.

## 6. Análise, filtros e Rostermania
- Painéis com números reais no topo de META, BRAWLER, MAPS, TEAMS e BATTLELOG (seguem os filtros).
- Nos filtros, Modo e Mapa mostram a logo; Time mostra a logo ao lado do nome.
- TEAMS ganhou o botão **ROSTERMANIA**: um cartão por time (respeitando os filtros) com a logo e os 3 players mais usados.
- META mostra só as tabelas dos 3 mapas mais jogados de cada modo.
