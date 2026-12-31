// =====================================================================================
// DRAFT.JS — Brawl Stars Draft Tool
// Dados calculados com lógica IDÊNTICA ao geral.html:
//   1. CSV carregado do GitHub (sempre atualizado)
//   2. processarTimesDesconhecidos — cria times UNK para adversários de times conhecidos
//   3. estruturarMD3 — agrupa sets em MD3, recalcula win pelo vencedor do round
//   4. dadosFiltrados (condensados MD3) usados em TODOS os cálculos
// =====================================================================================

// =====================================================================================
// ROSTERS POR DATA — cópia exata do app.js
// =====================================================================================
const _DRAFT_ROSTERS_POR_DATA = {
    "2026": {
        "06": {
           "SA": {
        "TIER S": [
            { id_time: "BH", nome_time: "Bounty Hunters", jogadores: [ { nick: "Wesley", tag: "#PLLRJC2V" }, { nick: "Prozy", tag: "#GYCYCLRJL" }, { nick: "Portox", tag: "#YGQYGCR" } ] },
            { id_time: "PIZZA", nome_time: "Pizza Congelado F/A", jogadores: [ { nick: "Jubileubr", tag: "#GVYLVUGR" }, { nick: "CAUEBR", tag: "#JQ8L0YYL" }, { nick: "Mohtep", tag: "#R2LR2QLG" } ] }
        ],
        "TIER A": [
            { id_time: "LOUD", nome_time: "LOUD", jogadores: [ { nick: "KaioDog", tag: "#GGUQCG0G" }, { nick: "FireCrow", tag: "#JQ8LLLY" }, { nick: "Edinho", tag: "#QJULVGU" } ] },
            { id_time: "OS", nome_time: "OLIMPO SQUAD", jogadores: [ { nick: "Golden", tag: "#9QCJPL20" }, { nick: "Brabao", tag: "#L9PQUV0YC" }, { nick: "Pekka", tag: "#JVRCVJ9Q" } ] },
            { id_time: "GLXY", nome_time: "GALAXY", jogadores: [ { nick: "Doritos🐉", tag: "#202GJJR28" }, { nick: "Derpp🐰ᩚ", tag: "#2QG9LQQC8Y" }, { nick: "IceCrow", tag: "#9CPYUCGQC" } ] },
            { id_time: "SKC", nome_time: "SKCalalas SA", jogadores: [ { nick: "Kr ;)", tag: "#PR0P8QVQ" }, { nick: "Rhz", tag: "#89PVJG9R0" }, { nick: "Juan Carlos", tag: "#PR9U2JL" } ] },
            { id_time: "ENO", nome_time: "ENOSIS", jogadores: [ { nick: "Magic🎩", tag: "#2QCCC29QV" }, { nick: "REI DO FUT", tag: "#RVL0RPR9" }, { nick: "Fantas🌖", tag: "#PU20LUCQG" } ] },
            { id_time: "OCX", nome_time: "OCX Division", jogadores: [ { nick: "Tufa", tag: "#CQLR0Y80" }, { nick: "Enid", tag: "#2JGP0LYV2Q" }, { nick: "Red Eyes", tag: "#CUGVUYPG" } ] },
            { id_time: "AL", nome_time: "ACRE LOVERS", jogadores: [ { nick: "FireMirillo", tag: "#2GV09VJJP" }, { nick: "Satisfiyer", tag: "#PLJ8VQY2C" }, { nick: "Star Lipi", tag: "#2UQCCG92VG" } ] }
        ],
        "TIER B": [
            { id_time: "CB", nome_time: "CRECHE BRAWL", jogadores: [ { nick: "Tilo", tag: "#80VLPJCCC" }, { nick: "Bielz", tag: "#9Q22C88V8" }, { nick: "Yichy", tag: "#2LVGCJ2UQR" } ] },
            { id_time: "ZRT", nome_time: "ZURITA GANG", jogadores: [ { nick: "Jxcccr", tag: "#820JCJJG" }, { nick: "Exic", tag: "#RCYQUJU0" }, { nick: "", tag: "#" } ] },
            { id_time: "OCXA", nome_time: "OCX DIVISION ACADEMY", jogadores: [ { nick: "Sterixx", tag: "#2P8RVJVUY" }, { nick: "", tag: "#" }, { nick: "", tag: "#" } ] },
            { id_time: "LVL", nome_time: "LEVEL ESPORTS", jogadores: [ { nick: "Deykonn", tag: "#GJPVYUQG" }, { nick: "B4st", tag: "#2CJ0RCJ" }, { nick: "Todd", tag: "#22PGQU98R" } ] }
        ],
        "TIER B-/C+": [
            { id_time: "HAWK", nome_time: "RED HAWK", jogadores: [ { nick: "BeBaxo", tag: "#2YRRL8GG2" }, { nick: "Marcellus", tag: "#9J0R0GQL" }, { nick: "Migz Labubu", tag: "#82P9JCJV8" } ] },
            { id_time: "LVLA", nome_time: "LEVEL ESPORTS ACADEMY", jogadores: [ { nick: "JoeFav", tag: "#VQ8YP9C0" }, { nick: "Levi", tag: "#YQVPY0J9" }, { nick: "xJnn", tag: "#GLQG9CU20" } ] },
            { id_time: "AG", nome_time: "AG ESPORTS", jogadores: [ { nick: "Lion", tag: "#8OYUV29GR" }, { nick: "Bieel", tag: "#9JVUGR2JG" }, { nick: "Brennox🎩", tag: "#LLCURQVY2" }, { nick: "Puda", tag: "#829QUYGP0" } ] },
            { id_time: "JPFC", nome_time: "JAPÃO FC ESPORTS", jogadores: [ { nick: "Azuri", tag: "#YCUGURU89" }, { nick: "Raze", tag: "#2GP98PQOG" }, { nick: "Esoteric", tag: "#8C8988222" } ] }
        ]
        },
        "NA": {
        "TIER S": [
            { id_time: "RLM", nome_time: "ONLY REALM", jogadores: [ { nick: "Bobby", tag: "#LVRRYPV" }, { nick: "Patch", tag: "#RLLRJ2" }, { nick: "Sans", tag: "#QUYCVC2" } ] },
            { id_time: "TRB", nome_time: "TRIBE GAMING", jogadores: [ { nick: "Lxffy", tag: "#82RCQCVG" }, { nick: "RBM", tag: "#U9GC8G02" }, { nick: "Diegogamer", tag: "#QLCJGQUP" } ] }
        ],
        "TIER A": [
            { id_time: "TE", nome_time: "TEAM ELEKTROS", jogadores: [ { nick: "Snoiy", tag: "#YUJ8PJ0LR" }, { nick: "Memxn", tag: "#PJPPY9LRC" }, { nick: "Doin", tag: "#8CRU0PQRQ" } ] },
            { id_time: "HML", nome_time: "F/A HOMELESS", jogadores: [ { nick: "Tyrant", tag: "#VPVLG2" }, { nick: "Xemp", tag: "#2P9CJVGJ8" }, { nick: "Ducky", tag: "#20P2GP99" } ] },
            { id_time: "NOVA", nome_time: "NOVA", jogadores: [ { nick: "PaiN", tag: "#GVLRUG9Q" }, { nick: "Roledu", tag: "#LPQQLYL2" }, { nick: "Kiritom", tag: "#LU8C9YJU" } ] },
            { id_time: "VTC", nome_time: "VATIC", jogadores: [ { nick: "Ezlivi", tag: "#QURVLPG" }, { nick: "Belal", tag: "#Q2VCLG9Y9" }, { nick: "Duckie", tag: "#22JR2JLYC" } ] },
            { id_time: "LGCY", nome_time: "LEGACY", jogadores: [ { nick: "Rafiki", tag: "#R9CCLP8Q" }, { nick: "Zoulan", tag: "#LYR0Q9C" }, { nick: "Zeus", tag: "#2Q028GQQP" } ] },
            { id_time: "VIC", nome_time: "VIC", jogadores: [ { nick: "OG", tag: "#28LUY98" }, { nick: "Juice", tag: "#RP0UL9QUG" }, { nick: "SecondBest", tag: "#PVQ9QUY" } ] },
            { id_time: "VICD", nome_time: "VIC Day", jogadores: [ { nick: "Vegeta", tag: "#JJ09PC0P" }, { nick: "Tacos", tag: "#GCJCRVQ8" }, { nick: "Chino", tag: "#VJUQ0Y" } ] }
        ],
        "TIER B": [
            { id_time: "RLMA", nome_time: "ONLY REALM Academy", jogadores: [ { nick: "Winq", tag: "#8UL0U08V" }, { nick: "Nerf", tag: "#9YYUPGJ2V" }, { nick: "Juni", tag: "#PL0GRVJRJ" } ] },
            { id_time: "PFZ", nome_time: "PFZ", jogadores: [ { nick: "Squeezy", tag: "#R80QRP0G" }, { nick: "Diegofr", tag: "#8CC2CL8Q" }, { nick: "Alyanys", tag: "#2LQ0RGCRU" } ] },
            { id_time: "ENONA", nome_time: "ENOSIS NA", jogadores: [ { nick: "David", tag: "#88PL8L2JC" }, { nick: "GN", tag: "#9GPQR8CGL" }, { nick: "Razuen", tag: "#8Q2QUV00J" } ] }
        ]
        },
        "EMEA": {
        "TIER S": [
            { id_time: "FUT", nome_time: "FUT ESPORTS", jogadores: [ { nick: "AngelBoy", tag: "#9PCV9L982" }, { nick: "Guesti", tag: "#2R0JLJJ9PP" }, { nick: "Nob", tag: "#P2808PRC" } ] },
            { id_time: "HMBLE", nome_time: "HMBLE", jogadores: [ { nick: "Symantec", tag: "#YQUCCJ2" }, { nick: "BosS", tag: "#V89Y2GP0" }, { nick: "Lukii", tag: "#8V92UYCJ" } ] }
        ],
        "TIER A": [
            { id_time: "KUMA", nome_time: "KUMA", jogadores: [ { nick: "Dompe", tag: "#2208QGGGL" }, { nick: "Mine", tag: "#V888YPGU" }, { nick: "Nes", tag: "#Q808R2CV" } ] },
            { id_time: "NAVI", nome_time: "NAVI", jogadores: [ { nick: "Enraged", tag: "#80PVPCC29" }, { nick: "GeRo", tag: "#2VJCCCQGP" }, { nick: "Drage", tag: "#J089RQ" } ] },
            { id_time: "MZP", nome_time: "MZP", jogadores: [ { nick: "Decaii", tag: "#2Y822YJYJC" }, { nick: "Ćiro", tag: "#2RR2RU8UL" }, { nick: "LeNain", tag: "#20L88L2J" } ] },
            { id_time: "SK", nome_time: "SK GAMING", jogadores: [ { nick: "Ope", tag: "#9LVUC2PY" }, { nick: "Yoshi825", tag: "#CJV2PJ0R" }, { nick: "Yoko", tag: "#29VRJU08C" } ] },
            { id_time: "TH", nome_time: "TEAM HERETICS", jogadores: [ { nick: "IKaoss", tag: "#PCPRPJV" }, { nick: "Marco", tag: "#Q22ULY9JY" }, { nick: "Zimon", tag: "#22CL00PG0" } ] },
            { id_time: "TTM", nome_time: "REPLY TOTEM", jogadores: [ { nick: "Maru", tag: "#2Q892QVU" }, { nick: "Joker", tag: "#9JCG0VY8U" }, { nick: "Maury", tag: "#82RGU8PR" } ] },
            { id_time: "NOVO", nome_time: "NOVO ESPORTS", jogadores: [ { nick: "Filippo", tag: "#9PQQ8GQQ" }, { nick: "MeOw", tag: "#90JCYPQU" }, { nick: "Jus", tag: "#JJ92RGPL" } ] },
            { id_time: "BIG", nome_time: "BIG", jogadores: [ { nick: "Salty", tag: "#PLV89CGP" }, { nick: "Arthur🥥", tag: "#9RVPL0Q0P" }, { nick: "Melih🥥", tag: "#GLPJRCLYL" } ] }
        ],
        "TIER B": [
            { id_time: "REV", nome_time: "REVERSO HIVE", jogadores: [ { nick: "Fayelo", tag: "#LLV82LQPU" }, { nick: "Ethan", tag: "#2Y20JR8CQ" }, { nick: "Natrix", tag: "#CJ9YRGGC" } ] },
            { id_time: "TLB", nome_time: "TALENTS LAB", jogadores: [ { nick: "Yei Yei", tag: "#8RVLRVYYP" }, { nick: "Agachi", tag: "#YYUG20PQV" }, { nick: "Stas", tag: "#9LYQR9QC" } ] }
        ]
        },
        "EA": {
        "TIER S": [
            { id_time: "CR", nome_time: "CRAZY RACCOON", jogadores: [ { nick: "Tensai", tag: "#9ULYPV8" }, { nick: "Milkreo", tag: "#20C0LL00" }, { nick: "Moya", tag: "#UR2UL8YR" } ] },
            { id_time: "ZETA", nome_time: "ZETA DIVISION", jogadores: [ { nick: "Battoman", tag: "#P0Y8JGL0U" }, { nick: "Sizuku", tag: "#P90RJQ8C" }, { nick: "Sitetampo", tag: "#8Y98Q8U" } ] }
        ],
        "TIER A": [
            { id_time: "SKCEA", nome_time: "SKC EA", jogadores: [ { nick: "Kuru", tag: "#J99YU9QY" }, { nick: "Ghost T", tag: "#2CJJJGUJ20" }, { nick: "Naipishu", tag: "#2P0V0CQQ2" } ] },
            { id_time: "IGM", nome_time: "IGNUM", jogadores: [ { nick: "Shigemyon", tag: "#2RQQ9PGC" }, { nick: "Drake", tag: "#2CJG2GGCGP" }, { nick: "Nyade", tag: "2UQVY2JL2V#" } ] },
            { id_time: "AXIS", nome_time: "AXIS", jogadores: [ { nick: "Terry", tag: "#LJ0288PRG" }, { nick: "Yume", tag: "#PJ80QPVL2" }, { nick: "Menmi", tag: "#QCLV9CL" } ] },
            { id_time: "RVL", nome_time: "RIVAL", jogadores: [ { nick: "Yutapin", tag: "#82CJYJPG2" }, { nick: "Ryohei", tag: "#82PQUPGU0" }, { nick: "Totoro", tag: "#2ULLCRYJ2Y" } ] },
            { id_time: "RC", nome_time: "REJECT", jogadores: [ { nick: "Melty", tag: "#8J9GUJJVY" }, { nick: "Levi", tag: "#29UGLJV2G" }, { nick: "Shu", tag: "#2G0RRLU2R" } ] },
            { id_time: "FL", nome_time: "FENNEL", jogadores: [ { nick: "Achapi", tag: "#28PU0P9L0" }, { nick: "Ken-G", tag: "#2282LR0YG" }, { nick: "I see", tag: "#8Y2Y0GYYG" } ] },
            { id_time: "INS", nome_time: "INSOMNIA", jogadores: [ { nick: "Koga", tag: "#28VP0G808" }, { nick: "Wahochi", tag: "#80YVJGRY" }, { nick: "Jene", tag: "#8GUPLYY" } ] },
            { id_time: "FZ", nome_time: "FRENZY", jogadores: [ { nick: "Toridesu", tag: "#89UUQLJCC" }, { nick: "Danshari", tag: "#99GGUPY2U" }, { nick: "Ferkel", tag: "#CV9Y9VPP" } ] },
            { id_time: "F0", nome_time: "FAZE ZERO", jogadores: [ { nick: "Rennosuke", tag: "#8R0JY2UJ2" }, { nick: "Telpny", tag: "#9GJ8GYCY2" }, { nick: "Mira", tag: "#88LLQGP0Q" } ] }
        ]
        }
        },
        "07": {
           "SA": {
        "TIER S": [
            { id_time: "BH", nome_time: "Bounty Hunters", jogadores: [ { nick: "Wesley", tag: "#PLLRJC2V" }, { nick: "Prozy", tag: "#GYCYCLRJL" }, { nick: "Portox", tag: "#YGQYGCR" } ] },
            { id_time: "RED", nome_time: "RED CANIDS", jogadores: [ { nick: "Jubileubr", tag: "#GVYLVUGR" }, { nick: "CAUEBR", tag: "#JQ8L0YYL" }, { nick: "Mohtep", tag: "#R2LR2QLG" } ] }
        ],
        "TIER A": [
            { id_time: "LOUD", nome_time: "LOUD", jogadores: [ { nick: "KaioDog", tag: "#GGUQCG0G" }, { nick: "FireCrow", tag: "#JQ8LLLY" }, { nick: "Edinho", tag: "#QJULVGU" } ] },
            { id_time: "OS", nome_time: "OLIMPO SQUAD", jogadores: [ { nick: "Golden", tag: "#9QCJPL20" }, { nick: "Brabao", tag: "#L9PQUV0YC" }, { nick: "Pekka", tag: "#JVRCVJ9Q" } ] },
            { id_time: "GLXY", nome_time: "GALAXY", jogadores: [ { nick: "Doritos🐉", tag: "#202GJJR28" }, { nick: "Derpp🐰ᩚ", tag: "#2QG9LQQC8Y" }, { nick: "IceCrow", tag: "#9CPYUCGQC" } ] },
            { id_time: "SKC", nome_time: "SKCalalas SA", jogadores: [ { nick: "Kr ;)", tag: "#PR0P8QVQ" }, { nick: "Rhz", tag: "#89PVJG9R0" }, { nick: "Juan Carlos", tag: "#PR9U2JL" } ] },
            { id_time: "ENO", nome_time: "ENOSIS", jogadores: [ { nick: "Magic🎩", tag: "#2QCCC29QV" }, { nick: "REI DO FUT", tag: "#RVL0RPR9" }, { nick: "Fantas🌖", tag: "#PU20LUCQG" } ] },
            { id_time: "NS", nome_time: "NINGUEM SEGURA", jogadores: [ { nick: "Tufa", tag: "#CQLR0Y80" }, { nick: "Enid", tag: "#2JGP0LYV2Q" }, { nick: "Red Eyes", tag: "#CUGVUYPG" } ] },
            { id_time: "OCX", nome_time: "OCX DIVISION", jogadores: [ { nick: "FireMirillo", tag: "#2GV09VJJP" }, { nick: "Satisfiyer", tag: "#PLJ8VQY2C" }, { nick: "Star Lipi", tag: "#2UQCCG92VG" } ] }
        ],
        "TIER B": [
            { id_time: "CB", nome_time: "CRECHE BRAWL", jogadores: [ { nick: "Tilo", tag: "#80VLPJCCC" }, { nick: "Bielz", tag: "#9Q22C88V8" }, { nick: "Yichy", tag: "#2LVGCJ2UQR" } ] },
            { id_time: "ZRT", nome_time: "ZURITA GANG", jogadores: [ { nick: "Jxcccr", tag: "#820JCJJG" }, { nick: "Exic", tag: "#RCYQUJU0" }, { nick: "", tag: "#" } ] },
            { id_time: "OCXA", nome_time: "OCX DIVISION ACADEMY", jogadores: [ { nick: "Sterixx", tag: "#2P8RVJVUY" }, { nick: "", tag: "#" }, { nick: "", tag: "#" } ] },
            { id_time: "QQQ", nome_time: "QUEROQUEQUE", jogadores: [ { nick: "Deykonn", tag: "#GJPVYUQG" }, { nick: "B4st", tag: "#2CJ0RCJ" }, { nick: "Todd", tag: "#22PGQU98R" } ] }
        ],
        "TIER B-/C+": [
            { id_time: "HAWK", nome_time: "RED HAWK", jogadores: [ { nick: "BeBaxo", tag: "#2YRRL8GG2" }, { nick: "Marcellus", tag: "#9J0R0GQL" }, { nick: "Migz Labubu", tag: "#82P9JCJV8" } ] },
            { id_time: "LVLA", nome_time: "LEVEL ESPORTS ACADEMY", jogadores: [ { nick: "JoeFav", tag: "#VQ8YP9C0" }, { nick: "Levi", tag: "#YQVPY0J9" }, { nick: "xJnn", tag: "#GLQG9CU20" } ] },
            { id_time: "AG", nome_time: "AG ESPORTS", jogadores: [ { nick: "Lion", tag: "#8OYUV29GR" }, { nick: "Bieel", tag: "#9JVUGR2JG" }, { nick: "Brennox🎩", tag: "#LLCURQVY2" }, { nick: "Puda", tag: "#829QUYGP0" } ] },
            { id_time: "JPFC", nome_time: "JAPÃO FC ESPORTS", jogadores: [ { nick: "Azuri", tag: "#YCUGURU89" }, { nick: "Raze", tag: "#2GP98PQOG" }, { nick: "Esoteric", tag: "#8C8988222" } ] }
        ]
        },
        "NA": {
        "TIER S": [
            { id_time: "BOB", nome_time: "BOBBY F/A", jogadores: [ { nick: "Bobby", tag: "#LVRRYPV" }, { nick: "Patch", tag: "#RLLRJ2" }, { nick: "Sans", tag: "#QUYCVC2" } ] },
            { id_time: "TRB", nome_time: "TRIBE GAMING", jogadores: [ { nick: "Lxffy", tag: "#82RCQCVG" }, { nick: "RBM", tag: "#U9GC8G02" }, { nick: "Diegogamer", tag: "#QLCJGQUP" } ] }
        ],
        "TIER A": [
            { id_time: "TE", nome_time: "TEAM ELEKTROS", jogadores: [ { nick: "Snoiy", tag: "#YUJ8PJ0LR" }, { nick: "Memxn", tag: "#PJPPY9LRC" }, { nick: "Doin", tag: "#8CRU0PQRQ" } ] },
            { id_time: "HML", nome_time: "F/A HOMELESS", jogadores: [ { nick: "Tyrant", tag: "#VPVLG2" }, { nick: "Xemp", tag: "#2P9CJVGJ8" }, { nick: "Ducky", tag: "#20P2GP99" } ] },
            { id_time: "NOVA", nome_time: "NOVA", jogadores: [ { nick: "PaiN", tag: "#GVLRUG9Q" }, { nick: "Squeezy", tag: "#R80QRP0G" }, { nick: "Kiritom", tag: "#LU8C9YJU" } ] },
            { id_time: "VTC", nome_time: "VATIC", jogadores: [ { nick: "Ezlivi", tag: "#QURVLPG" }, { nick: "Belal", tag: "#Q2VCLG9Y9" }, { nick: "Duckie", tag: "#22JR2JLYC" } ] },
            { id_time: "LGCY", nome_time: "LEGACY", jogadores: [ { nick: "Rafiki", tag: "#R9CCLP8Q" }, { nick: "Zoulan", tag: "#LYR0Q9C" }, { nick: "Zeus", tag: "#2Q028GQQP" } ] },
            { id_time: "VIC", nome_time: "VIC", jogadores: [ { nick: "OG", tag: "#28LUY98" }, { nick: "Juice", tag: "#RP0UL9QUG" }, { nick: "SecondBest", tag: "#PVQ9QUY" } ] },
            { id_time: "VICD", nome_time: "VIC Day", jogadores: [ { nick: "Vegeta", tag: "#JJ09PC0P" }, { nick: "Tacos", tag: "#GCJCRVQ8" }, { nick: "Chino", tag: "#VJUQ0Y" } ] }
        ],
        "TIER B": [
            { id_time: "RLMA", nome_time: "ONLY REALM Academy", jogadores: [ { nick: "Winq", tag: "#8UL0U08V" }, { nick: "Nerf", tag: "#9YYUPGJ2V" }, { nick: "Juni", tag: "#PL0GRVJRJ" } ] },
            { id_time: "PFZ", nome_time: "PFZ", jogadores: [ { nick: "Squeezy", tag: "#R80QRP0G" }, { nick: "Diegofr", tag: "#8CC2CL8Q" }, { nick: "Alyanys", tag: "#2LQ0RGCRU" } ] },
            { id_time: "ENONA", nome_time: "ENOSIS NA", jogadores: [ { nick: "David", tag: "#88PL8L2JC" }, { nick: "GN", tag: "#9GPQR8CGL" }, { nick: "Razuen", tag: "#8Q2QUV00J" } ] }
        ]
        },
        "EMEA": {
        "TIER S": [
            { id_time: "FUT", nome_time: "FUT ESPORTS", jogadores: [ { nick: "AngelBoy", tag: "#9PCV9L982" }, { nick: "Guesti", tag: "#2R0JLJJ9PP" }, { nick: "Nob", tag: "#P2808PRC" } ] },
            { id_time: "HMBLE", nome_time: "HMBLE", jogadores: [ { nick: "Symantec", tag: "#YQUCCJ2" }, { nick: "BosS", tag: "#V89Y2GP0" }, { nick: "Lukii", tag: "#8V92UYCJ" } ] }
        ],
        "TIER A": [
            { id_time: "KUMA", nome_time: "KUMA", jogadores: [ { nick: "Dompe", tag: "#2208QGGGL" }, { nick: "Mine", tag: "#V888YPGU" }, { nick: "Nes", tag: "#Q808R2CV" } ] },
            { id_time: "NAVI", nome_time: "NAVI", jogadores: [ { nick: "Enraged", tag: "#80PVPCC29" }, { nick: "GeRo", tag: "#2VJCCCQGP" }, { nick: "Drage", tag: "#J089RQ" } ] },
            { id_time: "MZP", nome_time: "METIZPORT", jogadores: [ { nick: "Decaii", tag: "#2Y822YJYJC" }, { nick: "Ćiro", tag: "#2RR2RU8UL" }, { nick: "Remica", tag: "#Y8PLP8VY" } ] },
            { id_time: "SK", nome_time: "SK GAMING", jogadores: [ { nick: "Ope", tag: "#9LVUC2PY" }, { nick: "Yoshi825", tag: "#CJV2PJ0R" }, { nick: "Yoko", tag: "#29VRJU08C" } ] },
            { id_time: "TH", nome_time: "TEAM HERETICS", jogadores: [ { nick: "IKaoss", tag: "#PCPRPJV" }, { nick: "Marco", tag: "#Q22ULY9JY" }, { nick: "Subeme", tag: "#2JQU8JQ2G" } ] },
            { id_time: "TTM", nome_time: "REPLY TOTEM", jogadores: [ { nick: "Maru", tag: "#2Q892QVU" }, { nick: "Joker", tag: "#9JCG0VY8U" }, { nick: "Maury", tag: "#82RGU8PR" } ] },
            { id_time: "NOVO", nome_time: "NOVO ESPORTS", jogadores: [ { nick: "Filippo", tag: "#9PQQ8GQQ" }, { nick: "MeOw", tag: "#90JCYPQU" }, { nick: "Jus", tag: "#JJ92RGPL" } ] },
            { id_time: "BIG", nome_time: "BIG", jogadores: [ { nick: "Salty", tag: "#PLV89CGP" }, { nick: "Arthur🥥", tag: "#9RVPL0Q0P" }, { nick: "Melih🥥", tag: "#GLPJRCLYL" } ] }
        ],
        "TIER B": [
            { id_time: "REV", nome_time: "REVERSO HIVE", jogadores: [ { nick: "Fayelo", tag: "#LLV82LQPU" }, { nick: "Ethan", tag: "#2Y20JR8CQ" }, { nick: "Natrix", tag: "#CJ9YRGGC" } ] },
            { id_time: "TLB", nome_time: "TALENTS LAB", jogadores: [ { nick: "Yei Yei", tag: "#8RVLRVYYP" }, { nick: "Agachi", tag: "#YYUG20PQV" }, { nick: "Stas", tag: "#9LYQR9QC" } ] }
        ]
        },
        "EA": {
        "TIER S": [
            { id_time: "CR", nome_time: "CRAZY RACCOON", jogadores: [ { nick: "Tensai", tag: "#9ULYPV8" }, { nick: "Milkreo", tag: "#20C0LL00" }, { nick: "Moya", tag: "#UR2UL8YR" } ] },
            { id_time: "ZETA", nome_time: "ZETA DIVISION", jogadores: [ { nick: "Battoman", tag: "#P0Y8JGL0U" }, { nick: "Sizuku", tag: "#P90RJQ8C" }, { nick: "Sitetampo", tag: "#8Y98Q8U" } ] }
        ],
        "TIER A": [
            { id_time: "SKCEA", nome_time: "SKC EA", jogadores: [ { nick: "Kuru", tag: "#J99YU9QY" }, { nick: "Ghost T", tag: "#2CJJJGUJ20" }, { nick: "Naipishu", tag: "#2P0V0CQQ2" } ] },
            { id_time: "IGM", nome_time: "IGNUM", jogadores: [ { nick: "Shigemyon", tag: "#2RQQ9PGC" }, { nick: "Drake", tag: "#2CJG2GGCGP" }, { nick: "Nyade", tag: "2UQVY2JL2V#" } ] },
            { id_time: "AXIS", nome_time: "AXIS", jogadores: [ { nick: "Terry", tag: "#LJ0288PRG" }, { nick: "Yume", tag: "#PJ80QPVL2" }, { nick: "Menmi", tag: "#QCLV9CL" } ] },
            { id_time: "RVL", nome_time: "RIVAL", jogadores: [ { nick: "Yutapin", tag: "#82CJYJPG2" }, { nick: "Ryohei", tag: "#82PQUPGU0" }, { nick: "Totoro", tag: "#2ULLCRYJ2Y" } ] },
            { id_time: "RC", nome_time: "REJECT", jogadores: [ { nick: "Melty", tag: "#8J9GUJJVY" }, { nick: "Levi", tag: "#29UGLJV2G" }, { nick: "Shu", tag: "#2G0RRLU2R" } ] },
            { id_time: "FL", nome_time: "FENNEL", jogadores: [ { nick: "Achapi", tag: "#28PU0P9L0" }, { nick: "Ken-G", tag: "#2282LR0YG" }, { nick: "I see", tag: "#8Y2Y0GYYG" } ] },
            { id_time: "INS", nome_time: "INSOMNIA", jogadores: [ { nick: "Koga", tag: "#28VP0G808" }, { nick: "Wahochi", tag: "#80YVJGRY" }, { nick: "Jene", tag: "#8GUPLYY" } ] },
            { id_time: "FZ", nome_time: "FRENZY", jogadores: [ { nick: "Toridesu", tag: "#89UUQLJCC" }, { nick: "Danshari", tag: "#99GGUPY2U" }, { nick: "Ferkel", tag: "#CV9Y9VPP" } ] },
            { id_time: "F0", nome_time: "FAZE ZERO", jogadores: [ { nick: "Rennosuke", tag: "#8R0JY2UJ2" }, { nick: "Telpny", tag: "#9GJ8GYCY2" }, { nick: "Mira", tag: "#88LLQGP0Q" } ] }
        ]
        }
        }
    },
    "PADRAO": {
        "SA": {
        "TIER S": [
            { id_time: "BH", nome_time: "Bounty Hunters", jogadores: [ { nick: "Wesley", tag: "#PLLRJC2V" }, { nick: "Prozy", tag: "#GYCYCLRJL" }, { nick: "Portox", tag: "#YGQYGCR" } ] },
            { id_time: "RED", nome_time: "RED CANIDS", jogadores: [ { nick: "Jubileubr", tag: "#GVYLVUGR" }, { nick: "CAUEBR", tag: "#JQ8L0YYL" }, { nick: "Mohtep", tag: "#R2LR2QLG" } ] }
        ],
        "TIER A": [
            { id_time: "LOUD", nome_time: "LOUD", jogadores: [ { nick: "KaioDog", tag: "#GGUQCG0G" }, { nick: "FireCrow", tag: "#JQ8LLLY" }, { nick: "Edinho", tag: "#QJULVGU" } ] },
            { id_time: "OS", nome_time: "OLIMPO SQUAD", jogadores: [ { nick: "Golden", tag: "#9QCJPL20" }, { nick: "Brabao", tag: "#L9PQUV0YC" }, { nick: "Pekka", tag: "#JVRCVJ9Q" } ] },
            { id_time: "GLXY", nome_time: "GALAXY", jogadores: [ { nick: "Doritos🐉", tag: "#202GJJR28" }, { nick: "Derpp🐰ᩚ", tag: "#2QG9LQQC8Y" }, { nick: "IceCrow", tag: "#9CPYUCGQC" } ] },
            { id_time: "SKC", nome_time: "SKCalalas SA", jogadores: [ { nick: "Kr ;)", tag: "#PR0P8QVQ" }, { nick: "Rhz", tag: "#89PVJG9R0" }, { nick: "Juan Carlos", tag: "#PR9U2JL" } ] },
            { id_time: "ENO", nome_time: "ENOSIS", jogadores: [ { nick: "Magic🎩", tag: "#2QCCC29QV" }, { nick: "REI DO FUT", tag: "#RVL0RPR9" }, { nick: "Fantas🌖", tag: "#PU20LUCQG" } ] },
            { id_time: "OCX", nome_time: "OCX DIVISION", jogadores: [ { nick: "FireMirillo", tag: "#2GV09VJJP" }, { nick: "Satisfiyer", tag: "#PLJ8VQY2C" }, { nick: "Star Lipi", tag: "#2UQCCG92VG" } ] }
        ],
        "TIER B": [
            { id_time: "CB", nome_time: "CRECHE BRAWL", jogadores: [ { nick: "Tilo", tag: "#80VLPJCCC" }, { nick: "Bielz", tag: "#9Q22C88V8" }, { nick: "Yichy", tag: "#2LVGCJ2UQR" } ] },
            { id_time: "ZRT", nome_time: "ZURITA GANG", jogadores: [ { nick: "Jxcccr", tag: "#820JCJJG" }, { nick: "Exic", tag: "#RCYQUJU0" }, { nick: "", tag: "#" } ] },
            { id_time: "LVL", nome_time: "LEVEL ESPORTS", jogadores: [ { nick: "Deykonn", tag: "#GJPVYUQG" }, { nick: "B4st", tag: "#2CJ0RCJ" }, { nick: "Todd", tag: "#22PGQU98R" } ] }
        ],
        "TIER B-/C+": [
            { id_time: "HAWK", nome_time: "RED HAWK", jogadores: [ { nick: "BeBaxo", tag: "#2YRRL8GG2" }, { nick: "Marcellus", tag: "#9J0R0GQL" }, { nick: "Migz Labubu", tag: "#82P9JCJV8" } ] },
            { id_time: "LVLA", nome_time: "LEVEL ESPORTS ACADEMY", jogadores: [ { nick: "JoeFav", tag: "#VQ8YP9C0" }, { nick: "Levi", tag: "#YQVPY0J9" }, { nick: "xJnn", tag: "#GLQG9CU20" } ] },
            { id_time: "AG", nome_time: "AG ESPORTS", jogadores: [ { nick: "Lion", tag: "#8OYUV29GR" }, { nick: "Bieel", tag: "#9JVUGR2JG" }, { nick: "Brennox🎩", tag: "#LLCURQVY2" }, { nick: "Puda", tag: "#829QUYGPO" } ] },
            { id_time: "JPFC", nome_time: "JAPÃO FC ESPORTS", jogadores: [ { nick: "Azuri", tag: "#YCUGURU89" }, { nick: "Raze", tag: "#2GP98PQOG" }, { nick: "Esoteric", tag: "#8C8988222" } ] }
        ]
        },
        "NA": {
        "TIER S": [
            { id_time: "RLM", nome_time: "ONLY REALM", jogadores: [ { nick: "Bobby", tag: "#LVRRYPV" }, { nick: "Patch", tag: "#RLLRJ2" }, { nick: "Sans", tag: "#QUYCVC2" } ] },
            { id_time: "TRB", nome_time: "TRIBE GAMING", jogadores: [ { nick: "Lxffy", tag: "#82RCQCVG" }, { nick: "RBM", tag: "#U9GC8G02" }, { nick: "Diegogamer", tag: "#QLCJGQUP" } ] }
        ],
        "TIER A": [
            { id_time: "TE", nome_time: "TEAM ELEKTROS", jogadores: [ { nick: "Snoiy", tag: "#YUJ8PJ0LR" }, { nick: "Memxn", tag: "#PJPPY9LRC" }, { nick: "Doin", tag: "#8CRU0PQRQ" } ] },
            { id_time: "HML", nome_time: "F/A HOMELESS", jogadores: [ { nick: "Tyrant", tag: "#VPVLG2" }, { nick: "Xemp", tag: "#2P9CJVGJ8" }, { nick: "Ducky", tag: "#20P2GP99" } ] },
            { id_time: "NOVA", nome_time: "NOVA", jogadores: [ { nick: "PaiN", tag: "#GVLRUG9Q" }, { nick: "Roledu", tag: "#LPQQLYL2" }, { nick: "Kiritom", tag: "#LU8C9YJU" } ] },
            { id_time: "VTC", nome_time: "VATIC", jogadores: [ { nick: "Ezlivi", tag: "#QURVLPG" }, { nick: "Belal", tag: "#Q2VCLG9Y9" }, { nick: "Duckie", tag: "#22JR2JLYC" } ] },
            { id_time: "LGCY", nome_time: "LEGACY", jogadores: [ { nick: "Rafiki", tag: "#R9CCLP8Q" }, { nick: "Zoulan", tag: "#LYR0Q9C" }, { nick: "Zeus", tag: "#2Q028GQQP" } ] },
            { id_time: "VIC", nome_time: "VIC", jogadores: [ { nick: "OG", tag: "#28LUY98" }, { nick: "Juice", tag: "#RP0UL9QUG" }, { nick: "SecondBest", tag: "#PVQ9QUY" } ] },
            { id_time: "VICD", nome_time: "VIC Day", jogadores: [ { nick: "Vegeta", tag: "#JJ09PC0P" }, { nick: "Tacos", tag: "#GCJCRVQ8" }, { nick: "Chino", tag: "#VJUQ0Y" } ] }
        ],
        "TIER B": [
            { id_time: "RLMA", nome_time: "ONLY REALM Academy", jogadores: [ { nick: "Winq", tag: "#8UL0U08V" }, { nick: "Nerf", tag: "#9YYUPGJ2V" }, { nick: "Juni", tag: "#PL0GRVJRJ" } ] },
            { id_time: "PFZ", nome_time: "PFZ", jogadores: [ { nick: "Squeezy", tag: "#R80QRP0G" }, { nick: "Diegofr", tag: "#8CC2CL8Q" }, { nick: "Alyanys", tag: "#2LQ0RGCRU" } ] },
            { id_time: "ENONA", nome_time: "ENOSIS NA", jogadores: [ { nick: "David", tag: "#88PL8L2JC" }, { nick: "GN", tag: "#9GPQR8CGL" }, { nick: "Razuen", tag: "#8Q2QUV00J" } ] }
        ]
        },
        "EMEA": {
        "TIER S": [
            { id_time: "FUT", nome_time: "FUT ESPORTS", jogadores: [ { nick: "AngelBoy", tag: "#9PCV9L982" }, { nick: "Guesti", tag: "#2R0JLJJ9PP" }, { nick: "Nob", tag: "#P2808PRC" } ] },
            { id_time: "HMBLE", nome_time: "HMBLE", jogadores: [ { nick: "Symantec", tag: "#YQUCCJ2" }, { nick: "BosS", tag: "#V89Y2GP0" }, { nick: "Lukii", tag: "#8V92UYCJ" } ] }
        ],
        "TIER A": [
            { id_time: "KUMA", nome_time: "KUMA", jogadores: [ { nick: "Dompe", tag: "#2208QGGGL" }, { nick: "Mine", tag: "#V888YPGU" }, { nick: "Nes", tag: "#Q808R2CV" } ] },
            { id_time: "NAVI", nome_time: "NAVI", jogadores: [ { nick: "Enraged", tag: "#80PVPCC29" }, { nick: "GeRo", tag: "#2VJCCCQGP" }, { nick: "Drage", tag: "#J089RQ" } ] },
            { id_time: "MZP", nome_time: "MZP", jogadores: [ { nick: "Decaii", tag: "#2Y822YJYJC" }, { nick: "Ćiro", tag: "#2RR2RU8UL" }, { nick: "LeNain", tag: "#20L88L2J" } ] },
            { id_time: "SK", nome_time: "SK GAMING", jogadores: [ { nick: "Ope", tag: "#9LVUC2PY" }, { nick: "Yoshi825", tag: "#CJV2PJ0R" }, { nick: "Yoko", tag: "#29VRJU08C" } ] },
            { id_time: "TH", nome_time: "TEAM HERETICS", jogadores: [ { nick: "IKaoss", tag: "#PCPRPJV" }, { nick: "Marco", tag: "#Q22ULY9JY" }, { nick: "Zimon", tag: "#22CL00PG0" } ] },
            { id_time: "TTM", nome_time: "REPLY TOTEM", jogadores: [ { nick: "Maru", tag: "#2Q892QVU" }, { nick: "Joker", tag: "#9JCG0VY8U" }, { nick: "Maury", tag: "#82RGU8PR" } ] },
            { id_time: "NOVO", nome_time: "NOVO ESPORTS", jogadores: [ { nick: "Filippo", tag: "#9PQQ8GQQ" }, { nick: "MeOw", tag: "#90JCYPQU" }, { nick: "Jus", tag: "#JJ92RGPL" } ] },
            { id_time: "BIG", nome_time: "BIG", jogadores: [ { nick: "Salty", tag: "#PLV89CGP" }, { nick: "Arthur🥥", tag: "#9RVPL0Q0P" }, { nick: "Melih🥥", tag: "#GLPJRCLYL" } ] }
        ],
        "TIER B": [
            { id_time: "REV", nome_time: "REVERSO HIVE", jogadores: [ { nick: "Fayelo", tag: "#LLV82LQPU" }, { nick: "Ethan", tag: "#2Y20JR8CQ" }, { nick: "Natrix", tag: "#CJ9YRGGC" } ] },
            { id_time: "TLB", nome_time: "TALENTS LAB", jogadores: [ { nick: "Yei Yei", tag: "#8RVLRVYYP" }, { nick: "Agachi", tag: "#YYUG20PQV" }, { nick: "Stas", tag: "#9LYQR9QC" } ] }
        ]
        },
        "EA": {
        "TIER S": [
            { id_time: "CR", nome_time: "CRAZY RACCOON", jogadores: [ { nick: "Tensai", tag: "#9ULYPV8" }, { nick: "Milkreo", tag: "#20C0LL00" }, { nick: "Moya", tag: "#UR2UL8YR" } ] },
            { id_time: "ZETA", nome_time: "ZETA DIVISION", jogadores: [ { nick: "Battoman", tag: "#P0Y8JGL0U" }, { nick: "Sizuku", tag: "#P90RJQ8C" }, { nick: "Sitetampo", tag: "#8Y98Q8U" } ] }
        ],
        "TIER A": [
            { id_time: "SKCEA", nome_time: "SKC EA", jogadores: [ { nick: "Kuru", tag: "#J99YU9QY" }, { nick: "Ghost T", tag: "#2CJJJGUJ20" }, { nick: "Naipishu", tag: "#2P0V0CQQ2" } ] },
            { id_time: "IGM", nome_time: "IGNUM", jogadores: [ { nick: "Shigemyon", tag: "#2RQQ9PGC" }, { nick: "Drake", tag: "#2CJG2GGCGP" }, { nick: "Nyade", tag: "2UQVY2JL2V#" } ] },
            { id_time: "AXIS", nome_time: "AXIS", jogadores: [ { nick: "Terry", tag: "#LJ0288PRG" }, { nick: "Yume", tag: "#PJ80QPVL2" }, { nick: "Menmi", tag: "#QCLV9CL" } ] },
            { id_time: "RVL", nome_time: "RIVAL", jogadores: [ { nick: "Yutapin", tag: "#82CJYJPG2" }, { nick: "Ryohei", tag: "#82PQUPGU0" }, { nick: "Totoro", tag: "#2ULLCRYJ2Y" } ] },
            { id_time: "RC", nome_time: "REJECT", jogadores: [ { nick: "Melty", tag: "#8J9GUJJVY" }, { nick: "Levi", tag: "#29UGLJV2G" }, { nick: "Shu", tag: "#2G0RRLU2R" } ] },
            { id_time: "FL", nome_time: "FENNEL", jogadores: [ { nick: "Achapi", tag: "#28PU0P9L0" }, { nick: "Ken-G", tag: "#2282LR0YG" }, { nick: "I see", tag: "#8Y2Y0GYYG" } ] },
            { id_time: "INS", nome_time: "INSOMNIA", jogadores: [ { nick: "Koga", tag: "#28VP0G808" }, { nick: "Wahochi", tag: "#80YVJGRY" }, { nick: "Jene", tag: "#8GUPLYY" } ] },
            { id_time: "FZ", nome_time: "FRENZY", jogadores: [ { nick: "Toridesu", tag: "#89UUQLJCC" }, { nick: "Danshari", tag: "#99GGUPY2U" }, { nick: "Ferkel", tag: "#CV9Y9VPP" } ] },
            { id_time: "F0", nome_time: "FAZE ZERO", jogadores: [ { nick: "Rennosuke", tag: "#8R0JY2UJ2" }, { nick: "Telpny", tag: "#9GJ8GYCY2" }, { nick: "Mira", tag: "#88LLQGP0Q" } ] }
        ]
        }
    }
};

