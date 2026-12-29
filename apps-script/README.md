# Cadastro automático de times privados — BSCinfos

O sistema recebe cadastros de visitantes por um Google Apps Script e entrega a fila ao GitHub Actions. O visitante não precisa de conta Google nem GitHub.

## 1. Criar a planilha e configurar o Apps Script

1. Abra https://script.google.com/ e crie um projeto.
2. Em Configurações do projeto, habilite "Mostrar o arquivo de manifesto appsscript.json no editor".
3. Substitua o conteúdo de Code.gs pelo arquivo apps-script/Code.gs deste repositório.
4. Abra o appsscript.json exibido no editor e substitua o conteúdo pelo arquivo apps-script/appsscript.json deste repositório. Ele declara explicitamente os escopos Drive, Planilhas e solicitações externas.
5. Salve o projeto e atualize o editor.
6. No seletor de funções, escolha configurarSistema e clique em Executar. Use a conta Google proprietária do projeto e aceite as permissões de Drive e Planilhas. A execução deve terminar sem erro.
7. Se já existem contas no users.js, selecione migrarUsuariosDoUsersJs e clique em Executar antes de trocar a versão publicada do Web App. O log informa quantas contas foram importadas e quantas já existiam. A migração copia somente hashes, salts e chaves embrulhadas; nunca copia senhas em texto claro. Não limpe users.js antes de confirmar essa etapa.
8. A planilha criada deve continuar privada. A aba usuarios é criada e ocultada automaticamente; não compartilhe a planilha publicamente e não altere as colunas das abas cadastros/usuarios.

## 2. Publicar o endpoint

1. No Apps Script, clique em Implantar → Nova implantação.
2. Selecione Aplicativo da Web.
3. Em Executar como, selecione **Eu (proprietário do projeto)**. Não selecione "Usuário que acessa o app", pois esses visitantes não podem receber a permissão Drive do proprietário.
4. Em Quem pode acessar, selecione Qualquer pessoa, inclusive usuários não conectados, quando essa opção estiver disponível.
5. Clique em Implantar, autorize e copie a URL que termina em /exec.
6. Ao alterar Code.gs ou appsscript.json, execute configurarSistema novamente se o editor solicitar novas permissões e publique uma **Nova versão** da implantação existente.
7. Se o cadastro mostrar "You do not have permission to call DriveApp.createFile", abra **Implantar → Gerenciar implantações → Editar** na implantação /exec e confirme **Executar como: Eu (proprietário do projeto)**. Se estiver como "Usuário que acessa o app", altere para o proprietário, escolha **Nova versão** e implante mantendo a mesma URL /exec.
8. No editor, execute novamente **configurarSistema()** com a conta proprietária e aceite a autorização do Google Drive. A execução precisa terminar sem erro. O cadastro do time pode ser salvo enquanto a logo aguarda essa autorização; ao corrigir a implantação, o site tentará reenviar a logo automaticamente.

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

## 4. Conectar o site e administrar contas

Depois de publicar o Apps Script, o endereço /exec também precisa estar configurado em auth.js e platform.js. O login envia a senha pelo corpo HTTPS ao Apps Script, que confere o PBKDF2 na aba privada usuarios. O servidor retorna apenas a chave dos dados embrulhada; o hash da senha e os registros completos não são enviados ao navegador.

A página ADMIN passa a adicionar, redefinir, bloquear temporariamente, desbloquear e excluir contas usando a sessão ADMIN do Apps Script. Essas operações não precisam de token do GitHub. O token de GitHub que ainda aparece na área de times privados é independente e só é usado para publicar o registro privado dos times/acionar o bot.

Depois de confirmar que todas as contas foram migradas e que os usuários conseguem entrar, publique um users.js sem a lista de contas (array users vazio), preservando v, iter e trial para o teste grátis durante a transição. Não remova os registros antigos antes de a migração terminar com sucesso.

O navegador envia o cadastro como text/plain sem ler a resposta cross-origin. O painel ADMIN passa a mostrar o time depois que o GitHub Actions importar o registro e atualizar o arquivo central.

## Bloqueio e exclusão de contas

Os bloqueios de 1, 24 ou 168 horas são aplicados no servidor. Sessões existentes são revalidadas ao abrir páginas e periodicamente; a próxima verificação encerra o acesso de contas bloqueadas/removidas. A conta ADMIN principal não pode ser bloqueada nem excluída pela interface.

## 5. Fluxo de processamento

- O site envia nome, sigla, região, tag do jogador, ID do time e owner.
- O Apps Script valida a conta e guarda o cadastro na planilha privada com status PENDENTE.
- O GitHub Actions consulta a fila a cada 5 minutos. Cadastros pendentes ignoram o intervalo de 20 minutos da leitura regular.
- scripts/bridge_times_privados.py importa os times em times_privados.json.
- gerador.py lê a tag cadastrada junto com os IDs públicos e separa a partida no histórico privado data/historico_bruto_privados.csv, publicado apenas como historico_bruto_privados.enc.
- Após publicar o resultado no repositório, o workflow marca a solicitação como PROCESSADO na planilha.
- O painel ADMIN lê o registro central e o histórico privado descriptografado pelo sistema já existente.

## 6. Assistente L.I.B (somente ADMIN)

O botão flutuante da L.I.B aparece apenas quando a sessão atual é a conta ADMIN (o teste grátis não recebe acesso). A interface envia os números disponíveis na Analytics API do BSCinfos para o Apps Script. O servidor valida novamente a sessão ADMIN antes de chamar o modelo. As conversas não são gravadas no histórico do site.

### Configurar a IA

1. Gere uma chave no [Google AI Studio](https://aistudio.google.com/app/apikey).
2. Abra o projeto do Apps Script vinculado a este repositório.
3. Entre em **Configurações do projeto → Propriedades do script** e adicione:
   - Nome: **LIB_AI_API_KEY**
   - Valor: sua chave da Gemini API.
4. Opcionalmente, adicione **LIB_AI_MODEL** com o identificador de outro modelo compatível. Sem essa propriedade, a L.I.B usa **gemini-3.8-flash**.
5. Atualize o arquivo Code.gs com a versão deste repositório, salve e abra **Implantar → Gerenciar implantações → Editar → Nova versão → Implantar**. Mantenha a mesma URL /exec que já está em auth.js.

A chave fica somente nas propriedades privadas do Apps Script. **Não** coloque a chave em platform.js, lib-ai-chat.js, arquivos do GitHub ou mensagens. O chat não responderá até a propriedade ser configurada e a nova versão do Web App ser publicada.

A L.I.B cria cartões com ícones e gráficos de barras dentro da conversa quando solicitados. Os ícones são carregados dos assets locais do BSCinfos. Se a Analytics API não estiver carregada na página atual, a assistente informa que não há números disponíveis em vez de inventá-los.

## Observações

- O leitor usa a tag âncora para descobrir partidas e os outros jogadores do mesmo lado. O roster atual é atualizado a partir das partidas mais recentes.
- O limite de 3 times por login é validado no Apps Script, além do limite visual no navegador.
- Os dados de partidas ficam no histórico privado separado.
- Se sua conta Google não permitir implantar um Web App para acesso anônimo, não publique a planilha. Será necessário usar outro serviço de entrada autenticado.
