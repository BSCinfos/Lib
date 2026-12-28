/* =====================================================================
   BSCinfos — idiomas da interface.
   A fonte dos textos é o português do Brasil (pt-BR). Para traduzir um texto,
   o código só precisa que ele apareça no dicionário abaixo (chave = texto em pt-BR).
   Nomes das telas (META, BRAWLER, MAPS, TEAMS, BATTLELOG) são iguais em todos os idiomas.
   ===================================================================== */
(function (w, d) {
  'use strict';

  var LANGS = [
    ['pt-BR', 'Português (Brasil)'], ['pt-PT', 'Português (Portugal)'],
    ['en-US', 'English (US)'], ['en-GB', 'English (UK)'],
    ['es', 'Español'], ['fr', 'Français'], ['de', 'Deutsch'], ['ja', '日本語']
  ];
  var KEY = 'bsc_lang';

  // Cada linha: texto pt-BR -> [pt-PT, en-US, en-GB, es, fr, de, ja]
  var ROWS = {
    // ---- menu lateral ----
    'USUÁRIO': ['UTILIZADOR', 'USER', 'USER', 'USUARIO', 'UTILISATEUR', 'BENUTZER', 'ユーザー'],
    'Sair': ['Sair', 'Log out', 'Log out', 'Salir', 'Déconnexion', 'Abmelden', 'ログアウト'],
    'MENU': ['MENU', 'MENU', 'MENU', 'MENÚ', 'MENU', 'MENÜ', 'メニュー'],
    'DRAFT': ['DRAFT', 'DRAFT', 'DRAFT', 'DRAFT', 'DRAFT', 'DRAFT', 'ドラフト'],
    'AO VIVO': ['EM DIRETO', 'LIVE', 'LIVE', 'EN VIVO', 'EN DIRECT', 'LIVE', 'ライブ'],
    'FOUND': ['FOUND', 'FOUND', 'FOUND', 'FOUND', 'FOUND', 'FOUND', 'FOUND'],
    'REGIÕES': ['REGIÕES', 'REGIONS', 'REGIONS', 'REGIONES', 'RÉGIONS', 'REGIONEN', 'リージョン'],
    'DADOS': ['DADOS', 'DATA', 'DATA', 'DATOS', 'DONNÉES', 'DATEN', 'データ'],
    'Criar time': ['Criar equipa', 'Create team', 'Create team', 'Crear equipo', 'Créer une équipe', 'Team erstellen', 'チームを作成'],
    'Nenhum time cadastrado neste navegador.': ['Nenhuma equipa registada neste navegador.', 'No team registered in this browser.', 'No team registered in this browser.', 'Ningún equipo registrado en este navegador.', 'Aucune équipe enregistrée dans ce navigateur.', 'Kein Team in diesem Browser registriert.', 'このブラウザに登録されたチームはありません。'],
    'ESTILO DA INTERFACE': ['ESTILO DA INTERFACE', 'INTERFACE STYLE', 'INTERFACE STYLE', 'ESTILO DE INTERFAZ', 'STYLE D’INTERFACE', 'OBERFLÄCHENSTIL', 'インターフェース'],
    'PC': ['PC', 'PC', 'PC', 'PC', 'PC', 'PC', 'PC'],
    'TABLET': ['TABLET', 'TABLET', 'TABLET', 'TABLET', 'TABLETTE', 'TABLET', 'タブレット'],
    'CELULAR': ['TELEMÓVEL', 'PHONE', 'MOBILE', 'MÓVIL', 'MOBILE', 'HANDY', 'スマホ'],
    'IDIOMA': ['IDIOMA', 'LANGUAGE', 'LANGUAGE', 'IDIOMA', 'LANGUE', 'SPRACHE', '言語'],
    // ---- filtros ----
    'FILTROS': ['FILTROS', 'FILTERS', 'FILTERS', 'FILTROS', 'FILTRES', 'FILTER', 'フィルター'],
    'Filtros': ['Filtros', 'Filters', 'Filters', 'Filtros', 'Filtres', 'Filter', 'フィルター'],
    'Data (específica)': ['Data (específica)', 'Date (specific)', 'Date (specific)', 'Fecha (específica)', 'Date (précise)', 'Datum (bestimmt)', '日付（指定）'],
    'Data (de um dia até outro)': ['Data (de um dia até outro)', 'Date (from one day to another)', 'Date (from one day to another)', 'Fecha (de un día a otro)', 'Date (d’un jour à un autre)', 'Datum (von Tag bis Tag)', '日付（期間）'],
    'De': ['De', 'From', 'From', 'Desde', 'Du', 'Von', '開始'],
    'Até': ['Até', 'To', 'To', 'Hasta', 'Au', 'Bis', '終了'],
    'Região': ['Região', 'Region', 'Region', 'Región', 'Région', 'Region', 'リージョン'],
    'Time': ['Equipa', 'Team', 'Team', 'Equipo', 'Équipe', 'Team', 'チーム'],
    'Player': ['Jogador', 'Player', 'Player', 'Jugador', 'Joueur', 'Spieler', 'プレイヤー'],
    'Modo': ['Modo', 'Mode', 'Mode', 'Modo', 'Mode', 'Modus', 'モード'],
    'Mapa': ['Mapa', 'Map', 'Map', 'Mapa', 'Carte', 'Karte', 'マップ'],
    'Game (partida inteira)': ['Game (partida inteira)', 'Game (whole match)', 'Game (whole match)', 'Game (partida completa)', 'Game (match entier)', 'Game (ganzes Match)', 'ゲーム（試合全体）'],
    'Game (partida individual)': ['Game (partida individual)', 'Game (individual match)', 'Game (individual match)', 'Game (partida individual)', 'Game (partie individuelle)', 'Game (einzelnes Spiel)', '個別のゲーム'],
    'Série (MD3/MD5)': ['Série (MD3/MD5)', 'Series (BO3/BO5)', 'Series (BO3/BO5)', 'Serie (MD3/MD5)', 'Série (BO3/BO5)', 'Serie (BO3/BO5)', 'シリーズ（BO3/BO5）'],
    'Todas as séries': ['Todas as séries', 'All series', 'All series', 'Todas las series', 'Toutes les séries', 'Alle Serien', 'すべてのシリーズ'],
    'Set (sets do filtro)': ['Set (sets do filtro)', 'Set (sets matching the filters)', 'Set (sets matching the filters)', 'Set (sets del filtro)', 'Set (sets du filtre)', 'Set (Sets des Filters)', 'セット（フィルター該当）'],
    'Tipo': ['Tipo', 'Type', 'Type', 'Tipo', 'Type', 'Typ', 'タイプ'],
    'Amostra mínima de picks': ['Amostra mínima de picks', 'Minimum pick sample', 'Minimum pick sample', 'Muestra mínima de picks', 'Échantillon minimal de picks', 'Mindestanzahl Picks', '最小ピック数'],
    'LIMPAR FILTROS': ['LIMPAR FILTROS', 'CLEAR FILTERS', 'CLEAR FILTERS', 'LIMPIAR FILTROS', 'EFFACER LES FILTRES', 'FILTER ZURÜCKSETZEN', 'フィルターをクリア'],
    'Todos': ['Todos', 'All', 'All', 'Todos', 'Tous', 'Alle', 'すべて'],
    'Todas': ['Todas', 'All', 'All', 'Todas', 'Toutes', 'Alle', 'すべて'],
    'Digite o nick ou a tag': ['Escreva o nick ou a tag', 'Type nickname or tag', 'Type nickname or tag', 'Escribe el nick o la etiqueta', 'Saisir le pseudo ou le tag', 'Nick oder Tag eingeben', 'ニックネームまたはタグ'],
    'Fechar': ['Fechar', 'Close', 'Close', 'Cerrar', 'Fermer', 'Schließen', '閉じる'],
    'Refine os filtros para listar': ['Refine os filtros para listar', 'Narrow the filters to list', 'Narrow the filters to list', 'Refina los filtros para listar', 'Affinez les filtres pour lister', 'Filter eingrenzen, um zu listen', 'フィルターを絞り込んでください'],
    'filtro ativo': ['filtro ativo', 'active filter', 'active filter', 'filtro activo', 'filtre actif', 'aktiver Filter', '件のフィルター'],
    'filtros ativos': ['filtros ativos', 'active filters', 'active filters', 'filtros activos', 'filtres actifs', 'aktive Filter', '件のフィルター'],
    // ---- painel de filtros (app.js) ----
    'FILTRAR DADOS': ['FILTRAR DADOS', 'FILTER DATA', 'FILTER DATA', 'FILTRAR DATOS', 'FILTRER LES DONNÉES', 'DATEN FILTERN', 'データを絞り込む'],
    'Data específica': ['Data específica', 'Specific date', 'Specific date', 'Fecha específica', 'Date précise', 'Bestimmtes Datum', '日付を指定'],
    'Data de um dia até outro': ['Data de um dia até outro', 'Date from one day to another', 'Date from one day to another', 'Fecha de un día a otro', 'Date d’un jour à un autre', 'Datum von Tag bis Tag', '日付の範囲'],
    'Região da página': ['Região da página', 'Page region', 'Page region', 'Región de la página', 'Région de la page', 'Region der Seite', 'ページのリージョン'],
    'Tipo de partida': ['Tipo de partida', 'Match type', 'Match type', 'Tipo de partida', 'Type de match', 'Matchtyp', '試合タイプ'],
    'Todos os times': ['Todas as equipas', 'All teams', 'All teams', 'Todos los equipos', 'Toutes les équipes', 'Alle Teams', 'すべてのチーム'],
    'Todos os players': ['Todos os jogadores', 'All players', 'All players', 'Todos los jugadores', 'Tous les joueurs', 'Alle Spieler', 'すべてのプレイヤー'],
    'Todos os modos': ['Todos os modos', 'All modes', 'All modes', 'Todos los modos', 'Tous les modes', 'Alle Modi', 'すべてのモード'],
    'Todos os mapas': ['Todos os mapas', 'All maps', 'All maps', 'Todos los mapas', 'Toutes les cartes', 'Alle Karten', 'すべてのマップ'],
    'Todos os games': ['Todos os games', 'All games', 'All games', 'Todos los games', 'Tous les games', 'Alle Games', 'すべてのゲーム'],
    'Todas as partidas': ['Todas as partidas', 'All matches', 'All matches', 'Todas las partidas', 'Tous les matchs', 'Alle Matches', 'すべての試合'],
    'Todos os sets': ['Todos os sets', 'All sets', 'All sets', 'Todos los sets', 'Tous les sets', 'Alle Sets', 'すべてのセット'],
    'Set (confronto correspondente)': ['Set (confronto correspondente)', 'Set (matching match-up)', 'Set (matching match-up)', 'Set (enfrentamiento correspondiente)', 'Set (confrontation correspondante)', 'Set (passende Begegnung)', 'セット（該当の対戦）'],
    'Nenhum filtro adicional ativo': ['Nenhum filtro adicional ativo', 'No extra filters active', 'No extra filters active', 'Ningún filtro adicional activo', 'Aucun filtre supplémentaire actif', 'Keine zusätzlichen Filter aktiv', '追加フィルターなし'],
    // ---- index ----
    'Próxima leitura de dados em': ['Próxima leitura de dados em', 'Next data read in', 'Next data read in', 'Próxima lectura de datos en', 'Prochaine lecture des données dans', 'Nächster Datenabruf in', '次のデータ取得まで'],
    'aguardando a execução do bot': ['a aguardar a execução do bot', 'waiting for the bot to run', 'waiting for the bot to run', 'esperando la ejecución del bot', 'en attente de l’exécution du bot', 'warte auf den Bot-Lauf', 'ボットの実行待ち'],
    'Última leitura': ['Última leitura', 'Last read', 'Last read', 'Última lectura', 'Dernière lecture', 'Letzter Abruf', '最終取得'],
    'Notas de atualização do sistema': ['Notas de atualização do sistema', 'System update notes', 'System update notes', 'Notas de actualización del sistema', 'Notes de mise à jour du système', 'Update-Hinweise des Systems', 'システム更新情報'],
    'Ainda não há notas de atualização publicadas.': ['Ainda não há notas de atualização publicadas.', 'No update notes published yet.', 'No update notes published yet.', 'Aún no hay notas de actualización publicadas.', 'Aucune note de mise à jour publiée.', 'Noch keine Update-Hinweise veröffentlicht.', 'まだ更新情報はありません。'],
    'Nova nota': ['Nova nota', 'New note', 'New note', 'Nueva nota', 'Nouvelle note', 'Neue Notiz', '新しいノート'],
    // ---- draft ----
    'Que tipo de draft?': ['Que tipo de draft?', 'What kind of draft?', 'What kind of draft?', '¿Qué tipo de draft?', 'Quel type de draft ?', 'Welche Art von Draft?', 'どのドラフトですか？'],
    'Escolha o contexto da partida.': ['Escolha o contexto da partida.', 'Choose the match context.', 'Choose the match context.', 'Elige el contexto de la partida.', 'Choisissez le contexte du match.', 'Wähle den Match-Kontext.', '試合の種類を選んでください。'],
    'Torneio': ['Torneio', 'Tournament', 'Tournament', 'Torneo', 'Tournoi', 'Turnier', 'トーナメント'],
    'Scrim': ['Scrim', 'Scrim', 'Scrim', 'Scrim', 'Scrim', 'Scrim', 'スクリム'],
    'treino livre': ['treino livre', 'free practice', 'free practice', 'práctica libre', 'entraînement libre', 'freies Training', 'フリー練習'],
    'MD3, MD5 ou MD7': ['MD3, MD5 ou MD7', 'Bo3, Bo5 or Bo7', 'Bo3, Bo5 or Bo7', 'Bo3, Bo5 o Bo7', 'Bo3, Bo5 ou Bo7', 'Bo3, Bo5 oder Bo7', 'Bo3・Bo5・Bo7'],
    'Formato da série': ['Formato da série', 'Series format', 'Series format', 'Formato de la serie', 'Format de la série', 'Serienformat', 'シリーズ形式'],
    'Quantos games para fechar a série?': ['Quantos games para fechar a série?', 'How many games to close the series?', 'How many games to close the series?', '¿Cuántos games para cerrar la serie?', 'Combien de games pour conclure la série ?', 'Wie viele Games bis zum Seriensieg?', 'シリーズ形式を選択'],
    'vence com': ['vence com', 'win with', 'win with', 'gana con', 'victoire à', 'Sieg bei', '勝利に必要'],
    'Região dos dados': ['Região dos dados', 'Data region', 'Data region', 'Región de los datos', 'Région des données', 'Datenregion', 'データのリージョン'],
    'As estatísticas e sugestões usarão esta região.': ['As estatísticas e sugestões usarão esta região.', 'Statistics and suggestions will use this region.', 'Statistics and suggestions will use this region.', 'Las estadísticas y sugerencias usarán esta región.', 'Les statistiques et suggestions utiliseront cette région.', 'Statistiken und Vorschläge nutzen diese Region.', '統計と提案はこのリージョンを使用します。'],
    'Voltar': ['Voltar', 'Back', 'Back', 'Volver', 'Retour', 'Zurück', '戻る'],
    'Cancelar': ['Cancelar', 'Cancel', 'Cancel', 'Cancelar', 'Annuler', 'Abbrechen', 'キャンセル'],
    'quem venceu?': ['quem venceu?', 'who won?', 'who won?', '¿quién ganó?', 'qui a gagné ?', 'wer hat gewonnen?', '勝者は？'],
    'O placar e os dados de bans e picks deste game serão salvos.': ['O resultado e os dados de bans e picks deste game serão guardados.', 'The score and this game’s bans and picks will be saved.', 'The score and this game’s bans and picks will be saved.', 'El marcador y los bans y picks de este game se guardarán.', 'Le score ainsi que les bans et picks de ce game seront enregistrés.', 'Ergebnis sowie Bans und Picks dieses Games werden gespeichert.', 'スコアとこのゲームのBAN・ピックを保存します。'],
    'Azul venceu': ['Azul venceu', 'Blue won', 'Blue won', 'Ganó Azul', 'Bleu gagne', 'Blau gewinnt', 'ブルーの勝ち'],
    'Vermelho venceu': ['Vermelho venceu', 'Red won', 'Red won', 'Ganó Rojo', 'Rouge gagne', 'Rot gewinnt', 'レッドの勝ち'],
    'Salvar sem resultado': ['Guardar sem resultado', 'Save without result', 'Save without result', 'Guardar sin resultado', 'Enregistrer sans résultat', 'Ohne Ergebnis speichern', '結果なしで保存'],
    'Série em andamento': ['Série em andamento', 'Series in progress', 'Series in progress', 'Serie en curso', 'Série en cours', 'Serie läuft', 'シリーズ進行中'],
    'Continuar': ['Continuar', 'Continue', 'Continue', 'Continuar', 'Continuer', 'Weiter', '続ける'],
    'Nova série': ['Nova série', 'New series', 'New series', 'Nueva serie', 'Nouvelle série', 'Neue Serie', '新しいシリーズ'],
    'Série finalizada': ['Série finalizada', 'Series finished', 'Series finished', 'Serie finalizada', 'Série terminée', 'Serie beendet', 'シリーズ終了'],
    'Baixar dados da série': ['Descarregar dados da série', 'Download series data', 'Download series data', 'Descargar datos de la serie', 'Télécharger les données de la série', 'Seriendaten herunterladen', 'シリーズデータを保存'],
    'Próximo game': ['Próximo game', 'Next game', 'Next game', 'Siguiente game', 'Game suivant', 'Nächstes Game', '次のゲーム'],
    'Melhores picks neste mapa': ['Melhores picks neste mapa', 'Best picks on this map', 'Best picks on this map', 'Mejores picks en este mapa', 'Meilleurs picks sur cette carte', 'Beste Picks auf dieser Karte', 'このマップのベストピック'],
    'First pick': ['First pick', 'First pick', 'First pick', 'First pick', 'First pick', 'First Pick', 'ファーストピック'],
    'Last pick': ['Last pick', 'Last pick', 'Last pick', 'Last pick', 'Last pick', 'Last Pick', 'ラストピック'],
    'Top 15': ['Top 15', 'Top 15', 'Top 15', 'Top 15', 'Top 15', 'Top 15', 'トップ15'],
    'Sem dados para este mapa e região.': ['Sem dados para este mapa e região.', 'No data for this map and region.', 'No data for this map and region.', 'Sin datos para este mapa y región.', 'Pas de données pour cette carte et région.', 'Keine Daten für diese Karte und Region.', 'このマップとリージョンのデータはありません。'],
    'Estimativa a partir de winrate, pick rate e confrontos diretos.': ['Estimativa a partir de winrate, pick rate e confrontos diretos.', 'Estimated from win rate, pick rate and direct matchups.', 'Estimated from win rate, pick rate and direct matchups.', 'Estimación a partir de winrate, pick rate y enfrentamientos directos.', 'Estimation d’après le winrate, le pick rate et les confrontations.', 'Schätzung aus Winrate, Pickrate und direkten Duellen.', '勝率・ピック率・直接対決からの推定です。'],
    'Players': ['Jogadores', 'Players', 'Players', 'Jugadores', 'Joueurs', 'Spieler', 'プレイヤー'],
    'Head to head': ['Confronto direto', 'Head to head', 'Head to head', 'Enfrentamiento directo', 'Face-à-face', 'Direkter Vergleich', '直接対決'],
    'Comparação histórica de duas equipes, por resultado geral, modo e sequência de vitórias.': ['Comparação histórica de duas equipas, por resultado geral, modo e sequência de vitórias.', 'Historical comparison of two teams by overall results, mode and win streaks.', 'Historical comparison of two teams by overall results, mode and win streaks.', 'Comparación histórica de dos equipos por resultados, modo y rachas de victorias.', 'Comparaison historique de deux équipes selon les résultats, le mode et les séries de victoires.', 'Historischer Vergleich zweier Teams nach Ergebnissen, Modus und Siegesserien.', '2チームの通算成績・モード・連勝記録を比較します。'],
    'Equipe A': ['Equipa A', 'Team A', 'Team A', 'Equipo A', 'Équipe A', 'Team A', 'チームA'],
    'Equipe B': ['Equipa B', 'Team B', 'Team B', 'Equipo B', 'Équipe B', 'Team B', 'チームB'],
    'Selecione duas equipes diferentes para comparar.': ['Selecione duas equipas diferentes para comparar.', 'Select two different teams to compare.', 'Select two different teams to compare.', 'Selecciona dos equipos diferentes para comparar.', 'Sélectionnez deux équipes différentes à comparer.', 'Wähle zwei verschiedene Teams zum Vergleichen.', '比較する2つの異なるチームを選択してください。'],
    'Calculando histórico do confronto…': ['A calcular o histórico do confronto…', 'Calculating head-to-head history…', 'Calculating head-to-head history…', 'Calculando el historial del enfrentamiento…', 'Calcul de l’historique du face-à-face…', 'Direkter Vergleich wird berechnet…', '対戦履歴を計算中…'],
    'VITÓRIAS POR MODO': ['VITÓRIAS POR MODO', 'WINS BY MODE', 'WINS BY MODE', 'VICTORIAS POR MODO', 'VICTOIRES PAR MODE', 'SIEGE NACH MODUS', 'モード別勝利数'],
    'DESEMPENHO AO LONGO DO CONFRONTO': ['DESEMPENHO AO LONGO DO CONFRONTO', 'PERFORMANCE THROUGH THE MATCHUP', 'PERFORMANCE THROUGH THE MATCHUP', 'RENDIMIENTO DURANTE EL ENFRENTAMIENTO', 'PERFORMANCE AU FIL DU FACE-À-FACE', 'LEISTUNG IM DUELLVERLAUF', '対戦を通じた成績'],
    'USO COMPETITIVO': ['UTILIZAÇÃO COMPETITIVA', 'COMPETITIVE USAGE', 'COMPETITIVE USAGE', 'USO COMPETITIVO', 'UTILISATION COMPÉTITIVE', 'WETTBEWERBSNUTZUNG', '競技での使用状況'],
    'MODOS MAIS USADOS': ['MODOS MAIS UTILIZADOS', 'MOST USED MODES', 'MOST USED MODES', 'MODOS MÁS USADOS', 'MODES LES PLUS UTILISÉS', 'MEISTGENUTZTE MODI', 'よく使われるモード'],
    'MAPAS MAIS USADOS': ['MAPAS MAIS UTILIZADOS', 'MOST USED MAPS', 'MOST USED MAPS', 'MAPAS MÁS USADOS', 'CARTES LES PLUS UTILISÉES', 'MEISTGENUTZTE KARTEN', 'よく使われるマップ'],
    'PLAYERS QUE MAIS USAM': ['JOGADORES QUE MAIS UTILIZAM', 'PLAYERS WHO USE IT MOST', 'PLAYERS WHO USE IT MOST', 'JUGADORES QUE MÁS LO USAN', 'JOUEURS QUI L’UTILISENT LE PLUS', 'SPIELER MIT DER HÄUFIGSTEN NUTZUNG', '使用回数の多いプレイヤー'],
    'TOP 5 PICKS': ['TOP 5 PICKS', 'TOP 5 PICKS', 'TOP 5 PICKS', 'TOP 5 SELECCIONES', 'TOP 5 PICKS', 'TOP 5 PICKS', 'トップ5ピック'],
    'PARCEIROS MAIS RECENTES': ['COMPANHEIROS MAIS RECENTES', 'MOST RECENT TEAMMATES', 'MOST RECENT TEAMMATES', 'COMPAÑEROS MÁS RECIENTES', 'COÉQUIPIERS LES PLUS RÉCENTS', 'NEUESTE TEAMKOLLEGEN', '最近のチームメイト'],
    'MELHOR DUPLA': ['MELHOR DUPLA', 'BEST DUO', 'BEST DUO', 'MEJOR DÚO', 'MEILLEUR DUO', 'BESTES DUO', 'ベストデュオ'],
    'PARTIDA MAIS RECENTE': ['PARTIDA MAIS RECENTE', 'MOST RECENT MATCH', 'MOST RECENT MATCH', 'PARTIDA MÁS RECIENTE', 'MATCH LE PLUS RÉCENT', 'NEUESTES MATCH', '最新の試合'],
    'Fonte da foto ↗': ['Fonte da fotografia ↗', 'Photo source ↗', 'Photo source ↗', 'Fuente de la foto ↗', 'Source de la photo ↗', 'Fotoquelle ↗', '写真の出典 ↗'],
    'Sem jogadores identificados.': ['Sem jogadores identificados.', 'No identified players.', 'No identified players.', 'No hay jugadores identificados.', 'Aucun joueur identifié.', 'Keine Spieler identifiziert.', 'プレイヤーが特定されていません。'],
    'Placar': ['Placar', 'Score', 'Score', 'Marcador', 'Score', 'Stand', 'スコア']
  };

  // ---- Competitive Hub ----
  ROWS['Competitive Hub'] = ['Competitive Hub','Competitive Hub','Competitive Hub','Centro competitivo','Centre compétitif','Wettkampfzentrum','競技ハブ'];
  ROWS['ANÁLISES'] = ['ANÁLISES','ANALYTICS','ANALYTICS','ANÁLISIS','ANALYSES','ANALYSEN','分析'];
  ROWS['FAVORITOS'] = ['FAVORITOS','FAVOURITES','FAVORITES','FAVORITOS','FAVORIS','FAVORITEN','お気に入り'];
  ROWS['CALENDÁRIO'] = ['CALENDÁRIO','CALENDAR','CALENDAR','CALENDARIO','CALENDRIER','KALENDER','カレンダー'];
  ROWS['Desempenho dos jogadores'] = ['Desempenho dos jogadores','Player performance','Player performance','Rendimiento de jugadores','Performance des joueurs','Spielerleistung','プレイヤー成績'];
  ROWS['Evolução semanal do META'] = ['Evolução semanal do META','Weekly META evolution','Weekly META evolution','Evolución semanal del META','Évolution hebdomadaire de la META','Wöchentliche META-Entwicklung','週ごとのメタ推移'];
  ROWS['Calendário competitivo'] = ['Calendário competitivo','Competitive calendar','Competitive calendar','Calendario competitivo','Calendrier compétitif','Wettkampfkalender','大会カレンダー'];
  ROWS['First Pick / Last Pick'] = ['First Pick / Last Pick','First Pick / Last Pick','First Pick / Last Pick','First Pick / Last Pick','First Pick / Last Pick','First Pick / Last Pick','ファーストピック / ラストピック'];
  ROWS['Times favoritos'] = ['Times favoritos','Favourite teams','Favorite teams','Equipos favoritos','Équipes favorites','Lieblingsteams','お気に入りチーム'];
  ROWS['Brawlers favoritos'] = ['Brawlers favoritos','Favourite Brawlers','Favorite Brawlers','Brawlers favoritos','Brawlers favoris','Lieblings-Brawler','お気に入りブロウラー'];
  ROWS['Seus favoritos e alertas'] = ['Seus favoritos e alertas','Your favourites and alerts','Your favorites and alerts','Tus favoritos y alertas','Vos favoris et alertes','Deine Favoriten und Benachrichtigungen','お気に入りと通知'];
  ROWS['Ativar alertas neste navegador'] = ['Ativar alertas neste navegador','Enable alerts in this browser','Enable alerts in this browser','Activar alertas en este navegador','Activer les alertes dans ce navigateur','Benachrichtigungen in diesem Browser aktivieren','このブラウザーで通知を有効にする'];
  ROWS['Criar campeonato'] = ['Criar campeonato','Create championship','Create championship','Crear campeonato','Créer un championnat','Meisterschaft erstellen','大会を作成'];

  Object.assign(ROWS, {
    'STARR RATE':['STARR RATE','STARR RATE','STARR RATE','TASA STARR','TAUX STARR','STARR-RATE','スター率'],
    'Starr Player':['Starr Player','Starr Player','Starr Player','Jugador Starr','Joueur Starr','Starr-Spieler','スタープレイヤー'],
    'USO POR CLASSE':['UTILIZAÇÃO POR CLASSE','CLASS USAGE','CLASS USAGE','USO POR CLASE','UTILISATION PAR CLASSE','KLASSENNUTZUNG','クラス別使用率'],
    'RADAR DE CLASSES':['RADAR DE CLASSES','CLASS RADAR','CLASS RADAR','RADAR DE CLASES','RADAR DES CLASSES','KLASSEN-RADAR','クラスレーダー'],
    'PICKS E WIN RATE POR CLASSE':['PICKS E WIN RATE POR CLASSE','PICKS AND WIN RATE BY CLASS','PICKS AND WIN RATE BY CLASS','PICKS Y WIN RATE POR CLASE','PICKS ET WIN RATE PAR CLASSE','PICKS UND WINRATE NACH KLASSE','クラス別ピック数と勝率'],
    'TOP 5 PLAYERS QUE MAIS USAM ESTA CLASSE':['TOP 5 JOGADORES QUE MAIS UTILIZAM ESTA CLASSE','TOP 5 PLAYERS USING THIS CLASS','TOP 5 PLAYERS USING THIS CLASS','TOP 5 JUGADORES QUE MÁS USAN ESTA CLASE','TOP 5 JOUEURS QUI UTILISENT LE PLUS CETTE CLASSE','TOP 5 SPIELER MIT DIESER KLASSE','このクラスを最も使う上位5人'],
    'WIN RATE POR MAPA':['WIN RATE POR MAPA','WIN RATE BY MAP','WIN RATE BY MAP','WIN RATE POR MAPA','WIN RATE PAR CARTE','WINRATE NACH KARTE','マップ別勝率'],
    'USO DE CADA CLASSE':['UTILIZAÇÃO DE CADA CLASSE','CLASS USAGE','CLASS USAGE','USO DE CADA CLASE','UTILISATION DE CHAQUE CLASSE','NUTZUNG JEDER KLASSE','各クラスの使用状況'],
    'Distribuição dos picks neste mapa':['Distribuição dos picks neste mapa','Pick distribution on this map','Pick distribution on this map','Distribución de picks en este mapa','Répartition des picks sur cette carte','Pick-Verteilung auf dieser Karte','このマップでのピック分布'],
    'Sem dados de mapa neste filtro.':['Sem dados de mapa neste filtro.','No map data for these filters.','No map data for these filters.','No hay datos de mapas con estos filtros.','Aucune donnée de carte avec ces filtres.','Keine Kartendaten für diese Filter.','このフィルターのマップデータはありません。'],
    'Sem dados de classe suficientes no filtro atual.':['Sem dados de classe suficientes no filtro atual.','Not enough class data for the current filters.','Not enough class data for the current filters.','No hay suficientes datos de clase con los filtros actuales.','Données de classe insuffisantes avec les filtres actuels.','Zu wenig Klassendaten für die aktuellen Filter.','現在のフィルターではクラスデータが不足しています。'],
    'Nenhum jogador identificado neste filtro.':['Nenhum jogador identificado neste filtro.','No players identified in these filters.','No players identified in these filters.','No se identificaron jugadores con estos filtros.','Aucun joueur identifié avec ces filtres.','Keine Spieler in diesen Filtern erkannt.','このフィルターではプレイヤーが見つかりません。'],
    'Sem partidas nos filtros atuais.':['Sem partidas nos filtros atuais.','No matches in the current filters.','No matches in the current filters.','No hay partidas con los filtros actuales.','Aucun match avec les filtres actuels.','Keine Spiele mit den aktuellen Filtern.','現在のフィルターに試合はありません。'],
    'Ajuste os filtros para ver mapas com partidas.':['Ajuste os filtros para ver mapas com partidas.','Adjust the filters to see maps with matches.','Adjust the filters to see maps with matches.','Ajusta los filtros para ver mapas con partidas.','Ajustez les filtres pour afficher les cartes avec des matchs.','Passe die Filter an, um Karten mit Spielen zu sehen.','フィルターを調整して試合のあるマップを表示してください。'],
    'USO DAS CLASSES AO LONGO DO TEMPO':['UTILIZAÇÃO DAS CLASSES AO LONGO DO TEMPO','CLASS USAGE OVER TIME','CLASS USAGE OVER TIME','USO DE CLASES A LO LARGO DEL TIEMPO','UTILISATION DES CLASSES AU FIL DU TEMPS','KLASSENNUTZUNG IM ZEITVERLAUF','クラス使用率の推移'],
    'Percentual de picks em cada período. O ícone sobre os pontos identifica o Brawler mais usado de cada classe.':['Percentual de picks em cada período. O ícone sobre os pontos identifica o Brawler mais usado de cada classe.','Pick share in each period. The icon on each point marks the most-used Brawler in that class.','Pick share in each period. The icon on each point marks the most-used Brawler in that class.','Porcentaje de picks en cada periodo. El icono de cada punto indica el Brawler más usado de esa clase.','Part des picks par période. L’icône de chaque point indique le Brawler le plus utilisé de cette classe.','Pick-Anteil in jedem Zeitraum. Das Symbol am Punkt zeigt den meistgenutzten Brawler dieser Klasse.','各期間のピック率です。各ポイントのアイコンは、そのクラスで最も使われたブロウラーを示します。'],
    'Sem dados de classe neste filtro.':['Sem dados de classe neste filtro.','No class data for these filters.','No class data for these filters.','No hay datos de clase con estos filtros.','Aucune donnée de classe avec ces filtres.','Keine Klassendaten für diese Filter.','このフィルターにはクラスデータがありません。'],
    'games':['jogos','games','games','partidas','matchs','Spiele','試合'],
    'jogos':['jogos','games','games','partidas','matchs','Spiele','試合'],
    'partidas':['partidas','matches','matches','partidas','matchs','Spiele','試合'],
    'picks':['picks','picks','picks','picks','picks','Picks','ピック'],
    'vitórias':['vitórias','wins','wins','victorias','victoires','Siege','勝利'],
    'derrotas':['derrotas','losses','losses','derrotas','défaites','Niederlagen','敗北'],
    'jogadores':['jogadores','players','players','jugadores','joueurs','Spieler','プレイヤー'],
    'classe':['classe','class','class','clase','classe','Klasse','クラス'],
    'mapa':['mapa','map','map','mapa','carte','Karte','マップ'],
    'modo':['modo','mode','mode','modo','mode','Modus','モード'],
    'time':['equipa','team','team','equipo','équipe','Team','チーム'],
    'times':['equipas','teams','teams','equipos','équipes','Teams','チーム'],
    'win rate':['win rate','win rate','win rate','tasa de victorias','taux de victoire','Siegrate','勝率'],
    'pick rate':['pick rate','pick rate','pick rate','tasa de selección','taux de sélection','Pickrate','ピック率'],
    'top':['top','top','top','top','top','Top','上位'],
    'mais usados':['mais utilizados','most used','most used','más usados','les plus utilisés','am häufigsten genutzt','最も使用された'],
    'sem dados':['sem dados','no data','no data','sin datos','aucune donnée','keine Daten','データなし'],
    'Sem dados.':['Sem dados.','No data.','No data.','Sin datos.','Aucune donnée.','Keine Daten.','データなし。'],
    'games juntos':['jogos juntos','games together','games together','partidas juntos','matchs ensemble','gemeinsame Spiele','一緒にプレイした試合']
  });

  Object.assign(ROWS, {
    'Starr':['Starr','Starr','Starr','Starr','Starr','Starr','スター'],
    'Rate':['Taxa','Rate','Rate','Tasa','Taux','Rate','率'],
    'pick':['pick','pick','pick','selección','sélection','Pick','ピック'],
    'mais':['mais','more','more','más','plus','mehr','もっと'],
    'menos':['menos','less','less','menos','moins','weniger','少ない'],
    'maior':['maior','highest','highest','mayor','plus élevé','höchste','最大'],
    'melhor':['melhor','best','best','mejor','meilleur','beste','最高'],
    'média':['média','average','average','promedio','moyenne','Durchschnitt','平均'],
    'filtro':['filtro','filter','filter','filtro','filtre','Filter','フィルター'],
    'atual':['atual','current','current','actual','actuel','aktuell','現在'],
    'atualizado':['atualizado','updated','updated','actualizado','mis à jour','aktualisiert','更新済み'],
    'dados':['dados','data','data','datos','données','Daten','データ'],
    'equipe':['equipa','team','team','equipo','équipe','Team','チーム'],
    'equipes':['equipas','teams','teams','equipos','équipes','Teams','チーム'],
    'classe':['classe','class','class','clase','classe','Klasse','クラス'],
    'classes':['classes','classes','classes','clases','classes','Klassen','クラス'],
    'mapas':['mapas','maps','maps','mapas','cartes','Karten','マップ'],
    'modos':['modos','modes','modes','modos','modes','Modi','モード'],
    'vitória':['vitória','win','win','victoria','victoire','Sieg','勝利'],
    'derrota':['derrota','loss','loss','derrota','défaite','Niederlage','敗北'],
    'jogos':['jogos','games','games','partidas','matchs','Spiele','試合'],
    'jogo':['jogo','game','game','partida','match','Spiel','試合'],
    'partida':['partida','match','match','partida','match','Spiel','試合'],
    'partidas':['partidas','matches','matches','partidas','matchs','Spiele','試合'],
    'player':['jogador','player','player','jugador','joueur','Spieler','プレイヤー'],
    'players':['jogadores','players','players','jugadores','joueurs','Spieler','プレイヤー'],
    'brawler':['brawler','brawler','brawler','brawler','brawler','Brawler','ブロウラー'],
    'brawlers':['brawlers','brawlers','brawlers','brawlers','brawlers','Brawler','ブロウラー'],
    'período':['período','period','period','período','période','Zeitraum','期間'],
    'períodos':['períodos','periods','periods','períodos','périodes','Zeiträume','期間'],
    'uso':['utilização','usage','usage','uso','utilisation','Nutzung','使用状況'],
    'tempo':['tempo','time','time','tiempo','temps','Zeit','時間'],
    'ao longo do tempo':['ao longo do tempo','over time','over time','a lo largo del tiempo','au fil du temps','im Zeitverlauf','時間の経過']
  });

  // Textos longos passam a usar rótulos curtos também em Português (Brasil).
  var SHORT_PT = {
    'Esta página é só para o administrador.':'Acesso restrito ao administrador.',
    'Digite qualquer senha não vazia. Não há tamanho ou força mínima.':'Digite uma senha.',
    'Nenhum time privado cadastrado neste navegador ou no registro central.':'Nenhum time privado cadastrado.',
    'Nenhum acesso registrado ainda.':'Sem registros de acesso.',
    'O botão de conta não usa token GitHub. A autenticação administrativa é feita pela sessão ADMIN emitida pelo Apps Script.':'O acesso ADMIN usa a sessão do Apps Script.',
    'O token exibido na seção de times privados é independente e serve apenas para sincronizar esse registro com o GitHub.':'O token sincroniza times privados com o GitHub.',
    'As contas são mantidas em uma aba privada da planilha do Apps Script. O arquivo público':'As contas ficam em uma planilha privada.',
    'Entre no BSCinfos com sua conta normal, nesta mesma aba. Não use o teste grátis.':'Entre com sua conta normal nesta aba.',
    'Abra esta ferramenta pela mesma origem do site:':'Abra esta ferramenta pelo site:',
    'O CSV é processado somente na memória do navegador. O arquivo e a chave não são enviados por esta ferramenta.':'O CSV é processado no navegador. Nada é enviado.',
    'Formato produzido: cabeçalho':'Formato gerado:',
    'Dados comunitários: BrawlTools · Ícones: Brawlify · dados oficiais disponíveis por proxy seguro.':'Fontes: BrawlTools e Brawlify.',
    'Digite a tag para consultar o perfil atual, o Rank, as vitórias 3x3 e o ícone de perfil.':'Digite a tag para ver o perfil e as estatísticas.',
    'Monte planos de draft por mapa, organize bans e defina suas prioridades de First Pick e Last Pick.':'Crie planos de draft por mapa.',
    'Os três mapas mais jogados de cada modo, calculados pelo histórico.':'Top 3 mapas por modo.',
    'Use as composições ao lado para registrar os bans e a escolha principal de cada cenário.':'Registre bans e picks de cada cenário.',
    'As alterações são salvas automaticamente neste dispositivo.':'Alterações salvas neste dispositivo.',
    'As builds ficam neste navegador até você publicar: clique em': 'As builds ficam salvas neste navegador.',
    'no GitHub e faça o commit. Todos passam a ver as builds depois que o GitHub Pages atualizar.':'Publique o arquivo no GitHub para compartilhar.',
    'Selecione um brawler na lateral para ver sinergias e matchups.':'Selecione um Brawler para ver sinergias.',
    'Selecione um mapa na lista ao lado para ver as estatísticas completas.':'Selecione um mapa para ver as estatísticas.',
    'Selecione um time na lateral para ver os dados de seus players.':'Selecione um time para ver os jogadores.',
    'Selecione uma região acima para ver os dados.':'Selecione uma região.',
    'Não foi possível montar a lista de mapas.':'Falha ao carregar mapas.',
    'O histórico ainda não foi carregado.':'Histórico não carregado.',
    'Não foi possível montar esta análise. Os demais painéis continuam disponíveis. Abra o console para ver o erro.':'Falha ao montar a análise.',
    'Carregando histórico do jogador sem bloquear a navegação…':'Carregando histórico do jogador…',
    'Não encontrei partidas deste jogador na região selecionada.':'Nenhuma partida encontrada.',
    'Não foi possível montar o perfil. Tente novamente.':'Falha ao carregar o perfil.',
    'Não há partidas registradas entre esses jogadores nos filtros atuais.':'Sem partidas entre os jogadores.',
    'Não há partidas entre os dois jogadores nos filtros atuais.':'Sem partidas entre os jogadores.',
    'Não foi possível calcular o confronto dos jogadores.':'Falha ao calcular o confronto.',
    'Não foi possível calcular a comparação entre Brawlers.':'Falha ao comparar os Brawlers.',
    'Não há partidas suficientes nos filtros atuais.':'Partidas insuficientes.',
    'Não há partidas por modo.':'Sem partidas por modo.',
    'Nenhuma partida recente encontrada no filtro atual.':'Sem partidas recentes.',
    'Nenhum jogador encontrado para essa pesquisa.':'Jogador não encontrado.',
    'Nenhum jogador identificado neste filtro.':'Nenhum jogador neste filtro.',
    'Sem jogadores identificados.':'Nenhum jogador identificado.',
    'Sem times identificados.':'Nenhum time identificado.',
    'Sem histórico de equipes.':'Sem histórico de times.',
    'Sem histórico suficiente para desenhar a evolução.':'Histórico insuficiente.',
    'Sem dados suficientes para comparar estes Brawlers.':'Dados insuficientes para comparar.',
    'Sem dados suficientes no filtro atual.':'Sem dados neste filtro.',
    'Sem amostra suficiente no filtro atual.':'Amostra insuficiente.',
    'Sem dados de mapa neste recorte.':'Sem dados de mapa.',
    'Sem dados de classe neste filtro.':'Sem dados de classe.',
    'Sem dados de modo neste recorte.':'Sem dados por modo.',
    'Sem bans Matcherino neste período e região.':'Sem bans Matcherino neste filtro.',
    'Sem bans Matcherino publicados para este jogador.':'Sem bans Matcherino.',
    'A fonte publicou os jogadores e picks, mas não forneceu K/D, DPS ou cura para estes games.':'A fonte não publicou K/D, DPS ou cura.',
    'O Matcherino não publicou estatísticas individuais para este jogo.':'Sem estatísticas individuais publicadas.',
    'Dados individuais não publicados':'Dados individuais indisponíveis',
    'Jogadores não publicados':'Jogadores indisponíveis',
    'Picks não publicados neste mapa':'Picks indisponíveis',
    'Sem bans publicados':'Bans indisponíveis',
    'Sem relatório individual publicado para esta partida.':'Sem relatório individual.',
    'Sem histórico associado no BSCinfos':'Sem histórico no BSCinfos.',
    'Jogadores não identificados':'Jogadores não identificados',
    'Nenhum torneio encontrado nesta região nesta leitura.':'Nenhum torneio encontrado.',
    'Nenhum evento cadastrado.':'Nenhum evento cadastrado.',
    'Nenhum time encontrado para a região e os filtros atuais.':'Nenhum time encontrado.',
    'Nenhum time desta região corresponde aos filtros atuais.':'Nenhum time neste filtro.',
    'Nenhuma build registrada.':'Nenhuma build cadastrada.',
    'Nenhuma partida registrada ainda.':'Nenhuma partida cadastrada.',
    'Nenhuma partida recente retornada pela API.':'Sem partidas recentes.',
    'Nenhum favorito salvo nesta categoria.':'Nenhum favorito salvo.',
    'Nenhum arquivo selecionado.':'Nenhum arquivo selecionado.',
    'Não foi possível carregar o cadastro:':'Falha ao carregar o cadastro:',
    'Não foi possível carregar o fluxo de acesso.':'Falha ao carregar os acessos.',
    'Carregando cadastro de contas…':'Carregando contas…',
    'Carregando fluxo de acesso…':'Carregando acessos…',
    'Carregando times privados e histórico reservado…':'Carregando times privados…',
    'Carregando bracket e detalhes do torneio…':'Carregando torneio…',
    'Não foi possível abrir este torneio.':'Falha ao abrir o torneio.',
    'Carregando catálogo Matcherino…':'Carregando torneios…',
    'Não foi possível carregar o catálogo armazenado.':'Falha ao carregar o catálogo.',
    'Aguardando primeira leitura':'Aguardando leitura',
    'Consultando eventos…':'Buscando eventos…',
    'Preparando análise...':'Preparando análise…',
    'Carregando estatísticas…':'Carregando dados…',
    'Carregando dados do time…':'Carregando time…',
    'Conectando o ID ao histórico automático do gerador…':'Buscando histórico do time…',
    'Aguarde a execução do bot.':'Aguardando o bot.',
    'Verificando a sessão...':'Verificando acesso…',
    'Nenhuma build registrada.':'Sem builds.',
    'Nenhum acesso registrado ainda.':'Sem acessos.',
    'Selecione um jogador para abrir suas estatísticas completas.':'Selecione um jogador.',
    'Selecione dois jogadores diferentes.':'Selecione dois jogadores.',
    'Selecione duas equipes diferentes para comparar.':'Selecione dois times.',
    'Ajuste os filtros para ver mapas com partidas.':'Ajuste os filtros para ver mapas.',
    'Escolha um dos seis modos e consulte os três mapas mais jogados para este Brawler.':'Veja os 3 mapas mais jogados por modo.',
    'Use os filtros de modo e mapa para atualizar os dados das classes e os exemplos de confronto.':'Filtre por modo e mapa.',
    'O placar e os dados de bans e picks deste game serão salvos.':'Placar, bans e picks serão salvos.',
    'As estatísticas e sugestões usarão esta região.':'Estatísticas e sugestões usam esta região.',
    'O login proprietário pode usar “Exportar cadastro para o administrador” na barra lateral. Importe o JSON aqui e depois publique o cadastro central.':'Exporte o cadastro e importe o JSON aqui.',
    'Aguarde a execução do bot para atualizar os dados.':'Aguardando o bot.',
    'Você escolhe como a janela de transmissão vai se parecer. Em qualquer um dos dois, há um botão':'Escolha o layout da transmissão.'
  };

  Object.assign(ROWS, {
    // Páginas administrativas
    'ADMINISTRAÇÃO':['ADMINISTRAÇÃO','ADMINISTRATION','ADMINISTRATION','ADMINISTRACIÓN','ADMINISTRATION','ADMINISTRATION','管理'],
    'DE LOGINS':['LOGINS','LOGINS','LOGINS','INICIOS DE SESIÓN','CONNEXIONS','LOGINS','ログイン'],
    'Esta página é só para o administrador.':['Acesso só para o administrador.','Admin access only.','Admin access only.','Solo para administradores.','Réservé à l’administrateur.','Nur für Admins.','管理者専用です。'],
    'FLUXO DE ACESSO — TODAS AS CONTAS':['ACESSOS — TODAS AS CONTAS','ACCESS LOG — ALL ACCOUNTS','ACCESS LOG — ALL ACCOUNTS','ACCESOS — TODAS LAS CUENTAS','ACCÈS — TOUS LES COMPTES','ZUGRIFFE — ALLE KONTEN','アクセス履歴 — 全アカウント'],
    'TIMES PRIVADOS E LEITOR RESERVADO':['TIMES PRIVADOS','PRIVATE TEAMS','PRIVATE TEAMS','EQUIPOS PRIVADOS','ÉQUIPES PRIVÉES','PRIVATE TEAMS','プライベートチーム'],
    'Carregando cadastro de contas…':['A carregar contas…','Loading accounts…','Loading accounts…','Cargando cuentas…','Chargement des comptes…','Konten werden geladen…','アカウントを読み込み中…'],
    'FLUXO DE ACESSO — TODAS AS CONTAS':['ACESSOS — TODAS AS CONTAS','ACCESS LOG — ALL ACCOUNTS','ACCESS LOG — ALL ACCOUNTS','ACCESOS — TODAS LAS CUENTAS','ACCÈS — TOUS LES COMPTES','ZUGRIFFE — ALLE KONTEN','アクセス履歴 — 全アカウント'],
    'Atualizar contas':['Atualizar contas','Refresh accounts','Refresh accounts','Actualizar cuentas','Actualiser les comptes','Konten aktualisieren','アカウントを更新'],
    'Atualizar fluxo':['Atualizar acessos','Refresh log','Refresh log','Actualizar accesos','Actualiser les accès','Protokoll aktualisieren','履歴を更新'],
    'Nenhum acesso registrado ainda.':['Sem acessos.','No access records.','No access records.','Sin accesos.','Aucun accès.','Keine Zugriffe.','アクセス記録なし'],
    'Novo usuário ou redefinir senha':['Novo utilizador / senha','New user / reset password','New user / reset password','Nuevo usuario / restablecer contraseña','Nouvel utilisateur / réinitialiser le mot de passe','Neuer Benutzer / Passwort zurücksetzen','新規ユーザー / パスワード再設定'],
    'Nome de usuário':['Nome de utilizador','Username','Username','Nombre de usuario','Nom d’utilisateur','Benutzername','ユーザー名'],
    'Senha':['Palavra-passe','Password','Password','Contraseña','Mot de passe','Passwort','パスワード'],
    'Salvar conta':['Guardar conta','Save account','Save account','Guardar cuenta','Enregistrer le compte','Konto speichern','アカウントを保存'],
    'Armazenamento e segurança':['Dados e segurança','Storage and security','Storage and security','Datos y seguridad','Stockage et sécurité','Speicher und Sicherheit','保存とセキュリティ'],
    'Somente administradores podem registrar builds.':['Só admins podem cadastrar builds.','Only admins can add builds.','Only admins can add builds.','Solo los admins pueden añadir builds.','Seuls les admins peuvent ajouter des builds.','Nur Admins können Builds speichern.','ビルド登録は管理者のみ可能です。'],
    'Executar o bot agora':['Executar bot','Run bot now','Run bot now','Ejecutar bot','Lancer le bot','Bot starten','ボットを実行'],
    // Builds
    'Torneios Ouro e Prata':['Torneios Ouro e Prata','Gold and Silver tournaments','Gold and Silver tournaments','Torneos Oro y Plata','Tournois Or et Argent','Gold- und Silberturniere','ゴールド・シルバー大会'],
    'Tier':['Nível','Tier','Tier','Nivel','Niveau','Stufe','ティア'],
    'Torneio (nome ou ID do Matcherino)':['Torneio ou ID Matcherino','Tournament or Matcherino ID','Tournament or Matcherino ID','Torneo o ID de Matcherino','Tournoi ou ID Matcherino','Turnier- oder Matcherino-ID','大会名またはMatcherino ID'],
    'ID da partida (opcional)':['ID da partida (opcional)','Match ID (optional)','Match ID (optional)','ID de partida (opcional)','ID du match (facultatif)','Match-ID (optional)','試合ID（任意）'],
    'Jogador (nick ou tag)':['Jogador (nick ou tag)','Player (name or tag)','Player (name or tag)','Jugador (nombre o tag)','Joueur (pseudo ou tag)','Spieler (Name oder Tag)','プレイヤー（名前またはタグ）'],
    'Salvar build':['Guardar build','Save build','Save build','Guardar build','Enregistrer le build','Build speichern','ビルドを保存'],
    'Exportar JSON':['Exportar JSON','Export JSON','Export JSON','Exportar JSON','Exporter JSON','JSON exportieren','JSONを書き出す'],
    'Importar JSON':['Importar JSON','Import JSON','Import JSON','Importar JSON','Importer JSON','JSON importieren','JSONを読み込む'],
    'Nenhuma build registrada.':['Sem builds.','No builds found.','No builds found.','No hay builds.','Aucun build.','Keine Builds.','ビルドなし'],
    // Página de criptografia
    'Criptografar novo histórico':['Proteger histórico','Encrypt history','Encrypt history','Cifrar historial','Chiffrer l’historique','Verlauf verschlüsseln','履歴を暗号化'],
    'Antes de começar':['Antes de começar','Before you start','Before you start','Antes de empezar','Avant de commencer','Vor dem Start','開始前に'],
    'Arquivo CSV atualizado':['CSV atualizado','Updated CSV','Updated CSV','CSV actualizado','CSV mis à jour','Aktuelle CSV','更新済みCSV'],
    'Criptografar e baixar data/historico_bruto.enc':['Proteger e baixar histórico','Encrypt and download history','Encrypt and download history','Cifrar y descargar historial','Chiffrer et télécharger l’historique','Verlauf verschlüsseln und laden','履歴を暗号化して保存'],
    'Verificando a sessão...':['A verificar sessão…','Checking session…','Checking session…','Verificando sesión…','Vérification de session…','Sitzung wird geprüft…','セッションを確認中…'],
    'Nenhum arquivo selecionado.':['Nenhum ficheiro selecionado.','No file selected.','No file selected.','No hay archivo seleccionado.','Aucun fichier sélectionné.','Keine Datei ausgewählt.','ファイル未選択'],
    // MY ANALYSIS
    'Monte planos de draft por mapa, organize bans e defina suas prioridades de First Pick e Last Pick.':['Crie planos de draft por mapa.','Build draft plans by map.','Build draft plans by map.','Crea planes de draft por mapa.','Créez des plans de draft par carte.','Draft-Pläne pro Karte erstellen.','マップ別のドラフト計画を作成します。'],
    'Os três mapas mais jogados de cada modo, calculados pelo histórico.':['Top 3 mapas por modo.','Top 3 maps per mode.','Top 3 maps per mode.','Top 3 mapas por modo.','Top 3 cartes par mode.','Top 3 Karten pro Modus.','モード別の上位3マップ'],
    'Use as composições ao lado para registrar os bans e a escolha principal de cada cenário.':['Registe bans e picks.','Set bans and picks.','Set bans and picks.','Registra bans y picks.','Définissez les bans et picks.','Bans und Picks festlegen.','BANとピックを設定'],
    'As alterações são salvas automaticamente neste dispositivo.':['Guardado neste dispositivo.','Saved on this device.','Saved on this device.','Guardado en este dispositivo.','Enregistré sur cet appareil.','Auf diesem Gerät gespeichert.','この端末に保存済み'],
    'Limpar plano deste mapa':['Limpar plano','Clear map plan','Clear map plan','Borrar plan','Effacer le plan','Plan löschen','プランを消去'],
    'Preparando análise...':['A preparar análise…','Preparing analysis…','Preparing analysis…','Preparando análisis…','Préparation de l’analyse…','Analyse wird vorbereitet…','分析を準備中…'],
    'Carregando modos e mapas...':['A carregar modos e mapas…','Loading modes and maps…','Loading modes and maps…','Cargando modos y mapas…','Chargement des modes et cartes…','Modi und Karten werden geladen…','モードとマップを読み込み中…'],
    'Não foi possível montar a lista de mapas.':['Falha ao carregar mapas.','Could not load maps.','Could not load maps.','No se pudieron cargar los mapas.','Impossible de charger les cartes.','Karten konnten nicht geladen werden.','マップを読み込めませんでした。'],
    'O histórico ainda não foi carregado.':['Histórico não carregado.','History not loaded.','History not loaded.','Historial no cargado.','Historique non chargé.','Verlauf nicht geladen.','履歴未読み込み'],
    'Escolha o modo':['Escolha o modo','Choose mode','Choose mode','Elige el modo','Choisir le mode','Modus wählen','モードを選択'],
    'Plano de draft':['Plano de draft','Draft plan','Draft plan','Plan de draft','Plan de draft','Draft-Plan','ドラフト計画'],
    'Estratégias de primeiro pick':['Estratégias de first pick','First-pick plans','First-pick plans','Planes de first pick','Plans de first pick','First-Pick-Strategien','ファーストピック戦略'],
    'Estratégias de último pick':['Estratégias de last pick','Last-pick plans','Last-pick plans','Planes de last pick','Plans de last pick','Last-Pick-Strategien','ラストピック戦略'],
    'SELEÇÃO DE BRAWLER':['SELEÇÃO DE BRAWLER','BRAWLER SELECTION','BRAWLER SELECTION','SELECCIÓN DE BRAWLER','CHOIX DU BRAWLER','BRAWLER-AUSWAHL','ブロウラー選択'],
    'Escolha um Brawler':['Escolha um Brawler','Choose a Brawler','Choose a Brawler','Elige un Brawler','Choisissez un Brawler','Brawler wählen','ブロウラーを選択'],
    // FOUND / perfil
    'JOGADORES ENCONTRADOS':['JOGADORES ENCONTRADOS','PLAYERS FOUND','PLAYERS FOUND','JUGADORES ENCONTRADOS','JOUEURS TROUVÉS','SPIELER GEFUNDEN','プレイヤーが見つかりました'],
    'Digite a tag para consultar o perfil atual, o Rank, as vitórias 3x3 e o ícone de perfil.':['Digite a tag para ver o perfil.','Enter a tag to view the profile.','Enter a tag to view the profile.','Introduce la tag para ver el perfil.','Saisissez un tag pour voir le profil.','Tag eingeben, um das Profil zu sehen.','タグを入力してプロフィールを表示'],
    'PROCURAR':['PROCURAR','SEARCH','SEARCH','BUSCAR','RECHERCHER','SUCHEN','検索'],
    'Player Tag':['Tag do jogador','Player tag','Player tag','Tag del jugador','Tag du joueur','Spieler-Tag','プレイヤータグ'],
    // DRAFT / partidas
    'Draft Maker - Brawl Stars':['Draft Maker - Brawl Stars','Draft Maker - Brawl Stars','Draft Maker - Brawl Stars','Draft Maker - Brawl Stars','Draft Maker - Brawl Stars','Draft Maker - Brawl Stars','Draft Maker - Brawl Stars'],
    'INICIAR DRAFT':['INICIAR DRAFT','START DRAFT','START DRAFT','INICIAR DRAFT','LANCER LE DRAFT','DRAFT STARTEN','ドラフト開始'],
    'SELECIONE O MODO':['SELECIONE O MODO','SELECT MODE','SELECT MODE','ELIGE EL MODO','CHOISIR LE MODE','MODUS WÄHLEN','モードを選択'],
    'SELECIONE O MAPA':['SELECIONE O MAPA','SELECT MAP','SELECT MAP','ELIGE EL MAPA','CHOISIR LA CARTE','KARTE WÄHLEN','マップを選択'],
    '← VOLTAR AO MODO':['← VOLTAR AO MODO','← BACK TO MODE','← BACK TO MODE','← VOLVER AL MODO','← RETOUR AU MODE','← ZURÜCK ZUM MODUS','← モードに戻る'],
    '← VOLTAR AO MAPA':['← VOLTAR AO MAPA','← BACK TO MAP','← BACK TO MAP','← VOLVER AL MAPA','← RETOUR À LA CARTE','← ZURÜCK ZUR KARTE','← マップに戻る'],
    'ORDEM DE PICK':['ORDEM DE PICK','PICK ORDER','PICK ORDER','ORDEN DE PICK','ORDRE DE PICK','PICK-REIHENFOLGE','ピック順'],
    'AZUL · FIRST PICK':['AZUL · FIRST PICK','BLUE · FIRST PICK','BLUE · FIRST PICK','AZUL · FIRST PICK','BLEU · FIRST PICK','BLAU · FIRST PICK','青 · FIRST PICK'],
    'VERMELHO · FIRST PICK':['VERMELHO · FIRST PICK','RED · FIRST PICK','RED · FIRST PICK','ROJO · FIRST PICK','ROUGE · FIRST PICK','ROT · FIRST PICK','赤 · FIRST PICK'],
    'META TOP 10':['META TOP 10','META TOP 10','META TOP 10','META TOP 10','META TOP 10','META TOP 10','メタ TOP 10'],
    'COUNTERS (INIMIGO)':['COUNTERS (INIMIGO)','ENEMY COUNTERS','ENEMY COUNTERS','COUNTERS ENEMIGOS','COUNTERS ENNEMIS','GEGNER-COUNTER','敵カウンター'],
    'COUNTERS (NOSSO)':['COUNTERS (NOSSO)','OUR COUNTERS','OUR COUNTERS','NUESTROS COUNTERS','NOS COUNTERS','UNSERE COUNTER','味方カウンター'],
    // LIVE / torneios
    '🔴🔵 Configurar Partida Ao Vivo':['Configurar partida ao vivo','Set up live match','Set up live match','Configurar partida en vivo','Configurer le match en direct','Live-Spiel einrichten','ライブ対戦を設定'],
    'Tipo de Partida (formato da série)':['Formato da partida','Match format','Match format','Formato de partida','Format du match','Matchformat','試合形式'],
    'Tipo de Transmissão':['Tipo de transmissão','Broadcast type','Broadcast type','Tipo de transmisión','Type de diffusion','Übertragungsart','配信タイプ'],
    'Time Azul':['Time Azul','Blue team','Blue team','Equipo azul','Équipe bleue','Blaues Team','青チーム'],
    'Time Vermelho':['Time Vermelho','Red team','Red team','Equipo rojo','Équipe rouge','Rotes Team','赤チーム'],
    'Nome do Time':['Nome do time','Team name','Team name','Nombre del equipo','Nom de l’équipe','Teamname','チーム名'],
    'Logo do Time':['Logo do time','Team logo','Team logo','Logo del equipo','Logo de l’équipe','Teamlogo','チームロゴ'],
    'ID Jogador 1':['ID do jogador 1','Player ID 1','Player ID 1','ID jugador 1','ID joueur 1','Spieler-ID 1','プレイヤーID 1'],
    'ID Jogador 2':['ID do jogador 2','Player ID 2','Player ID 2','ID jugador 2','ID joueur 2','Spieler-ID 2','プレイヤーID 2'],
    'ID Jogador 3':['ID do jogador 3','Player ID 3','Player ID 3','ID jugador 3','ID joueur 3','Spieler-ID 3','プレイヤーID 3'],
    'Abrir Transmissão':['Abrir transmissão','Open broadcast','Open broadcast','Abrir transmisión','Ouvrir la diffusion','Übertragung öffnen','配信を開く'],
    'Aguardando partida...':['Aguardando partida…','Waiting for match…','Waiting for match…','Esperando la partida…','En attente du match…','Warte auf Match…','試合待ち…'],
    'Inicie a partida na página AO VIVO principal.':['Inicie a partida na página AO VIVO.','Start the match on the LIVE page.','Start the match on the LIVE page.','Inicia la partida en EN VIVO.','Lancez le match sur la page EN DIRECT.','Starte das Match auf der LIVE-Seite.','LIVEページで試合を開始'],
    'Nenhuma partida registrada ainda.':['Nenhuma partida registada.','No matches recorded.','No matches recorded.','No hay partidas registradas.','Aucun match enregistré.','Keine Matches gespeichert.','試合記録なし'],
    // Estatísticas e componentes
    'DESEMPENHO INDIVIDUAL':['DESEMPENHO INDIVIDUAL','PLAYER PERFORMANCE','PLAYER PERFORMANCE','RENDIMIENTO INDIVIDUAL','PERFORMANCE INDIVIDUELLE','SPIELERLEISTUNG','個人戦績'],
    'MAPAS MAIS JOGADOS':['MAPAS MAIS JOGADOS','MOST PLAYED MAPS','MOST PLAYED MAPS','MAPAS MÁS JUGADOS','CARTES LES PLUS JOUÉES','MEISTGESPIELTE KARTEN','よくプレイされたマップ'],
    'MELHORES TEAMMATES':['MELHORES COMPANHEIROS','BEST TEAMMATES','BEST TEAMMATES','MEJORES COMPAÑEROS','MEILLEURS COÉQUIPIERS','BESTE TEAMMATES','ベストチームメイト'],
    'PARCEIROS MAIS RECENTES':['COMPANHEIROS RECENTES','RECENT TEAMMATES','RECENT TEAMMATES','COMPAÑEROS RECIENTES','COÉQUIPIERS RÉCENTS','NEUE TEAMMATES','最近のチームメイト'],
    'RECENT MATCHES':['PARTIDAS RECENTES','RECENT MATCHES','RECENT MATCHES','PARTIDAS RECIENTES','MATCHS RÉCENTS','LETZTE MATCHES','最近の試合'],
    'PARTIDA MAIS RECENTE':['PARTIDA RECENTE','LATEST MATCH','LATEST MATCH','PARTIDA MÁS RECIENTE','DERNIER MATCH','LETZTES MATCH','最新の試合'],
    'PARTIDAS RECENTES ENTRE OS JOGADORES':['PARTIDAS ENTRE JOGADORES','RECENT MATCHES BETWEEN PLAYERS','RECENT MATCHES BETWEEN PLAYERS','PARTIDAS ENTRE JUGADORES','MATCHS ENTRE JOUEURS','MATCHES ZWISCHEN SPIELERN','プレイヤー同士の最近の試合'],
    'MATCH STATS':['ESTATÍSTICAS DA PARTIDA','MATCH STATS','MATCH STATS','ESTADÍSTICAS DEL PARTIDO','STATS DU MATCH','MATCH-STATISTIKEN','試合統計'],
    'TOTAL CONSOLIDADO':['TOTAL CONSOLIDADO','OVERALL TOTAL','OVERALL TOTAL','TOTAL GENERAL','TOTAL GÉNÉRAL','GESAMTSUMME','合計'],
    'DADOS GERAIS':['DADOS GERAIS','GENERAL DATA','GENERAL DATA','DATOS GENERALES','DONNÉES GÉNÉRALES','ALLGEMEINE DATEN','全体データ'],
    'CONFRONTO DIRETO':['CONFRONTO DIRETO','HEAD-TO-HEAD','HEAD-TO-HEAD','ENFRENTAMIENTO DIRECTO','FACE-À-FACE','DIREKTVERGLEICH','直接対決'],
    'RESULTADOS POR MODO':['RESULTADOS POR MODO','RESULTS BY MODE','RESULTS BY MODE','RESULTADOS POR MODO','RÉSULTATS PAR MODE','ERGEBNISSE NACH MODUS','モード別結果'],
    'PARTIDAS RECENTES':['PARTIDAS RECENTES','RECENT MATCHES','RECENT MATCHES','PARTIDAS RECIENTES','MATCHS RÉCENTS','LETZTE MATCHES','最近の試合'],
    'Nenhum jogador pesquisado ainda.':['Pesquise um jogador.','No player searched yet.','No player searched yet.','Aún no hay jugadores.','Aucun joueur recherché.','Noch kein Spieler gesucht.','プレイヤーを検索してください'],
    'Dados individuais não publicados':['Dados individuais indisponíveis','Individual stats unavailable','Individual stats unavailable','Datos individuales no publicados','Stats individuels indisponibles','Einzelstatistiken fehlen','個人データなし'],
    'Nenhum jogador encontrado para essa pesquisa.':['Jogador não encontrado.','No player found.','No player found.','Jugador no encontrado.','Joueur introuvable.','Spieler nicht gefunden.','プレイヤーが見つかりません'],
    'Não foi possível carregar o fluxo de acesso.':['Falha ao carregar acessos.','Could not load access log.','Could not load access log.','No se pudo cargar el registro.','Impossible de charger les accès.','Zugriffsprotokoll konnte nicht geladen werden.','アクセス履歴を読み込めません'],
    'Não foi possível carregar o cadastro:':['Falha ao carregar contas:','Could not load accounts:','Could not load accounts:','No se pudieron cargar las cuentas:','Impossible de charger les comptes :','Konten konnten nicht geladen werden:','アカウントを読み込めません:'],
    'Não foi possível abrir este torneio.':['Falha ao abrir torneio.','Could not open tournament.','Could not open tournament.','No se pudo abrir el torneo.','Impossible d’ouvrir le tournoi.','Turnier konnte nicht geöffnet werden.','大会を開けませんでした'],
    'Não foi possível carregar o catálogo armazenado.':['Falha ao carregar catálogo.','Could not load catalogue.','Could not load catalogue.','No se pudo cargar el catálogo.','Impossible de charger le catalogue.','Katalog konnte nicht geladen werden.','カタログを読み込めません'],
    'Sem histórico associado no BSCinfos':['Sem histórico BSCinfos','No BSCinfos history','No BSCinfos history','Sin historial de BSCinfos','Aucun historique BSCinfos','Kein BSCinfos-Verlauf','BSCinfosの履歴なし'],
    'Sem relatório individual publicado para esta partida.':['Sem relatório individual.','No player report published.','No player report published.','Sin informe individual.','Aucun rapport individuel.','Kein Einzelbericht veröffentlicht.','個人レポートなし'],
    'Sem bans publicados':['Sem bans','No bans published','No bans published','Sin bans publicados','Aucun ban publié','Keine Bans veröffentlicht','BAN情報なし'],
    'Picks não publicados neste mapa':['Sem picks neste mapa','No picks published on this map','No picks published on this map','Sin picks en este mapa','Aucun pick sur cette carte','Keine Picks auf dieser Karte','このマップのピックなし'],
    'Jogadores não publicados':['Jogadores indisponíveis','Players unavailable','Players unavailable','Jugadores no publicados','Joueurs indisponibles','Spieler nicht verfügbar','プレイヤー情報なし'],
    'Sem dados suficientes para comparar estes Brawlers.':['Dados insuficientes.','Not enough data to compare.','Not enough data to compare.','Datos insuficientes.','Données insuffisantes.','Zu wenig Daten.','比較データが不足しています'],
    'Sem amostra suficiente no filtro atual.':['Amostra insuficiente.','Not enough data in this filter.','Not enough data in this filter.','Muestra insuficiente.','Échantillon insuffisant.','Zu wenig Daten im Filter.','データ不足'],
    'Nenhum favorito salvo nesta categoria.':['Sem favoritos.','No favourites saved.','No favourites saved.','No hay favoritos.','Aucun favori.','Keine Favoriten gespeichert.','お気に入りなし'],
    'Sem mapas nos seis modos principais neste filtro.':['Sem mapas neste filtro.','No maps in this filter.','No maps in this filter.','Sin mapas en este filtro.','Aucune carte avec ce filtre.','Keine Karten in diesem Filter.','このフィルターにマップなし'],
    'Sem partidas neste modo no filtro atual.':['Sem partidas neste modo.','No matches for this mode.','No matches for this mode.','Sin partidas en este modo.','Aucun match dans ce mode.','Keine Matches in diesem Modus.','このモードの試合なし'],
    'API indisponível.':['API indisponível.','API unavailable.','API unavailable.','API no disponible.','API indisponible.','API nicht verfügbar.','APIを利用できません'],
    'Prévia indisponível':['Pré-visualização indisponível','Preview unavailable','Preview unavailable','Vista previa no disponible','Aperçu indisponible','Vorschau nicht verfügbar','プレビューなし'],
    'Erro de leitura.':['Falha na leitura.','Read error.','Read error.','Error de lectura.','Erreur de lecture.','Lesefehler.','読み込みエラー'],
    'Tentar novamente':['Tentar de novo','Try again','Try again','Reintentar','Réessayer','Erneut versuchen','再試行'],
    'Ver todas as estatísticas':['Ver estatísticas','View all stats','View all stats','Ver estadísticas','Voir les statistiques','Alle Statistiken anzeigen','すべての統計を見る'],
    'Ver até 6 partidas de exemplo':['Ver até 6 exemplos','View up to 6 examples','View up to 6 examples','Ver hasta 6 ejemplos','Voir jusqu’à 6 exemples','Bis zu 6 Beispiele ansehen','最大6件の例を見る'],
    'Sem dados disponíveis.':['Sem dados.','No data.','No data.','Sin datos.','Aucune donnée.','Keine Daten.','データなし'],
    'Amostra insuficiente (mínimo de 5 games para WR).':['Amostra insuficiente (mín. 5 games).','Not enough data (min. 5 games).','Not enough data (min. 5 games).','Muestra insuficiente (mín. 5 partidas).','Échantillon insuffisant (5 matchs min.).','Zu wenig Daten (mind. 5 Games).','データ不足（最低5ゲーム）'],
    // Termos comuns usados em textos dinâmicos
    'Carregando':['A carregar','Loading','Loading','Cargando','Chargement','Lädt','読み込み中'],
    'Carregando dados':['A carregar dados','Loading data','Loading data','Cargando datos','Chargement des données','Daten werden geladen','データを読み込み中'],
    'Carregando players':['A carregar jogadores','Loading players','Loading players','Cargando jugadores','Chargement des joueurs','Spieler werden geladen','プレイヤーを読み込み中'],
    'Carregando fotos':['A carregar fotos','Loading photos','Loading photos','Cargando fotos','Chargement des photos','Fotos werden geladen','写真を読み込み中'],
    'Carregando logos':['A carregar logos','Loading logos','Loading logos','Cargando logos','Chargement des logos','Logos werden geladen','ロゴを読み込み中'],
    'Aguarde...':['Aguarde…','Please wait…','Please wait…','Espera…','Patientez…','Bitte warten…','お待ちください…'],
    'Salvar':['Guardar','Save','Save','Guardar','Enregistrer','Speichern','保存'],
    'Buscar':['Pesquisar','Search','Search','Buscar','Rechercher','Suchen','検索'],
    'Pesquisar':['Pesquisar','Search','Search','Buscar','Rechercher','Suchen','検索'],
    'Selecionar':['Selecionar','Select','Select','Seleccionar','Sélectionner','Auswählen','選択'],
    'Selecionado':['Selecionado','Selected','Selected','Seleccionado','Sélectionné','Ausgewählt','選択済み'],
    'Nenhum':['Nenhum','None','None','Ninguno','Aucun','Keiner','なし'],
    'Nenhuma':['Nenhuma','None','None','Ninguna','Aucune','Keine','なし'],
    'Não encontrado':['Não encontrado','Not found','Not found','No encontrado','Introuvable','Nicht gefunden','見つかりません'],
    'Não disponível':['Indisponível','Unavailable','Unavailable','No disponible','Indisponible','Nicht verfügbar','利用不可'],
    'Não identificado':['Não identificado','Unknown','Unknown','No identificado','Non identifié','Nicht erkannt','不明'],
    'Não identificada':['Não identificada','Unknown','Unknown','No identificada','Non identifiée','Nicht erkannt','不明'],
    'Data indisponível':['Data indisponível','Date unavailable','Date unavailable','Fecha no disponible','Date indisponible','Datum nicht verfügbar','日付なし'],
    'Mapa não identificado':['Mapa não identificado','Map unknown','Map unknown','Mapa no identificado','Carte inconnue','Karte unbekannt','マップ不明'],
    'Modo não informado':['Modo não informado','Mode not provided','Mode not provided','Modo no indicado','Mode non indiqué','Modus nicht angegeben','モード未指定'],
    'Resultado indisponível':['Resultado indisponível','Result unavailable','Result unavailable','Resultado no disponible','Résultat indisponible','Ergebnis nicht verfügbar','結果なし'],
    'Nenhum resultado':['Sem resultados','No results','No results','Sin resultados','Aucun résultat','Keine Ergebnisse','結果なし'],
    'Sem resultados por modo.':['Sem resultados por modo.','No results by mode.','No results by mode.','Sin resultados por modo.','Aucun résultat par mode.','Keine Ergebnisse nach Modus.','モード別結果なし'],
    'Sem partidas recentes.':['Sem partidas recentes.','No recent matches.','No recent matches.','Sin partidas recientes.','Aucun match récent.','Keine aktuellen Matches.','最近の試合なし'],
    'Sem histórico de equipes.':['Sem histórico de times.','No team history.','No team history.','Sin historial de equipos.','Aucun historique d’équipe.','Keine Team-Historie.','チーム履歴なし'],
    'Sem parceiros identificados na última partida.':['Sem parceiros na última partida.','No teammates in the latest match.','No teammates in the latest match.','Sin compañeros en la última partida.','Aucun coéquipier dans le dernier match.','Keine Teamkollegen im letzten Match.','直近の試合にチームメイトなし'],
    'Sem companheiros registrados para esta tag.':['Sem companheiros para esta tag.','No teammates for this tag.','No teammates for this tag.','Sin compañeros para esta tag.','Aucun coéquipier pour ce tag.','Keine Teamkollegen für diesen Tag.','このタグのチームメイトなし'],
    'Sem builds registradas.':['Sem builds.','No builds.','No builds.','Sin builds.','Aucun build.','Keine Builds.','ビルドなし'],
    'Sem histórico suficiente.':['Histórico insuficiente.','Not enough history.','Not enough history.','Historial insuficiente.','Historique insuffisant.','Zu wenig Historie.','履歴不足'],
    'Sem dados de região':['Sem dados por região','No regional data','No regional data','Sin datos regionales','Aucune donnée régionale','Keine Regionaldaten','地域データなし'],
    'Sem dados de modo neste recorte.':['Sem dados por modo.','No mode data in this range.','No mode data in this range.','Sin datos por modo.','Aucune donnée par mode.','Keine Modusdaten in diesem Zeitraum.','この期間のモードデータなし'],
    'Sem dados de uso.':['Sem dados de uso.','No usage data.','No usage data.','Sin datos de uso.','Aucune donnée d’utilisation.','Keine Nutzungsdaten.','使用データなし'],
    'Sem picks.':['Sem picks.','No picks.','No picks.','Sin picks.','Aucun pick.','Keine Picks.','ピックなし'],
    'Sem picks registrados no filtro atual.':['Sem picks neste filtro.','No picks in this filter.','No picks in this filter.','Sin picks en este filtro.','Aucun pick avec ce filtre.','Keine Picks in diesem Filter.','このフィルターにピックなし'],
    'Sem bans Matcherino neste período e região.':['Sem bans Matcherino neste filtro.','No Matcherino bans in this filter.','No Matcherino bans in this filter.','Sin bans de Matcherino en este filtro.','Aucun ban Matcherino avec ce filtre.','Keine Matcherino-Bans in diesem Filter.','このフィルターにMatcherinoのBANなし'],
    'Sem dados suficientes neste período':['Sem dados neste período','Not enough data for this period','Not enough data for this period','Sin datos para este periodo','Données insuffisantes pour cette période','Zu wenig Daten für diesen Zeitraum','この期間のデータ不足'],
    'Sem exemplos disponíveis.':['Sem exemplos.','No examples.','No examples.','Sin ejemplos.','Aucun exemple.','Keine Beispiele.','例なし'],
    'Sem times identificados nos confrontos.':['Sem times nos confrontos.','No teams in these matchups.','No teams in these matchups.','Sin equipos en los duelos.','Aucune équipe dans ces duels.','Keine Teams in diesen Duellen.','対戦チームなし'],
    'Sem jogadores identificados nos confrontos.':['Sem jogadores nos confrontos.','No players in these matchups.','No players in these matchups.','Sin jugadores en los duelos.','Aucun joueur dans ces duels.','Keine Spieler in diesen Duellen.','対戦プレイヤーなし'],
    'Picks indisponíveis neste mapa.':['Sem picks neste mapa.','Picks unavailable on this map.','Picks unavailable on this map.','Picks no disponibles en este mapa.','Picks indisponibles sur cette carte.','Picks auf dieser Karte nicht verfügbar.','このマップのピックなし'],
    'Logo URL':['URL da logo','Logo URL','Logo URL','URL del logo','URL du logo','Logo-URL','ロゴURL'],
    'Data e hora':['Data e hora','Date and time','Date and time','Fecha y hora','Date et heure','Datum und Uhrzeit','日時'],
    'Salvar campeonato':['Guardar campeonato','Save tournament','Save tournament','Guardar torneo','Enregistrer le tournoi','Turnier speichern','大会を保存'],
    'TIMES DISPONÍVEIS':['TIMES DISPONÍVEIS','AVAILABLE TEAMS','AVAILABLE TEAMS','EQUIPOS DISPONIBLES','ÉQUIPES DISPONIBLES','VERFÜGBARE TEAMS','利用可能なチーム'],
    'ESTRUTURA DO TORNEIO':['ESTRUTURA DO TORNEIO','TOURNAMENT BRACKET','TOURNAMENT BRACKET','ESTRUCTURA DEL TORNEO','TABLEAU DU TOURNOI','TURNIERBAUM','大会表'],
    'Salvar build':['Guardar build','Save build','Save build','Guardar build','Enregistrer le build','Build speichern','ビルドを保存'],
    'Partidas lidas':['Partidas lidas','Matches read','Matches read','Partidas leídas','Matchs lus','Gelesene Matches','読み込んだ試合'],
    'Roster atual':['Roster atual','Current roster','Current roster','Roster actual','Roster actuel','Aktuelles Roster','現在のロスター'],
    'Login proprietário':['Login proprietário','Owner login','Owner login','Login del propietario','Connexion du propriétaire','Besitzer-Login','所有者ログイン'],
    'Time / ID privado':['Time / ID privado','Team / private ID','Team / private ID','Equipo / ID privado','Équipe / ID privé','Team / private ID','チーム / プライベートID'],
    'Partidas recentes.':['Partidas recentes.','Recent matches.','Recent matches.','Partidas recientes.','Matchs récents.','Letzte Matches.','最近の試合']
  });


  Object.assign(SHORT_PT, {
    'A API analítica ainda está inicializando. Tente novamente em instantes.':'API inicializando. Tente novamente.',
    'A logo deve ter no máximo 3 MB.':'Logo: até 3 MB.',
    'A senha não confere com este login. Confira e tente novamente.':'Senha incorreta.',
    'Ainda não há trios completos com amostra suficiente.':'Sem trios suficientes.',
    'Amostra insuficiente (mínimo de 5 games para WR).':'Amostra insuficiente (mín. 5 games).',
    'Cada indicador mostra sua própria quantidade de games com dados. O DPS usa o valor publicado ou, quando ausente, dano dividido pela duração.':'Métricas calculadas com relatórios disponíveis.',
    'Cálculo baseado no primeiro e no terceiro pick registrados por partida, preservando a ordem dos dados de origem.':'Cálculo pelo primeiro e terceiro picks.',
    'Caso você saia agora, você perderá todo o seu tempo de testes, assim não podendo mais acessar a plataforma.':'O teste termina ao sair. Deseja continuar?',
    'Constância de uso das classes em sete períodos':'Uso das classes em 7 períodos.',
    'Compare o rendimento conforme a origem das partidas registradas.':'Compare scrims e torneios.',
    'Digite qualquer senha não vazia. Não há tamanho ou força mínima.':'Digite uma senha.',
    'Estimativa suavizada com prior de 20 picks a 50%':'Estimativa ajustada por amostra.',
    'Nenhum counter direto apareceu na amostra do mapa. Revise a execução, a ordem dos picks e a composição em conjunto.':'Sem counters neste mapa.',
    'O ID do player deve começar com # (ex.: #ABC123).':'O ID deve começar com #.',
    'O token é solicitado apenas ao salvar e não é guardado pelo site.':'Token usado só ao salvar.',
    'Para usar o draft no dispositivo móvel vire seu aparelho na horizontal para uma melhor experiência da função.':'Use o celular na horizontal.',
    'Passe o cursor sobre a logo para ver o nome do time.':'Passe o mouse sobre a logo para ver o time.',
    'Preencha todos os campos, confirme a senha e escolha uma logo.':'Preencha os campos e escolha uma logo.',
    'Registre vitória ou derrota para salvar o draft. Em caso de derrota, o sistema mostra pontos de melhoria com base nos dados do mapa e nos confrontos.':'Registre o resultado para salvar o draft.',
    'Resultado registrado como vitória. O draft será mantido no histórico para comparação de mapas, picks e bans.':'Vitória salva no histórico.',
    'Selecione um arquivo de imagem válido para a logo.':'Selecione uma imagem válida.',
    'Este login já atingiu o limite de 3 times.':'Limite de 3 times atingido.',
    'O login proprietário pode usar “Exportar cadastro para o administrador” na barra lateral. Importe o JSON aqui e depois publique o cadastro central.':'Importe o JSON do cadastro e publique.',
    'A fonte publicou os jogadores e picks, mas não forneceu K/D, DPS ou cura para estes games.':'A fonte não publicou K/D, DPS ou cura.',
    'Médias individuais dos relatórios competitivos disponíveis.':'Médias dos relatórios disponíveis.',
    'Os seis modos competitivos principais, ordenados por volume de partidas.':'6 modos por volume de partidas.',
    'Top 2 de cada categoria, com mapa e modo de maior utilização.':'Top 2 por categoria.',
    'Trios em que este Brawler participou e respectivos resultados.':'Trios e resultados deste Brawler.',
    'Percentual de picks em cada período. O ícone sobre os pontos identifica o Brawler mais usado de cada classe.':'Picks por período e classe.',
    'Fonte: histórico e registros de partidas do BSCinfos. As métricas respeitam os filtros ativos da região.':'Fonte: histórico BSCinfos. Respeita os filtros.',
    'Escolha um dos seis modos e consulte os três mapas mais jogados para este Brawler.':'Veja os 3 mapas por modo.',
    'Ajuste os filtros para ver mapas com partidas.':'Ajuste os filtros para ver mapas.'
  });

  Object.assign(ROWS, {
    'A API analítica ainda está inicializando. Tente novamente em instantes.':['A API está a iniciar. Tente novamente.','Analytics API is starting. Try again.','Analytics API is starting. Try again.','La API está iniciando. Inténtalo de nuevo.','L’API démarre. Réessayez.','Analyse-API startet. Erneut versuchen.','分析APIを起動中です。再試行してください。'],
    'A logo deve ter no máximo 3 MB.':['A logo deve ter até 3 MB.','Logo must be 3 MB or less.','Logo must be 3 MB or less.','El logo debe tener hasta 3 MB.','Le logo doit faire 3 Mo maximum.','Logo darf höchstens 3 MB groß sein.','ロゴは3MB以下にしてください。'],
    'A senha não confere com este login. Confira e tente novamente.':['A palavra-passe está incorreta.','Incorrect password.','Incorrect password.','La contraseña es incorrecta.','Mot de passe incorrect.','Falsches Passwort.','パスワードが違います。'],
    'Aguardando o histórico de partidas.':['À espera do histórico.','Waiting for match history.','Waiting for match history.','Esperando el historial.','En attente de l’historique.','Warte auf Spielverlauf.','試合履歴を待っています。'],
    'Ainda não há trios completos com amostra suficiente.':['Ainda sem trios suficientes.','Not enough full trios yet.','Not enough full trios yet.','Aún no hay tríos suficientes.','Pas assez de trios complets.','Noch nicht genug vollständige Trios.','トリオデータが不足しています。'],
    'ANÁLISE AUTOMÁTICA · O QUE PODE MELHORAR':['PONTOS A MELHORAR','AREAS TO IMPROVE','AREAS TO IMPROVE','ASPECTOS A MEJORAR','POINTS À AMÉLIORER','VERBESSERUNGSPUNKTE','改善点'],
    'ANÁLISE AUTOMÁTICA · PONTOS FORTES':['PONTOS FORTES','STRENGTHS','STRENGTHS','PUNTOS FUERTES','POINTS FORTS','STÄRKEN','強み'],
    'APROVEITAMENTO':['EFICÁCIA','EFFICIENCY','EFFICIENCY','EFICACIA','EFFICACITÉ','EFFIZIENZ','効率'],
    'Ban Rate':['Ban Rate','Ban rate','Ban rate','Tasa de ban','Taux de ban','Ban-Rate','BAN率'],
    'BAN RATE':['BAN RATE','BAN RATE','BAN RATE','TASA DE BAN','TAUX DE BAN','BAN-RATE','BAN率'],
    'BANS':['BANS','BANS','BANS','BANS','BANS','BANS','BAN'],
    'BANS MAIS UTILIZADOS · MATCHERINO':['BANS MAIS USADOS · MATCHERINO','MOST USED BANS · MATCHERINO','MOST USED BANS · MATCHERINO','BANS MÁS USADOS · MATCHERINO','BANS LES PLUS UTILISÉS · MATCHERINO','HÄUFIGSTE BANS · MATCHERINO','Matcherinoで多いBAN'],
    'BANS MAIS UTILIZADOS PELO TIME':['BANS MAIS USADOS PELO TIME','TEAM MOST USED BANS','TEAM MOST USED BANS','BANS MÁS USADOS DEL EQUIPO','BANS LES PLUS UTILISÉS PAR L’ÉQUIPE','HÄUFIGSTE TEAM-BANS','チームのよく使うBAN'],
    'BANS NESTE MAPA':['BANS NESTE MAPA','BANS ON THIS MAP','BANS ON THIS MAP','BANS EN ESTE MAPA','BANS SUR CETTE CARTE','BANS AUF DIESER KARTE','このマップのBAN'],
    'BRAWLER INTELLIGENCE':['ANÁLISE DE BRAWLER','BRAWLER ANALYSIS','BRAWLER ANALYSIS','ANÁLISIS DE BRAWLER','ANALYSE DU BRAWLER','BRAWLER-ANALYSE','ブロウラー分析'],
    'BUILDS MAIS UTILIZADAS':['BUILDS MAIS USADAS','MOST USED BUILDS','MOST USED BUILDS','BUILDS MÁS USADAS','BUILDS LES PLUS UTILISÉS','MEISTGENUTZTE BUILDS','よく使われるビルド'],
    'CALENDÁRIO COMPETITIVO':['CALENDÁRIO COMPETITIVO','COMPETITIVE CALENDAR','COMPETITIVE CALENDAR','CALENDARIO COMPETITIVO','CALENDRIER COMPÉTITIF','WETTKAMPFKALENDER','大会カレンダー'],
    'CAMPEONATO':['CAMPEONATO','CHAMPIONSHIP','CHAMPIONSHIP','CAMPEONATO','CHAMPIONNAT','MEISTERSCHAFT','大会'],
    'Carregando bans Matcherino…':['A carregar bans Matcherino…','Loading Matcherino bans…','Loading Matcherino bans…','Cargando bans de Matcherino…','Chargement des bans Matcherino…','Matcherino-Bans werden geladen…','MatcherinoのBANを読み込み中…'],
    'Carregando classes...':['A carregar classes…','Loading classes…','Loading classes…','Cargando clases…','Chargement des classes…','Klassen werden geladen…','クラスを読み込み中…'],
    'Carregando dados...':['A carregar dados…','Loading data…','Loading data…','Cargando datos…','Chargement des données…','Daten werden geladen…','データを読み込み中…'],
    'Carregando estatísticas das classes...':['A carregar classes…','Loading class stats…','Loading class stats…','Cargando estadísticas de clase…','Chargement des stats de classe…','Klassenstatistiken werden geladen…','クラス統計を読み込み中…'],
    'Carregando histórico do jogador sem bloquear a navegação…':['A carregar histórico…','Loading player history…','Loading player history…','Cargando historial…','Chargement de l’historique…','Spielerverlauf wird geladen…','プレイヤー履歴を読み込み中…'],
    'Carregando perfil…':['A carregar perfil…','Loading profile…','Loading profile…','Cargando perfil…','Chargement du profil…','Profil wird geladen…','プロフィールを読み込み中…'],
    'Clique para ordenar':['Clique para ordenar','Click to sort','Click to sort','Haz clic para ordenar','Cliquez pour trier','Zum Sortieren klicken','クリックして並べ替え'],
    'COPIAR':['COPIAR','COPY','COPY','COPIAR','COPIER','KOPIEREN','コピー'],
    'COUNTERS NO MAPA':['COUNTERS NO MAPA','MAP COUNTERS','MAP COUNTERS','COUNTERS DEL MAPA','COUNTERS DE LA CARTE','MAP-COUNTER','マップのカウンター'],
    'DADOS GERAIS · TODOS OS GAMES NO FILTRO':['DADOS GERAIS · TODOS OS GAMES','GENERAL DATA · ALL FILTERED GAMES','GENERAL DATA · ALL FILTERED GAMES','DATOS GENERALES · TODAS LAS PARTIDAS','DONNÉES GÉNÉRALES · TOUS LES MATCHS','ALLGEMEINE DATEN · ALLE GEFILTERTEN GAMES','全試合のデータ'],
    'DADOS GERAIS · TODAS AS PARTIDAS':['DADOS GERAIS · TODAS AS PARTIDAS','GENERAL DATA · ALL MATCHES','GENERAL DATA · ALL MATCHES','DATOS GENERALES · TODAS LAS PARTIDAS','DONNÉES GÉNÉRALES · TOUS LES MATCHS','ALLGEMEINE DATEN · ALLE MATCHES','全試合のデータ'],
    'Data final':['Data final','End date','End date','Fecha final','Date de fin','Enddatum','終了日'],
    'Data inicial':['Data inicial','Start date','Start date','Fecha inicial','Date de début','Startdatum','開始日'],
    'Deseja Sair?':['Deseja sair?','Log out?','Log out?','¿Desea salir?','Se déconnecter ?','Abmelden?','ログアウトしますか？'],
    'DPS':['DPS','DPS','DPS','DPS','DPS','DPS','DPS'],
    'ESTATÍSTICAS POR MODO':['ESTATÍSTICAS POR MODO','STATS BY MODE','STATS BY MODE','ESTADÍSTICAS POR MODO','STATS PAR MODE','STATISTIKEN NACH MODUS','モード別統計'],
    'EXCLUIR':['EXCLUIR','DELETE','DELETE','ELIMINAR','SUPPRIMER','LÖSCHEN','削除'],
    'Favoritar':['Adicionar aos favoritos','Add to favourites','Add to favourites','Añadir a favoritos','Ajouter aux favoris','Zu Favoriten hinzufügen','お気に入りに追加'],
    'FAVORITOS':['FAVORITOS','FAVOURITES','FAVOURITES','FAVORITOS','FAVORIS','FAVORITEN','お気に入り'],
    'Flickr':['Flickr','Flickr','Flickr','Flickr','Flickr','Flickr','Flickr'],
    'Força estimada:':['Força estimada:','Estimated strength:','Estimated strength:','Fuerza estimada:','Force estimée :','Geschätzte Stärke:','推定強度:'],
    'GADGET / STAR POWER':['GADGET / STAR POWER','GADGET / STAR POWER','GADGET / STAR POWER','GADGET / STAR POWER','GADGET / STAR POWER','GADGET / STAR POWER','ガジェット / スターパワー'],
    'GADGETS E STAR POWERS MAIS UTILIZADOS':['GADGETS E STAR POWERS MAIS USADOS','MOST USED GADGETS AND STAR POWERS','MOST USED GADGETS AND STAR POWERS','GADGETS Y STAR POWERS MÁS USADOS','GADGETS ET POUVOIRS STELLAIRES LES PLUS UTILISÉS','MEISTGENUTZTE GADGETS UND STAR POWERS','よく使われるガジェットとスターパワー'],
    'Games um contra o outro':['Partidas entre eles','Head-to-head games','Head-to-head games','Partidas entre ambos','Matchs entre eux','Direkte Duelle','直接対決の試合数'],
    'Início':['Início','Start','Start','Inicio','Début','Start','開始'],
    'JOGADORES DE DESTAQUE':['JOGADORES EM DESTAQUE','TOP PLAYERS','TOP PLAYERS','JUGADORES DESTACADOS','JOUEURS EN VEDETTE','TOP-SPIELER','注目プレイヤー'],
    'Jogadores no filtro':['Jogadores no filtro','Players in filter','Players in filter','Jugadores filtrados','Joueurs filtrés','Gefilterte Spieler','対象プレイヤー'],
    'LIMPAR FILTROS':['LIMPAR FILTROS','CLEAR FILTERS','CLEAR FILTERS','LIMPIAR FILTROS','EFFACER LES FILTRES','FILTER LÖSCHEN','フィルターをクリア'],
    'MAIOR WR':['MAIOR WR','HIGHEST WR','HIGHEST WR','MAYOR WR','MEILLEUR WR','HÖCHSTE WR','最高勝率'],
    'MAIS PICKADO':['MAIS PICKADO','MOST PICKED','MOST PICKED','MÁS ELEGIDO','LE PLUS PICKÉ','AM MEISTEN GEWÄHLT','最多ピック'],
    'Mais recente':['Mais recente','Most recent','Most recent','Más reciente','Plus récent','Neueste','最新'],
    'MAIS UTILIZARAM':['MAIS UTILIZARAM','MOST USED','MOST USED','MÁS UTILIZADOS','LES PLUS UTILISÉS','AM MEISTEN GENUTZT','最多使用'],
    'MELHORES FIRST PICKS':['MELHORES FIRST PICKS','BEST FIRST PICKS','BEST FIRST PICKS','MEJORES FIRST PICKS','MEILLEURS FIRST PICKS','BESTE FIRST PICKS','おすすめFIRST PICK'],
    'MELHORES LAST PICKS':['MELHORES LAST PICKS','BEST LAST PICKS','BEST LAST PICKS','MEJORES LAST PICKS','MEILLEURS LAST PICKS','BESTE LAST PICKS','おすすめLAST PICK'],
    'MELHORES MAPAS':['MELHORES MAPAS','BEST MAPS','BEST MAPS','MEJORES MAPAS','MEILLEURES CARTES','BESTE KARTEN','おすすめマップ'],
    'MELHORES PICKS':['MELHORES PICKS','BEST PICKS','BEST PICKS','MEJORES PICKS','MEILLEURS PICKS','BESTE PICKS','おすすめピック'],
    'MVP':['MVP','MVP','MVP','MVP','MVP','MVP','MVP'],
    'Nenhum ban registrado neste mapa nos filtros atuais.':['Sem bans neste mapa.','No bans on this map.','No bans on this map.','Sin bans en este mapa.','Aucun ban sur cette carte.','Keine Bans auf dieser Karte.','このマップのBANなし'],
    'Nenhum ban registrado para este time nos filtros atuais.':['Sem bans para este time.','No bans for this team.','No bans for this team.','Sin bans para este equipo.','Aucun ban pour cette équipe.','Keine Bans für dieses Team.','このチームのBANなし'],
    'Nenhum jogador encontrado para os filtros atuais.':['Nenhum jogador neste filtro.','No players in this filter.','No players in this filter.','No hay jugadores con este filtro.','Aucun joueur avec ce filtre.','Keine Spieler in diesem Filter.','このフィルターにプレイヤーなし'],
    'Nenhum preset salvo em MY ANALISYS para este mapa e modo.':['Sem presets neste mapa e modo.','No presets for this map and mode.','No presets for this map and mode.','Sin presets para este mapa y modo.','Aucun preset pour cette carte et ce mode.','Keine Presets für diese Karte und diesen Modus.','このマップとモードのプリセットなし'],
    'Nenhuma partida encontrada para este Brawler com os filtros atuais.':['Sem partidas deste Brawler.','No matches for this Brawler.','No matches for this Brawler.','No hay partidas de este Brawler.','Aucun match pour ce Brawler.','Keine Matches für diesen Brawler.','このブロウラーの試合なし'],
    'Nenhuma scrim encontrada no filtro atual.':['Sem scrims neste filtro.','No scrims in this filter.','No scrims in this filter.','Sin scrims en este filtro.','Aucune scrim avec ce filtre.','Keine Scrims in diesem Filter.','このフィルターにスクリムなし'],
    'Nenhuma scrim recente encontrada para este time neste modo.':['Sem scrims recentes neste modo.','No recent scrims for this team in this mode.','No recent scrims for this team in this mode.','Sin scrims recientes en este modo.','Aucune scrim récente dans ce mode.','Keine aktuellen Scrims in diesem Modus.','このモードの最近のスクリムなし'],
    'O ID do player deve começar com # (ex.: #ABC123).':['O ID deve começar com #.','Player ID must start with #.','Player ID must start with #.','El ID debe empezar con #.','L’ID doit commencer par #.','Die ID muss mit # beginnen.','IDは#で始めてください。'],
    'Sem builds registradas.':['Sem builds.','No builds.','No builds.','Sin builds.','Aucun build.','Keine Builds.','ビルドなし'],
    'Sem composições completas no recorte atual.':['Sem composições neste filtro.','No full comps in this filter.','No full comps in this filter.','Sin composiciones en este filtro.','Aucune composition complète avec ce filtre.','Keine vollständigen Comps in diesem Filter.','このフィルターに構成なし'],
    'Sem dados de mapa nos filtros atuais.':['Sem dados de mapa.','No map data in these filters.','No map data in these filters.','Sin datos de mapa.','Aucune donnée de carte avec ces filtres.','Keine Kartendaten in diesen Filtern.','このフィルターにマップデータなし'],
    'Sem dados de meta para este mapa ainda.':['Sem dados de meta.','No meta data for this map yet.','No meta data for this map yet.','Sin datos de meta.','Pas encore de données meta pour cette carte.','Noch keine Meta-Daten für diese Karte.','このマップのメタデータなし'],
    'Sem dados para este mapa nos filtros atuais.':['Sem dados neste mapa.','No data for this map.','No data for this map.','Sin datos para este mapa.','Aucune donnée pour cette carte.','Keine Daten für diese Karte.','このマップのデータなし'],
    'Sem dados por mapa.':['Sem dados por mapa.','No map data.','No map data.','Sin datos por mapa.','Aucune donnée par carte.','Keine Kartendaten.','マップ別データなし'],
    'Sem dados suficientes de sinergia neste mapa.':['Sem dados de sinergia.','Not enough synergy data on this map.','Not enough synergy data on this map.','Sin datos de sinergia en este mapa.','Données de synergie insuffisantes.','Zu wenig Synergie-Daten.','シナジーデータ不足'],
    'Sem dados suficientes de sinergia.':['Dados de sinergia insuficientes.','Not enough synergy data.','Not enough synergy data.','Datos de sinergia insuficientes.','Données de synergie insuffisantes.','Zu wenig Synergie-Daten.','シナジーデータ不足'],
    'Sem dados suficientes para esta ordem de pick.':['Dados insuficientes para esta ordem.','Not enough data for this pick order.','Not enough data for this pick order.','Datos insuficientes para este orden.','Données insuffisantes pour cet ordre.','Zu wenig Daten für diese Pick-Reihenfolge.','このピック順のデータ不足'],
    'Sem mapas registrados no filtro atual.':['Sem mapas neste filtro.','No maps in this filter.','No maps in this filter.','Sin mapas en este filtro.','Aucune carte avec ce filtre.','Keine Karten in diesem Filter.','このフィルターにマップなし'],
    'Sem partidas registradas por modo.':['Sem partidas por modo.','No matches by mode.','No matches by mode.','Sin partidas por modo.','Aucun match par mode.','Keine Matches nach Modus.','モード別の試合なし'],
    'Sem trios completos suficientes para calcular sinergias.':['Sem trios suficientes.','Not enough full trios for synergies.','Not enough full trios for synergies.','No hay tríos suficientes.','Pas assez de trios pour calculer les synergies.','Zu wenig vollständige Trios für Synergien.','シナジー計算に必要なトリオが不足'],
    'Série concluída.':['Série concluída.','Series complete.','Series complete.','Serie finalizada.','Série terminée.','Serie abgeschlossen.','シリーズ終了'],
    'Senha da sua conta':['Senha da conta','Account password','Account password','Contraseña de la cuenta','Mot de passe du compte','Kontopasswort','アカウントのパスワード'],
    'Sigla do time':['Sigla do time','Team tag','Team tag','Sigla del equipo','Abréviation de l’équipe','Teamkürzel','チーム略称'],
    'Starr Player não registrado neste game':['Starr Player não registrado','Starr Player not recorded','Starr Player not recorded','Starr Player no registrado','Starr Player non enregistré','Starr Player nicht erfasst','Starr Player未登録'],
    'Sugestão para testar:':['Sugestão:','Try:','Try:','Sugerencia:','Suggestion :','Vorschlag:','候補:'],
    'Tempo restante:':['Tempo restante:','Time left:','Time left:','Tiempo restante:','Temps restant :','Restzeit:','残り時間:'],
    'TOP 10 BRAWLERS DA EQUIPE':['TOP 10 BRAWLERS DO TIME','TEAM TOP 10 BRAWLERS','TEAM TOP 10 BRAWLERS','TOP 10 BRAWLERS DEL EQUIPO','TOP 10 BRAWLERS DE L’ÉQUIPE','TOP 10 BRAWLER DES TEAMS','チームのTOP10ブロウラー'],
    'TOP 3 MAPAS MAIS JOGADOS':['TOP 3 MAPAS','TOP 3 MAPS','TOP 3 MAPS','TOP 3 MAPAS','TOP 3 CARTES','TOP 3 KARTEN','トップ3マップ'],
    'TOP 3 MELHORES COMPOSIÇÕES':['TOP 3 COMPOSIÇÕES','TOP 3 COMPOSITIONS','TOP 3 COMPOSITIONS','TOP 3 COMPOSICIONES','TOP 3 COMPOSITIONS','TOP 3 COMPS','トップ3構成'],
    'TOP 3 SINERGIAS MAIS UTILIZADAS':['TOP 3 SINERGIAS','TOP 3 SYNERGIES','TOP 3 SYNERGIES','TOP 3 SINERGIAS','TOP 3 SYNERGIES','TOP 3 SYNERGIEN','トップ3シナジー'],
    'ÚLTIMAS COMPS DO TIME':['COMPS RECENTES','RECENT TEAM COMPS','RECENT TEAM COMPS','COMPS RECIENTES','COMPOSITIONS RÉCENTES','LETZTE TEAM-COMPS','最近のチーム構成'],
    'VER DETALHES ↗':['VER DETALHES','VIEW DETAILS','VIEW DETAILS','VER DETALLES','VOIR LES DÉTAILS','DETAILS ANZEIGEN','詳細を見る'],
    'Ver Bom Contra / Ruim Contra / Sinergias':['Ver counters e sinergias','View counters and synergies','View counters and synergies','Ver counters y sinergias','Voir counters et synergies','Counters und Synergien ansehen','カウンターとシナジーを見る'],
    'Ver perfil e foto na Liquipedia':['Ver perfil na Liquipedia','View Liquipedia profile','View Liquipedia profile','Ver perfil en Liquipedia','Voir le profil Liquipedia','Liquipedia-Profil ansehen','Liquipediaプロフィールを見る'],
    'W:':['V:','W:','W:','V:','V:','S:','勝:'],
    'WR AJUSTADO':['WR AJUSTADO','ADJUSTED WR','ADJUSTED WR','WR AJUSTADO','WR AJUSTÉ','ANGEPASSTE WR','調整後勝率']
  });


  Object.assign(SHORT_PT, {
    'Histórico de páginas abertas e saídas de sessão, incluindo ADMIN, contas comuns e convidados. Exibe até os 500 eventos mais recentes.':'Histórico de acessos recentes.',
    'As builds ficam neste navegador até você publicar: clique em':'Builds salvas neste navegador.',
    'O CSV é processado somente na memória do navegador. O arquivo e a chave não são enviados por esta ferramenta.':'O CSV é processado localmente. Nada é enviado.',
    'Acesso restrito — faça login para continuar':'Acesso restrito. Entre para continuar.',
    'Digite a tag para consultar o perfil atual, o Rank, as vitórias 3x3 e o ícone de perfil.':'Digite a tag para ver o perfil.',
    'Os três mapas mais jogados de cada modo, calculados pelo histórico.':'Top 3 mapas por modo.',
    'As estatísticas e sugestões usarão esta região.':'Dados e sugestões desta região.',
    'O botão de conta não usa token GitHub. A autenticação administrativa é feita pela sessão ADMIN emitida pelo Apps Script.':'Acesso ADMIN via Apps Script.',
    'O token exibido na seção de times privados é independente e serve apenas para sincronizar esse registro com o GitHub.':'Token usado para sincronizar times privados.',
    'Aguarde a execução do bot para atualizar os dados.':'Aguardando o bot.',
    'No GitHub e faça o commit. Todos passam a ver as builds depois que o GitHub Pages atualizar.':'Publique no GitHub para compartilhar.'
  });
  Object.assign(ROWS, {
    'BSCinfos — Administração':['BSCinfos — Administração','BSCinfos — Admin','BSCinfos — Admin','BSCinfos — Administración','BSCinfos — Administration','BSCinfos — Administration','BSCinfos — 管理'],
    'BSCinfos — Builds Matcherino':['BSCinfos — Builds Matcherino','BSCinfos — Matcherino Builds','BSCinfos — Matcherino Builds','BSCinfos — Builds Matcherino','BSCinfos — Builds Matcherino','BSCinfos — Matcherino-Builds','BSCinfos — Matcherinoビルド'],
    'BSCinfos — Atualizações':['BSCinfos — Atualizações','BSCinfos — Updates','BSCinfos — Updates','BSCinfos — Actualizaciones','BSCinfos — Mises à jour','BSCinfos — Updates','BSCinfos — 更新'],
    'Atualizar histórico protegido | BSCinfos':['Atualizar histórico protegido | BSCinfos','Update protected history | BSCinfos','Update protected history | BSCinfos','Actualizar historial protegido | BSCinfos','Mettre à jour l’historique protégé | BSCinfos','Geschützten Verlauf aktualisieren | BSCinfos','保護された履歴を更新 | BSCinfos'],
    'MY ANALISYS | BSCinfos':['MY ANALYSIS | BSCinfos','MY ANALYSIS | BSCinfos','MY ANALYSIS | BSCinfos','MY ANALYSIS | BSCinfos','MY ANALYSIS | BSCinfos','MY ANALYSIS | BSCinfos','MY ANALYSIS | BSCinfos'],
    'Estatísticas - Players':['Estatísticas - Jogadores','Player statistics','Player statistics','Estadísticas de jugadores','Statistiques des joueurs','Spielerstatistiken','プレイヤー統計'],
    'Regiões - Planilha':['Regiões - Planilha','Regions - Sheet','Regions - Sheet','Regiones - Hoja','Régions - Feuille','Regionen - Tabelle','地域 - シート'],
    'Time — BSCInfos':['Time — BSCInfos','Team — BSCInfos','Team — BSCInfos','Equipo — BSCInfos','Équipe — BSCInfos','Team — BSCInfos','チーム — BSCInfos'],
    'AO VIVO — BCSInfos':['EM DIRETO — BSCinfos','LIVE — BSCinfos','LIVE — BSCinfos','EN VIVO — BSCinfos','EN DIRECT — BSCinfos','LIVE — BSCinfos','ライブ — BSCinfos'],
    'Draft Maker - Brawl Stars':['Criador de Draft - Brawl Stars','Draft Maker - Brawl Stars','Draft Maker - Brawl Stars','Creador de Draft - Brawl Stars','Créateur de Draft - Brawl Stars','Draft Maker - Brawl Stars','Brawl Stars ドラフトメーカー'],
    'BCSInfos — FOUND':['BSCInfos — FOUND','BSCInfos — FOUND','BSCInfos — FOUND','BSCInfos — FOUND','BSCInfos — FOUND','BSCInfos — FOUND','BSCInfos — FOUND'],
    'Não foi possível carregar os detalhes.':['Falha ao carregar detalhes.','Could not load details.','Could not load details.','No se pudieron cargar los detalles.','Impossible de charger les détails.','Details konnten nicht geladen werden.','詳細を読み込めませんでした。'],
    'Não foi possível carregar os times privados do cadastro central.':['Falha ao carregar times privados.','Could not load private teams.','Could not load private teams.','No se pudieron cargar los equipos privados.','Impossible de charger les équipes privées.','Private Teams konnten nicht geladen werden.','プライベートチームを読み込めませんでした。'],
    'Não foi possível carregar os bans Matcherino agora.':['Falha ao carregar bans Matcherino.','Could not load Matcherino bans.','Could not load Matcherino bans.','No se pudieron cargar los bans de Matcherino.','Impossible de charger les bans Matcherino.','Matcherino-Bans konnten nicht geladen werden.','MatcherinoのBANを読み込めませんでした。'],
    'Não foi possível carregar os dados das classes. Verifique sua conexão e tente novamente.':['Falha ao carregar classes.','Could not load class data. Check your connection.','Could not load class data. Check your connection.','No se pudieron cargar las clases.','Impossible de charger les classes.','Klassendaten konnten nicht geladen werden.','クラスデータを読み込めませんでした。'],
    'Não foi possível iniciar a análise de classes. Atualize a página e tente novamente.':['Falha ao iniciar a análise. Atualize a página.','Could not start class analysis. Refresh the page.','Could not start class analysis. Refresh the page.','No se pudo iniciar el análisis. Actualiza la página.','Impossible de lancer l’analyse. Actualisez la page.','Klassenanalyse fehlgeschlagen. Seite neu laden.','クラス分析を開始できません。ページを更新してください。'],
    'Não há dados para este Brawler.':['Sem dados deste Brawler.','No data for this Brawler.','No data for this Brawler.','No hay datos de este Brawler.','Aucune donnée pour ce Brawler.','Keine Daten für diesen Brawler.','このブロウラーのデータなし'],
    'Não há partidas suficientes para classificar o desempenho neste mapa.':['Partidas insuficientes neste mapa.','Not enough matches on this map.','Not enough matches on this map.','No hay partidas suficientes en este mapa.','Pas assez de matchs sur cette carte.','Zu wenig Matches auf dieser Karte.','このマップの試合数が不足'],
    'Não há rounds completos disponíveis para esta série.':['Sem rounds completos.','No complete rounds available.','No complete rounds available.','No hay rondas completas.','Aucun round complet disponible.','Keine vollständigen Runden verfügbar.','完全なラウンドがありません。'],
    'Nenhum favorito salvo nesta categoria.':['Sem favoritos.','No favourites saved.','No favourites saved.','Sin favoritos.','Aucun favori.','Keine Favoriten.','お気に入りなし'],
    'Nenhum jogador encontrado para essa pesquisa.':['Jogador não encontrado.','Player not found.','Player not found.','Jugador no encontrado.','Joueur introuvable.','Spieler nicht gefunden.','プレイヤーが見つかりません'],
    'Nenhum jogador encontrado para os filtros atuais.':['Nenhum jogador neste filtro.','No players in this filter.','No players in this filter.','No hay jugadores con estos filtros.','Aucun joueur avec ces filtres.','Keine Spieler in diesen Filtern.','このフィルターにプレイヤーなし'],
    'Nenhum time privado cadastrado neste navegador ou no registro central.':['Nenhum time privado.','No private teams.','No private teams.','No hay equipos privados.','Aucune équipe privée.','Keine privaten Teams.','プライベートチームなし'],
    'Nenhuma scrim encontrada no filtro atual.':['Sem scrims neste filtro.','No scrims in this filter.','No scrims in this filter.','Sin scrims en este filtro.','Aucune scrim avec ce filtre.','Keine Scrims in diesem Filter.','このフィルターにスクリムなし'],
    'Nenhuma scrim recente encontrada para este time.':['Sem scrims recentes.','No recent scrims for this team.','No recent scrims for this team.','Sin scrims recientes.','Aucune scrim récente pour cette équipe.','Keine aktuellen Scrims für dieses Team.','最近のスクリムなし'],
    'Nenhuma partida registrada ainda.':['Nenhuma partida.','No matches yet.','No matches yet.','Aún no hay partidas.','Aucun match pour le moment.','Noch keine Matches.','試合はまだありません。'],
    'Nenhuma partida encontrada para este Brawler com os filtros atuais.':['Sem partidas deste Brawler.','No matches for this Brawler.','No matches for this Brawler.','Sin partidas de este Brawler.','Aucun match pour ce Brawler.','Keine Matches für diesen Brawler.','このブロウラーの試合なし'],
    'Nenhum counter direto apareceu na amostra do mapa. Revise a execução, a ordem dos picks e a composição em conjunto.':['Sem counters neste mapa.','No direct counters in this map sample.','No direct counters in this map sample.','Sin counters directos en este mapa.','Aucun counter direct sur cette carte.','Keine direkten Counter auf dieser Karte.','このマップに直接カウンターなし'],
    'Nenhum preset salvo em MY ANALISYS para este mapa e modo.':['Sem presets neste mapa e modo.','No presets for this map and mode.','No presets for this map and mode.','Sin presets para este mapa y modo.','Aucun preset pour cette carte et ce mode.','Keine Presets für diese Karte und diesen Modus.','このマップとモードのプリセットなし'],
    'O ID do player deve começar com # (ex.: #ABC123).':['ID deve começar com #.','Player ID must start with #.','Player ID must start with #.','El ID debe empezar con #.','L’ID doit commencer par #.','Die ID muss mit # beginnen.','IDは#で始めてください。'],
    'Para usar o draft no dispositivo móvel vire seu aparelho na horizontal para uma melhor experiência da função.':['Use o celular na horizontal.','Turn your phone sideways to use Draft.','Turn your phone sideways to use Draft.','Gira el móvil para usar Draft.','Tournez le téléphone pour utiliser Draft.','Drehe das Handy für Draft.','ドラフトでは端末を横向きにしてください。'],
    'Preencha todos os campos, confirme a senha e escolha uma logo.':['Preencha os campos e escolha uma logo.','Fill in all fields and choose a logo.','Fill in all fields and choose a logo.','Completa los campos y elige un logo.','Remplissez les champs et choisissez un logo.','Fülle alle Felder aus und wähle ein Logo.','項目を入力してロゴを選択してください。'],
    'Registre vitória ou derrota para salvar o draft. Em caso de derrota, o sistema mostra pontos de melhoria com base nos dados do mapa e nos confrontos.':['Registre o resultado para salvar o draft.','Record the result to save the draft.','Record the result to save the draft.','Registra el resultado para guardar el draft.','Enregistrez le résultat pour sauvegarder le draft.','Ergebnis speichern, um den Draft zu sichern.','結果を記録してドラフトを保存'],
    'Resultado registrado como vitória. O draft será mantido no histórico para comparação de mapas, picks e bans.':['Vitória salva no histórico.','Win saved to history.','Win saved to history.','Victoria guardada.','Victoire enregistrée.','Sieg im Verlauf gespeichert.','勝利を履歴に保存'],
    'Selecione um arquivo de imagem válido para a logo.':['Selecione uma imagem válida.','Select a valid logo image.','Select a valid logo image.','Selecciona una imagen válida.','Sélectionnez une image valide.','Wähle ein gültiges Logo-Bild.','有効なロゴ画像を選択してください。'],
    'Este login já atingiu o limite de 3 times.':['Limite de 3 times atingido.','This login has reached the 3-team limit.','This login has reached the 3-team limit.','Este login alcanzó el límite de 3 equipos.','Limite de 3 équipes atteint.','3-Team-Limit erreicht.','チーム数の上限（3）に達しました。'],
    'Nenhum preset salvo em MY ANALISYS para este mapa e modo.':['Sem presets neste mapa e modo.','No presets for this map and mode.','No presets for this map and mode.','Sin presets para este mapa y modo.','Aucun preset pour cette carte et ce mode.','Keine Presets für diese Karte und diesen Modus.','このマップとモードのプリセットなし']
  });


  Object.assign(SHORT_PT, {
    'Histórico de páginas abertas e saídas de sessão, incluindo ADMIN, contas comuns e convidados. Exibe até os 500 eventos mais recentes.':'Histórico de acessos recentes.',
    'As builds ficam neste navegador até você publicar: clique em':'Builds salvas neste navegador.',
    'O CSV é processado somente na memória do navegador. O arquivo e a chave não são enviados por esta ferramenta.':'O CSV é processado localmente. Nada é enviado.',
    'Acesso restrito — faça login para continuar':'Acesso restrito. Entre para continuar.',
    'O login proprietário pode usar “Exportar cadastro para o administrador” na barra lateral. Importe o JSON aqui e depois publique o cadastro central.':'Importe o JSON do cadastro e publique.',
    'Abra esta ferramenta pela mesma origem do site:':'Abra esta ferramenta pelo site:',
    'As contas são mantidas em uma aba privada da planilha do Apps Script. O arquivo público':'Contas guardadas em planilha privada.',
    'O botão de conta não usa token GitHub. A autenticação administrativa é feita pela sessão ADMIN emitida pelo Apps Script.':'Acesso ADMIN via Apps Script.',
    'O token exibido na seção de times privados é independente e serve apenas para sincronizar esse registro com o GitHub.':'Token usado para sincronizar times privados.',
    'Qualquer tamanho e combinação (não deixe vazio)':'Digite uma senha.',
    'Dados comunitários: BrawlTools · Ícones: Brawlify · dados oficiais disponíveis por proxy seguro.':'Fontes: BrawlTools e Brawlify.',
    'Acesso restrito — faça login para continuar':'Acesso restrito. Entre para continuar.'
  });
  Object.assign(ROWS, {
    'BSCINFOS · FERRAMENTA LOCAL NO NAVEGADOR':['FERRAMENTA LOCAL BSCINFOS','BSCINFOS LOCAL TOOL','BSCINFOS LOCAL TOOL','HERRAMIENTA LOCAL BSCINFOS','OUTIL LOCAL BSCINFOS','BSCINFOS LOKALES TOOL','BSCinfos ローカルツール'],
    'BSCINFOS STRATEGY LAB':['ESTÚDIO DE DRAFT','DRAFT LAB','DRAFT LAB','LABORATORIO DE DRAFT','LABORATOIRE DE DRAFT','DRAFT-LABOR','ドラフトラボ'],
    'STATS SYSTEM':['SISTEMA DE ESTATÍSTICAS','STATS SYSTEM','STATS SYSTEM','SISTEMA DE ESTADÍSTICAS','SYSTÈME DE STATS','STATISTIKSYSTEM','統計システム'],
    'ANALYSIS':['ANÁLISE','ANALYSIS','ANALYSIS','ANÁLISIS','ANALYSE','ANALYSE','分析'],
    'ANALISYS':['ANÁLISE','ANALYSIS','ANALYSIS','ANÁLISIS','ANALYSE','ANALYSE','分析'],
    'PLAYER':['JOGADOR','PLAYER','PLAYER','JUGADOR','JOUEUR','SPIELER','プレイヤー'],
    'PLAYER PROFILE':['PERFIL DO JOGADOR','PLAYER PROFILE','PLAYER PROFILE','PERFIL DEL JUGADOR','PROFIL DU JOUEUR','SPIELERPROFIL','プレイヤープロフィール'],
    'TEAM':['TIME','TEAM','TEAM','EQUIPO','ÉQUIPE','TEAM','チーム'],
    'Teams':['Times','Teams','Teams','Equipos','Équipes','Teams','チーム'],
    'Maps':['Mapas','Maps','Maps','Mapas','Cartes','Karten','マップ'],
    'Meta':['Meta','Meta','Meta','Meta','Meta','Meta','メタ'],
    'Battlelog':['Histórico','Battle log','Battle log','Historial','Historique','Spielverlauf','対戦履歴'],
    'COACH':['TREINADOR','COACH','COACH','ENTRENADOR','COACH','COACH','コーチ'],
    'BUILDS':['BUILDS','BUILDS','BUILDS','BUILDS','BUILDS','BUILDS','ビルド'],
    'UPDATES':['ATUALIZAÇÕES','UPDATES','UPDATES','ACTUALIZACIONES','MISES À JOUR','UPDATES','更新'],
    'Coming Soon':['EM BREVE','COMING SOON','COMING SOON','PRÓXIMAMENTE','BIENTÔT','DEMNÄCHST','近日公開'],
    'Tournament':['Torneio','Tournament','Tournament','Torneo','Tournoi','Turnier','大会'],
    'Tournament (name or ID)':['Torneio (nome ou ID)','Tournament (name or ID)','Tournament (name or ID)','Torneo (nombre o ID)','Tournoi (nom ou ID)','Turnier (Name oder ID)','大会（名前またはID）'],
    'ALL MODES':['TODOS OS MODOS','ALL MODES','ALL MODES','TODOS LOS MODOS','TOUS LES MODES','ALLE MODI','全モード'],
    'ALL MAPS (GERAL)':['TODOS OS MAPAS','ALL MAPS','ALL MAPS','TODOS LOS MAPAS','TOUTES LES CARTES','ALLE KARTEN','全マップ'],
    'ALL':['TODOS','ALL','ALL','TODOS','TOUS','ALLE','すべて'],
    'ALL ▼ (META)':['TODOS · META','ALL · META','ALL · META','TODOS · META','TOUS · META','ALLE · META','すべて · META'],
    'CN ▼ (META)':['CN · META','CN · META','CN · META','CN · META','CN · META','CN · META','CN · META'],
    'EA ▼ (META)':['EA · META','EA · META','EA · META','EA · META','EA · META','EA · META','EA · META'],
    'EMEA ▼ (META)':['EMEA · META','EMEA · META','EMEA · META','EMEA · META','EMEA · META','EMEA · META','EMEA · META'],
    'NA ▼ (META)':['NA · META','NA · META','NA · META','NA · META','NA · META','NA · META','NA · META'],
    'SA ▼ (META)':['SA · META','SA · META','SA · META','SA · META','SA · META','SA · META','SA · META'],
    'Escolha um brawler':['Escolha um Brawler','Choose a Brawler','Choose a Brawler','Elige un Brawler','Choisissez un Brawler','Brawler wählen','ブロウラーを選択'],
    'Buscar Brawler...':['Pesquisar Brawler…','Search Brawler…','Search Brawler…','Buscar Brawler…','Rechercher un Brawler…','Brawler suchen…','ブロウラーを検索…'],
    'Buscar brawler...':['Pesquisar Brawler…','Search Brawler…','Search Brawler…','Buscar Brawler…','Rechercher un Brawler…','Brawler suchen…','ブロウラーを検索…'],
    'Carregando atualizações...':['A carregar atualizações…','Loading updates…','Loading updates…','Cargando actualizaciones…','Chargement des mises à jour…','Updates werden geladen…','更新を読み込み中…'],
    'Carregando mapas...':['A carregar mapas…','Loading maps…','Loading maps…','Cargando mapas…','Chargement des cartes…','Karten werden geladen…','マップを読み込み中…'],
    'Carregando dados do time…':['A carregar time…','Loading team data…','Loading team data…','Cargando datos del equipo…','Chargement des données de l’équipe…','Teamdaten werden geladen…','チームデータを読み込み中…'],
    'Carregando times privados e histórico reservado…':['A carregar times privados…','Loading private teams…','Loading private teams…','Cargando equipos privados…','Chargement des équipes privées…','Private Teams werden geladen…','プライベートチームを読み込み中…'],
    'Carregando fluxo de acesso…':['A carregar acessos…','Loading access log…','Loading access log…','Cargando accesos…','Chargement des accès…','Zugriffsprotokoll wird geladen…','アクセス履歴を読み込み中…'],
    'Carregando…':['A carregar…','Loading…','Loading…','Cargando…','Chargement…','Lädt…','読み込み中…'],
    'A CARREGAR DADOS DOS JOGADORES...':['A CARREGAR JOGADORES…','LOADING PLAYERS…','LOADING PLAYERS…','CARGANDO JUGADORES…','CHARGEMENT DES JOUEURS…','SPIELER WERDEN GELADEN…','プレイヤーを読み込み中…'],
    '— Escolha o MAPA —':['— Escolha o mapa —','— Select map —','— Select map —','— Elige el mapa —','— Choisir la carte —','— Karte wählen —','— マップを選択 —'],
    '— Escolha o MODO —':['— Escolha o modo —','— Select mode —','— Select mode —','— Elige el modo —','— Choisir le mode —','— Modus wählen —','— モードを選択 —'],
    '← Voltar ao menu':['← Voltar ao menu','← Back to menu','← Back to menu','← Volver al menú','← Retour au menu','← Zurück zum Menü','← メニューに戻る'],
    '← Voltar':['← Voltar','← Back','← Back','← Volver','← Retour','← Zurück','← 戻る'],
    '＋ Nova nota':['＋ Nova nota','＋ New note','＋ New note','＋ Nueva nota','＋ Nouvelle note','＋ Neue Notiz','＋ 新しいメモ'],
    '＋ Adicionar tópico':['＋ Adicionar tópico','＋ Add topic','＋ Add topic','＋ Añadir tema','＋ Ajouter un sujet','＋ Thema hinzufügen','＋ トピックを追加'],
    '➕ Nova partida':['＋ Nova partida','＋ New match','＋ New match','＋ Nueva partida','＋ Nouveau match','＋ Neues Match','＋ 新しい試合'],
    '📁 Histórico de Partidas':['Histórico de partidas','Match history','Match history','Historial de partidas','Historique des matchs','Matchverlauf','試合履歴'],
    '📁 Histórico':['Histórico','History','History','Historial','Historique','Verlauf','履歴'],
    '📁 Ver histórico':['Ver histórico','View history','View history','Ver historial','Voir l’historique','Verlauf ansehen','履歴を見る'],
    '🔍 Testar conexão com a API':['Testar conexão com a API','Test API connection','Test API connection','Probar conexión con la API','Tester la connexion API','API-Verbindung testen','API接続をテスト'],
    '🔑 API Key do Brawl Stars (opcional — leitura de perfil/battlelog)':['API Key Brawl Stars (opcional)','Brawl Stars API key (optional)','Brawl Stars API key (optional)','API Key de Brawl Stars (opcional)','Clé API Brawl Stars (facultatif)','Brawl-Stars-API-Key (optional)','Brawl Stars APIキー（任意）'],
    '🖥️ Abrir Janela de Transmissão (para o OBS)':['Abrir janela de transmissão','Open broadcast window','Open broadcast window','Abrir ventana de transmisión','Ouvrir la fenêtre de diffusion','Übertragungsfenster öffnen','配信ウィンドウを開く'],
    '🖼️ Draft — placar estilo escore (mapa no centro, logo nos bans)':['Draft — mapa no centro','Draft — map in centre','Draft — map in centre','Draft — mapa al centro','Draft — carte au centre','Draft — Karte in der Mitte','ドラフト — マップ中央'],
    '▶️ COMEÇAR AO VIVO':['COMEÇAR AO VIVO','START LIVE','START LIVE','INICIAR EN VIVO','DÉMARRER EN DIRECT','LIVE STARTEN','ライブ開始'],
    '🏆 Azul vence a partida':['Azul vence','Blue wins','Blue wins','Gana Azul','Bleu gagne','Blau gewinnt','青の勝ち'],
    '🏆 Vermelho vence a partida':['Vermelho vence','Red wins','Red wins','Gana Rojo','Rouge gagne','Rot gewinnt','赤の勝ち'],
    '↺ Limpar picks desta partida':['Limpar picks','Clear picks','Clear picks','Limpiar picks','Effacer les picks','Picks löschen','ピックをクリア'],
    'Azul começa':['Azul começa','Blue starts','Blue starts','Empieza Azul','Bleu commence','Blau startet','青が先攻'],
    'Vermelho começa':['Vermelho começa','Red starts','Red starts','Empieza Rojo','Rouge commence','Rot startet','赤が先攻'],
    'FIRST PICK':['FIRST PICK','FIRST PICK','FIRST PICK','FIRST PICK','FIRST PICK','FIRST PICK','ファーストピック'],
    'LAST PICK':['LAST PICK','LAST PICK','LAST PICK','LAST PICK','LAST PICK','LAST PICK','ラストピック'],
    'BANS - AZUL':['BANS - AZUL','BLUE BANS','BLUE BANS','BANS AZULES','BANS BLEUS','BLAUE BANS','青のBAN'],
    'BANS':['BANS','BANS','BANS','BANS','BANS','BANS','BAN'],
    'Brawler':['Brawler','Brawler','Brawler','Brawler','Brawler','Brawler','ブロウラー'],
    'Gadget':['Gadget','Gadget','Gadget','Gadget','Gadget','Gadget','ガジェット'],
    'Gear 1':['Gear 1','Gear 1','Gear 1','Gear 1','Équipement 1','Gear 1','ギア1'],
    'Gear 2':['Gear 2','Gear 2','Gear 2','Gear 2','Équipement 2','Gear 2','ギア2'],
    'Star Power':['Star Power','Star Power','Star Power','Star Power','Pouvoir Star','Star Power','スターパワー'],
    'Hipercarga':['Hypercharge','Hypercharge','Hypercharge','Hipercarga','Hypercharge','Hyperladung','ハイパーチャージ'],
    'BSC1':['BSC1','BSC1','BSC1','BSC1','BSC1','BSC1','BSC1'],
    'Data / hora':['Data / hora','Date / time','Date / time','Fecha / hora','Date / heure','Datum / Uhrzeit','日時'],
    'Ex.: 123456 · Copa Ouro':['Ex.: 123456 · Copa Ouro','E.g. 123456 · Gold Cup','E.g. 123456 · Gold Cup','Ej.: 123456 · Copa Oro','Ex. : 123456 · Coupe Or','Z. B. 123456 · Gold Cup','例: 123456 · ゴールドカップ'],
    'Ex.: Melhorias no sistema':['Ex.: Melhorias no sistema','E.g. system updates','E.g. system updates','Ej.: mejoras del sistema','Ex. : améliorations','Z. B. Systemverbesserungen','例: システム改善'],
    'Ex: Bounty Hunters':['Ex.: Bounty Hunters','E.g. Bounty Hunters','E.g. Bounty Hunters','Ej.: Bounty Hunters','Ex. : Bounty Hunters','Z. B. Bounty Hunters','例: Bounty Hunters'],
    'Ex: RED CANIDS':['Ex.: RED CANIDS','E.g. RED CANIDS','E.g. RED CANIDS','Ej.: RED CANIDS','Ex. : RED CANIDS','Z. B. RED CANIDS','例: RED CANIDS'],
    'URL da logo (ou deixa em branco)':['URL da logo (opcional)','Logo URL (optional)','Logo URL (optional)','URL del logo (opcional)','URL du logo (facultatif)','Logo-URL (optional)','ロゴURL（任意）']
  });


  Object.assign(SHORT_PT, {
    'Entre no BSCinfos com sua conta normal, nesta mesma aba. Não use o teste grátis.':'Entre com sua conta normal nesta aba.',
    'Abra esta ferramenta pela mesma origem do site:':'Abra a ferramenta pelo site:',
    'O CSV é processado somente na memória do navegador. O arquivo e a chave não são enviados por esta ferramenta.':'O CSV é processado localmente. Nada é enviado.',
    'As contas são mantidas em uma aba privada da planilha do Apps Script. O arquivo público':'Contas guardadas em planilha privada.',
    'O botão de conta não usa token GitHub. A autenticação administrativa é feita pela sessão ADMIN emitida pelo Apps Script.':'Acesso ADMIN via Apps Script.',
    'O token exibido na seção de times privados é independente e serve apenas para sincronizar esse registro com o GitHub.':'Token usado para sincronizar times privados.',
    'Token GitHub — somente para a integração de times privados e bot (não usado em contas)':'Token GitHub para integração.',
    'Qualquer tamanho e combinação (não deixe vazio)':'Digite qualquer senha.',
    'Dados comunitários: BrawlTools · Ícones: Brawlify · dados oficiais disponíveis por proxy seguro.':'Fontes: BrawlTools e Brawlify.',
    'As builds ficam neste navegador até você publicar: clique em':'Builds salvas neste navegador.',
    'no GitHub e faça o commit. Todos passam a ver as builds depois que o GitHub Pages atualizar.':'Publique no GitHub para compartilhar.',
    'Digite a tag para consultar o perfil atual, o Rank, as vitórias 3x3 e o ícone de perfil.':'Digite a tag para ver o perfil.',
    'Histórico de páginas abertas e saídas de sessão, incluindo ADMIN, contas comuns e convidados. Exibe até os 500 eventos mais recentes.':'Histórico de acessos recentes.'
  });
  Object.assign(ROWS, {
    'Acesso restrito — faça login para continuar':['Acesso restrito. Entre para continuar.','Access restricted. Log in to continue.','Access restricted. Log in to continue.','Acceso restringido. Inicia sesión.','Accès restreint. Connectez-vous.','Zugriff gesperrt. Bitte anmelden.','アクセス制限中です。ログインしてください。'],
    'Usuário ou senha incorretos.':['Utilizador ou palavra-passe incorretos.','Incorrect username or password.','Incorrect username or password.','Usuario o contraseña incorrectos.','Nom d’utilisateur ou mot de passe incorrect.','Benutzername oder Passwort falsch.','ユーザー名またはパスワードが違います。'],
    'ENTRAR':['ENTRAR','SIGN IN','SIGN IN','ENTRAR','SE CONNECTER','ANMELDEN','ログイン'],
    'TESTE GRÁTIS — 30 MINUTOS':['TESTE GRÁTIS — 30 MIN','30-MINUTE FREE TRIAL','30-MINUTE FREE TRIAL','PRUEBA GRATIS — 30 MIN','ESSAI GRATUIT — 30 MIN','30 MIN GRATIS-TEST','無料体験 — 30分'],
    'Seu usuário':['Seu utilizador','Your username','Your username','Tu usuario','Votre nom d’utilisateur','Dein Benutzername','ユーザー名'],
    'Sua senha':['Sua palavra-passe','Your password','Your password','Tu contraseña','Votre mot de passe','Dein Passwort','パスワード'],
    'Confirme a senha do login':['Confirme a senha','Confirm password','Confirm password','Confirma la contraseña','Confirmez le mot de passe','Passwort bestätigen','パスワードを確認'],
    'Ações':['Ações','Actions','Actions','Acciones','Actions','Aktionen','操作'],
    'Atualizar lista e leitura':['Atualizar lista','Refresh list','Refresh list','Actualizar lista','Actualiser la liste','Liste aktualisieren','リストを更新'],
    'Criar nota de atualização':['Criar nota','Create update note','Create update note','Crear nota','Créer une note','Update-Notiz erstellen','更新メモを作成'],
    'Confirmar e preparar publicação':['Confirmar publicação','Confirm and publish','Confirm and publish','Confirmar publicación','Confirmer et publier','Bestätigen und veröffentlichen','確認して公開'],
    'Dados comunitários: BrawlTools · Ícones: Brawlify · dados oficiais disponíveis por proxy seguro.':['Fontes: BrawlTools e Brawlify.','Sources: BrawlTools and Brawlify.','Sources: BrawlTools and Brawlify.','Fuentes: BrawlTools y Brawlify.','Sources : BrawlTools et Brawlify.','Quellen: BrawlTools und Brawlify.','情報源: BrawlTools / Brawlify'],
    'Entre no BSCinfos com sua conta normal, nesta mesma aba. Não use o teste grátis.':['Entre com a sua conta normal nesta aba.','Log in with your account in this tab. Do not use the free trial.','Log in with your account in this tab. Do not use the free trial.','Inicia sesión con tu cuenta en esta pestaña. No uses la prueba gratis.','Connectez-vous avec votre compte dans cet onglet.','Melde dich in diesem Tab mit deinem Konto an.','このタブで通常アカウントにログインしてください。'],
    'Abra esta ferramenta pela mesma origem do site:':['Abra a ferramenta pelo site:','Open this tool from the site:','Open this tool from the site:','Abre esta herramienta desde el sitio:','Ouvrez cet outil depuis le site :','Öffne das Tool über die Website:','サイトからこのツールを開いてください:'],
    'O CSV é processado somente na memória do navegador. O arquivo e a chave não são enviados por esta ferramenta.':['O CSV é processado localmente. Nada é enviado.','The CSV stays in your browser. Nothing is uploaded.','The CSV stays in your browser. Nothing is uploaded.','El CSV se procesa en el navegador. No se envía nada.','Le CSV reste dans le navigateur. Rien n’est envoyé.','Die CSV bleibt im Browser. Es wird nichts hochgeladen.','CSVはブラウザー内で処理されます。送信されません。'],
    'As contas são mantidas em uma aba privada da planilha do Apps Script. O arquivo público':['Contas guardadas em planilha privada.','Accounts are stored in a private Apps Script sheet.','Accounts are stored in a private Apps Script sheet.','Cuentas guardadas en una hoja privada.','Comptes stockés dans une feuille privée.','Konten liegen in einem privaten Tabellenblatt.','アカウントは非公開シートに保存されます。'],
    'O botão de conta não usa token GitHub. A autenticação administrativa é feita pela sessão ADMIN emitida pelo Apps Script.':['Acesso ADMIN via Apps Script.','Admin access uses an Apps Script session.','Admin access uses an Apps Script session.','El acceso admin usa una sesión de Apps Script.','L’accès admin utilise une session Apps Script.','Adminzugriff nutzt eine Apps-Script-Sitzung.','管理者アクセスはApps Scriptのセッションを使用します。'],
    'O token exibido na seção de times privados é independente e serve apenas para sincronizar esse registro com o GitHub.':['Token para sincronizar times privados.','Token used to sync private teams with GitHub.','Token used to sync private teams with GitHub.','Token para sincronizar equipos privados.','Jeton de synchronisation des équipes privées.','Token zum Synchronisieren privater Teams.','プライベートチーム同期用トークン'],
    'Token GitHub — somente para a integração de times privados e bot (não usado em contas)':['Token GitHub para integração','GitHub token for integrations','GitHub token for integrations','Token de GitHub para integración','Jeton GitHub pour intégration','GitHub-Token für Integrationen','連携用GitHubトークン'],
    'Qualquer tamanho e combinação (não deixe vazio)':['Qualquer senha','Any password','Any password','Cualquier contraseña','Tout mot de passe','Beliebiges Passwort','任意のパスワード'],
    'As builds ficam neste navegador até você publicar: clique em':['Builds salvas neste navegador.','Builds stay in this browser until published.','Builds stay in this browser until published.','Las builds quedan en este navegador hasta publicarlas.','Les builds restent dans ce navigateur jusqu’à publication.','Builds bleiben bis zur Veröffentlichung im Browser.','ビルドは公開までこのブラウザーに保存されます。'],
    'no GitHub e faça o commit. Todos passam a ver as builds depois que o GitHub Pages atualizar.':['Publique no GitHub para compartilhar.','Commit the file on GitHub to share builds.','Commit the file on GitHub to share builds.','Publica el archivo en GitHub para compartir.','Publiez le fichier sur GitHub pour partager les builds.','Veröffentliche die Datei auf GitHub, um Builds zu teilen.','GitHubで公開するとビルドを共有できます。'],
    'Digite a tag para consultar o perfil atual, o Rank, as vitórias 3x3 e o ícone de perfil.':['Digite a tag para ver o perfil.','Enter a tag to view the profile.','Enter a tag to view the profile.','Introduce la tag para ver el perfil.','Saisissez un tag pour voir le profil.','Tag eingeben, um das Profil zu sehen.','タグを入力してプロフィールを表示'],
    'EQUIPES DA REGIÃO CN':['TIMES DA REGIÃO CN','CN TEAMS','CN TEAMS','EQUIPOS DE CN','ÉQUIPES CN','CN-TEAMS','CNチーム'],
    'EQUIPES DA REGIÃO EA':['TIMES DA REGIÃO EA','EA TEAMS','EA TEAMS','EQUIPOS DE EA','ÉQUIPES EA','EA-TEAMS','EAチーム'],
    'EQUIPES DA REGIÃO EMEA':['TIMES DA REGIÃO EMEA','EMEA TEAMS','EMEA TEAMS','EQUIPOS DE EMEA','ÉQUIPES EMEA','EMEA-TEAMS','EMEAチーム'],
    'EQUIPES DA REGIÃO SA':['TIMES DA REGIÃO SA','SA TEAMS','SA TEAMS','EQUIPOS DE SA','ÉQUIPES SA','SA-TEAMS','SAチーム'],
    'ESTATÍSTICAS - PLAYERS':['ESTATÍSTICAS - JOGADORES','PLAYER STATS','PLAYER STATS','ESTADÍSTICAS DE JUGADORES','STATS JOUEURS','SPIELERSTATISTIKEN','プレイヤー統計'],
    'MAIN PICK':['PICK PRINCIPAL','MAIN PICK','MAIN PICK','PICK PRINCIPAL','PICK PRINCIPAL','HAUPT-PICK','メインピック'],
    'MAPA SELECIONADO':['MAPA SELECIONADO','SELECTED MAP','SELECTED MAP','MAPA SELECCIONADO','CARTE SÉLECTIONNÉE','AUSGEWÄHLTE KARTE','選択中のマップ'],
    'MY ANALISYS':['MY ANALYSIS','MY ANALYSIS','MY ANALYSIS','MY ANALYSIS','MY ANALYSIS','MY ANALYSIS','MY ANALYSIS'],
    'BSCINFOS':['BSCINFOS','BSCINFOS','BSCINFOS','BSCINFOS','BSCINFOS','BSCINFOS','BSCINFOS'],
    'BSCinfos':['BSCinfos','BSCinfos','BSCinfos','BSCinfos','BSCinfos','BSCinfos','BSCinfos'],
    'Arquivo':['Ficheiro','File','File','Archivo','Fichier','Datei','ファイル'],
    'Conta':['Conta','Account','Account','Cuenta','Compte','Konto','アカウント'],
    'Contas':['Contas','Accounts','Accounts','Cuentas','Comptes','Konten','アカウント'],
    'Evento':['Evento','Event','Event','Evento','Événement','Ereignis','イベント'],
    'Branch':['Branch','Branch','Branch','Rama','Branche','Branch','ブランチ'],
    'Repositório':['Repositório','Repository','Repository','Repositorio','Dépôt','Repository','リポジトリ'],
    'Dono do repositório':['Dono do repositório','Repository owner','Repository owner','Propietario del repositorio','Propriétaire du dépôt','Repository-Eigentümer','リポジトリ所有者'],
    'Importar arquivo selecionado':['Importar ficheiro','Import selected file','Import selected file','Importar archivo','Importer le fichier','Ausgewählte Datei importieren','選択ファイルを読み込む'],
    'Importar cadastro exportado por outro login':['Importar cadastro','Import data from another login','Import data from another login','Importar registro','Importer un registre','Daten eines anderen Logins importieren','別ログインのデータを読み込む'],
    'Publicar cadastro de times privados':['Publicar times privados','Publish private teams','Publish private teams','Publicar equipos privados','Publier les équipes privées','Private Teams veröffentlichen','プライベートチームを公開'],
    'Atualizar lista e leitura':['Atualizar lista','Refresh list','Refresh list','Actualizar lista','Actualiser la liste','Liste aktualisieren','リストを更新'],
    'Confirmar e preparar publicação':['Confirmar publicação','Confirm and publish','Confirm and publish','Confirmar publicación','Confirmer et publier','Bestätigen und veröffentlichen','確認して公開'],
    'Criar nota de atualização':['Criar nota','Create update note','Create update note','Crear nota','Créer une note','Update-Notiz erstellen','更新メモを作成'],
    'Limpar':['Limpar','Clear','Clear','Limpiar','Effacer','Leeren','クリア'],
    'LIMPAR TODOS':['LIMPAR TODOS','CLEAR ALL','CLEAR ALL','BORRAR TODO','TOUT EFFACER','ALLES LÖSCHEN','すべてクリア'],
    'Atualizar':['Atualizar','Refresh','Refresh','Actualizar','Actualiser','Aktualisieren','更新'],
    'Gerar':['Gerar','Generate','Generate','Generar','Générer','Erstellen','生成'],
    'Importante':['Importante','Important','Important','Importante','Important','Wichtig','重要'],
    'Página':['Página','Page','Page','Página','Page','Seite','ページ'],
    'Partida':['Partida','Match','Match','Partida','Match','Spiel','試合'],
    'Sessão':['Sessão','Session','Session','Sesión','Session','Sitzung','セッション'],
    'Situação':['Estado','Status','Status','Estado','Statut','Status','状態'],
    'Usuário':['Utilizador','User','User','Usuario','Utilisateur','Benutzer','ユーザー'],
    'Azul':['Azul','Blue','Blue','Azul','Bleu','Blau','青'],
    'Vermelho':['Vermelho','Red','Red','Rojo','Rouge','Rot','赤'],
    'Ouro':['Ouro','Gold','Gold','Oro','Or','Gold','ゴールド'],
    'Prata':['Prata','Silver','Silver','Plata','Argent','Silber','シルバー'],
    'Região':['Região','Region','Region','Región','Région','Region','地域'],
    'MAPA':['MAPA','MAP','MAP','MAPA','CARTE','KARTE','マップ'],
    'Meta':['Meta','Meta','Meta','Meta','Meta','Meta','メタ']
  });


  Object.assign(SHORT_PT, {
    'Transmissão OBS — slots com "?" e cronômetro (print 2)':'Transmissão OBS com slots e cronômetro.',
    '+ IV de 12 bytes + AES-256-GCM, igual ao formato esperado pelo':'IV de 12 bytes + AES-256-GCM.',
    'Abra esta ferramenta pela mesma origem do site:':'Abra pelo site.',
    'que cria uma aba separada sincronizada, pronta para capturar no OBS.':'Abre uma aba sincronizada para o OBS.',
    'atualizado para gerar um':'atualizado para gerar o arquivo protegido.',
    'Digite a tag para consultar o perfil atual, o Rank, as vitórias 3x3 e o ícone de perfil.':'Digite a tag para ver o perfil.',
    'Dados comunitários: BrawlTools · Ícones: Brawlify · dados oficiais disponíveis por proxy seguro.':'Fontes: BrawlTools e Brawlify.'
  });
  Object.assign(ROWS, {
    '— partidas registradas':['— partidas registadas','— matches recorded','— matches recorded','— partidas registradas','— matchs enregistrés','— Matches gespeichert','— 試合記録'],
    'BUSCAR...':['PESQUISAR…','SEARCH…','SEARCH…','BUSCAR…','RECHERCHER…','SUCHEN…','検索…'],
    'Mapa selecionado':['Mapa selecionado','Selected map','Selected map','Mapa seleccionado','Carte sélectionnée','Ausgewählte Karte','選択中のマップ'],
    'MÊS':['MÊS','MONTH','MONTH','MES','MOIS','MONAT','月'],
    'MY':['MEU','MY','MY','MI','MON','MEIN','マイ'],
    'OUTROS ▼':['OUTROS','OTHER','OTHER','OTROS','AUTRES','WEITERE','その他'],
    'Ordem de pick':['Ordem de pick','Pick order','Pick order','Orden de pick','Ordre de pick','Pick-Reihenfolge','ピック順'],
    'REGIÃO':['REGIÃO','REGION','REGION','REGIÓN','RÉGION','REGION','地域'],
    'Tipo de estratégia':['Tipo de estratégia','Strategy type','Strategy type','Tipo de estrategia','Type de stratégie','Strategietyp','戦略タイプ'],
    'TÍTULO DA ATUALIZAÇÃO':['TÍTULO DA NOTA','UPDATE TITLE','UPDATE TITLE','TÍTULO DE LA NOTA','TITRE DE LA NOTE','UPDATE-TITEL','更新タイトル'],
    'Login — BSCinfos':['Login — BSCinfos','BSCinfos Login','BSCinfos Login','Login — BSCinfos','Connexion — BSCinfos','BSCinfos Login','BSCinfos ログイン'],
    'Transmissão OBS — slots com "?" e cronômetro (print 2)':['Transmissão OBS com slots e cronômetro','OBS broadcast with slots and timer','OBS broadcast with slots and timer','Transmisión OBS con espacios y cronómetro','Diffusion OBS avec slots et chronomètre','OBS-Übertragung mit Slots und Timer','OBS配信（枠とタイマー）'],
    '+ IV de 12 bytes + AES-256-GCM, igual ao formato esperado pelo':['IV de 12 bytes + AES-256-GCM.','12-byte IV + AES-256-GCM, as required by','12-byte IV + AES-256-GCM, as required by','IV de 12 bytes + AES-256-GCM, como requiere','IV de 12 octets + AES-256-GCM, conforme à','12-Byte-IV + AES-256-GCM, wie benötigt von','12バイトIV + AES-256-GCM。'],
    'que cria uma aba separada sincronizada, pronta para capturar no OBS.':['Abre uma aba sincronizada para o OBS.','Opens a synced tab for OBS capture.','Opens a synced tab for OBS capture.','Abre una pestaña sincronizada para OBS.','Ouvre un onglet synchronisé pour OBS.','Öffnet einen synchronisierten OBS-Tab.','OBS用の同期タブを開きます。'],
    'atualizado para gerar um':['atualizado para gerar o ficheiro','updated to create the file','updated to create the file','actualizado para generar el archivo','mis à jour pour créer le fichier','aktualisiert, um die Datei zu erstellen','更新してファイルを作成'],
    'Vídeo de apresentação BSCinfos':['Vídeo de apresentação BSCinfos','BSCinfos intro video','BSCinfos intro video','Vídeo de presentación BSCinfos','Vidéo de présentation BSCinfos','BSCinfos-Präsentationsvideo','BSCinfos紹介動画'],
    'CHINA Infos':['China Infos','China Infos','China Infos','China Infos','China Infos','China Infos','中国 Infos'],
    'CHINA INFOS':['CHINA INFOS','CHINA INFO','CHINA INFO','CHINA INFOS','CHINA INFOS','CHINA INFOS','CHINA INFOS'],
    'EAST ASIA Infos':['Ásia Oriental Infos','East Asia Infos','East Asia Infos','Asia Oriental Infos','Asie de l’Est Infos','Ostasien Infos','東アジア Infos'],
    'EAST ASIA INFOS':['ÁSIA ORIENTAL INFOS','EAST ASIA INFOS','EAST ASIA INFOS','ASIA ORIENTAL INFOS','ASIE DE L’EST INFOS','OSTASIEN INFOS','東アジア INFOS'],
    'EUROPE, MIDDLE EAST AND AFRICA Infos':['Europa, Médio Oriente e África Infos','Europe, Middle East and Africa Infos','Europe, Middle East and Africa Infos','Europa, Oriente Medio y África Infos','Europe, Moyen-Orient et Afrique Infos','Europa, Naher Osten und Afrika Infos','ヨーロッパ・中東・アフリカ Infos'],
    'EUROPE, MIDDLE EAST AND AFRICA INFOS':['EUROPA, MÉDIO ORIENTE E ÁFRICA INFOS','EUROPE, MIDDLE EAST AND AFRICA INFOS','EUROPE, MIDDLE EAST AND AFRICA INFOS','EUROPA, ORIENTE MEDIO Y ÁFRICA INFOS','EUROPE, MOYEN-ORIENT ET AFRIQUE INFOS','EUROPA, NAHOST UND AFRIKA INFOS','ヨーロッパ・中東・アフリカ INFOS'],
    'GERAL Infos':['Geral Infos','General Infos','General Infos','General Infos','Infos générales','Allgemeine Infos','全体 Infos'],
    'GERAL INFOS':['GERAL INFOS','GENERAL INFOS','GENERAL INFOS','GENERAL INFOS','INFOS GÉNÉRALES','ALLGEMEINE INFOS','全体 INFOS'],
    'NORTH AMERICA Infos':['América do Norte Infos','North America Infos','North America Infos','Norteamérica Infos','Amérique du Nord Infos','Nordamerika Infos','北米 Infos'],
    'NORTH AMERICA INFOS':['AMÉRICA DO NORTE INFOS','NORTH AMERICA INFOS','NORTH AMERICA INFOS','NORTEAMÉRICA INFOS','AMÉRIQUE DU NORD INFOS','NORDAMERIKA INFOS','北米 INFOS'],
    'SOUTH AMERICA Infos':['América do Sul Infos','South America Infos','South America Infos','Sudamérica Infos','Amérique du Sud Infos','Südamerika Infos','南米 Infos'],
    'SOUTH AMERICA INFOS':['AMÉRICA DO SUL INFOS','SOUTH AMERICA INFOS','SOUTH AMERICA INFOS','SUDAMÉRICA INFOS','AMÉRIQUE DU SUD INFOS','SÜDAMERIKA INFOS','南米 INFOS'],
    'COACH':['TREINADOR','COACH','COACH','ENTRENADOR','COACH','COACH','コーチ'],
    'META':['META','META','META','META','META','META','メタ'],
    'BSC':['BSC','BSC','BSC','BSC','BSC','BSC','BSC'],
    'Lib':['Lib','Lib','Lib','Lib','Lib','Lib','Lib'],
    'infos':['infos','infos','infos','infos','infos','Infos','情報'],
    'Mapa selecionado':['Mapa selecionado','Selected map','Selected map','Mapa seleccionado','Carte sélectionnée','Ausgewählte Karte','選択中のマップ']
  });


  Object.assign(ROWS, {
    '← VOLTAR':['← VOLTAR','← BACK','← BACK','← VOLVER','← RETOUR','← ZURÜCK','← 戻る'],
    '1º a 2 vitórias':['1.º a 2 vitórias','First to 2 wins','First to 2 wins','Primero a 2 victorias','Premier à 2 victoires','Zuerst 2 Siege','2勝先取'],
    '3 a 40 caracteres':['3 a 40 caracteres','3 to 40 characters','3 to 40 characters','3 a 40 caracteres','3 à 40 caractères','3 bis 40 Zeichen','3〜40文字'],
    'BUSCAR...':['PESQUISAR…','SEARCH…','SEARCH…','BUSCAR…','RECHERCHER…','SUCHEN…','検索…'],
    'Cole aqui sua API key (ex: eyJhbGci...)':['Cole sua API key (opcional)','Paste your API key (optional)','Paste your API key (optional)','Pega tu API key (opcional)','Collez votre API key (facultatif)','API-Key einfügen (optional)','APIキーを貼り付け（任意）'],
    'MD10 — melhor de 10 (1º a 6 vitórias)':['MD10 — melhor de 10 (6 vitórias)','MD10 — first to 6 wins','MD10 — first to 6 wins','MD10 — primero a 6 victorias','MD10 — premier à 6 victoires','MD10 — zuerst 6 Siege','MD10 — 6勝先取'],
    'MD3 — melhor de 3 (1º a 2 vitórias)':['MD3 — melhor de 3 (2 vitórias)','BO3 — first to 2 wins','BO3 — first to 2 wins','MD3 — primero a 2 victorias','BO3 — premier à 2 victoires','BO3 — zuerst 2 Siege','BO3 — 2勝先取'],
    'MD5 — melhor de 5 (1º a 3 vitórias)':['MD5 — melhor de 5 (3 vitórias)','BO5 — first to 3 wins','BO5 — first to 3 wins','MD5 — primero a 3 victorias','BO5 — premier à 3 victoires','BO5 — zuerst 3 Siege','BO5 — 3勝先取'],
    'MD7 — melhor de 7 (1º a 4 vitórias)':['MD7 — melhor de 7 (4 vitórias)','BO7 — first to 4 wins','BO7 — first to 4 wins','MD7 — primero a 4 victorias','BO7 — premier à 4 victoires','BO7 — zuerst 4 Siege','BO7 — 4勝先取'],
    'OUTROS ▼':['OUTROS','OTHER','OTHER','OTROS','AUTRES','WEITERE','その他'],
    'Overhaul (Todos)':['Overhaul (Todos)','Overhaul (All)','Overhaul (All)','Overhaul (Todos)','Overhaul (Tous)','Overhaul (Alle)','Overhaul（すべて）'],
    'MATCHERINO':['MATCHERINO','MATCHERINO','MATCHERINO','MATCHERINO','MATCHERINO','MATCHERINO','MATCHERINO'],
    'Mapa selecionado':['Mapa selecionado','Selected map','Selected map','Mapa seleccionado','Carte sélectionnée','Ausgewählte Karte','選択中のマップ'],
    'Tipo de estratégia':['Tipo de estratégia','Strategy type','Strategy type','Tipo de estrategia','Type de stratégie','Strategietyp','戦略タイプ'],
    'TÍTULO DA ATUALIZAÇÃO':['TÍTULO DA NOTA','UPDATE TITLE','UPDATE TITLE','TÍTULO DE LA NOTA','TITRE DE LA NOTE','UPDATE-TITEL','更新タイトル'],
    'TEAM ▾':['TIME','TEAM','TEAM','EQUIPO','ÉQUIPE','TEAM','チーム'],
    'TIME X':['TIME X','TEAM X','TEAM X','EQUIPO X','ÉQUIPE X','TEAM X','チームX'],
    'Selecione o':['Selecione o','Select the','Select the','Selecciona el','Sélectionnez le','Wähle','選択'],
    'Logo do Time':['Logo do time','Team logo','Team logo','Logo del equipo','Logo de l’équipe','Teamlogo','チームロゴ'],
    'BSCinfos':['BSCinfos','BSCinfos','BSCinfos','BSCinfos','BSCinfos','BSCinfos','BSCinfos'],
    'Lib':['Lib','Lib','Lib','Lib','Lib','Lib','Lib'],
    'BSC':['BSC','BSC','BSC','BSC','BSC','BSC','BSC'],
    'BSC1':['BSC1','BSC1','BSC1','BSC1','BSC1','BSC1','BSC1'],
    'bsc-dados.js':['bsc-dados.js','bsc-dados.js','bsc-dados.js','bsc-dados.js','bsc-dados.js','bsc-dados.js','bsc-dados.js'],
    'users.js':['users.js','users.js','users.js','users.js','users.js','users.js','users.js'],
    'github_pat_...':['github_pat_...','github_pat_...','github_pat_...','github_pat_...','github_pat_...','github_pat_...','github_pat_...'],
    'mtcr_...':['mtcr_...','mtcr_...','mtcr_...','mtcr_...','mtcr_...','mtcr_...','mtcr_...'],
    'logo':['logo','logo','logo','logo','logo','Logo','ロゴ'],
    'infos':['infos','infos','infos','infos','infos','Infos','情報']
  });

  Object.assign(SHORT_PT, {
    'Apenas o ADMIN pode cadastrar equipes desconhecidas.':'Apenas ADMIN pode cadastrar times.',
    'Informe o nome completo do time.':'Informe o nome do time.',
    'O roster deve ter 3 jogadores diferentes.':'Informe 3 jogadores diferentes.',
    'Não foi possível conectar ao cadastro central. Entre novamente.':'Falha ao conectar ao cadastro central.',
    'Enviando roster ao cadastro central…':'Salvando roster…',
    'O cadastro central não confirmou o roster.':'Falha ao confirmar o roster.',
    'O gerador vai usar estes 3 jogadores na próxima leitura do bot.':'O bot usará este roster na próxima leitura.',
    'Falha ao salvar o roster.':'Falha ao salvar roster.',
    'Acesso restrito.':'Acesso restrito.',
    'O Bot Minerador importa este cadastro antes de executar o gerador.':'O bot importa este roster antes de gerar os dados.'
  });
  Object.assign(ROWS, {
    'Apenas o ADMIN pode cadastrar equipes desconhecidas.':['Apenas ADMIN pode cadastrar times.','Only ADMIN can register unknown teams.','Only ADMIN can register unknown teams.','Solo ADMIN puede registrar equipos desconocidos.','Seul ADMIN peut enregistrer les équipes inconnues.','Nur ADMIN kann unbekannte Teams registrieren.','不明チームを登録できるのはADMINのみです。'],
    'Informe o nome completo do time.':['Informe o nome do time.','Enter the team name.','Enter the team name.','Introduce el nombre del equipo.','Saisissez le nom de l’équipe.','Teamnamen eingeben.','チーム名を入力してください。'],
    'O roster deve ter 3 jogadores diferentes.':['Informe 3 jogadores diferentes.','Enter 3 different players.','Enter 3 different players.','Introduce 3 jugadores distintos.','Saisissez 3 joueurs différents.','Gib 3 verschiedene Spieler an.','異なる3人のプレイヤーを入力してください。'],
    'Não foi possível conectar ao cadastro central. Entre novamente.':['Falha ao conectar ao cadastro.','Could not connect to the central registry. Log in again.','Could not connect to the central registry. Log in again.','No se pudo conectar al registro. Inicia sesión.','Connexion au registre impossible. Reconnectez-vous.','Verbindung zum zentralen Register fehlgeschlagen.','中央登録に接続できません。再ログインしてください。'],
    'Enviando roster ao cadastro central…':['Salvando roster…','Saving roster…','Saving roster…','Guardando roster…','Enregistrement du roster…','Roster wird gespeichert…','ロスターを保存中…'],
    'O cadastro central não confirmou o roster.':['Falha ao confirmar o roster.','The central registry did not confirm the roster.','The central registry did not confirm the roster.','El registro no confirmó el roster.','Le registre n’a pas confirmé le roster.','Das zentrale Register hat den Roster nicht bestätigt.','中央登録から確認応答がありません。'],
    'O gerador vai usar estes 3 jogadores na próxima leitura do bot.':['O bot usará este roster na próxima leitura.','The bot will use this roster on its next run.','The bot will use this roster on its next run.','El bot usará este roster en la próxima lectura.','Le bot utilisera ce roster à la prochaine lecture.','Der Bot nutzt diesen Roster beim nächsten Lauf.','次回のボット実行でこのロスターを使います。'],
    'Falha ao salvar o roster.':['Falha ao salvar roster.','Could not save roster.','Could not save roster.','No se pudo guardar el roster.','Impossible d’enregistrer le roster.','Roster konnte nicht gespeichert werden.','ロスターを保存できませんでした。'],
    'Roster salvo.':['Roster salvo.','Roster saved.','Roster saved.','Roster guardado.','Roster enregistré.','Roster gespeichert.','ロスターを保存しました。'],
    'Acesso restrito.':['Acesso restrito.','Access restricted.','Access restricted.','Acceso restringido.','Accès restreint.','Zugriff eingeschränkt.','アクセスが制限されています。'],
    'Informe o ID e o nome do time.':['Informe ID e nome do time.','Enter team ID and name.','Enter team ID and name.','Introduce ID y nombre del equipo.','Saisissez l’ID et le nom de l’équipe.','Team-ID und Name eingeben.','チームIDと名前を入力してください。'],
    'Região inválida.':['Região inválida.','Invalid region.','Invalid region.','Región no válida.','Région invalide.','Ungültige Region.','地域が無効です。'],
    'Informe o nick dos 3 jogadores.':['Informe o nick dos 3 jogadores.','Enter all 3 player names.','Enter all 3 player names.','Introduce los nombres de los 3 jugadores.','Saisissez les noms des 3 joueurs.','Gib die Namen aller 3 Spieler ein.','3人のプレイヤー名を入力してください。'],
    'Os 3 jogadores devem ser diferentes.':['Os 3 jogadores devem ser diferentes.','All 3 players must be different.','All 3 players must be different.','Los 3 jugadores deben ser distintos.','Les 3 joueurs doivent être différents.','Alle 3 Spieler müssen verschieden sein.','3人のプレイヤーは別々である必要があります。'],
    'Uma tag do roster é inválida.':['Tag inválida no roster.','Invalid roster tag.','Invalid roster tag.','Tag de roster no válida.','Tag de roster invalide.','Ungültiger Roster-Tag.','ロスタータグが無効です。'],
    'A tag já está cadastrada em outro time.':['Tag já usada em outro time.','Tag already belongs to another team.','Tag already belongs to another team.','La tag ya pertenece a otro equipo.','Ce tag appartient déjà à une autre équipe.','Tag gehört bereits zu einem anderen Team.','このタグは別のチームに登録済みです。'],
    'ROSTER ADMIN integrado.':['Roster ADMIN sincronizado.','ADMIN roster synced.','ADMIN roster synced.','Roster ADMIN sincronizado.','Roster ADMIN synchronisé.','ADMIN-Roster synchronisiert.','ADMINロスターを同期しました。']
  });


  Object.assign(SHORT_PT, {
    'Informe o ID do time.':'Informe o ID do time.',
    'Informe o ID e o nome do time.':'Informe o ID e o nome do time.',
    'A tag já está cadastrada em outro time.':'Tag já usada em outro time.',
    'Falha ao conectar ao cadastro.':'Falha na conexão.',
    'O roster deve ter 3 jogadores.':'Roster: 3 jogadores.',
    'Uma tag do roster é inválida.':'Tag inválida no roster.',
    'Região inválida.':'Região inválida.'
  });
  Object.assign(ROWS, {
    'Informe o ID do time.':['Informe o ID do time.','Enter the team ID.','Enter the team ID.','Introduce el ID del equipo.','Saisissez l’ID de l’équipe.','Team-ID eingeben.','チームIDを入力してください。'],
    'A tag já está cadastrada em outro time.':['Tag já usada em outro time.','Tag already belongs to another team.','Tag already belongs to another team.','La tag ya pertenece a otro equipo.','Ce tag appartient déjà à une autre équipe.','Tag gehört bereits zu einem anderen Team.','このタグは別のチームに登録済みです。'],
    'Informe o ID e o nome do time.':['Informe ID e nome do time.','Enter the team ID and name.','Enter the team ID and name.','Introduce ID y nombre del equipo.','Saisissez l’ID et le nom de l’équipe.','Team-ID und Name eingeben.','チームIDと名前を入力してください。'],
    'O roster deve ter 3 jogadores.':['O roster deve ter 3 jogadores.','Roster must have 3 players.','Roster must have 3 players.','El roster debe tener 3 jugadores.','Le roster doit avoir 3 joueurs.','Der Roster muss 3 Spieler enthalten.','ロスターは3人必要です。'],
    'Falha ao conectar ao cadastro.':['Falha ao conectar ao cadastro.','Could not connect to the registry.','Could not connect to the registry.','No se pudo conectar al registro.','Connexion au registre impossible.','Verbindung zum Register fehlgeschlagen.','登録に接続できません。'],
    'Cadastro central de rosters públicos':['Cadastro central de rosters públicos','Central public roster registry','Central public roster registry','Registro central de rosters públicos','Registre central des rosters publics','Zentrales öffentliches Roster-Register','公開ロスター登録'],
    'Roster salvo.':['Roster salvo.','Roster saved.','Roster saved.','Roster guardado.','Roster enregistré.','Roster gespeichert.','ロスターを保存しました。']
  });

  Object.assign(ROWS, {
    'Use uma sigla real para o time.':['Use uma sigla válida.','Use a valid team tag.','Use a valid team tag.','Usa una sigla válida.','Utilisez un sigle valide.','Verwende ein gültiges Teamkürzel.','有効なチーム略称を入力してください。'],
    'Registrar Equipe Desconhecida':['Cadastrar time','Register team','Register team','Registrar equipo','Enregistrer une équipe','Team registrieren','チームを登録']
  });
  Object.assign(SHORT_PT, {
    'Registrar Equipe Desconhecida':'Cadastrar time'
  });

  Object.assign(SHORT_PT, {
    'Use uma sigla real para o time.':'Use uma sigla real.',
    'Informe o nome oficial do time.':'Informe o nome oficial.'
  });
  Object.assign(ROWS, {
    'Use uma sigla real para o time.':['Use uma sigla real.','Use a valid team abbreviation.','Use a valid team abbreviation.','Usa una sigla real.','Utilisez une vraie abréviation.','Verwende eine gültige Team-Abkürzung.','有効なチーム略称を入力してください。'],
    'Informe o nome oficial do time.':['Informe o nome oficial.','Enter the official team name.','Enter the official team name.','Introduce el nombre oficial.','Saisissez le nom officiel.','Gib den offiziellen Teamnamen ein.','正式なチーム名を入力してください。']
  });
  var IDX = { 'pt-PT': 0, 'en-US': 1, 'en-GB': 2, 'es': 3, 'fr': 4, 'de': 5, 'ja': 6 };
  var listeners = [];

  var langCache = null;
  var translationCache = new Map();
  var rowLookup = {};
  Object.keys(ROWS).forEach(function (key) { rowLookup[key.toLocaleLowerCase()] = key; });
  var phraseRules = Object.keys(ROWS).filter(function (key) { return key.indexOf(' ') >= 0; })
    .sort(function (a, b) { return b.length - a.length; })
    .map(function (key) {
      var phrase = key.replace(/[.*+?^()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
      return { key: key, pattern: new RegExp('(^|[^A-Za-zÀ-ÿ0-9])(' + phrase + ')(?=$|[^A-Za-zÀ-ÿ0-9])', 'gi') };
    });
  function current() {
    if (langCache) return langCache;
    try { var saved = localStorage.getItem(KEY); if (saved && LANGS.some(function (l) { return l[0] === saved; })) return (langCache = saved); } catch (e) {}
    return (langCache = 'pt-BR');
  }
  function rowTranslation(key, lang) {
    var original = ROWS[key];
    return original && original[IDX[lang]] ? original[IDX[lang]] : null;
  }
  function stripEmoji(value) {
    return String(value == null ? '' : value)
      .replace(/\p{Extended_Pictographic}/gu, '')
      .replace(/[\u{1F1E6}-\u{1F1FF}]{2}/gu, '')
      .replace(/[\uFE0E\uFE0F\u200D]/g, '')
      .replace(/[ \t]{2,}/g, ' ')
      .replace(/\s+([,.;:!?])/g, '$1')
      .trim();
  }
  function t(pt) {
    var lang = current();
    var source = stripEmoji(pt);
    if (!source) return source;
    var baseSource = SHORT_PT[source] || source;
    if (lang === 'pt-BR') return stripEmoji(baseSource);
    var cacheKey = lang + '|' + source;
    if (translationCache.has(cacheKey)) return translationCache.get(cacheKey);
    var exact = rowTranslation(baseSource, lang) || rowTranslation(source, lang);
    if (exact) {
      var concise = stripEmoji(exact);
      translationCache.set(cacheKey, concise);
      return concise;
    }

    // Protege frases inteiras antes de traduzir palavras isoladas.
    var protectedSource = baseSource, phraseValues = [];
    phraseRules.forEach(function (rule, index) {
      var value = rowTranslation(rule.key, lang);
      if (!value) return;
      protectedSource = protectedSource.replace(rule.pattern, function (match, lead) {
        var marker = 'BSCI18NPHRASE' + index + 'TOKEN';
        phraseValues[index] = { marker: marker, value: value };
        return lead + marker;
      });
    });

    var parts = protectedSource.split(/([^\p{L}\p{N}_]+)/u);
    var translated = parts.map(function (part) {
      if (!part || /^[^\p{L}\p{N}_]+$/u.test(part) || /^\d+(?:[.,]\d+)?%?$/.test(part)) return part;
      var key = rowLookup[part.toLocaleLowerCase()];
      return key ? (rowTranslation(key, lang) || part) : part;
    }).join('');

    phraseValues.forEach(function (entry) {
      if (entry) translated = translated.split(entry.marker).join(entry.value);
    });
    translated = stripEmoji(translated);
    translationCache.set(cacheKey, translated);
    if (translationCache.size > 5000) translationCache.clear();
    return translated;
  }

  function canTranslate(source) {
    return !!ROWS[source] || t(source) !== source;
  }
  function locale() { return current(); }

  // Traduz texto, botões e atributos. Guarda a origem para trocar de idioma
  // sem acumular traduções nem perder textos atualizados por scripts.
  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) root = root.parentNode;
    if (!root) return;
    var tw = d.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    var n;
    while ((n = tw.nextNode())) {
      var p = n.parentNode && n.parentNode.nodeName;
      if (p === 'SCRIPT' || p === 'STYLE' || p === 'NOSCRIPT') continue;
      var currentText = n.nodeValue || '';
      var src = n._bscSrc;
      if (src && n._bscI18nLast !== undefined && currentText !== n._bscI18nLast) {
        src = currentText.trim();
        n._bscSrc = src;
      }
      if (!src) {
        src = currentText.trim();
        if (!src) continue;
        n._bscSrc = src;
      }
      var lead = (src.match(/^\s*/) || [''])[0];
      var trail = (src.match(/\s*$/) || [''])[0];
      var out = lead + t(src.trim()) + trail;
      if (currentText !== out) n.nodeValue = out;
      n._bscI18nLast = out;
    }
    if (root.querySelectorAll) {
      var selector = '[data-i18n],[data-i18n-ph],[data-i18n-title],[data-i18n-alt],[data-i18n-aria],[placeholder],[title],[aria-label],[alt],input[type="button"],input[type="submit"],input[type="reset"]';
      var elements = root.querySelectorAll(selector);
      var marked = [];
      if (root.nodeType === 1 && root.matches && root.matches(selector)) marked.push(root);
      Array.prototype.forEach.call(elements, function (e) { marked.push(e); });
      Array.prototype.forEach.call(marked, function (e) {
        var key = e.getAttribute('data-i18n');
        if (key && !e.children.length) {
          if (!e.dataset.bscI18nSource) e.dataset.bscI18nSource = e.textContent.trim();
          var label = t(e.dataset.bscI18nSource);
          if (e.textContent !== label) e.textContent = label;
        }
        var attrs = ['placeholder','title','alt','aria-label'];
        attrs.forEach(function (attr) {
          var value = e.getAttribute(attr);
          if (!value) return;
          var suffix = attr.split('-').map(function (part) { return part.charAt(0).toUpperCase() + part.slice(1); }).join('');
          var dataKey = 'bscI18nAttr' + suffix;
          var lastKey = dataKey + 'Last';
          if (e.dataset[lastKey] !== undefined && value !== e.dataset[lastKey]) e.dataset[dataKey] = value;
          if (e.dataset[dataKey] === undefined) e.dataset[dataKey] = value;
          var translated = t(e.dataset[dataKey]);
          if (translated !== value) e.setAttribute(attr, translated);
          e.dataset[lastKey] = translated;
        });
        if (/^INPUT$/i.test(e.tagName) && /^(button|submit|reset)$/i.test(e.type || '')) {
          if (e.dataset.bscI18nValueLast !== undefined && e.value !== e.dataset.bscI18nValueLast) e.dataset.bscI18nValue = e.value;
          if (e.dataset.bscI18nValue === undefined) e.dataset.bscI18nValue = e.value;
          var translatedValue = t(e.dataset.bscI18nValue);
          if (translatedValue !== e.value) e.value = translatedValue;
          e.dataset.bscI18nValueLast = translatedValue;
        }
        [['data-i18n-ph','placeholder'],['data-i18n-title','title'],['data-i18n-alt','alt'],['data-i18n-aria','aria-label']].forEach(function (pair) {
          var source = e.getAttribute(pair[0]);
          if (!source) return;
          var translated = t(source);
          if (e.getAttribute(pair[1]) !== translated) e.setAttribute(pair[1], translated);
        });
      });
    }
  }

  function set(code, persist) {
    if (!LANGS.some(function (l) { return l[0] === code; })) return;
    langCache = code; translationCache.clear();
    if (persist !== false) {
      try { localStorage.setItem(KEY, code); } catch (e) {}
    }
    d.documentElement.setAttribute('lang', code);
    walk(d.head);
    walk(d.body);
    listeners.forEach(function (fn) { try { fn(code); } catch (e) {} });
    d.dispatchEvent(new CustomEvent('bsc:langchange', { detail: code }));
  }

  function buildSelector() {
    var wrap = d.createElement('div');
    wrap.className = 'side-nav-section side-lang-section';
    var title = d.createElement('div');
    title.className = 'side-nav-section-title';
    title.textContent = 'IDIOMA';
    var sel = d.createElement('select');
    sel.className = 'bsc-lang-select';
    sel.setAttribute('aria-label', 'IDIOMA');
    LANGS.forEach(function (l) {
      var o = d.createElement('option'); o.value = l[0]; o.textContent = l[1]; sel.appendChild(o);
    });
    sel.value = current();
    sel.addEventListener('change', function () { set(sel.value); });
    listeners.push(function () { sel.value = current(); });
    wrap.appendChild(title); wrap.appendChild(sel);
    return wrap;
  }

  d.documentElement.setAttribute('lang', current());

  // Acompanha conteúdo inserido e alterações de texto e atributos.
  function observeDynamicContent() {
    if (!d.body || typeof MutationObserver === 'undefined' || d.body.__bscI18nObserver) return;
    var observer = new MutationObserver(function (records) {
      var roots = [];
      records.forEach(function (record) {
        if (record.type === 'childList') {
          Array.prototype.forEach.call(record.addedNodes || [], function (node) {
            var root = node.nodeType === 3 ? node.parentNode : node.nodeType === 1 ? node : null;
            if (root && roots.indexOf(root) < 0) roots.push(root);
          });
        } else if (record.type === 'characterData') {
          if (record.target && record.target.parentNode && roots.indexOf(record.target.parentNode) < 0) roots.push(record.target.parentNode);
        } else if (record.type === 'attributes') {
          if (record.target && roots.indexOf(record.target) < 0) roots.push(record.target);
        }
      });
      roots = roots.filter(function (root, index) {
        return !roots.some(function (other, otherIndex) { return otherIndex !== index && other.contains && other.contains(root); });
      });
      roots.forEach(walk);
    });
    observer.observe(d.documentElement, {
      childList:true, characterData:true, attributes:true, subtree:true,
      attributeFilter:['placeholder','title','aria-label','alt','value','data-i18n','data-i18n-ph','data-i18n-title','data-i18n-alt','data-i18n-aria']
    });
    d.body.__bscI18nObserver = observer;
    walk(d.head);
    walk(d.body);
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', observeDynamicContent);
  else observeDynamicContent();

  // Mantém o idioma igual em todas as abas e janelas.
  w.addEventListener('storage', function (event) {
    if (event.key === KEY && event.newValue && event.newValue !== current()) set(event.newValue, false);
  });

  // Traduz alertas e confirmações criados diretamente pelos scripts.
  if (!w.__BSC_I18N_DIALOGS__) {
    w.__BSC_I18N_DIALOGS__ = true;
    var nativeAlert = typeof w.alert === 'function' ? w.alert.bind(w) : null;
    var nativeConfirm = typeof w.confirm === 'function' ? w.confirm.bind(w) : null;
    var nativePrompt = typeof w.prompt === 'function' ? w.prompt.bind(w) : null;
    if (nativeAlert) w.alert = function (message) { return nativeAlert(t(String(message == null ? '' : message))); };
    if (nativeConfirm) w.confirm = function (message) { return nativeConfirm(t(String(message == null ? '' : message))); };
    if (nativePrompt) w.prompt = function (message, value) { return nativePrompt(t(String(message == null ? '' : message)), value); };
  }

  w.BSC_I18N = {
    langs: LANGS, current: current, set: set, t: t, locale: locale,
    apply: walk, refresh: function () { walk(d.body); }, buildSelector: buildSelector,
    onChange: function (fn) { listeners.push(fn); }
  };
})(window, document);