// =====================================================================================
// HELPERS DE ROSTERS / MD3 — cópia exata do app.js
// =====================================================================================
// Mesma lógica do app.js: usa window.REGIAO_ATUAL se definido.
// O geral.html define window.REGIAO_ATUAL = "ALL" — usamos "ALL" como padrão
// para que os dados do draft batam com os do geral.html sem filtro de região.
let _DRAFT_REGIAO = (typeof window !== 'undefined' && window.REGIAO_ATUAL)
    ? window.REGIAO_ATUAL.toUpperCase() : "ALL";
// Região dos dados escolhida no menu inicial (SA, NA, EMEA, EA, CN ou ALL).
window.BSC_DRAFT_REGIAO = function(regiao) {
    _DRAFT_REGIAO = String(regiao || 'ALL').toUpperCase();
    if (typeof _csvCarregado !== 'undefined' && _csvCarregado && _draftDadosBrutos.length) {
        _processarECondensarCSV(_draftDadosBrutos);   // recalcula estatísticas só com a região escolhida
    }
};

let _draftConfiguracaoTimes = JSON.parse(JSON.stringify(_DRAFT_ROSTERS_POR_DATA["PADRAO"]));

// Réplica exata de isTimeDaRegiaoAtual do app.js
function _draftIsTimeDaRegiao(id) {
    if (_DRAFT_REGIAO === "ALL") {
        for (let reg in _draftConfiguracaoTimes) {
            for (let tier in _draftConfiguracaoTimes[reg]) {
                if (_draftConfiguracaoTimes[reg][tier].find(t => t.id_time === id)) return true;
            }
        }
        return false;
    }
    let reg = _draftConfiguracaoTimes[_DRAFT_REGIAO];
    if (!reg) return false;
    for (let tier in reg) {
        if (reg[tier].find(t => t.id_time === id)) return true;
    }
    return false;
}

