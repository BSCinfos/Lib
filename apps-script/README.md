# Cadastro automático de times privados — BSCinfos

O sistema recebe cadastros de visitantes por um Google Apps Script e entrega a fila ao GitHub Actions. O visitante não precisa de conta Google nem GitHub.

## 1. Criar a planilha e configurar o Apps Script

1. Abra https://script.google.com/ e crie um projeto.
2. Em Configurações do projeto, habilite "Mostrar o arquivo de manifesto appsscript.json no editor".
3. Substitua o conteúdo de Code.gs pelo arquivo apps-script/Code.gs deste repositório.
4. Abra o appsscript.json exibido no editor e substitua o conteúdo pelo arquivo apps-script/appsscript.json deste repositório. Ele declara explicitamente os escopos Drive, Planilhas e solicitações externas.
5. Salve o projeto e atualize o editor.
6. No seletor de funções, escolha configurarSistema e clique em Executar. Use a conta Google proprietária do projeto e aceite as permissões de Drive e Planilhas. A execução deve terminar sem erro.
7. Abra Registro de execução. Copie a URL da planilha e o valor exibido para PRIVATE_TEAMS_FEED_TOKEN. Guarde o token como segredo; não o publique.
8. A planilha criada deve continuar privada. Não compartilhe a planilha publicamente e não altere as colunas da aba cadastros.

## 2. Publicar o endpoint

1. No Apps Script, clique em Implantar → Nova implantação.
2. Selecione Aplicativo da Web.
3. Em Executar como, selecione **Eu (proprietário do projeto)**. Não selecione "Usuário que acessa o app", pois esses visitantes não podem receber a permissão Drive do proprietário.
4. Em Quem pode acessar, selecione Qualquer pessoa, inclusive usuários não conectados, quando essa opção estiver disponível.
5. Clique em Implantar, autorize e copie a URL que termina em /exec.
6. Ao alterar Code.gs ou appsscript.json, execute configurarSistema novamente se o editor solicitar novas permissões e publique uma **Nova versão** da implantação existente.

A URL /dev é apenas para teste e não deve ser usada no site publicado.

Antes de ligar o site, abra a URL `/exec` no navegador. Ela deve mostrar um JSON com `ok: true` e `service: BSCinfos private teams`. Se aparecer uma tela de autorização, conclua a autorização com a conta que será dona da planilha e publique novamente se necessário.

## 3. Configurar os segredos no GitHub

No repositório BSCinfos/Lib, abra Settings → Secrets and variables → Actions → New repository secret e crie:

- PRIVATE_TEAMS_FEED_URL: URL do Apps Script que termina em /exec.
- PRIVATE_TEAMS_FEED_TOKEN: token exibido uma única vez pela função rotacionarTokenFeedPrivado (ou criado inicialmente por configurarSistema).

Não coloque o token em arquivos do repositório, no site, em capturas de tela ou nesta conversa. Se ele aparecer em um registro compartilhado, execute rotacionarTokenFeedPrivado e substitua imediatamente o segredo do GitHub pelo novo valor.

## Rotacionar o token privado

1. Atualize o `Code.gs` com a versão deste repositório e salve.
2. No editor, selecione `rotacionarTokenFeedPrivado` e clique em Executar.
3. Copie o valor de `NOVO PRIVATE_TEAMS_FEED_TOKEN` do Registro de execução sem compartilhar a captura.
4. Em GitHub → Settings → Secrets and variables → Actions, edite o segredo `PRIVATE_TEAMS_FEED_TOKEN` e salve o novo valor.
5. Publique uma nova versão do Web App. O token antigo deixa de funcionar assim que a rotação é executada.

## 4. Conectar o site

Depois de publicar o Apps Script, o endereço /exec também precisa ser colocado na constante PRIVATE_REGISTRATION_URL dentro de platform.js. O cadastro do site pede uma confirmação da senha do login; o Apps Script verifica essa senha comparando com o hash PBKDF2 de users.js. A senha é transmitida somente por HTTPS e não é armazenada.

O navegador envia o cadastro como text/plain sem ler a resposta cross-origin. O painel ADMIN passa a mostrar o time depois que o GitHub Actions importar o registro e atualizar o arquivo central.

## 5. Fluxo de processamento

- O site envia nome, sigla, região, tag do jogador, ID do time e owner.
- O Apps Script valida a conta e guarda o cadastro na planilha privada com status PENDENTE.
- O GitHub Actions consulta a fila a cada 5 minutos. Cadastros pendentes ignoram o intervalo de 20 minutos da leitura regular.
- scripts/bridge_times_privados.py importa os times em times_privados.json.
- gerador.py lê a tag cadastrada junto com os IDs públicos e separa a partida no histórico privado historico_bruto_privados.csv, publicado apenas como historico_bruto_privados.enc.
- Após publicar o resultado no repositório, o workflow marca a solicitação como PROCESSADO na planilha.
- O painel ADMIN lê o registro central e o histórico privado descriptografado pelo sistema já existente.

## Observações

- O leitor usa a tag âncora para descobrir partidas e os outros jogadores do mesmo lado. O roster atual é atualizado a partir das partidas mais recentes.
- O limite de 3 times por login é validado no Apps Script, além do limite visual no navegador.
- Os dados de partidas ficam no histórico privado separado.
- Se sua conta Google não permitir implantar um Web App para acesso anônimo, não publique a planilha. Será necessário usar outro serviço de entrada autenticado.
