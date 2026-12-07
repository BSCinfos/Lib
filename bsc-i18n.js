/* =====================================================================
   BSCinfos — idiomas da interface.
   A fonte dos textos é o português do Brasil (pt-BR). Para traduzir um texto,
   o código só precisa que ele apareça no dicionário abaixo (chave = texto em pt-BR).
   Nomes das telas (META, BRAWLER, MAPS, TEAMS, BATTLELOG) são iguais em todos os idiomas.
   ===================================================================== */
(function (w, d) {
  'use strict';

  var LANGS = [
    ['pt-BR', 'Português (Brasil)', '🇧🇷'], ['pt-PT', 'Português (Portugal)', '🇵🇹'],
    ['en-US', 'English (United States)', '🇺🇸'], ['en-GB', 'English (United Kingdom)', '🇬🇧'],
    ['es', 'Español', '🇪🇸'], ['fr', 'Français', '🇫🇷'], ['de', 'Deutsch', '🇩🇪'], ['ja', '日本語', '🇯🇵']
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
  var IDX = { 'pt-PT': 0, 'en-US': 1, 'en-GB': 2, 'es': 3, 'fr': 4, 'de': 5, 'ja': 6 };
  var listeners = [];

  var langCache = null;
  var translationCache = new Map();
  var rowLookup = {};
  Object.keys(ROWS).forEach(function (key) { rowLookup[key.toLocaleLowerCase()] = key; });
  var phraseRules = Object.keys(ROWS).filter(function (key) { return key.indexOf(' ') >= 0; })
    .sort(function (a, b) { return b.length - a.length; })
    .map(function (key) {
      var phrase = key.replace(/[.*+?^()|[\]\\]/g, '\\  Object.keys(ROWS).forEach(function (key) { rowLookup[key.toLocaleLowerCase()] = key; });').replace(/\s+/g, '\\s+');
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
  function t(pt) {
    var lang = current(), source = String(pt == null ? '' : pt);
    if (lang === 'pt-BR' || !source) return source;
    var cacheKey = lang + '|' + source;
    if (translationCache.has(cacheKey)) return translationCache.get(cacheKey);
    var exact = rowTranslation(source, lang);
    if (exact) { translationCache.set(cacheKey, exact); return exact; }

    // Protege frases inteiras antes de traduzir palavras isoladas.
    var protectedSource = source, phraseValues = [];
    phraseRules.forEach(function (rule, index) {
      var value = rowTranslation(rule.key, lang);
      if (!value) return;
      protectedSource = protectedSource.replace(rule.pattern, function (match, lead) {
        var marker = '\uE000' + index + '\uE001';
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
    translationCache.set(cacheKey, translated);
    if (translationCache.size > 2500) translationCache.clear();
    return translated;
  }
  function canTranslate(source) {
    return !!ROWS[source] || t(source) !== source;
  }
  function locale() { return current(); }

  // Traduz nós de texto cujo conteúdo (sem espaços) é uma chave do dicionário.
  function walk(root) {
    if (!root) return;
    var tw = d.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    var n;
    while ((n = tw.nextNode())) {
      var p = n.parentNode && n.parentNode.nodeName;
      if (p === 'SCRIPT' || p === 'STYLE' || p === 'NOSCRIPT') continue;
      var src = n._bscSrc;
      if (!src) {
        var trimmed = n.nodeValue.trim();
        if (!trimmed || !canTranslate(trimmed)) continue;
        src = n._bscSrc = trimmed;
      }
      var lead = (n.nodeValue.match(/^\s*/) || [''])[0], trail = (n.nodeValue.match(/\s*$/) || [''])[0];
      var out = lead + t(src) + trail;
      if (n.nodeValue !== out) n.nodeValue = out;
    }
    if (root.querySelectorAll) {
      var selector = '[data-i18n],[data-i18n-ph],[data-i18n-title],[data-i18n-alt],[data-i18n-aria],[placeholder],[title],[aria-label],[alt],input[type="button"],input[type="submit"],input[type="reset"]';
      var elements = root.querySelectorAll(selector);
      var marked = [];
      if (root.nodeType === 1 && root.matches && root.matches(selector)) marked.push(root);
      Array.prototype.forEach.call(elements, function (e) { marked.push(e); });
      Array.prototype.forEach.call(marked, function (e) {
        var key = e.getAttribute('data-i18n');
        if (key && !e.children.length) { if (!e.dataset.bscI18nSource) e.dataset.bscI18nSource = e.textContent.trim(); e.textContent = t(e.dataset.bscI18nSource); }
        var attrs = ['placeholder','title','alt','aria-label'];
        attrs.forEach(function (attr) {
          var value = e.getAttribute(attr);
          if (!value) return;
          var dataKey = 'bscI18nAttr' + attr.split('-').map(function (part) { return part.charAt(0).toUpperCase() + part.slice(1); }).join('');
          if (!e.dataset[dataKey]) e.dataset[dataKey] = value;
          if (canTranslate(e.dataset[dataKey])) e.setAttribute(attr, t(e.dataset[dataKey]));
        });
        if (/^INPUT$/i.test(e.tagName) && /^(button|submit|reset)$/i.test(e.type || '')) {
          if (!e.dataset.bscI18nValue) e.dataset.bscI18nValue = e.value;
          if (canTranslate(e.dataset.bscI18nValue)) e.value = t(e.dataset.bscI18nValue);
        }
        var ph = e.getAttribute('data-i18n-ph'); if (ph) e.setAttribute('placeholder', t(ph));
        var title = e.getAttribute('data-i18n-title'); if (title) e.setAttribute('title', t(title));
        var alt = e.getAttribute('data-i18n-alt'); if (alt) e.setAttribute('alt', t(alt));
        var aria = e.getAttribute('data-i18n-aria'); if (aria) e.setAttribute('aria-label', t(aria));
        if (title) e.setAttribute('aria-label', t(title));
      });
    }
  }

  function set(code) {
    if (!LANGS.some(function (l) { return l[0] === code; })) return;
    langCache = code; translationCache.clear();
    try { localStorage.setItem(KEY, code); } catch (e) {}
    d.documentElement.setAttribute('lang', code);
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
    sel.setAttribute('aria-label', 'Language');
    LANGS.forEach(function (l) {
      var o = d.createElement('option'); o.value = l[0]; o.textContent = l[2] + ' ' + l[1]; sel.appendChild(o);
    });
    sel.value = current();
    sel.addEventListener('change', function () { set(sel.value); });
    wrap.appendChild(title); wrap.appendChild(sel);
    return wrap;
  }

  d.documentElement.setAttribute('lang', current());

  // Traduza também os painéis inseridos depois do carregamento inicial.
  // O observador acompanha apenas novos nós; alterações de texto feitas por walk()
  // não geram ciclos de atualização.
  function observeDynamicContent() {
    if (!d.body || typeof MutationObserver === 'undefined' || d.body.__bscI18nObserver) return;
    var observer = new MutationObserver(function (records) {
      var roots = [];
      records.forEach(function (record) {
        Array.prototype.forEach.call(record.addedNodes || [], function (node) {
          var root = node.nodeType === 3 ? node.parentNode : node.nodeType === 1 ? node : null;
          if (root && roots.indexOf(root) < 0) roots.push(root);
        });
      });
      roots = roots.filter(function (root, index) {
        return !roots.some(function (other, otherIndex) { return otherIndex !== index && other.contains && other.contains(root); });
      });
      roots.forEach(walk);
    });
    observer.observe(d.body, {childList:true,subtree:true});
    d.body.__bscI18nObserver = observer;
    walk(d.body);
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', observeDynamicContent);
  else observeDynamicContent();

  w.BSC_I18N = {
    langs: LANGS, current: current, set: set, t: t, locale: locale,
    apply: walk, buildSelector: buildSelector,
    onChange: function (fn) { listeners.push(fn); }
  };
})(window, document);