function _draftParseDateBR(dataStr) {
    if (!dataStr) return 0;
    try {
        let p = dataStr.split(' '), dp = p[0].split('/');
        let t = p[1] ? p[1].split(':') : [0,0,0];
        return new Date(dp[2], dp[1]-1, dp[0], t[0], t[1], t[2]).getTime();
    } catch(e) { return 0; }
}

function _draftEncontrarTimePorRoster(tagsArray) {
    for (let reg in _draftConfiguracaoTimes) {
        for (let tier in _draftConfiguracaoTimes[reg]) {
            if (tier === "TIER ?") continue;
            for (let team of _draftConfiguracaoTimes[reg][tier]) {
                let matchCount = 0;
                team.jogadores.forEach(j => { if (tagsArray.includes(j.tag)) matchCount++; });
                if (matchCount >= 2) return { id: team.id_time, nome: team.nome_time, regiao: reg };
            }
        }
    }
    return null;
}

function _draftIsTimeCadastrado(id) {
    // Verifica em TODAS as regiões (usado apenas internamente para UNK)
    for (let reg in _draftConfiguracaoTimes) {
        for (let tier in _draftConfiguracaoTimes[reg]) {
            if (_draftConfiguracaoTimes[reg][tier].find(t => t.id_time === id)) return true;
        }
    }
    return false;
}

function _draftTimeRosterCompleto(tagsDaPartida, idTime) {
    if (!idTime) return false;
    if (idTime.toUpperCase().startsWith('UNK')) return true;
    for (let reg in _draftConfiguracaoTimes) {
        for (let tier in _draftConfiguracaoTimes[reg]) {
            if (tier === "TIER ?") continue;
            let time = _draftConfiguracaoTimes[reg][tier].find(t => t.id_time === idTime);
            if (time) {
                let tagsRoster = time.jogadores.map(j => j.tag).filter(t => t && t !== '#');
                if (tagsRoster.length < 3) return false;
                let matchCount = tagsDaPartida.filter(t => tagsRoster.includes(t)).length;
                return matchCount === 3;
            }
        }
    }
    return false;
}

function _draftProcessarTimesDesconhecidos(dados) {
    if (!_draftConfiguracaoTimes["ALL"]) _draftConfiguracaoTimes["ALL"] = {};
    _draftConfiguracaoTimes["ALL"]["TIER ?"] = [];
    // Para cada região
    for (let reg in _draftConfiguracaoTimes) {
        if (!_draftConfiguracaoTimes[reg]["TIER ?"]) _draftConfiguracaoTimes[reg]["TIER ?"] = [];
    }

    const mapUNK = new Map();
    let counter = 1;
    let pMap = {};

    dados.forEach(r => {
        if (!pMap[r.id_partida]) pMap[r.id_partida] = { tagsA: [], tagsB: [], tA: null, tB: null };
        if (pMap[r.id_partida].tagsA.length < 3 && (pMap[r.id_partida].tA === null || pMap[r.id_partida].tA === r.id_time)) {
            pMap[r.id_partida].tagsA.push(r.player_tag); pMap[r.id_partida].tA = r.id_time;
        } else {
            pMap[r.id_partida].tagsB.push(r.player_tag); pMap[r.id_partida].tB = r.id_time;
        }
    });

    dados.forEach(linha => {
        let isKnown = _draftEncontrarTimePorRoster([linha.player_tag]);
        if (!isKnown && linha.id_players && linha.name_players && linha.player_tag) {
            const ids = linha.id_players.split(';'), names = linha.name_players.split(';');
            const pIdx = ids.indexOf(linha.player_tag);
            if (pIdx !== -1) {
                const sIdx = pIdx < 3 ? 0 : 3;
                const tTags = ids.slice(sIdx, sIdx + 3), tNames = names.slice(sIdx, sIdx + 3);
                if (tTags.length === 3 && !tTags.includes("None") && !tTags.includes("")) {
                    let teamReg = _draftEncontrarTimePorRoster(tTags);
                    if (teamReg) {
                        linha.id_time = teamReg.id; linha.nome_time = teamReg.nome;
                    } else {
                        let opTags = (sIdx < 3) ? pMap[linha.id_partida].tagsB : pMap[linha.id_partida].tagsA;
                        let opTeam = _draftEncontrarTimePorRoster(opTags);
                        if (opTeam) {
                            const sig = tTags.slice().sort().join('_');
                            if (!mapUNK.has(sig)) {
                                const nId = `UNK${counter}`, nName = `Unknow ${counter}`;
                                mapUNK.set(sig, { id: nId, nome: nName });
                                // Adiciona em ALL para isTimeCadastrado funcionar
                                if (!_draftConfiguracaoTimes["ALL"]) _draftConfiguracaoTimes["ALL"] = {};
                                if (!_draftConfiguracaoTimes["ALL"]["TIER ?"]) _draftConfiguracaoTimes["ALL"]["TIER ?"] = [];
                                _draftConfiguracaoTimes["ALL"]["TIER ?"].push({
                                    id_time: nId, nome_time: nName,
                                    jogadores: [ { nick: tNames[0], tag: tTags[0] }, { nick: tNames[1], tag: tTags[1] }, { nick: tNames[2], tag: tTags[2] } ]
                                });
                                counter++;
                            }
                            const gen = mapUNK.get(sig);
                            linha.id_time = gen.id; linha.nome_time = gen.nome;
                        }
                    }
                }
            }
        }
    });
}

function _draftEstruturarMD3(dadosPeriodo) {
    let rawMatches = {};
    dadosPeriodo.forEach(r => {
        if (!rawMatches[r.id_partida]) rawMatches[r.id_partida] = [];
        rawMatches[r.id_partida].push(r);
    });

    let partidasEstruturadas = [];
    Object.values(rawMatches).forEach(linhas => {
        if (linhas.length < 6) return;
        let t0 = linhas.slice(0,3), t1 = linhas.slice(3,6);
        let t0Id = t0[0].id_time, t1Id = t1[0].id_time;
        // Réplica exata do app.js: filtra pela região atual (SA por padrão)
        if (_DRAFT_REGIAO !== "ALL" && !_draftIsTimeDaRegiao(t0Id) && !_draftIsTimeDaRegiao(t1Id)) return;
        partidasEstruturadas.push({
            id: linhas[0].id_partida, modo: linhas[0].modo, mapa: linhas[0].mapa,
            tAId: t0Id, tBId: t1Id, tANome: t0[0].nome_time, tBNome: t1[0].nome_time,
            tagsA: t0.map(p => p.player_tag), tagsB: t1.map(p => p.player_tag),
            vencedor: parseInt(t0[0].win) === 1 ? t0Id : t1Id,
            timestamp: _draftParseDateBR(linhas[0].data_adicao),
            dataFormatada: linhas[0].data_adicao,
            tipo: linhas[0].tipo || 'scrim',
            linhasOriginais: linhas
        });
    });

    let scrims = [];
    partidasEstruturadas.sort((a,b) => a.timestamp - b.timestamp).forEach(partida => {
        if (!_draftTimeRosterCompleto(partida.tagsA, partida.tAId) || !_draftTimeRosterCompleto(partida.tagsB, partida.tBId)) return;
        let chaveTimes = [partida.tAId, partida.tBId].sort().join(' VS ');
        let scrimExistente = scrims.find(s => s.chave === chaveTimes && (partida.timestamp - s.ultimoUpdate) <= (2 * 60 * 60 * 1000));
        if (scrimExistente) {
            scrimExistente.sets.push(partida); scrimExistente.ultimoUpdate = partida.timestamp;
        } else {
            scrims.push({ chave: chaveTimes, tAId: partida.tAId, tBId: partida.tBId, inicio: partida.timestamp, ultimoUpdate: partida.timestamp, sets: [partida] });
        }
    });

    let dadosMD3Condensados = [];
    scrims.forEach(scrim => {
        let currentSets = [], winsA = 0, winsB = 0;
        const fecharRound = (setsDoRound) => {
            if (setsDoRound.length === 0) return;
            let vencedorRound = winsA > winsB ? scrim.tAId : scrim.tBId;
            setsDoRound[0].linhasOriginais.forEach(linha => {
                let novaLinha = Object.assign({}, linha);
                novaLinha.win = (novaLinha.id_time === vencedorRound) ? "1" : "0";
                dadosMD3Condensados.push(novaLinha);
            });
        };
        scrim.sets.forEach(set => {
            if (currentSets.length > 0 && currentSets[0].mapa !== set.mapa) {
                fecharRound(currentSets); currentSets = []; winsA = 0; winsB = 0;
            }
            currentSets.push(set);
            if (set.vencedor === scrim.tAId) winsA++; else if (set.vencedor === scrim.tBId) winsB++;
            if (winsA === 2 || winsB === 2) {
                fecharRound(currentSets); currentSets = []; winsA = 0; winsB = 0;
            }
        });
        if (currentSets.length > 0) fecharRound(currentSets);
    });

    return dadosMD3Condensados;
}

// =====================================================================================
// CARREGAMENTO AUTÔNOMO DO CSV + CONDENSAÇÃO MD3
// =====================================================================================
let _draftDadosBrutos = [];
let _draftDadosCondensados = [];   // ← dados processados como no geral.html
let _csvCarregado = false;
let _csvCarregando = false;
let _cbsAposCSV = [];
let _cacheDadosBrawlers = {};
let _cacheDataRef = null;

// O histórico agora é protegido (data/historico_bruto.enc) e lido via BSC_DADOS (bsc-dados.js).
const _CSV_PATHS = ['data/historico_bruto.enc'];

// Prioriza window.dadosFiltrados (publicado pelo app.js na mesma página).
// Quando o draft.html roda sem o app.js, usa os dados processados localmente.
function _getDadosBrutos() {
    if (window.dadosFiltrados && window.dadosFiltrados.length > 0) return window.dadosFiltrados;
    if (_draftDadosCondensados.length > 0) return _draftDadosCondensados;
    return [];
}

function _processarECondensarCSV(rawData) {
    _draftDadosBrutos = rawData;
    // Inicializa rosters com PADRAO (equivalente a "Todos" no filtro do geral.html)
    _draftConfiguracaoTimes = JSON.parse(JSON.stringify(_DRAFT_ROSTERS_POR_DATA["PADRAO"]));
    // Processa times desconhecidos (cria UNK para adversários de times cadastrados)
    _draftProcessarTimesDesconhecidos(_draftDadosBrutos);
    // Réplica do filterFn do app.js com todos os filtros em "Todos":
    // só passa rows onde id_time pertence à região atual
    const dadosFiltradosPorRegiao = _draftDadosBrutos.filter(r => _draftIsTimeDaRegiao(r.id_time));
    // Condensa em MD3
    _draftDadosCondensados = _draftEstruturarMD3(dadosFiltradosPorRegiao);
    // Invalida cache
    _cacheDadosBrawlers = {}; _cacheDataRef = null;
}

function _dispararCarregamentoCSV(idx) {
    idx = idx || 0;
    if (_csvCarregado || _csvCarregando) return;
    if (typeof Papa === 'undefined') {
        if (!document.getElementById('_papaparse_draft')) {
            const s = document.createElement('script');
            s.id = '_papaparse_draft';
            s.src = 'https://cdnjs.cloudflare.com/ajax/libs/PapaParse/5.4.1/papaparse.min.js';
            s.onload = () => _dispararCarregamentoCSV(idx);
            (document.head || document.documentElement).appendChild(s);
        } else {
            setTimeout(() => _dispararCarregamentoCSV(idx), 100);
        }
        return;
    }
    _csvCarregando = true;
    BSC_DADOS.papaHistorico({
        header: true, skipEmptyLines: true,
        complete: function(results) {
            if (results.data && results.data.length > 0 && results.data[0].pick !== undefined) {
                _processarECondensarCSV(results.data);
                _csvCarregado = true; _csvCarregando = false;
                _cbsAposCSV.forEach(fn => { try { fn(); } catch(e) {} });
                _cbsAposCSV = [];
            } else if (idx + 1 < _CSV_PATHS.length) {
                _csvCarregando = false;
                _dispararCarregamentoCSV(idx + 1);
            } else {
                _csvCarregado = true; _csvCarregando = false;
                _cbsAposCSV.forEach(fn => { try { fn(); } catch(e) {} });
                _cbsAposCSV = [];
            }
        },
        error: function() {
            if (idx + 1 < _CSV_PATHS.length) {
                _csvCarregando = false;
                _dispararCarregamentoCSV(idx + 1);
            } else {
                _csvCarregado = true; _csvCarregando = false;
                _cbsAposCSV.forEach(fn => { try { fn(); } catch(e) {} });
                _cbsAposCSV = [];
            }
        }
    });
}

function carregarCSVDraft(callback) {
    if (_csvCarregado || _getDadosBrutos().length > 0) { if (callback) callback(); return; }
    if (callback) _cbsAposCSV.push(callback);
    _dispararCarregamentoCSV(0);
}

// Dispara imediatamente — não espera DOMContentLoaded
_dispararCarregamentoCSV(0);

// --- CONFIGURAÇÃO DE MAPAS ---
const MAPAS_ALVO = {
    "Brawl Ball": ["Super Beach", "Pinhole Punt", "Sneaky Fields", "Triple Dribble", "Pinball Dreams", "Beach Ball"],
    "Bounty": ["Shooting Star", "Hideout", "Layer Cake", "Dry Season"],
    "Heist": ["Hot Potato", "Safe Zone", "Bridge Too Far", "Pit Stop", "Kaboom Canyon"],
    "Knockout": ["Goldarm Gulch", "Belle's Rock", "Out in the Open", "New Horizons"],
    "Hot Zone": ["Ring of Fire", "Dueling Beetles", "Open Business"],
    "Gem Grab": ["Hard Rock Mine", "Double Swoosh", "Deathcap Trap", "Gem Fort", "Crystal Arcade"]
};
window.BSC_DRAFT_MAP_OPTIONS=MAPAS_ALVO;

// =====================================================================================
// CÁLCULO DINÂMICO — lê window.dadosBrutos (preenchido pelo app.js via PapaParse)
// =====================================================================================

/**
 * Retorna brawlers do mapa ordenados por WR% (mínimo MIN_PICKS picks).
 * Usa window.dadosBrutos que o app.js já carregou do CSV.
 */
/**
 * Calcula TOP N brawlers para um mapa/modo — lógica idêntica às tabelas do geral.html:
 *   - Filtra por modo E mapa (quando modoAtual fornecido)
 *   - Ordena por picks desc (como as tabelas), depois WR% como desempate
 *   - minPicks: mínimo de picks para entrar (padrão 1)
 */
function calcularMetaMapa(nomeMapa, minPicks = 1, modoAtual = null) {
    const dados = _getDadosBrutos();
    if (!dados || dados.length === 0) return [];

    const stats = {};
    dados.forEach(row => {
        const mapa = (row.mapa || '').trim();
        const pick = (row.pick || '').trim().toUpperCase();
        const modo = (row.modo || '').trim();
        if (!pick) return;
        if (normalizarChaveDraft(mapa) !== normalizarChaveDraft(nomeMapa)) return;
        // Se modo fornecido, filtra pelo modo também (igual às tabelas do geral.html)
        if (modoAtual && normalizarChaveDraft(modo) !== normalizarChaveDraft(modoAtual)) return;
        if (!stats[pick]) stats[pick] = { picks: 0, wins: 0 };
        stats[pick].picks++;
        if (parseInt(row.win) === 1) stats[pick].wins++;
    });

    return Object.entries(stats)
        .filter(([, s]) => s.picks >= minPicks)
        .sort((a, b) => {
            // Primário: picks desc (como as tabelas do geral.html)
            if (b[1].picks !== a[1].picks) return b[1].picks - a[1].picks;
            // Desempate: WR% desc
            return (b[1].wins / b[1].picks) - (a[1].wins / a[1].picks);
        })
        .map(([nome, s]) => ({ nome, picks: s.picks, wins: s.wins, wr: (s.wins / s.picks) * 100 }));
}

/**
 * Calcula dados completos de um brawler igual ao renderizarDetalhesBrawler() do app.js.
 * Retorna { totalPicks, wins, wrGeral, topMapas, countersTop, counteradosTop, sinergiasTop }
 */
function calcularDadosBrawler(brawlerNome) {
    const dados = _getDadosBrutos();
    if (!dados || dados.length === 0) return null;

    const brawlerUpper = brawlerNome.toUpperCase();
    const partidasDeste = dados.filter(r => (r.pick || '').trim().toUpperCase() === brawlerUpper);
    const totalPicks = partidasDeste.length;
    if (totalPicks === 0) return null;

    const wins = partidasDeste.filter(r => parseInt(r.win) === 1).length;
    const wrGeral = ((wins / totalPicks) * 100).toFixed(1);

    // Top 3 mapas
    const mapasStats = {};
    partidasDeste.forEach(r => {
        const m = (r.mapa || '').trim();
        if (!m) return;
        if (!mapasStats[m]) mapasStats[m] = { picks: 0, wins: 0 };
        mapasStats[m].picks++;
        if (parseInt(r.win) === 1) mapasStats[m].wins++;
    });
    const topMapas = Object.entries(mapasStats)
        .sort((a, b) => b[1].picks - a[1].picks)
        .slice(0, 3);

    // Counters e Sinergias (lógica idêntica ao app.js)
    const statsContra = {}, statsSinergia = {};
    const idsPartidas = [...new Set(partidasDeste.map(r => r.id_partida))];

    idsPartidas.forEach(id => {
        const todosNaPartida = dados.filter(r => r.id_partida === id);
        const brawlerRows = todosNaPartida.filter(r => (r.pick || '').trim().toUpperCase() === brawlerUpper);
        brawlerRows.forEach(meRow => {
            const timeDoBrawler = meRow.id_time;
            const ganhou = parseInt(meRow.win) === 1;
            todosNaPartida.forEach(p => {
                const pName = (p.pick || '').trim().toUpperCase();
                if (!pName) return;
                if (p.id_time !== timeDoBrawler) {
                    if (!statsContra[pName]) statsContra[pName] = { matches: 0, bwWins: 0, bwLosses: 0 };
                    statsContra[pName].matches++;
                    if (ganhou) statsContra[pName].bwWins++; else statsContra[pName].bwLosses++;
                } else if (pName !== brawlerUpper) {
                    if (!statsSinergia[pName]) statsSinergia[pName] = { matches: 0, bwWins: 0 };
                    statsSinergia[pName].matches++;
                    if (ganhou) statsSinergia[pName].bwWins++;
                }
            });
        });
    });

    const matchups = Object.entries(statsContra)
        .map(([nome, s]) => ({
            nome,
            matches: s.matches,
            wins: s.bwWins,
            losses: s.bwLosses,
            wr: (s.bwWins / s.matches) * 100,
            pr: (s.matches / totalPicks) * 100
        }))
        .filter(m => m.matches >= 1);

    const countersTop    = [...matchups].filter(m => m.wr >= 50).sort((a, b) => b.matches - a.matches).slice(0, 5);
    const counteradosTop = [...matchups].filter(m => m.wr  < 50).sort((a, b) => b.matches - a.matches).slice(0, 5);
    const sinergiasTop   = Object.entries(statsSinergia)
        .map(([nome, s]) => ({ nome, matches: s.matches, wins: s.bwWins, wr: (s.bwWins / s.matches) * 100, pr: (s.matches / totalPicks) * 100 }))
        .filter(m => m.matches >= 1)
        .sort((a, b) => b.matches - a.matches)
        .slice(0, 5);

    // Também expõe bomContra/ruimContra/sinergias como arrays simples para a análise final
    return {
        totalPicks, wins, wrGeral,
        topMapas,
        countersTop, counteradosTop, sinergiasTop,
        bomContra:  countersTop.map(c => c.nome),
        ruimContra: counteradosTop.map(c => c.nome),
        sinergias:  sinergiasTop.map(c => c.nome)
    };
}

// obterDadosBrawlerDinamico — usa cache declarado no topo
function obterDadosBrawlerDinamico(nome) {
    if (!nome) return null;
    const key = nome.toUpperCase();
    const dadosAtual = _getDadosBrutos();

    // Invalida cache quando o array de dados mudar de referência
    if (dadosAtual !== _cacheDataRef) {
        _cacheDadosBrawlers = {};
        _cacheDataRef = dadosAtual;
    }

    if (!(key in _cacheDadosBrawlers)) {
        _cacheDadosBrawlers[key] = calcularDadosBrawler(nome);
    }
    return _cacheDadosBrawlers[key];
}

// Helper de normalização de chave (igual ao do app.js)
function normalizarChaveDraft(str) {
    if (!str) return '';
    return str.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
}

// =====================================================================================
// LISTA DE BRAWLERS
// =====================================================================================
const BRAWLERS = ["Damian", "8-Bit", "Alli", "Amber", "Angelo", "Ash", "Barley", "Bea", "Belle", "Berry", "Bibi", "Bo", "Bolt", "Bonnie", "Brock", "Bull", "Buster", "Buzz", "Byron", "Carl", "Charlie", "Chester", "Chuck", "Clancy", "Colette", "Colt", "Cordelius", "Cosmo", "Crow", "Darryl", "Doug", "Draco", "Dynamike", "Edgar", "El Primo", "Emz", "Eve", "Fang", "Finx", "Frank", "Gale", "Gene", "Gigi", "Glowy", "Gray", "Griff", "Grom", "Gus", "Hank", "Jacky", "Jae Yong", "Janet", "Jessie", "Juju", "Kaze", "Kenji", "Kit", "Larry & Lawrie", "Leon", "Lily", "Lola", "Lou", "Lumi", "Maisie", "Mandy", "Max", "Meeple", "Meg", "Melodie", "Mico", "Mina", "Moe", "Mortis", "Mr.P", "Najia", "Nani", "Nita", "Nori", "Ollie", "Otis", "Pam", "Pearl", "Penny", "Pierce", "Piper", "Poco", "R-T", "Rico", "Rosa", "Ruffs", "Sam", "Sandy", "Shade", "Shelly", "Sirius", "Spike", "Sprout", "Squeak", "Stu", "Surge", "Starr Nova", "Tara", "Thunder Frogs", "Tick", "Trunk", "Vince", "Wendy", "Willow", "Ziggy"].sort();

// =====================================================================================
// ESTADO DO DRAFT
// =====================================================================================
let currentStep = 0, firstPick = 'blue', draftOrder = [], picksVermelhos = [], picksAzuis = [], preSelected = null;
let modoEscolhido = null, mapaEscolhido = null;
let draftIniciado = false, draftFinalizado = false;

// selected: apenas PICKS confirmados
// bansBlueSel / bansRedSel: bans de cada time — o mesmo brawler PODE aparecer nos dois
let selected = [];
let bansBlueSel = [];
let bansRedSel  = [];

// --- ESTADO DO TIMER ---
let fases = [];
let faseAtualIdx = 0;
let tempoRestante = 30;
let timerInterval = null;

// =====================================================================================
// HELPERS
// =====================================================================================
function limparNome(nome) { return !nome ? "" : nome.toLowerCase().replace(/[^a-z0-9]/g, ''); }

// Usa os retratos e pins fornecidos pelo catálogo BrawlAPI/Brawlify.
function urlImagemBrawler(id) {
    const key=limparNome(id);
    try {
        const cls=window.BSC_BRAWLER_CLASS;
        if(cls&&typeof cls.pin==='function'){
            const pin=cls.pin(id);if(pin)return pin;
        }
        const assets=window.BSC_ASSETS;
        if(assets&&typeof assets.pin==='function'){
            const pin=assets.pin(id);if(pin)return pin;
        }
        if(assets&&typeof assets.brawler==='function'){
            const item=assets.brawler(id);
            if(item&&(item.pin||item.img))return item.pin||item.img;
        }
    }catch(_){}
    if(key==='thunderfrogs')return 'https://cdn.brawlify.com/brawlers/emoji/16000111.png';
    return 'brawlers/'+key+'.png';
}
function urlRetratoBrawler(id) {
    try {
        const cls=window.BSC_BRAWLER_CLASS;
        if(cls&&typeof cls.portrait==='function'){
            const portrait=cls.portrait(id);if(portrait)return portrait;
        }
        const item=window.BSC_ASSETS&&window.BSC_ASSETS.brawler(id);
        if(item&&item.img)return item.img;
    }catch(_){}
    return urlImagemBrawler(id);
}
function urlImagemMapa(name) {
    try {const item=window.BSC_ASSETS&&window.BSC_ASSETS.mapa(name);if(item&&item.img)return item.img;}catch(_){}
    return 'element/maps/'+limparNome(name)+'.png';
}
function urlImagemModo(name) {
    try {if(window.BSC_ASSETS&&typeof window.BSC_ASSETS.modoUrl==='function')return window.BSC_ASSETS.modoUrl(name);}catch(_){}
    return 'element/modes/'+limparNome(name)+'.png';
}

function criarConteudoSlot(nome, id) {
    return `<div class="slot-assets"><img class="draft-slot-brawler-portrait" src="${urlRetratoBrawler(id)}" onerror="this.onerror=null;this.src='${urlImagemBrawler(id)}';"><div class="slot-fallback-text">${nome}</div></div>`;
}

// Busca os dados do brawler: primeiro tenta dinâmico (dadosBrutos), depois cai no vazio
function obterDadosBrawler(nome) {
    if (!nome) return null;
    const dados = obterDadosBrawlerDinamico(nome);
    // Retorna null se vazio (para compatibilidade com código que verifica "if(dados)")
    if (!dados.bomContra.length && !dados.ruimContra.length && !dados.sinergias.length) return null;
    return dados;
}

// =====================================================================================
// MODAL DE SUGESTÃO — formato idêntico ao geral.html (P, PR%, W/L, WR%, Top Mapas)
// =====================================================================================
function classeSlugDraft(name) {
    const key=normalizarChaveDraft(name);
    if(key.includes('artillery'))return 'artillery';
    if(key.includes('assassin'))return 'assassin';
    if(key.includes('controller'))return 'controller';
    if(key.includes('marksman')||key.includes('sharpshooter'))return 'marksmen';
    if(key.includes('support'))return 'support';
    if(key.includes('tank'))return 'tank';
    if(key.includes('damage'))return 'damage';
    return 'damage';
}
function nomeClasseBrawlerDraft(name) {
    try {const b=window.BSC_ASSETS&&window.BSC_ASSETS.brawler(name);if(b&&b.cls)return b.cls;}catch(_){}
    return '';
}
function renderDraftMapStatRows(items, kind) {
    if(!items||!items.length)return '<p class="draft-map-empty">Sem amostra suficiente.</p>';
    return items.slice(0,5).map(function(item){
        const image=urlImagemBrawler(item.name);
        return '<div class="draft-map-stat-row"><span><img src="'+image+'" alt="" loading="lazy"><strong>'+item.name+'</strong></span><small>'+item.matches+' jogos</small><b>'+item.winRate.toFixed(0)+'% WR</b></div>';
    }).join('');
}
function renderDraftMapClassRows(items) {
    if(!items||!items.length)return '<p class="draft-map-empty">Sem amostra suficiente.</p>';
    return items.slice(0,5).map(function(item){
        const slug=classeSlugDraft(item.name),icon='element/classes/'+slug+(slug==='support'?'.svg':'.png');
        return '<div class="draft-map-class-row"><span><img src="'+icon+'" alt="" onerror="this.style.display=\'none\'"><strong>'+item.name+'</strong></span><small>'+item.matches+' jogos</small><b>'+item.winRate.toFixed(0)+'% WR</b></div>';
    }).join('');
}
function calcularResumoBrawlerNoMapa(nomeBrawler) {
    const nome=String(nomeBrawler||'').toUpperCase();
    const mapKey=normalizarChaveDraft(mapaEscolhido),modeKey=normalizarChaveDraft(modoEscolhido);
    const data=_getDadosBrutos().filter(function(row){
        if(normalizarChaveDraft(row.mapa)!==mapKey||normalizarChaveDraft(row.modo)!==modeKey)return false;
        if(_DRAFT_REGIAO&&_DRAFT_REGIAO!=='ALL'){
            const regions=String(row.regiao||'').toUpperCase().split(/[\/|,;\s]+/);
            if(regions.indexOf(String(_DRAFT_REGIAO).toUpperCase())<0)return false;
        }
        return true;
    });
    if(!data.length)return null;
    const games=new Map();
    data.forEach(function(row){const id=String(row.id_partida||'');if(!id)return;if(!games.has(id))games.set(id,[]);games.get(id).push(row);});
    const counters={},countered={},synergies={},classCounters={},classCountered={};
    let appearances=0,wins=0;
    games.forEach(function(rows){
        const target=rows.find(r=>String(r.pick||'').trim().toUpperCase()===nome);
        if(!target)return;
        appearances++;
        const team=String(target.id_time||'');
        const ownWin=Number(target.win)===1;
        if(ownWin)wins++;
        rows.forEach(function(row){
            const pick=String(row.pick||'').trim();
            const pickKey=pick.toUpperCase();
            if(!pick||pickKey===nome)return;
            const same=String(row.id_time||'')===team;
            const bucket=same?synergies:counters;
            const item=bucket[pickKey]||(bucket[pickKey]={name:pick,matches:0,wins:0});
            item.matches++;if(ownWin)item.wins++;
            if(!same){
                const className=nomeClasseBrawlerDraft(pick);
                if(className){
                    const cls=classCounters[className]||(classCounters[className]={name:className,matches:0,wins:0});
                    cls.matches++;if(ownWin)cls.wins++;
                    const clsAgainst=classCountered[className]||(classCountered[className]={name:className,matches:0,wins:0});
                    clsAgainst.matches++;if(!ownWin)clsAgainst.wins++;
                }
            }
        });
        rows.filter(r=>String(r.id_time||'')!==team).forEach(function(row){
            const pick=String(row.pick||'').trim().toUpperCase();if(!pick)return;
            const item=countered[pick]||(countered[pick]={name:row.pick,matches:0,wins:0});
            item.matches++;if(!ownWin)item.wins++;
        });
    });
    if(!appearances)return null;
    const total=games.size||1;
    const convert=map=>Object.keys(map).map(key=>{
        const item=map[key];return {name:item.name,matches:item.matches,wins:item.wins,winRate:item.matches?item.wins/item.matches*100:0};
    }).sort((a,b)=>b.matches-a.matches||b.winRate-a.winRate);
    const ranked=calcularMetaMapa(mapaEscolhido,1,modoEscolhido);
    const rankIndex=ranked.findIndex(x=>String(x.nome).toUpperCase()===nome);
    const className=nomeClasseBrawlerDraft(nomeBrawler);
    return {
        games:appearances,wins:wins,winRate:wins/appearances*100,pickRate:appearances/total*100,
        rank:rankIndex>=0?rankIndex+1:999,className:className,
        countersAgainst:convert(counters),counteredBy:convert(countered),
        synergies:convert(synergies),classCounters:convert(classCounters),classCounteredBy:convert(classCountered)
    };
}

function abrirModalSugestao(nomeBrawler, event) {
    if (event) event.stopPropagation();

    const existente = document.getElementById('modal-sugestao-draft');
    if (existente) existente.remove();

    const id = limparNome(nomeBrawler);
    const nRegistros = _getDadosBrutos().length;

    // Se CSV ainda não carregou, mostra loading e reabre quando terminar
    if (nRegistros === 0) {
        _mostrarModalLoading(nomeBrawler, id);
        carregarCSVDraft(() => abrirModalSugestao(nomeBrawler, null));
        return;
    }

    const dados = calcularDadosBrawler(nomeBrawler);

    // Estatísticas de matchup e classe calculadas somente para o modo e mapa escolhidos.
    const resumoMapaBrawler = calcularResumoBrawlerNoMapa(nomeBrawler);
    const metaMapa = resumoMapaBrawler;
    const statusMeta = !metaMapa || metaMapa.games < 5
        ? {label:'MEDIANO',color:'#eab308'}
        : (metaMapa.rank <= 3 && metaMapa.winRate >= 52
            ? {label:'META',color:'#38a8ff'}
            : (metaMapa.winRate >= 52
                ? {label:'BOM',color:'#35c46a'}
                : (metaMapa.winRate < 45 ? {label:'RUIM',color:'#ef4444'} : {label:'MEDIANO',color:'#eab308'})));
    const statsMapaHTML = metaMapa ? `
      <section class="draft-brawler-map-summary">
        <header>
          <img src="${urlRetratoBrawler(id)}" alt="${nomeBrawler}" onerror="this.onerror=null;this.src='${urlImagemBrawler(id)}'">
          <div class="draft-brawler-summary-title"><strong>${nomeBrawler}</strong><span><img class="draft-brawler-class-mini" src="element/classes/${classeSlugDraft(metaMapa.className||'')}${classeSlugDraft(metaMapa.className||'')==='support'?'.svg':'.png'}" alt="" onerror="this.style.display='none'"> ${(metaMapa.className||'Classe não identificada')}</span></div>
          <b class="draft-brawler-meta-badge" style="--badge-color:${statusMeta.color}">${statusMeta.label}</b>
        </header>
        <div class="draft-brawler-map-kpis">
          <span><small>GAMES</small><b>${metaMapa.games}</b></span>
          <span><small>VITÓRIAS</small><b>${metaMapa.wins}</b></span>
          <span><small>WIN RATE</small><b>${metaMapa.winRate.toFixed(1)}%</b></span>
          <span><small>PICK RATE</small><b>${metaMapa.pickRate.toFixed(1)}%</b></span>
        </div>
        <div class="draft-brawler-map-matchups">
          <div><h4>COUNTERS NO MAPA</h4>${renderDraftMapStatRows(metaMapa.countersAgainst,'counter')}</div>
          <div><h4>BOAS RESPOSTAS</h4>${renderDraftMapStatRows(metaMapa.counteredBy,'countered')}</div>
          <div><h4>CLASSES QUE COUNTERA</h4>${renderDraftMapClassRows(metaMapa.classCounters)}</div>
          <div><h4>CLASSES QUE COUNTERAM</h4>${renderDraftMapClassRows(metaMapa.classCounteredBy)}</div>
          <div class="draft-brawler-synergies"><h4>SINERGIAS NO MAPA</h4>${renderDraftMapStatRows(metaMapa.synergies,'synergy')}</div>
        </div>
      </section>` : `
      <section class="draft-brawler-map-summary"><header><img src="${urlRetratoBrawler(id)}" alt="" onerror="this.onerror=null;this.src='${urlImagemBrawler(id)}'"><div class="draft-brawler-summary-title"><strong>${nomeBrawler}</strong><span>Sem amostra suficiente neste mapa</span></div><b class="draft-brawler-meta-badge" style="--badge-color:#eab308">MEDIANO</b></header><p>Não há partidas suficientes para classificar o desempenho neste mapa.</p></section>`;

    // Helper: linha de matchup (estilo synergy-item do geral.html)
    const renderMatchupRow = (c, isWin) => {
        const cId = limparNome(c.nome);
        const cor = isWin ? '#4ade80' : '#f87171';
        const label = isWin ? 'W' : 'L';
        const val   = isWin ? c.wins : c.losses;
        return `
        <div style="display:flex; align-items:center; justify-content:space-between; padding:6px 4px; border-bottom:1px solid rgba(255,255,255,0.05);">
            <div style="display:flex; align-items:center; gap:8px;">
                <img src="${urlImagemBrawler(cId)}" onerror="this.style.display='none'" style="width:32px; height:32px; border-radius:7px; object-fit:cover;">
                <span style="font-weight:800; font-size:13px; color:#e2e8f0;">${c.nome}</span>
            </div>
            <div style="display:flex; gap:10px; font-size:11px; font-weight:700; text-align:right;">
                <div style="display:flex; flex-direction:column; color:#64748b;">
                    <span>P: ${c.matches}</span>
                    <span>PR: ${c.pr.toFixed(1)}%</span>
                </div>
                <div style="display:flex; flex-direction:column;">
                    <span>${label}: <span style="color:#fff">${val}</span></span>
                    <span style="color:${cor}">WR: ${c.wr.toFixed(1)}%</span>
                </div>
            </div>
        </div>`;
    };

    // Helper: card de sinergia
    const renderSinergiaCard = (c) => {
        const cId = limparNome(c.nome);
        return `
        <div style="background:#0f172a; padding:12px 8px; border-radius:8px; text-align:center; border:1px solid #1e293b;">
            <img src="${urlImagemBrawler(cId)}" onerror="this.style.display='none'" style="width:40px; height:40px; border-radius:7px; margin-bottom:6px; object-fit:cover;">
            <div style="font-weight:900; font-size:12px; margin-bottom:4px; color:#e2e8f0;">${c.nome}</div>
            <div style="font-size:11px; color:#64748b; font-weight:700;">P: ${c.matches} | PR: ${c.pr.toFixed(1)}%</div>
            <div style="font-size:11px; font-weight:700; margin-top:2px;">W: <span style="color:#fff">${c.wins}</span> | <span style="color:#4ade80">WR: ${c.wr.toFixed(1)}%</span></div>
        </div>`;
    };

    // Helper: card de mapa
    const renderMapaCard = ([m, s]) => {
        const mId = limparNome(m);
        const mwr = ((s.wins / s.picks) * 100).toFixed(1);
        const corWR = parseFloat(mwr) >= 50 ? '#4ade80' : '#f87171';
        return `
        <div style="background:#0f172a; padding:10px; border-radius:8px; border:1px solid #1e293b; text-align:center;">
            <img src="${urlImagemMapa(m)}" onerror="this.onerror=null;this.src='element/maps/default.png'" style="width:100%; height:56px; object-fit:cover; border-radius:5px; margin-bottom:6px;">
            <div style="font-weight:900; font-size:11px; margin-bottom:5px; color:#e2e8f0;">${m}</div>
            <div style="font-size:10px; color:#64748b; font-weight:700;">P: ${s.picks} | PR: ${((s.picks / dados.totalPicks) * 100).toFixed(1)}%</div>
            <div style="font-size:10px; font-weight:700; margin-top:2px;">W: <span style="color:#fff">${s.wins}</span> | <span style="color:${corWR}">WR: ${mwr}%</span></div>
        </div>`;
    };

    const semDados = !dados;

    const modal = document.createElement('div');
    modal.id = 'modal-sugestao-draft';
    modal.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.85);z-index:9999;display:flex;align-items:center;justify-content:center;padding:10px;box-sizing:border-box;';
    modal.onclick = (e) => { if (e.target === modal) modal.remove(); };

    const wrCorGeral = dados ? (parseFloat(dados.wrGeral) >= 50 ? '#4ade80' : '#f87171') : '#94a3b8';

    // Pré-calcula o TOP 15 fora do template
    const top15List = mapaEscolhido ? calcularMetaMapa(mapaEscolhido, 1, modoEscolhido).slice(0, 15) : [];
    const top15Rows = top15List.map((b, i) => {
        const tid = limparNome(b.nome);
        const isThis = b.nome.toUpperCase() === nomeBrawler.toUpperCase();
        const corBg  = isThis ? '#1c1200' : (i % 2 === 0 ? '#0f172a' : '#0d1525');
        const corBrd = isThis ? '#f59e0b' : '#1e293b';
        const numColor = i === 0 ? '#ffd700' : i === 1 ? '#c0c0c0' : i === 2 ? '#cd7f32' : (isThis ? '#f59e0b' : '#475569');
        return `<div style="display:flex;align-items:center;gap:5px;background:${corBg};border:1px solid ${corBrd};border-radius:6px;padding:4px 6px;cursor:pointer;margin-bottom:2px;"
            onclick="abrirModalSugestao('${b.nome}', event)">
            <span style="font-size:9px;font-weight:900;color:${numColor};width:14px;text-align:right;flex-shrink:0;">${i+1}</span>
            <img src="${urlImagemBrawler(tid)}" onerror="this.style.display='none'" style="width:26px;height:26px;border-radius:5px;object-fit:cover;flex-shrink:0;">
            <div style="min-width:0;flex:1;overflow:hidden;">
                <div style="font-size:9px;font-weight:800;color:${isThis?'#fbbf24':'#e2e8f0'};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${b.nome}</div>
                <div style="font-size:8px;color:#64748b;font-weight:600;">P:${b.picks} WR:${b.wr.toFixed(0)}%</div>
            </div>
        </div>`;
    }).join('');

    modal.innerHTML = `
    <div style="background:#1a1d26;border:1px solid #334155;border-radius:14px;width:min(1080px,98vw);height:min(88vh,700px);display:flex;flex-direction:column;padding:14px 16px;position:relative;box-sizing:border-box;">
        <button onclick="document.getElementById('modal-sugestao-draft').remove()" style="position:absolute;top:10px;right:12px;background:transparent;border:none;color:#64748b;font-size:20px;cursor:pointer;line-height:1;z-index:2;">✕</button>

        <!-- HEADER -->
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:10px;padding-bottom:10px;border-bottom:1px solid #334155;flex-shrink:0;">
            <img src="${urlRetratoBrawler(id)}" onerror="this.onerror=null;this.src='${urlImagemBrawler(id)}'" style="width:58px;height:58px;border-radius:10px;object-fit:cover;border:2px solid #60a5fa;">
            <div>
                <div style="font-size:18px;font-weight:900;color:#fff;">${nomeBrawler}</div>
                ${dados
                    ? `<div style="font-size:11px;color:#64748b;margin-top:3px;font-weight:700;">PICKS: <span style="color:#fff">${dados.totalPicks}</span> &nbsp;|&nbsp; W: <span style="color:#fff">${dados.wins}</span> &nbsp;|&nbsp; WR%: <span style="color:${wrCorGeral}">${dados.wrGeral}%</span></div>`
                    : `<div style="font-size:10px;color:#475569;margin-top:3px;">${nRegistros} registros carregados</div>`}
            </div>
        </div>

        ${statsMapaHTML}
        <!-- 3 COLUNAS — ocupam todo o espaço restante sem scroll externo -->
        <div style="display:grid;grid-template-columns:190px 1fr 210px;gap:12px;flex:1;min-height:0;">

            <!-- ESQUERDA: TOP 15 (scrollável internamente) -->
            <div style="display:flex;flex-direction:column;border-right:1px solid #1e293b;padding-right:10px;min-height:0;">
                <div style="font-size:10px;font-weight:900;color:#f59e0b;margin-bottom:6px;text-align:center;letter-spacing:.5px;flex-shrink:0;">
                    🏆 TOP 15&nbsp;<span style="color:#64748b;font-weight:600;font-size:8px;">${mapaEscolhido||''}</span>
                </div>
                <div style="overflow-y:auto;flex:1;">
                    ${top15List.length > 0 ? top15Rows : '<div style="color:#475569;font-size:10px;text-align:center;padding:16px 0;">Sem dados para este mapa</div>'}
                </div>
            </div>

            <!-- CENTRO: stats no mapa + TOP 3 Mapas + Sinergias (scrollável internamente) -->
            <div style="overflow-y:auto;padding-right:6px;">
                ${semDados ? `<p style="color:#64748b;font-size:12px;text-align:center;padding:20px 0;">Sem partidas registradas.</p>` : `
                <div style="font-size:12px;font-weight:800;color:#65d38f;margin-bottom:8px;">🗺️ TOP 3 MAPAS</div>
                <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin-bottom:14px;">
                    ${dados.topMapas.map(renderMapaCard).join('') || '<p style="color:#475569;font-size:10px;">Sem dados</p>'}
                </div>
                <div style="font-size:12px;font-weight:800;color:#65d38f;margin-bottom:8px;padding-top:10px;border-top:1px solid #1e293b;">🤝 SINERGIAS NESTE MAPA</div>
                ${metaMapa&&metaMapa.synergies.length?renderDraftMapStatRows(metaMapa.synergies,'synergy'):'<p style="color:#6e9278;font-size:10px;">Sem dados suficientes de sinergia neste mapa.</p>'}`}
            </div>

            <!-- DIREITA: Bom/Ruim Contra (scrollável internamente) -->
            <div style="overflow-y:auto;border-left:1px solid #1e293b;padding-left:10px;">
                ${semDados ? `<p style="color:#64748b;font-size:11px;text-align:center;padding:20px 0;">Sem dados.</p>` : `
                <div style="font-size:11px;font-weight:900;color:#65d38f;margin-bottom:7px;">BRAWLERS QUE ESTE PICK COUNTERA NO MAPA</div>
                <div style="margin-bottom:12px;">
                    ${metaMapa&&metaMapa.countersAgainst.length?renderDraftMapStatRows(metaMapa.countersAgainst,'counter'):'<p style="color:#6e9278;font-size:10px;padding:3px 0;">Sem dados por mapa.</p>'}
                </div>
                <div style="font-size:11px;font-weight:900;color:#f27a7a;margin-bottom:7px;padding-top:10px;border-top:1px solid #1e293b;">BRAWLERS QUE COUNTERAM ESTE PICK</div>
                <div>
                    ${metaMapa&&metaMapa.counteredBy.length?renderDraftMapStatRows(metaMapa.counteredBy,'countered'):'<p style="color:#6e9278;font-size:10px;padding:3px 0;">Sem dados por mapa.</p>'}
                </div>`}
            </div>

        </div><!-- fim 3 colunas -->
    </div>`;

    document.body.appendChild(modal);
}

function _mostrarModalLoading(nomeBrawler, id) {
    const modal = document.createElement('div');
    modal.id = 'modal-sugestao-draft';
    modal.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.8);z-index:9999;display:flex;align-items:center;justify-content:center;';
    modal.onclick = (e) => { if (e.target === modal) modal.remove(); };
    modal.innerHTML = `
    <div style="background:#1a1d26; border:1px solid #334155; border-radius:14px; width:320px; max-width:96vw; padding:30px 20px; position:relative; text-align:center;">
        <button onclick="document.getElementById('modal-sugestao-draft').remove()" style="position:absolute;top:12px;right:14px;background:transparent;border:none;color:#64748b;font-size:20px;cursor:pointer;">✕</button>
        <img src="${urlImagemBrawler(id)}" onerror="this.style.display='none'" style="width:56px; height:56px; border-radius:12px; object-fit:cover; border:2px solid #60a5fa; margin-bottom:12px;">
        <div style="font-size:17px; font-weight:900; color:#fff; margin-bottom:8px;">${nomeBrawler}</div>
        <div style="font-size:13px; color:#64748b;">⏳ Carregando dados do CSV...</div>
    </div>`;
    document.body.appendChild(modal);
}// Cria o conteúdo do slot com ícone de sugestão (só para picks, não para bans)
function criarConteudoSlotComSugestao(nome, id) {
    return `
        <div class="slot-assets" style="position:relative;">
            <img src="${urlRetratoBrawler(id)}" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
            <div class="slot-fallback-text">${nome}</div>
            <div class="slot-sugestao-btn" onclick="abrirModalSugestao('${nome}', event)" title="Ver Bom Contra / Ruim Contra / Sinergias"
                style="position:absolute; bottom:3px; right:3px; width:22px; height:22px; cursor:pointer; z-index:10; border-radius:50%; background:rgba(0,0,0,0.55); display:flex; align-items:center; justify-content:center; overflow:hidden;">
                <img src="element/sugestion.png" onerror="this.style.display='none'; this.parentElement.innerHTML='💡';" style="width:16px; height:16px; object-fit:contain;">
            </div>
        </div>`;
}

// =====================================================================================
// 1. TELA DE SETUP
// =====================================================================================
function iniciarSetup() {
    document.getElementById('tc-iniciar').style.display = 'none';
    document.getElementById('setup-overlay').style.display = 'flex';
    document.getElementById('setup-modo').style.display = 'block';
    document.getElementById('setup-mapa').style.display = 'none';
    document.getElementById('setup-lado').style.display = 'none';
    const preset=window.BSC_DRAFT_MAP;
    if(preset&&preset.mode&&preset.map){
        window.BSC_DRAFT_MAP=null;
        modoEscolhido=preset.mode;mapaEscolhido=preset.map;
        document.getElementById('setup-modo').style.display='none';
        document.getElementById('setup-mapa').style.display='block';
        document.getElementById('setup-lado').style.display='none';
        popularGridModos();
        window.escolherMapa(preset.map);
        return;
    }
    popularGridModos();
}

function popularGridModos() {
    const grid=document.getElementById('grid-modos');if(!grid)return;
    grid.innerHTML='';
    Object.keys(MAPAS_ALVO).forEach(modo=>{
        const div=document.createElement('div');div.className='modo-card';div.title=modo;
        div.innerHTML=`<img src="${urlImagemModo(modo)}" alt="${modo}" onerror="this.onerror=null;this.src='element/modes/default.png'">`;
        div.onclick=()=>window.escolherModo(modo);
        grid.appendChild(div);
    });
}

window.escolherModo = function(modo) {
    modoEscolhido = modo;
    document.getElementById('setup-modo').style.display = 'none';
    document.getElementById('setup-mapa').style.display = 'block';
    popularGridMapas(modo);
};

function popularGridMapas(modo) {
    const grid=document.getElementById('grid-mapas');if(!grid)return;
    grid.innerHTML='';
    (MAPAS_ALVO[modo]||[]).forEach(mapa=>{
        const div=document.createElement('div');div.className='mapa-card';
        div.innerHTML=`<img src="${urlImagemMapa(mapa)}" alt="" loading="lazy" onerror="this.onerror=null;this.src='element/maps/default.png'"><span>${mapa}</span>`;
        div.onclick=()=>window.escolherMapa(mapa);
        grid.appendChild(div);
    });
}

window.escolherMapa = function(mapa) {
    mapaEscolhido = mapa;
    const mapImg = document.getElementById('map-img');
    const modoIcon = document.getElementById('map-modo-icon');
    const placeholder = document.getElementById('map-placeholder');
    const nomeLabel = document.getElementById('map-nome-label');
    if (mapImg) {
        mapImg.src=urlImagemMapa(mapa);
        mapImg.style.display='block';
        mapImg.onerror=function(){this.onerror=null;this.src='element/maps/default.png';};
    }
    if (placeholder) placeholder.style.display='none';
    if (modoIcon) {modoIcon.src=urlImagemModo(modoEscolhido);modoIcon.style.display='block';modoIcon.onerror=function(){this.onerror=null;this.src='element/modes/default.png';};}
    if (nomeLabel) { nomeLabel.innerText = mapa; nomeLabel.style.display = 'block'; }
    // vertical-layout só aparece depois de escolher o lado
    document.getElementById('setup-mapa').style.display = 'none';
    document.getElementById('setup-lado').style.display = 'block';
    window.atualizarMeta();
};

window.escolherLado = function(lado) {
    firstPick = lado;
    document.getElementById('setup-overlay').style.display = 'none';
    // Agora revela o layout do draft
    const vl = document.getElementById('vertical-layout');
    if (vl) vl.style.display = 'flex';
    const coinTopo = document.getElementById('coin-topo');
    const coinTopoImg = document.getElementById('coin-topo-img');
    if (coinTopo && coinTopoImg) {
        coinTopoImg.src = lado === 'blue' ? 'element/blueside.png' : 'element/redside.png';
        coinTopo.style.display = 'flex';
    }
    draftIniciado = true;
    resetDraft();
    iniciarBarraDeTempo();
    setTimeout(ajustarTabuleiro, 60); setTimeout(ajustarTabuleiro, 400);
};

// =====================================================================================
// 2. ROSTER
// =====================================================================================
function gerarRoster() {
    const grid = document.getElementById('roster');
    if (!grid) return;
    grid.innerHTML = "";
    BRAWLERS.forEach(nome => {
        const id = limparNome(nome);
        const div = document.createElement('div');
        div.className = 'brawler-icon'; div.id = `b-${id}`;
        div.innerHTML = `<div class="brawler-img-container"><img src="${urlImagemBrawler(id)}" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';" title="${nome}"><div class="fallback-initials">${nome.substring(0,2).toUpperCase()}</div></div><span class="brawler-name">${nome}</span>`;
        div.onclick = () => clicarBrawler(nome, id);
        grid.appendChild(div);
    });
}

window.filtrar = function() {
    const searchInput = document.getElementById('search');
    if (!searchInput) return;
    const t = searchInput.value.toLowerCase();
    document.querySelectorAll('.brawler-icon').forEach(div => {
        const n = div.querySelector('.brawler-name').textContent.toLowerCase();
        div.style.display = n.includes(t) ? 'flex' : 'none';
    });
};

// =====================================================================================
// 3. META (calculada dinamicamente do CSV por WR% no mapa)
// =====================================================================================
window.atualizarMeta = function() {
    const container = document.getElementById('meta-list');
    if (!container) return;
    container.innerHTML = "";

    const dados = _getDadosBrutos();

    // CSV ainda não carregou — mostra loading e agenda retry via callback
    if (dados.length === 0) {
        container.innerHTML = '<p style="color:#555; font-size:11px; width:100%; text-align:center;">Carregando dados...</p>';
        carregarCSVDraft(window.atualizarMeta);
        return;
    }

    const metaBrawlers = calcularMetaMapa(mapaEscolhido, 1, modoEscolhido);
    if (metaBrawlers && metaBrawlers.length > 0) {
        metaBrawlers.forEach(b => {
            const id = limparNome(b.nome);
            container.innerHTML += `<div class="mini-brawler" title="Top Pick: ${b.nome}"><img src="${urlImagemBrawler(id)}" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';"><div class="fallback-initials">${b.nome.substring(0,2).toUpperCase()}</div></div>`;
        });
    } else {
        container.innerHTML = '<p style="color:#555; font-size:11px; width: 100%; text-align:center;">Sem dados de meta para este mapa ainda.</p>';
    }
};

window.toggleFiltroPainel = function(id) {
    document.querySelectorAll('.panel-filter-box').forEach(box => { if (box.id !== id) box.classList.remove('aberto'); });
    const box = document.getElementById(id);
    if (box) box.classList.toggle('aberto');
};
document.addEventListener('click', (e) => {
    if (!e.target.closest('.panel-filter-btn') && !e.target.closest('.panel-filter-box')) {
        document.querySelectorAll('.panel-filter-box').forEach(box => box.classList.remove('aberto'));
    }
});

// =====================================================================================
// 4. MONTAGEM DA ORDEM DO DRAFT
// =====================================================================================
function buildOrder() {
    const otherSide = firstPick === 'blue' ? 'red' : 'blue';
    const firstBanSlots = firstPick === 'blue' ? ['slot-b0','slot-b2','slot-b4'] : ['slot-b1','slot-b3','slot-b5'];
    const secondBanSlots = firstPick === 'blue' ? ['slot-b1','slot-b3','slot-b5'] : ['slot-b0','slot-b2','slot-b4'];
    const order = firstBanSlots.map(slot => ({ slot: slot, team: firstPick, type: 'ban' }))
        .concat(secondBanSlots.map(slot => ({ slot: slot, team: otherSide, type: 'ban' })));
    const timeOutro = otherSide;
    const sequenciaTimes = [firstPick, timeOutro, timeOutro, firstPick, firstPick, timeOutro];
    let idxAzul = 0, idxVermelho = 0;
    sequenciaTimes.forEach(time => {
        if (time === 'blue') { idxAzul++; order.push({ slot: `slot-pA${idxAzul}`, team: 'blue', type: 'pick' }); }
        else { idxVermelho++; order.push({ slot: `slot-pV${idxVermelho}`, team: 'red', type: 'pick' }); }
    });
    draftOrder = order;
}

// =====================================================================================
// 5. TIMER
// =====================================================================================
function montarFases() {
    const duracao = Math.max(1, Math.min(120, Number(window.BSC_DRAFT_TIMER_SECONDS) || 20));
    fases = [{ label: 'BANS', team: null, dur: duracao }];
    draftOrder.forEach(step => {
        if (step.type !== 'pick') return;
        fases.push({ label: `PICK - ${step.team === 'blue' ? 'AZUL' : 'VERMELHO'}`, team: step.team, dur: duracao });
    });
}

function popularSegmentosVisuais() {
    const wrap = document.getElementById('timer-segments');
    if (!wrap) return;
    wrap.innerHTML = '';
    const seg = document.createElement('div');
    seg.className = 'timer-segment team-blue';
    seg.id = 'seg-active';
    seg.innerHTML = '<div class="fill"></div>';
    wrap.appendChild(seg);
}

function iniciarBarraDeTempo() {
    document.body.classList.add('draft-timer-on');
    document.getElementById('tc-timer').style.display = 'flex';
    montarFases();
    popularSegmentosVisuais();
    faseAtualIdx = 0;
    iniciarFase(0);
}

function iniciarFase(idx) {
    if (timerInterval) clearInterval(timerInterval);
    timerInterval = null;
    faseAtualIdx = idx;
    if (idx >= fases.length) return;
    const fase = fases[idx];
    const seg = document.getElementById('seg-active');
    if (seg) {
        seg.classList.toggle('team-red', fase.team === 'red');
        seg.classList.toggle('team-blue', fase.team !== 'red');
    }
    tempoRestante = fase.dur;
    atualizarLabelFase(fase);
    atualizarVisualTimer();
    marcarMiniTimerSlotAtivo();
    timerInterval = setInterval(() => {
        tempoRestante = Math.max(0, tempoRestante - 1);
        atualizarVisualTimer();
        marcarMiniTimerSlotAtivo();
        if (tempoRestante <= 0) {
            clearInterval(timerInterval);
            timerInterval = null;
            concluirFasePorTempo();
        }
    }, 1000);
}

function atualizarLabelFase(fase) {
    const label = document.getElementById('timer-fase-label');
    if (label) label.innerText = fase.label;
}

function atualizarVisualTimer() {
    const numEl = document.getElementById('timer-numero');
    if (numEl) { numEl.innerText = Math.max(0, tempoRestante); numEl.classList.toggle('urgente', tempoRestante <= 10 && tempoRestante > 0); }
    const seg = document.getElementById('seg-active');
    const fase = fases[faseAtualIdx];
    if (seg && fase) {
        const fill = seg.querySelector('.fill');
        if (fill) fill.style.width = Math.max(0, (tempoRestante / fase.dur) * 100) + '%';
    }
}

function marcarMiniTimerSlotAtivo() {
    document.querySelectorAll('.slot-mini-timer').forEach(el => el.remove());
    const fase = fases[faseAtualIdx];
    const stepAtual = currentStep < draftOrder.length ? draftOrder[currentStep] : null;
    const teamProgress = fase && fase.team ? fase.team : (stepAtual ? stepAtual.team : firstPick);
    const progress = document.getElementById('seg-active');
    if (progress) {
        progress.classList.toggle('team-red', teamProgress === 'red');
        progress.classList.toggle('team-blue', teamProgress !== 'red');
    }
    if (currentStep >= draftOrder.length) return;
    const step = draftOrder[currentStep];
    const slotEl = document.getElementById(step.slot);
    if (!slotEl || slotEl.querySelector('.slot-assets')) return;
    const mini = document.createElement('div');
    mini.className = 'slot-mini-timer' + (tempoRestante <= 10 ? ' urgente' : '');
    mini.innerText = Math.max(0, tempoRestante);
    slotEl.appendChild(mini);
}

function avancarFaseAposPreenchimento() {
    const proximoStepEhPick = currentStep < draftOrder.length && draftOrder[currentStep].type === 'pick';
    const faseAtualEhBan = fases[faseAtualIdx] && fases[faseAtualIdx].team === null;
    if (faseAtualEhBan && proximoStepEhPick) { iniciarFase(faseAtualIdx + 1); return; }
    if (!faseAtualEhBan) {
        if (faseAtualIdx + 1 < fases.length) iniciarFase(faseAtualIdx + 1);
        else {
            if (timerInterval) clearInterval(timerInterval);
            timerInterval = null;
            const timerNode = document.getElementById('tc-timer');
            if (timerNode) timerNode.style.display = 'none';
        }
    }
    marcarMiniTimerSlotAtivo();
}

function escolherAleatorioPorTempo(step) {
    if (!step) return null;
    if (step.team === 'blue' && preSelected && isBrawlerDisponivel(preSelected.id, step)) {
        const chosen = { name: preSelected.nome, id: preSelected.id, step: Object.assign({}, step) };
        window.confirmarBlueSelection();
        return chosen;
    }
    const candidates = BRAWLERS.filter(name => isBrawlerDisponivel(limparNome(name), step));
    if (!candidates.length) return null;
    const name = candidates[Math.floor(Math.random() * candidates.length)];
    const chosen = { name: name, id: limparNome(name), step: Object.assign({}, step) };
    preSelected = null;
    confirmarSelecao(name, chosen.id, step);
    return chosen;
}

function concluirFasePorTempo() {
    const phaseIndex = faseAtualIdx;
    const fase = fases[phaseIndex];
    if (!fase || draftFinalizado) return;

    // No DRAFT comum, timeout nunca escolhe Brawler: nem ban nem pick.
    // O relógio reinicia na mesma fase e aguarda uma ação manual.
    if (window.BSC_DRAFT_DISABLE_AUTO_CHOICES_ON_TIMEOUT === true ||
        window.BSC_DRAFT_DISABLE_AUTO_PICKS_ON_TIMEOUT === true) {
        iniciarFase(phaseIndex);
        return;
    }

    const automaticChoices = [];
    if (fase.team === null) {
        while (currentStep < draftOrder.length &&
               draftOrder[currentStep].type === 'ban' &&
               faseAtualIdx === phaseIndex) {
            const choice = escolherAleatorioPorTempo(draftOrder[currentStep]);
            if (!choice) break;
            automaticChoices.push(choice);
        }
    } else {
        const step = draftOrder[currentStep];
        if (step && step.type === 'pick' && step.team === fase.team) {
            const choice = escolherAleatorioPorTempo(step);
            if (choice) automaticChoices.push(choice);
        }
    }
    if (automaticChoices.length) {
        window.dispatchEvent(new CustomEvent('bscDraftAutoChoice', {
            detail: { choices: automaticChoices, phase: fase.label }
        }));
    }
}
// =====================================================================================
// 6. INTERAÇÃO DE CLIQUE NOS BRAWLERS
// =====================================================================================
function isBrawlerDisponivel(id, step) {
    if (selected.includes(id)) return false;
    if (step.type === 'ban') {
        if (step.team === 'blue' && bansBlueSel.includes(id)) return false;
        if (step.team === 'red'  && bansRedSel.includes(id))  return false;
        return true;
    }
    // Picks: bloqueado se banido por qualquer time
    if (bansBlueSel.includes(id) || bansRedSel.includes(id)) return false;
    return true;
}

function atualizarEstadoRoster() {
    const step = currentStep < draftOrder.length ? draftOrder[currentStep] : null;
    document.querySelectorAll('.brawler-icon').forEach(div => {
        const id = div.id.replace('b-', '');
        div.classList.remove('disabled', 'banned-blue', 'banned-red');
        const pickado    = selected.includes(id);
        const baniuAzul  = bansBlueSel.includes(id);
        const baniuVerm  = bansRedSel.includes(id);
        if (baniuAzul) div.classList.add('banned-blue');
        if (baniuVerm) div.classList.add('banned-red');
        if (pickado) { div.classList.add('disabled'); return; }
        if (!step) return;
        if (step.type === 'ban') {
            if (step.team === 'blue' && baniuAzul) div.classList.add('disabled');
            if (step.team === 'red'  && baniuVerm)  div.classList.add('disabled');
        } else {
            if (baniuAzul || baniuVerm) div.classList.add('disabled');
        }
    });
}

window.clicarBrawler = function(nome, id) {
    if (!draftIniciado || draftFinalizado) return;
    if (currentStep >= draftOrder.length) return;
    const step = draftOrder[currentStep];
    if (!isBrawlerDisponivel(id, step)) return;
    const slot = document.getElementById(step.slot);
    if (!slot) return;

    if (step.team === 'blue') {
        if (preSelected && preSelected.id === id) { window.confirmarBlueSelection(); return; }
        preSelected = { nome, id };
        const sugestaoBtn = step.type === 'pick'
            ? `<div class="slot-sugestao-btn" onclick="abrirModalSugestao('${nome}', event)" title="Ver análise"
                style="position:absolute; bottom:3px; right:3px; width:22px; height:22px; cursor:pointer; z-index:10; border-radius:50%; background:rgba(0,0,0,0.55); display:flex; align-items:center; justify-content:center; overflow:hidden;">
                <img src="element/sugestion.png" onerror="this.style.display='none'; this.parentElement.innerHTML='💡';" style="width:16px; height:16px; object-fit:contain;">
               </div>`
            : '';
        slot.innerHTML = `<div class="slot-assets pre-selecting" onclick="window.confirmarBlueSelection(event)" style="position:relative;">
            <img src="${urlRetratoBrawler(id)}" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
            <div class="slot-fallback-text">${nome}</div>
            <div class="pre-select-badge">✓</div>
            ${sugestaoBtn}
        </div>`;
    } else {
        confirmarSelecao(nome, id, step);
    }
};

window.confirmarBlueSelection = function(event) {
    if (event) event.stopPropagation();
    if (!preSelected) return;
    const { nome, id } = preSelected;
    const step = draftOrder[currentStep];
    confirmarSelecao(nome, id, step);
};

function confirmarSelecao(nome, id, step) {
    const slot = document.getElementById(step.slot);
    if (slot) {
        if (step.type === 'pick') {
            slot.innerHTML = criarConteudoSlotComSugestao(nome, id);
        } else {
            slot.innerHTML = criarConteudoSlot(nome, id);
        }
    }

    if (step.type === 'ban') {
        if (step.team === 'blue') bansBlueSel.push(id);
        else                      bansRedSel.push(id);
    } else {
        selected.push(id);
        if (step.team === 'blue') picksAzuis.push(nome);
        else                      picksVermelhos.push(nome);
    }

    preSelected = null;
    currentStep++;
    atualizarEstadoRoster();
    atualizarFoco();
    avancarFaseAposPreenchimento();
    atualizarFirstPickPlanejado();
    verificarFimDraft();
}

window.BSC_DRAFT_SELECT = function (nome) {
    if (!draftIniciado || draftFinalizado || currentStep >= draftOrder.length) return false;
    const step = draftOrder[currentStep];
    const id = limparNome(nome);
    if (!isBrawlerDisponivel(id, step)) return false;
    confirmarSelecao(nome, id, step);
    return true;
};

function atualizarFoco() {
    document.querySelectorAll('.slot').forEach(s => s.classList.remove('active-blue', 'active-red'));
    if (currentStep < draftOrder.length) {
        const next = draftOrder[currentStep];
        const nextSlot = document.getElementById(next.slot);
        if (nextSlot) nextSlot.classList.add(next.team === 'blue' ? 'active-blue' : 'active-red');
    }
}

window.resetDraft = function() {
    currentStep = 0; selected = []; bansBlueSel = []; bansRedSel = [];
    picksVermelhos = []; picksAzuis = []; preSelected = null; draftFinalizado = false;
    document.body.classList.remove('draft-finalizado');
    document.querySelectorAll('.slot').forEach(s => s.innerHTML = '');
    document.querySelectorAll('.brawler-icon').forEach(b => b.classList.remove('disabled', 'banned-blue', 'banned-red'));
    const af = document.getElementById('analise-final');
    if (af) af.style.display = 'none';
    const vl = document.getElementById('vertical-layout');
    if (vl) vl.style.display = 'flex';
    const ip = document.getElementById('info-panels');
    if (ip) ip.style.display = 'flex';
    const ra = document.getElementById('roster-area');
    if (ra) ra.style.display = 'flex';
    buildOrder(); atualizarFoco(); window.atualizarMeta(); atualizarFirstPickPlanejado();
};

// =====================================================================================
// 7. FIM DO DRAFT: ANÁLISE FINAL + PRINT
// =====================================================================================
function verificarFimDraft() {
    if (currentStep < draftOrder.length) return;
    draftFinalizado = true;
    document.body.classList.add('draft-finalizado');
    document.querySelectorAll('#draft-board-capture .slot-sugestao-btn, #draft-board-capture .pre-select-badge').forEach(el => el.remove());
    ajustarTabuleiro(true);
    if (timerInterval) clearInterval(timerInterval);
    timerInterval = null;
    if (window.BSC_DUELS_MODE === true) {
        const timerNode = document.getElementById('tc-timer');
        if (timerNode) timerNode.style.display = 'none';
        const panel = document.getElementById('analise-final');
        if (panel) { panel.style.display = 'none'; panel.innerHTML = ''; }
        return;
    }
    setTimeout(mostrarAnaliseFinal, 500);
}

function calcularPontosFracos() {
    return picksAzuis.filter(azul => {
        return picksVermelhos.some(verm => {
            const dadosVerm = obterDadosBrawlerDinamico(verm);
            return dadosVerm && dadosVerm.bomContra && dadosVerm.bomContra.some(c => c.toUpperCase() === azul.toUpperCase());
        });
    });
}

function sugerirMelhorTroca(brawlerAtual) {
    const usados = new Set([...picksAzuis, ...picksVermelhos].map(b => b.toUpperCase()));
    let candidatos = BRAWLERS.filter(b => !usados.has(b.toUpperCase()));
    candidatos.sort((a, b) => {
        const dadosA = obterDadosBrawlerDinamico(a);
        const dadosB = obterDadosBrawlerDinamico(b);
        const riscoA = dadosA && dadosA.ruimContra ? picksVermelhos.filter(v => dadosA.ruimContra.some(r => r.toUpperCase() === v.toUpperCase())).length : 0;
        const riscoB = dadosB && dadosB.ruimContra ? picksVermelhos.filter(v => dadosB.ruimContra.some(r => r.toUpperCase() === v.toUpperCase())).length : 0;
        return riscoA - riscoB;
    });
    return candidatos[0] || null;
}

function analisarDraftParaDerrota() {
    const issues=[];
    const allPicks=new Set([].concat(picksAzuis||[],picksVermelhos||[]).map(name=>String(name).toUpperCase()));
    const picksPorLado=[
        {side:'Azul',picks:picksAzuis||[],enemies:picksVermelhos||[]},
        {side:'Vermelho',picks:picksVermelhos||[],enemies:picksAzuis||[]}
    ];
    const region=String(_DRAFT_REGIAO||'ALL').toUpperCase();
    picksPorLado.forEach(function(team){
        team.picks.forEach(function(pick){
            const enemyCounters=team.enemies.filter(function(enemy){
                const data=obterDadosBrawlerDinamico(enemy);
                return data&&Array.isArray(data.bomContra)&&data.bomContra.some(function(name){
                    return String(name).toUpperCase()===String(pick).toUpperCase();
                });
            });
            const mapRows=_getDadosBrutos().filter(function(row){
                if(String(row.pick||'').trim().toUpperCase()!==String(pick).toUpperCase())return false;
                if(normalizarChaveDraft(row.mapa)!==normalizarChaveDraft(mapaEscolhido)||
                   normalizarChaveDraft(row.modo)!==normalizarChaveDraft(modoEscolhido))return false;
                if(region!=='ALL'){
                    const regions=String(row.regiao||'').toUpperCase().split(/[\/|,;\s]+/);
                    if(regions.indexOf(region)<0)return false;
                }
                return true;
            });
            const sample=mapRows.length;
            const wins=mapRows.filter(row=>Number(row.win)===1).length;
            const mapWR=sample?wins/sample*100:null;
            if(enemyCounters.length){
                issues.push({
                    type:'counter',side:team.side,pick:pick,enemy:enemyCounters,
                    alternative:sugerirMelhorTroca(pick),
                    message:'O lado '+team.side+' utilizou '+pick+' contra respostas que podem pressioná-lo.'
                });
            }
            if(sample>=3&&mapWR<45){
                issues.push({
                    type:'map',side:team.side,pick:pick,sample:sample,wr:mapWR,
                    alternative:sugerirMelhorTroca(pick),
                    message:pick+' tem desempenho baixo neste mapa na amostra disponível.'
                });
            }
        });
    });
    const topMap=calcularMetaMapa(mapaEscolhido,1,modoEscolhido).slice(0,6);
    const picksToReview=topMap.filter(item=>!allPicks.has(String(item.nome).toUpperCase())).slice(0,3);
    return {issues:issues,picksToReview:picksToReview};
}
function registrarResultadoDraft(resultado) {
    const resultBox=document.getElementById('draft-result-analysis');
    const decision=document.getElementById('draft-result-choice');
    if(!resultBox||!decision)return;
    const game={
        modo:modoEscolhido,mapa:mapaEscolhido,firstPick:firstPick,
        picks:{blue:picksAzuis.slice(),red:picksVermelhos.slice()},
        bans:{blue:bansBlueSel.slice(),red:bansRedSel.slice()},
        outcome:resultado
    };
    let serie=null;
    if(window.BSCdraft&&typeof window.BSCdraft.saveGame==='function')serie=window.BSCdraft.saveGame(game);
    decision.hidden=true;
    const isLoss=resultado==='loss';
    const report=isLoss?analisarDraftParaDerrota():null;
    let html='';
    if(isLoss){
        const issues=report.issues;
        html+='<h3>ANÁLISE AUTOMÁTICA · O QUE PODE MELHORAR</h3>';
        html+=issues.length?'<ul class="analise-lista">'+issues.map(function(issue){
            const suggestion=issue.alternative?'<span class="draft-analysis-suggestion">Sugestão para testar: <strong>'+issue.alternative+'</strong>.</span>':'';
            const context=issue.type==='counter'
                ? '<small>Time '+issue.side+' · Respostas inimigas: '+issue.enemy.join(', ')+'</small>'
                : '<small>Time '+issue.side+' · Mapa: '+mapaEscolhido+' · '+issue.sample+' picks · '+issue.wr.toFixed(1)+'% WR</small>';
            return '<li><strong>'+issue.pick+'</strong> — '+issue.message+' '+context+' '+suggestion+'</li>';
        }).join('')+'</ul>':'<p>Nenhum counter direto apareceu na amostra do mapa. Revise a execução, a ordem dos picks e a composição em conjunto.</p>';
        if(report.picksToReview.length){
            html+='<h4>PICKS DE ALTA PRESENÇA PARA AVALIAR NOS PRÓXIMOS BANS</h4><div class="draft-analysis-ban-suggestions">'+report.picksToReview.map(function(item){
                return '<span><img src="'+urlImagemBrawler(item.nome)+'" alt=""><b>'+item.nome+'</b><small>'+item.picks+' picks · '+item.wr.toFixed(0)+'% WR</small></span>';
            }).join('')+'</div>';
        }
    }else{
        html+='<h3>ANÁLISE AUTOMÁTICA · PONTOS FORTES</h3><p>Resultado registrado como vitória. O draft será mantido no histórico para comparação de mapas, picks e bans.</p>';
        const picksFeitos=new Set([].concat(picksAzuis||[],picksVermelhos||[]).map(name=>String(name).toUpperCase()));
        const picks=calcularMetaMapa(mapaEscolhido,1,modoEscolhido).filter(item=>picksFeitos.has(String(item.nome).toUpperCase())).slice(0,3);
        if(picks.length)html+='<div class="draft-analysis-ban-suggestions">'+picks.map(item=>'<span><img src="'+urlImagemBrawler(item.nome)+'" alt=""><b>'+item.nome+'</b><small>'+item.picks+' picks · '+item.wr.toFixed(0)+'% WR</small></span>').join('')+'</div>';
    }
    resultBox.innerHTML=html;
    resultBox.hidden=false;
    const actions=document.getElementById('draft-result-actions');
    if(actions){
        const finished=!!(serie&&serie.finished);
        actions.innerHTML='';
        if(finished){
            const done=document.createElement('span');done.className='draft-series-done';done.textContent='Série concluída.';
            actions.appendChild(done);
            const fresh=document.createElement('button');fresh.type='button';fresh.className='btn-novo-draft';fresh.textContent='COMEÇAR NOVO DRAFT';
            fresh.onclick=function(){window.location.reload();};actions.appendChild(fresh);
        }else{
            const next=document.createElement('button');next.type='button';next.className='btn-novo-draft';next.textContent='PRÓXIMO MAPA';
            next.onclick=function(){
                if(window.BSCdraft&&typeof window.BSCdraft.continueSeries==='function')window.BSCdraft.continueSeries();
                else window.location.reload();
            };
            actions.appendChild(next);
        }
        if(window.BSCdraft&&typeof window.BSCdraft.exportJSON==='function'){
            const exportBtn=document.createElement('button');exportBtn.type='button';exportBtn.className='btn-baixar-print';exportBtn.textContent='EXPORTAR HISTÓRICO';
            exportBtn.onclick=function(){window.BSCdraft.exportJSON();};actions.appendChild(exportBtn);
        }
    }
}
function mostrarAnaliseFinal() {
    const info=document.getElementById('info-panels');if(info)info.style.display='none';
    const roster=document.getElementById('roster-area');if(roster)roster.style.display='none';
    const panel=document.getElementById('analise-final');if(!panel)return;
    panel.style.display='flex';
    panel.innerHTML=`
      <section class="analise-card draft-result-choice" id="draft-result-choice">
        <h3>COMO FOI O RESULTADO DESTA PARTIDA?</h3>
        <p>Registre vitória ou derrota para salvar o draft. Em caso de derrota, o sistema mostra pontos de melhoria com base nos dados do mapa e nos confrontos.</p>
        <div class="draft-result-buttons">
          <button type="button" class="draft-result-loss" onclick="registrarResultadoDraft('loss')">PERDEMOS</button>
          <button type="button" class="draft-result-win" onclick="registrarResultadoDraft('win')">VENCEMOS</button>
        </div>
      </section>
      <section class="analise-card" id="draft-result-analysis" hidden></section>
      <section class="analise-card">
        <h3>RESUMO DO DRAFT · ${modoEscolhido} / ${mapaEscolhido}</h3>
        <div id="print-preview-holder" style="display:flex;justify-content:center;"></div>
        <button class="btn-baixar-print" onclick="window.baixarImagemDraft()">⬇️ BAIXAR IMAGEM DO DRAFT</button>
      </section>
      <div id="draft-result-actions" class="draft-result-actions"></div>
    `;
    const original=document.getElementById('draft-board-capture');
    const holder=document.getElementById('print-preview-holder');
    if(original&&holder){
        const clone=original.cloneNode(true);clone.removeAttribute('id');clone.style.transform='none';
        clone.querySelectorAll('.slot-sugestao-btn,.pre-select-badge,.map-q-wrap,#planned-first-pick').forEach(el=>el.remove());
        clone.style.transform='scale(.85)';clone.style.transformOrigin='top center';holder.appendChild(clone);
    }
}
window.registrarResultadoDraft=registrarResultadoDraft;

window.baixarImagemDraft = function() {
    const alvo = document.getElementById('draft-board-capture');
    if (!alvo || typeof html2canvas === 'undefined') { alert('Não foi possível gerar a imagem (html2canvas não carregado).'); return; }
    document.body.classList.add('bd-export');
    html2canvas(alvo, {
        backgroundColor: '#111217', scale: 2,
        ignoreElements: el => !!(el.classList && (el.classList.contains('slot-sugestao-btn') || el.classList.contains('pre-select-badge') || el.classList.contains('map-q-wrap'))),
        onclone: doc => {
            const c = doc.getElementById('draft-board-capture');
            if (c) { c.style.transform = 'none'; c.style.zoom = '1'; }
            doc.querySelectorAll('.slot-sugestao-btn, .pre-select-badge, .map-q-wrap').forEach(el => el.remove());
        }
    }).then(canvas => {
        document.body.classList.remove('bd-export');
        const link = document.createElement('a');
        link.download = `draft_${limparNome(mapaEscolhido) || 'mapa'}_${Date.now()}.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();
    }).catch(() => document.body.classList.remove('bd-export'));
};


// =====================================================================================
// 7.5 TAMANHO DO TABULEIRO + "?" DO MAPA (melhores first/last pick e top 15)
// =====================================================================================
const _T = (txt) => (window.BSC_I18N ? window.BSC_I18N.t(txt) : txt);

// Escala o tabuleiro (bans + picks + mapa) para ocupar a área livre do draft.
function ajustarTabuleiro(resetar) {
    const board = document.getElementById('draft-board-capture');
    const area = document.getElementById('draft-area');
    if (!board || !area) return;
    if (resetar) { board.style.transform = ''; board.style.transformOrigin = ''; return; }
    if (!draftIniciado || draftFinalizado) return;
    if (document.documentElement.getAttribute('data-platform') === 'mobile') return; // o celular usa o zoom do platform.js
    board.style.transformOrigin = 'top center';
    board.style.transform = 'none';
    const w = board.offsetWidth, h = board.offsetHeight;
    if (!w || !h) return;
    const aw = area.clientWidth - 30, ah = area.clientHeight - 30;
    const k = Math.max(0.5, Math.min(aw / w, ah / h, 1.8));
    board.style.transform = 'scale(' + k.toFixed(3) + ')';
}

// Estimativa de melhores first/last picks e top 15 do mapa a partir do histórico da região escolhida.
// O histórico não registra a ORDEM dos picks, então:
//  - First pick = vitórias altas + pick rate alto + poucos confrontos ruins (escolha segura);
//  - Last pick  = melhor desempenho contra o que o mapa costuma ter (escolha de counter).
function calcularMelhoresPicksMapa(mapa, modo) {
    const dados = _getDadosBrutos();
    if (!dados || !dados.length || !mapa) return null;
    const nm = normalizarChaveDraft(mapa), nmo = normalizarChaveDraft(modo || '');
    const porPartida = new Map();
    dados.forEach(r => {
        if (normalizarChaveDraft(r.mapa) !== nm) return;
        if (nmo && normalizarChaveDraft(r.modo) !== nmo) return;
        if (!porPartida.has(r.id_partida)) porPartida.set(r.id_partida, []);
        porPartida.get(r.id_partida).push(r);
    });
    if (porPartida.size === 0) return null;
    const st = {}, par = {};
    porPartida.forEach(linhas => {
        linhas.forEach(a => {
            const pa = (a.pick || '').trim().toUpperCase(); if (!pa) return;
            const win = parseInt(a.win, 10) === 1;
            (st[pa] = st[pa] || { picks: 0, wins: 0 }).picks++; if (win) st[pa].wins++;
            linhas.forEach(b => {
                if (b.id_time === a.id_time) return;
                const pb = (b.pick || '').trim().toUpperCase(); if (!pb) return;
                const x = ((par[pa] = par[pa] || {})[pb] = par[pa][pb] || { g: 0, w: 0 });
                x.g++; if (win) x.w++;
            });
        });
    });
    const total = Object.values(st).reduce((acc, x) => acc + x.picks, 0) || 1;
    let lista = Object.entries(st).map(([nome, s]) => {
        const wrS = (s.wins + 2.5) / (s.picks + 5);
        const pr = (s.picks / total) * 100;
        let g = 0, w = 0, enf = 0, ruins = 0;
        Object.values(par[nome] || {}).forEach(x => { g += x.g; w += x.w; if (x.g >= 2) { enf++; if (x.w / x.g < 0.4) ruins++; } });
        const wrCampo = (w + 2.5) / (g + 5), expo = enf ? ruins / enf : 0;
        return { nome, picks: s.picks, wr: (s.wins / s.picks) * 100, pr,
                 first: wrS * 100 + pr * 0.5 - expo * 20, last: wrCampo * 100 + wrS * 20 };
    });
    const solidos = lista.filter(x => x.picks >= 2);
    const base = solidos.length >= 5 ? solidos : lista;
    return {
        partidas: porPartida.size,
        first: base.slice().sort((a, b) => b.first - a.first).slice(0, 5),
        last:  base.slice().sort((a, b) => b.last - a.last).slice(0, 5),
        top15: lista.slice().sort((a, b) => b.picks - a.picks || b.wr - a.wr).slice(0, 15)
    };
}

function chaveModoMyAnalysis(mode) {
    const key=normalizarChaveDraft(mode);
    const aliases={brawlball:'brawlBall',gemgrab:'gemGrab',hotzone:'hotZone',heist:'heist',bounty:'bounty',knockout:'knockout'};
    return aliases[key]||mode;
}
function obterPlanoMeuAnalise() {
    try {
        const user=String((typeof window.BSC_USER==='function'&&window.BSC_USER())||'guest').trim().toLowerCase();
        const storageKey='bsc_my_analysis_v1_'+user.replace(/[^a-z0-9_-]/g,'_');
        const saved=JSON.parse(localStorage.getItem(storageKey)||'{}');
        const key=chaveModoMyAnalysis(modoEscolhido)+'::'+mapaEscolhido;
        const analysis=saved&&saved.analyses&&saved.analyses[key];
        if(!analysis)return null;
        const phase=firstPick==='blue'?'first':'last';
        const comps=analysis[phase]&&Array.isArray(analysis[phase].comps)?analysis[phase].comps:[];
        return {phase:phase,comps:comps,key:key};
    }catch(error){
        console.warn('[BSC DRAFT] Não foi possível ler os presets pessoais:',error);
        return null;
    }
}
function atualizarFirstPickPlanejado() {
    const box=document.getElementById('planned-first-pick');if(!box)return;
    const plan=obterPlanoMeuAnalise();
    if(!plan||!plan.comps.length){box.hidden=true;box.innerHTML='';return;}
    const firstAlreadyChosen=firstPick==='blue'?picksAzuis.length>0:picksVermelhos.length>0;
    if(firstAlreadyChosen||draftFinalizado){box.hidden=true;box.innerHTML='';return;}
    // Só contam os bans do próprio lado que está seguindo o preset.
    const bansDoNossoLado=firstPick==='blue'?(bansBlueSel||[]):(bansRedSel||[]);
    const used=new Set(bansDoNossoLado.map(limparNome));
    const preset=plan.comps.find(function(comp){
        const bans=Array.isArray(comp&&comp.bans)?comp.bans:[];
        return bans.filter(function(name){return name&&used.has(limparNome(name));}).length>=2&&!!(comp&&comp.pick);
    });
    if(!preset){box.hidden=true;box.innerHTML='';return;}
    box.innerHTML='<img src="'+urlImagemBrawler(preset.pick)+'" alt="'+String(preset.pick).replace(/"/g,'&quot;')+'"><span>'+plan.phase.toUpperCase()+' PLANEJADO</span>';
    box.hidden=false;
}

let draftMatcherinoBanPromise=null;
function carregarBansMatcherinoMapa() {
    if(draftMatcherinoBanPromise)return draftMatcherinoBanPromise;
    draftMatcherinoBanPromise=fetch('data/api/matcherino_map_bans.json?v=20261227-draft-bans1',{cache:'force-cache'})
        .then(function(response){if(!response.ok)throw new Error('Bans Matcherino HTTP '+response.status);return response.json();})
        .then(function(payload){return payload&&Array.isArray(payload.records)?payload.records:[];})
        .catch(function(error){draftMatcherinoBanPromise=null;throw error;});
    return draftMatcherinoBanPromise;
}
function agregarBansMatcherinoDoMapa(records) {
    const modeKey=normalizarChaveDraft(modoEscolhido),mapKey=normalizarChaveDraft(mapaEscolhido);
    const region=String(_DRAFT_REGIAO||'ALL').toUpperCase();
    const totals=new Map();let games=0,matches=0,recordsUsed=0;
    (records||[]).forEach(function(record){
        if(normalizarChaveDraft(record.modo)!==modeKey||normalizarChaveDraft(record.mapa)!==mapKey)return;
        if(region!=='ALL'&&String(record.regiao||'').toUpperCase()!==region)return;
        recordsUsed++;games+=Number(record.games||0);matches+=Number(record.matches||0);
        (Array.isArray(record.brawlers)?record.brawlers:[]).forEach(function(item){
            const key=String(item.brawler||'').trim().toUpperCase();if(!key)return;
            const total=totals.get(key)||{name:item.brawler,bans:0,banGames:0,banMatches:0};
            total.bans+=Number(item.bans||0);
            total.banGames+=Number(item.ban_games||0);
            total.banMatches+=Number(item.ban_matches||0);
            totals.set(key,total);
        });
    });
    return {games:games,matches:matches,records:recordsUsed,brawlers:Array.from(totals.values()).sort((a,b)=>b.bans-a.bans||b.banMatches-a.banMatches).slice(0,12)};
}

function abrirAjudaMapa() {
    const btn=document.getElementById('btn-map-ajuda');if(!btn)return;
    const aberto=document.querySelector('.bd-pop');
    if(aberto){aberto.remove();btn.setAttribute('aria-expanded','false');return;}
    const info=calcularMelhoresPicksMapa(mapaEscolhido,modoEscolhido);
    const plan=obterPlanoMeuAnalise();
    const pop=document.createElement('div');pop.className='bd-pop bd-pop-map-help';pop.style.cssText='position:fixed;z-index:120000;box-sizing:border-box;width:min(520px,calc(100vw - 24px));max-height:min(72vh,660px);overflow-x:hidden;overflow-y:auto;padding:14px;background:#06170e;border:1px solid #39c878;border-radius:14px;color:#f5f7f1;box-shadow:0 18px 50px rgba(0,0,0,.68);';
    const title=document.createElement('h4');
    title.textContent='PICKS E PRESETS · '+(mapaEscolhido||'')+' · '+_DRAFT_REGIAO;
    pop.appendChild(title);
    const tabs=document.createElement('div');tabs.className='bd-tabs';tabs.setAttribute('role','tablist');
    const body=document.createElement('div');
    function show(key){
        tabs.querySelectorAll('button').forEach(tab=>tab.setAttribute('aria-selected',String(tab.dataset.k===key)));
        body.innerHTML='';
        if(key==='myplan'){
            if(!plan||!plan.comps.length){body.innerHTML='<div class="bd-empty">Nenhum preset salvo em MY ANALISYS para este mapa e modo.</div>';return;}
            const note=document.createElement('p');note.className='bd-note';
            note.textContent='Estratégia de '+(plan.phase==='first'?'FIRST PICK':'LAST PICK')+'. Seus presets salvos para este mapa.';
            body.appendChild(note);
            const grid=document.createElement('div');grid.className='bd-my-plans';
            plan.comps.forEach((comp,index)=>{
                const card=document.createElement('article');card.className='bd-my-plan-card';
                const bans=Array.isArray(comp.bans)?comp.bans.filter(Boolean):[];
                const banHtml=bans.map(name=>'<span><img src="'+urlImagemBrawler(name)+'" alt=""><small>'+name+'</small></span>').join('');
                const pickHtml=comp.pick?'<div class="bd-plan-pick"><img src="'+urlImagemBrawler(comp.pick)+'" alt=""><strong>'+comp.pick+'</strong></div>':'<div class="bd-empty">Pick não definido</div>';
                card.innerHTML='<header><strong>PRESET '+String(index+1).padStart(2,'0')+'</strong></header><div class="bd-plan-bans">'+(banHtml||'<small>Sem bans registrados</small>')+'</div>'+pickHtml;
                grid.appendChild(card);
            });
            body.appendChild(grid);return;
        }
        if(key==='bans'){
            body.innerHTML='<div class="bd-empty">Carregando bans Matcherino…</div>';
            carregarBansMatcherinoMapa().then(function(records){
                if(!pop.isConnected)return;
                const result=agregarBansMatcherinoDoMapa(records);
                body.innerHTML='';
                if(!result.brawlers.length){body.innerHTML='<div class="bd-empty">Não há bans Matcherino publicados para este mapa, modo e região.</div>';return;}
                const note=document.createElement('p');note.className='bd-note';
                note.textContent='Fonte: Matcherino · '+result.matches+' partidas · '+result.games+' games · '+result.records+' registros agregados.';
                body.appendChild(note);
                const list=document.createElement('ul');list.className='bd-list';
                result.brawlers.forEach(function(item,index){
                    const li=document.createElement('li');
                    li.innerHTML='<span class="bd-rank">'+(index+1)+'</span><img src="'+urlImagemBrawler(item.name)+'" alt=""><span>'+item.name+'</span><span class="bd-wr">'+item.bans+' bans</span><span class="bd-pk">'+item.banMatches+' partidas</span>';
                    list.appendChild(li);
                });
                body.appendChild(list);
            }).catch(function(error){
                if(!pop.isConnected)return;
                body.innerHTML='<div class="bd-empty">Não foi possível carregar os bans Matcherino agora.</div>';
                console.warn('[BSC DRAFT] Bans Matcherino indisponíveis:',error);
            });
            return;
        }
        const rows=info&&Array.isArray(info[key])?info[key]:[];
        if(!rows.length){body.innerHTML='<div class="bd-empty">Sem dados suficientes para este recorte.</div>';return;}
        const list=document.createElement('ul');list.className='bd-list';
        rows.forEach((item,index)=>{
            const li=document.createElement('li');
            li.innerHTML='<span class="bd-rank">'+(index+1)+'</span><img alt="" src="'+urlImagemBrawler(item.nome)+'" onerror="this.style.visibility=\'hidden\'"><span>'+item.nome+'</span><span class="bd-wr">'+Number(item.wr||0).toFixed(0)+'%</span><span class="bd-pk">'+item.picks+'p</span>';
            list.appendChild(li);
        });
        body.appendChild(list);
    }
    [['first','First Picks'],['last','Last Picks'],['top15','Top 15'],['bans','Bans Matcherino'],['myplan','Meus Presets']].forEach(([key,label])=>{
        const tab=document.createElement('button');tab.type='button';tab.dataset.k=key;tab.setAttribute('role','tab');tab.textContent=label;
        tab.addEventListener('click',()=>show(key));tabs.appendChild(tab);
    });
    pop.appendChild(tabs);pop.appendChild(body);
    const note=document.createElement('p');note.className='bd-note';
    note.textContent=(info?info.partidas+' partidas analisadas · ':'')+'Dados históricos do mapa e modo selecionados.';
    pop.appendChild(note);
    show(firstPick==='blue'?'first':'last');
    document.body.appendChild(pop);
    const rect=btn.getBoundingClientRect();
    pop.style.top=Math.max(8,Math.min(window.innerHeight-pop.getBoundingClientRect().height-8,rect.bottom+8))+'px';
    pop.style.left=Math.max(8,Math.min(window.innerWidth-pop.offsetWidth-8,rect.left+rect.width/2-pop.offsetWidth/2))+'px';
    btn.setAttribute('aria-expanded','true');
    const close=(event)=>{
        if(event.type==='keydown'&&event.key!=='Escape')return;
        if(event.type==='click'&&(pop.contains(event.target)||btn.contains(event.target)))return;
        pop.remove();btn.setAttribute('aria-expanded','false');
        document.removeEventListener('click',close);document.removeEventListener('keydown',close);
    };
    setTimeout(()=>{document.addEventListener('click',close);document.addEventListener('keydown',close);},0);
}

// =====================================================================================
// 8. INICIALIZAÇÃO
// =====================================================================================

// ── Injeção de CSS: oculta info-panels (META TOP / COUNTERS) e aumenta o draft ──────
(function _injetarEstilosDraft() {
    const style = document.createElement('style');
    style.textContent = `
        /* Oculta o painel META TOP 10 e COUNTERS */
        #info-panels { display: none !important; }

        /* Draft menor, roster maior */
        .draft-area   { flex: 3 !important; }
        .roster-area  { flex: 2 !important; min-width: 200px !important; max-width: 320px !important; }

        /* Variáveis de tamanho — draft menor na vertical */
        :root {
            --ban-slot-size:  48px  !important;
            --pick-slot-size: 82px !important;
            --map-w: 260px          !important;
            --map-h: 390px          !important;
        }

        /* Labels do mapa */
        #map-nome-label { font-size: 17px !important; }
        #map-modo-icon  { width: 30px !important; height: 30px !important; }
        .map-order-row { display:flex; align-items:center; justify-content:center; gap:10px; min-height:38px; }
        .map-order-row .map-modo-top { display:block !important; width:34px !important; height:34px !important; }
        .map-order-row .coin-topo { position:static !important; transform:none !important; display:flex; }
        .map-order-row .coin-topo img { width:34px;height:34px; }
        .planned-first-pick { position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:6;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:4px;padding:8px;background:#071a2dbb;border:1px solid #39a0ff;border-radius:10px;color:#9bcaff;font-size:9px;font-weight:900;pointer-events:none; }
        .planned-first-pick[hidden] { display:none !important; }
        .planned-first-pick img { width:76px;height:76px;object-fit:contain; }
        .setup-back-btn { display:inline-flex;align-items:center;justify-content:center;margin:0 0 12px;padding:7px 12px;border:1px solid #28684a;border-radius:7px;background:#0a2c1d;color:#b7e5c7;font-weight:800;cursor:pointer; }
        .setup-title,.analise-card h3 { color:#68d391 !important; }
        .navbar a[style*="ff00ff"] { color:#68d391 !important; }

        /* Área do draft */
        .draft-board-capture { padding: 8px 10px 10px !important; gap: 6px !important; }

        /* Grid de brawlers — 3 colunas na área maior */
        .roster-grid { grid-template-columns: repeat(3, 1fr) !important; gap: 5px !important; }
        .brawler-name { font-size: 10px !important; margin-top: 3px !important; }
        .search-bar   { font-size: 13px !important; padding: 8px 10px !important; }
    `;
    (document.head || document.documentElement).appendChild(style);
})();
function inicializarSistema() {
    gerarRoster();
    document.getElementById('btn-iniciar-draft').addEventListener('click', () => { if (window.BSCdraft) window.BSCdraft.open(); else iniciarSetup(); });
    const voltarMenu=document.getElementById('btn-voltar-menu');
    if(voltarMenu)voltarMenu.addEventListener('click',()=>{
        document.getElementById('setup-overlay').style.display='none';
        if(window.BSCdraft&&typeof window.BSCdraft.openTypeFlow==='function')window.BSCdraft.openTypeFlow();
        else document.getElementById('tc-iniciar').style.display='block';
    });
    const voltarModo=document.getElementById('btn-voltar-modo');
    if(voltarModo)voltarModo.addEventListener('click',()=>{
        document.getElementById('setup-mapa').style.display='none';
        document.getElementById('setup-modo').style.display='block';
    });
    const voltarMapa=document.getElementById('btn-voltar-mapa');
    if(voltarMapa)voltarMapa.addEventListener('click',()=>{
        document.getElementById('setup-lado').style.display='none';
        document.getElementById('setup-mapa').style.display='block';
        const vertical=document.getElementById('vertical-layout');if(vertical)vertical.style.display='none';
    });
    const btnAjuda = document.getElementById('btn-map-ajuda');
    if (btnAjuda) btnAjuda.addEventListener('click', abrirAjudaMapa);
    const atualizarAssetsDraft=function(){
        if(window.BSC_ASSETS&&typeof window.BSC_ASSETS.decorar==='function'){
            const roster=document.getElementById('roster');if(roster)window.BSC_ASSETS.decorar(roster);
        }
        if(!draftIniciado){
            if(document.getElementById('setup-modo')&&document.getElementById('setup-modo').style.display!=='none')popularGridModos();
            if(document.getElementById('setup-mapa')&&document.getElementById('setup-mapa').style.display!=='none'&&modoEscolhido)popularGridMapas(modoEscolhido);
        }
        if(mapaEscolhido){
            const mapImg=document.getElementById('map-img');if(mapImg)mapImg.src=urlImagemMapa(mapaEscolhido);
            const modeImg=document.getElementById('map-modo-icon');if(modeImg)modeImg.src=urlImagemModo(modoEscolhido);
        }
    };
    window.addEventListener('bsc-assets-ready',atualizarAssetsDraft);
    atualizarAssetsDraft();
    window.addEventListener('resize', () => ajustarTabuleiro());
    const searchInput = document.getElementById('search');
    if (searchInput) { searchInput.removeAttribute('oninput'); searchInput.addEventListener('input', window.filtrar); }
    // CSV já foi disparado no início do script; aqui só registra callback extra se ainda não carregou
    if (_getDadosBrutos().length === 0) {
        carregarCSVDraft(null);
    }
}

if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', inicializarSistema); }
else { inicializarSistema(); }


window.BSC_DRAFT_DATA_API = {
    getRawRows: function () { return Array.isArray(_draftDadosBrutos) ? _draftDadosBrutos.slice() : []; },
    getRows: function () { return _getDadosBrutos().slice(); },
    getMapMeta: function (mode, map, minPicks) { return calcularMetaMapa(map, minPicks || 1, mode); },
    getBrawlerStats: function (name) { return calcularDadosBrawler(name); },
    getBrawlers: function () { return BRAWLERS.slice(); },
    getRegion: function () { return _DRAFT_REGIAO; },
    isReady: function () { return !!_csvCarregado; }
};

