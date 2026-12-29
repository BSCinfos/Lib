/*
 * BSCinfos - Navegação lateral global + estilos PC / TABLET / CELULAR
 * CSS permanece em style.css; este arquivo cuida somente do comportamento.
 */
(function () {
    "use strict";

    const PLATFORM_KEY = "bscinfos_platform";
    const NAV_KEY = "bscinfos_nav_open";
    const VALID = ["pc", "tablet", "mobile"];
    // URL /exec do Google Apps Script; será preenchida após a implantação.
    const PRIVATE_REGISTRATION_URL = "https://script.google.com/macros/s/AKfycbwptXfpK-RslQopG-B_YlLQrNISaGGaKqNvoEC3aSviyD-fPHeazlbYNOdYpXJ7q3QeQQ/exec";

    function detectPlatform() {
        const width = window.innerWidth || document.documentElement.clientWidth || 1200;
        if (width <= 700) return "mobile";
        if (width <= 1100) return "tablet";
        return "pc";
    }

    function getSavedPlatform() {
        try {
            const saved = localStorage.getItem(PLATFORM_KEY);
            return VALID.includes(saved) ? saved : null;
        } catch (e) { return null; }
    }

    function setPlatform(platform, save = true) {
        if (!VALID.includes(platform)) return;
        document.documentElement.setAttribute("data-platform", platform);
        if (save) {
            try { localStorage.setItem(PLATFORM_KEY, platform); } catch (e) {}
        }
        document.querySelectorAll(".platform-switch-btn").forEach(btn => {
            const active = btn.dataset.platform === platform;
            btn.classList.toggle("active", active);
            btn.setAttribute("aria-pressed", active ? "true" : "false");
        });
        window.dispatchEvent(new CustomEvent("bscinfosPlatformChanged", { detail: { platform } }));
    }

    function currentPage() {
        return (location.pathname.split("/").pop() || "index.html").toLowerCase();
    }

    function setupDraftMobileWarning() {
        if (currentPage() !== "draft.html" && currentPage() !== "duels.html") return;
        if (document.querySelector(".draft-mobile-warning")) return;

        const overlay = document.createElement("div");
        overlay.className = "draft-mobile-warning";
        overlay.setAttribute("role", "dialog");
        overlay.setAttribute("aria-modal", "true");
        overlay.setAttribute("aria-label", "Aviso para usar o Draft no celular");
        overlay.innerHTML = `
            <div class="draft-mobile-warning-card">
                <div class="draft-mobile-warning-icon">↔</div>
                <h2>Use o celular na horizontal</h2>
                <p>Gire o aparelho para usar o draft.</p>
                <button type="button" class="draft-mobile-warning-close">ENTENDI</button>
            </div>
        `;

        document.body.appendChild(overlay);

        const closeButton = overlay.querySelector(".draft-mobile-warning-close");
        closeButton.addEventListener("click", function () {
            overlay.classList.add("hidden");
        });

        function updateDraftWarning() {
            const isMobile = document.documentElement.getAttribute("data-platform") === "mobile";
            const isLandscape = window.matchMedia("(orientation: landscape)").matches;

            if (isMobile && !isLandscape) {
                overlay.classList.remove("hidden");
            } else {
                overlay.classList.add("hidden");
            }
        }

        window.addEventListener("resize", updateDraftWarning);
        window.addEventListener("orientationchange", updateDraftWarning);
        window.addEventListener("bscinfosPlatformChanged", updateDraftWarning);
        updateDraftWarning();
    }

    function regionFromPage() {
        return ({
            "sa.html": "SA", "na.html": "NA", "emea.html": "EMEA",
            "ea.html": "EA", "cn.html": "CN", "geral.html": "ALL"
        })[currentPage()] || null;
    }

    function getNickname() {
        try {
            if (typeof window.BSC_USER === "function") {
                const user = window.BSC_USER();
                if (user) return user;
            }
        } catch (e) {}
        try {
            const raw = sessionStorage.getItem("bsc_auth_user");
            if (raw) {
                const obj = JSON.parse(raw);
                if (obj && obj.username) return obj.username;
            }
        } catch (e) {}
        return "Visitante";
    }

    function getNavOpenDefault() {
        try {
            const saved = localStorage.getItem(NAV_KEY);
            if (saved === "0") return false;
            if (saved === "1") return true;
        } catch (e) {}
        // No celular o menu começa fechado; PC e tablet começam aberto.
        return (document.documentElement.getAttribute("data-platform") !== "mobile");
    }

    function saveNavState(open) {
        try { localStorage.setItem(NAV_KEY, open ? "1" : "0"); } catch (e) {}
    }

    function createLink(href, text, cls = "") {
        const a = document.createElement("a");
        a.href = href;
        a.className = "side-nav-link" + (cls ? " " + cls : "");
        a.textContent = text;
        return a;
    }

    function createSectionTitle(text) {
        const div = document.createElement("div");
        div.className = "side-nav-section-title";
        div.textContent = text;
        return div;
    }


    function setupAccountControls(userBox) {
        const logout = userBox.querySelector(".bsc-logout-btn");
        const clock = userBox.querySelector(".bsc-trial-clock");
        const clockText = userBox.querySelector(".bsc-trial-time");
        function isTrial(){ return typeof window.BSC_IS_TRIAL === "function" && window.BSC_IS_TRIAL(); }
        function format(ms){
            const total=Math.max(0,Math.ceil(ms/1000));
            return String(Math.floor(total/60)).padStart(2,"0")+":"+String(total%60).padStart(2,"0");
        }
        function endExpired(){
            if(typeof window.BSC_END_TRIAL==="function") window.BSC_END_TRIAL();
            window.location.replace("login.html");
        }
        function tick(){
            if(!isTrial()){clock.hidden=true;return;}
            const remaining=typeof window.BSC_TRIAL_REMAINING==="function"?window.BSC_TRIAL_REMAINING():0;
            clock.hidden=false; clockText.textContent="Tempo restante: "+format(remaining);
            if(remaining<=0) endExpired();
        }
        logout.addEventListener("click",function(){
            if(!isTrial()){ if(typeof window.BSC_LOGOUT==="function") window.BSC_LOGOUT(); return; }
            let modal=document.querySelector(".bsc-trial-logout-modal");
            if(!modal){
                modal=document.createElement("div"); modal.className="bsc-trial-logout-modal";
                modal.innerHTML='<div class="bsc-trial-logout-card" role="dialog" aria-modal="true"><p>Ao sair, o teste grátis será encerrado.</p><strong>Deseja Sair?</strong><div class="bsc-trial-actions"><button type="button" class="bsc-trial-continue">Continuar testando</button><button type="button" class="bsc-trial-exit">Sair</button></div></div>';
                document.body.appendChild(modal);
                modal.querySelector(".bsc-trial-continue").addEventListener("click",()=>modal.remove());
                modal.querySelector(".bsc-trial-exit").addEventListener("click",()=>{
                    if(typeof window.BSC_END_TRIAL==="function") window.BSC_END_TRIAL();
                    window.location.replace("login.html");
                });
            }
        });
        tick(); window.setInterval(tick,1000);
    }


    function createSideNav() {
        if (document.querySelector(".bsc-side-nav")) return;
        if (currentPage() === "login.html") return;

        document.querySelectorAll("body > nav, body > .navbar").forEach(nav => nav.classList.add("legacy-top-navbar"));
        document.body.classList.add("has-side-navigation");
        if (currentPage() === "draft.html" || currentPage() === "duels.html") document.body.classList.add("draft-page");

        const backdrop = document.createElement("div");
        backdrop.className = "side-nav-backdrop";
        backdrop.setAttribute("aria-hidden", "true");

        const toggle = document.createElement("button");
        toggle.type = "button";
        toggle.className = "side-nav-toggle";
        toggle.setAttribute("aria-label", "Abrir menu");
        toggle.innerHTML = '<span></span><span></span><span></span>';

        const aside = document.createElement("aside");
        aside.className = "bsc-side-nav";
        if (!document.getElementById("bsc-side-nav-uppercase")) {
            const navCaseStyle = document.createElement("style");
            navCaseStyle.id = "bsc-side-nav-uppercase";
            navCaseStyle.textContent = ".bsc-side-nav .side-nav-link,.bsc-side-nav .side-nav-section-title{text-transform:uppercase!important;}";
            document.head.appendChild(navCaseStyle);
        }
        aside.setAttribute("aria-label", "Navegação principal");
        const header = document.createElement("div");
        header.className = "side-nav-header";
        header.innerHTML = '<a href="index.html" class="side-nav-brand" aria-label="BSCinfos"><img class="brand-mark" src="bscinfos-holiday-logo.webp?v=20261220-logo3" alt=""><span class="brand-word">BSCinfos</span></a>';

        const close = document.createElement("button");
        close.type = "button";
        close.className = "side-nav-close";
        close.setAttribute("aria-label", "Fechar menu");
        close.innerHTML = "×";
        header.appendChild(close);
        aside.appendChild(header);

        // Nickname fica acima da seção MENU.
        const userBox = document.createElement("div");
        userBox.className = "side-nav-user";
        userBox.innerHTML = '<span class="side-nav-user-label">USUÁRIO</span><div class="side-nav-user-row"><strong class="side-nav-user-name"></strong><button type="button" class="bsc-logout-btn">Sair</button></div><div class="bsc-trial-clock" hidden><img src="element/time.png" alt=""><span class="bsc-trial-time"></span></div>';
        userBox.querySelector(".side-nav-user-name").textContent = getNickname();
        aside.appendChild(userBox);
        setupAccountControls(userBox);

        const nav = document.createElement("div");
        nav.className = "side-nav-scroll";

        const mainSection = document.createElement("div");
        mainSection.className = "side-nav-section";
        mainSection.appendChild(createSectionTitle("MENU"));
        [
            ["index.html", "MENU"], ["my-analysis.html", "MY ANALISYS"], ["draft.html", "DRAFT"], ["duels.html", "DUELS"],
            ["vivo.html", "AO VIVO"], ["found.html", "FOUND"]
        ].concat((window.BSC_USER && window.BSC_USER() === "admin" && !(window.BSC_IS_TRIAL && window.BSC_IS_TRIAL())) ? [["admin.html", "ADMIN"]] : []).forEach(([href, text]) => mainSection.appendChild(createLink(href, text)));
        nav.appendChild(mainSection);

        const regionsSection = document.createElement("div");
        regionsSection.className = "side-nav-section side-regions-section";
        regionsSection.appendChild(createSectionTitle("REGIÕES"));

        const region = regionFromPage();
        if (region) document.body.classList.add("region-theme-" + region);
        const regionItems = [
            ["sa.html", "SA", "SA", "element/sa.png"],
            ["na.html", "NA", "NA", "element/na.png"],
            ["emea.html", "EMEA", "EMEA", "element/emea.png"],
            ["ea.html", "EA", "EA", "element/ea.png"],
            ["cn.html", "CN", "CN", "element/cn.png"],
            ["geral.html", "ALL", "ALL", "element/geral.png"]
        ];

        function openClassScreen() {
            const main = document.querySelector(".main-container");
            let section = document.getElementById("tela-class");
            if (!section) {
                section = document.createElement("section");
                section.id = "tela-class";
                section.className = "tela-secao tela-oculta";
                section.innerHTML = '<div id="bsc-class-view"><div class="bscbc-loading">Carregando classes...</div></div>';
                const brawlers = document.getElementById("tela-brawlers");
                if (brawlers && brawlers.parentNode) brawlers.parentNode.insertBefore(section, brawlers.nextSibling);
                else if (main) main.appendChild(section);
            }

            document.querySelectorAll(".tela-secao").forEach(function (screen) {
                screen.classList.remove("tela-ativa");
                screen.classList.add("tela-oculta");
            });
            section.classList.remove("tela-oculta");
            section.classList.add("tela-ativa");

            const pageMenu = document.getElementById("sa-menu-btn");
            if (pageMenu) pageMenu.textContent = String(window.REGIAO_ATUAL || region || "SA").toUpperCase() + " ▼ (CLASS)";

            const box = document.getElementById("bsc-class-view");
            if (box) box.innerHTML = '<div class="bscbc-loading">Carregando estatísticas das classes...</div>';

            function renderWhenReady() {
                const api = window.BSC_BRAWLER_CLASS;
                if (!api) {
                    if (box) box.innerHTML = '<p class="bscbc-muted">Não foi possível iniciar a análise de classes. Atualize a página e tente novamente.</p>';
                    return;
                }
                Promise.resolve(api.load()).then(function () {
                    api.renderClass();
                }).catch(function (error) {
                    console.error("[BSC CLASS] Falha ao abrir a tela:", error);
                    if (box) box.innerHTML = '<p class="bscbc-muted">Não foi possível carregar os dados das classes. Verifique sua conexão e tente novamente.</p>';
                });
            }

            if (window.BSC_BRAWLER_CLASS) {
                renderWhenReady();
            } else {
                const previous = document.querySelector("script[data-bsc-brawler-class]");
                if (previous) previous.remove();
                const script = document.createElement("script");
                script.src = "bsc-brawler-class.js?v=20261206-api-profile1";
                script.dataset.bscBrawlerClass = "1";
                script.onload = renderWhenReady;
                script.onerror = function () {
                    if (box) box.innerHTML = '<p class="bscbc-muted">Falha ao carregar o módulo CLASS.</p>';
                };
                document.head.appendChild(script);
            }
        }

        function appendRegionSections(parent, activeRegion) {
            if (!activeRegion) return;
            const section = document.createElement("div");
            section.className = "side-nav-section side-current-region region-context region-" + activeRegion;
            [["meta", "META"], ["brawlers", "BRAWLER"], ["class", "CLASS"], ["mapas", "MAPS"], ["times", "TEAMS"], ["players", "PLAYERS"], ["head-to-head", "HEAD TO HEAD"], ["scrims", "BATTLELOG"]]
                .forEach(([value, label]) => {
                    const a = document.createElement("a");
                    a.href = "#";
                    a.className = "side-nav-link side-screen-link";
                    a.dataset.screen = value;
                    a.textContent = label;
                    a.addEventListener("click", function (event) {
                        event.preventDefault();
                        if (value === "class") {
                            openClassScreen();
                        } else if (value === "tierlist" && window.BSC_TIER_LIST && typeof window.BSC_TIER_LIST.open === "function") {
                            window.BSC_TIER_LIST.open();
                        } else if (["players", "head-to-head"].includes(value) && window.BSC_ANALYSIS_PANELS) {
                            window.BSC_ANALYSIS_PANELS.open(value);
                        } else if (typeof window.mudarTela === "function") {
                            window.mudarTela(value);
                        } else if (typeof mudarTela === "function") {
                            mudarTela(value);
                        }
                        closeMenu();
                    });
                    section.appendChild(a);
                });
            parent.appendChild(section);
        }

        // A região e suas SEÇÕES são montadas como um bloco único.
        // Assim as SEÇÕES ficam SEMPRE imediatamente abaixo da região aberta,
        // e não no final da lista de regiões.
        regionItems.forEach(([href, text, regionCode, image]) => {
            const isActive = region === regionCode;

            const regionBlock = document.createElement("div");
            regionBlock.className = "side-region-block region-block-" + regionCode;
            regionBlock.dataset.region = regionCode;

            const a = createLink(href, text);
            a.classList.add("side-region-link", "region-link-" + regionCode);
            a.dataset.region = regionCode;
            if (isActive) a.classList.add("active");

            if (image) {
                const img = document.createElement("img");
                img.src = image;
                img.alt = "";
                img.onerror = function () { this.style.display = "none"; };
                a.prepend(img);
            }

            regionBlock.appendChild(a);

            if (isActive) {
                appendRegionSections(regionBlock, regionCode);
                regionBlock.classList.add("is-open");
            }

            regionsSection.appendChild(regionBlock);
        });
        nav.appendChild(regionsSection);

        // Realça somente a seção atualmente aberta; não deixa PLAYERS fixo como ativo.
        const syncActiveScreen = function () {
            const active = document.querySelector(".tela-secao.tela-ativa");
            const screen = active && active.id ? active.id.replace(/^tela-/, "") : "";
            nav.querySelectorAll(".side-screen-link").forEach(function (item) {
                item.classList.toggle("active", item.dataset.screen === screen);
            });
        };
        const mainForNav = document.querySelector(".main-container");
        if (mainForNav && window.MutationObserver) {
            const activeObserver = new MutationObserver(syncActiveScreen);
            activeObserver.observe(mainForNav, { subtree: true, attributes: true, attributeFilter: ["class"] });
        }
        syncActiveScreen();

        nav.addEventListener("click", function (event) {
            const link = event.target.closest(".side-screen-link");
            if (!link) return;
            nav.querySelectorAll(".side-screen-link").forEach(function (item) {
                item.classList.toggle("active", item === link);
            });
        });


        function showComingSoon() {
            let overlay = document.querySelector(".bsc-coming-soon-overlay");
            if (!overlay) {
                overlay = document.createElement("div");
                overlay.className = "bsc-coming-soon-overlay";
                overlay.innerHTML = `
                    <div class="bsc-coming-soon-card" role="dialog" aria-modal="true" aria-label="Coming Soon">
                        <div class="bsc-coming-soon-title">Coming Soon</div>
                        <button type="button" class="bsc-coming-soon-close">FECHAR</button>
                    </div>
                `;
                document.body.appendChild(overlay);
                overlay.addEventListener("click", function (event) {
                    if (event.target === overlay || event.target.closest(".bsc-coming-soon-close")) {
                        overlay.classList.remove("show");
                    }
                });
            }
            overlay.classList.add("show");
        }

        // Área de dados personalizados: cada usuário pode cadastrar até 3 times.
        // Os dados ficam separados por login no navegador atual.
        const statsSection = document.createElement("div");
        statsSection.className = "side-nav-section side-data-section";
        const dataHeading = document.createElement("div");
        dataHeading.className = "side-nav-section-title side-data-heading";
        const dataTitle = document.createElement("span");
        dataTitle.textContent = "DADOS";
        const dataCounter = document.createElement("span");
        dataCounter.className = "side-data-counter";
        dataHeading.append(dataTitle, dataCounter);
        statsSection.appendChild(dataHeading);

        const createTeamButton = document.createElement("button");
        createTeamButton.type = "button";
        createTeamButton.className = "side-nav-link side-create-team-button";
        createTeamButton.innerHTML = '<span class="side-create-team-plus" aria-hidden="true">+</span><span>Criar time</span>';
        statsSection.appendChild(createTeamButton);

        const teamList = document.createElement("div");
        teamList.className = "side-created-teams";
        teamList.setAttribute("aria-label", "Times criados por este usuário");
        statsSection.appendChild(teamList);

        nav.appendChild(statsSection);

        const TEAM_STORAGE_PREFIX = "bscinfos_custom_teams_";

        function getCurrentUsername() {
            return String(getNickname() || "Visitante").trim();
        }

        function isAdminLogin() {
            return getCurrentUsername().toLowerCase() === "admin";
        }

        function getTeamStorageKey(username) {
            const owner = String(username || getCurrentUsername()).trim().toLowerCase();
            return TEAM_STORAGE_PREFIX + owner;
        }

        function slugPrivateId(value) {
            return String(value || "").normalize("NFD").replace(/[\\u0300-\\u036f]/g, "")
                .toUpperCase().replace(/[^A-Z0-9]+/g, "").slice(0, 12) || "TEAM";
        }

        function ensurePrivateTeamIdentity(team, owner, index) {
            if (!team || typeof team !== "object") return false;
            let changed = false;
            const normalizedOwner = String(owner || getCurrentUsername()).trim().toLowerCase();
            if (team.owner !== normalizedOwner) { team.owner = normalizedOwner; changed = true; }
            if (!team.createdAt) { team.createdAt = new Date().toISOString(); changed = true; }
            if (!team.region && !team.regiao) { team.region = "SA"; changed = true; }
            if (!team.privateId && !team.id) {
                const stamp = String(team.createdAt).replace(/[^0-9]/g, "").slice(-14) || String(index + 1);
                team.privateId = "PRV_" + slugPrivateId(normalizedOwner) + "_" +
                    slugPrivateId(team.abbreviation || team.name) + "_" + stamp;
                changed = true;
            } else if (!team.privateId && team.id) {
                team.privateId = String(team.id);
                changed = true;
            }
            if (!team.playerTag && team.player_tag) { team.playerTag = team.player_tag; changed = true; }
            team.playerTag = String(team.playerTag || "").trim().toUpperCase();
            return changed;
        }

        let serverPrivateTeams = [];
        let centralPrivateTeams = [];
        window.BSC_PRIVATE_TEAMS_REGISTRY_READY = false;

        function teamLogoCandidates(value) {
            const raw = String(value || "").trim();
            if (!raw) return ["element/teams/unknow.png"];
            const match = raw.match(/[?&]id=([^&#]+)/i) || raw.match(/\/d\/([^/?#]+)/i);
            if (!match) return [raw, "element/teams/unknow.png"];
            let fileId = match[1];
            try { fileId = decodeURIComponent(fileId); } catch (e) {}
            return [
                "https://drive.google.com/thumbnail?id=" + encodeURIComponent(fileId) + "&sz=w512",
                "https://lh3.googleusercontent.com/d/" + encodeURIComponent(fileId),
                raw,
                "element/teams/unknow.png"
            ].filter(function (url, index, all) { return all.indexOf(url) === index; });
        }

        function setTeamLogoImage(image, value) {
            const candidates = teamLogoCandidates(value);
            let current = 0;
            image.loading = "lazy";
            image.onerror = function () {
                current++;
                if (current < candidates.length) {
                    image.src = candidates[current];
                    return;
                }
                image.onerror = null;
                image.style.visibility = "hidden";
            };
            image.src = candidates[0];
        }

        function mergePrivateTeamLists() {
            const lists = Array.prototype.slice.call(arguments);
            const merged = [];
            const positions = new Map();
            lists.forEach(function (list) {
                (Array.isArray(list) ? list : []).forEach(function (team) {
                    if (!team || typeof team !== "object") return;
                    const id = String(team.privateId || team.id || team.createdAt || "").trim();
                    if (!id) return;
                    if (!positions.has(id)) {
                        positions.set(id, merged.length);
                        merged.push(Object.assign({}, team));
                        return;
                    }
                    const index = positions.get(id);
                    const current = merged[index];
                    Object.keys(team).forEach(function (key) {
                        if ((current[key] === undefined || current[key] === null || current[key] === "") &&
                            team[key] !== undefined && team[key] !== null && team[key] !== "") current[key] = team[key];
                    });
                    if (current.logo && /^data:image\//i.test(current.logo) &&
                        team.logo && !/^data:image\//i.test(team.logo)) current.logo = team.logo;
                    if ((!Array.isArray(current.roster) || !current.roster.length) &&
                        Array.isArray(team.roster) && team.roster.length) current.roster = team.roster;
                });
            });
            return merged;
        }

        function readLocalTeamsForUser(username) {
            const owner = String(username || getCurrentUsername()).trim().toLowerCase();
            try {
                const parsed = JSON.parse(localStorage.getItem(getTeamStorageKey(owner)) || "[]");
                if (!Array.isArray(parsed)) return [];
                const teams = parsed.slice(0, 3);
                let changed = false;
                teams.forEach(function (team, index) {
                    if (ensurePrivateTeamIdentity(team, owner, index)) changed = true;
                });
                if (changed) localStorage.setItem(getTeamStorageKey(owner), JSON.stringify(teams));
                return teams;
            } catch (e) { return []; }
        }

        function readTeamsForUser(username) {
            const owner = String(username || getCurrentUsername()).trim().toLowerCase();
            return mergePrivateTeamLists(
                serverPrivateTeams.filter(function (team) { return String(team.owner || "").toLowerCase() === owner; }),
                centralPrivateTeams.filter(function (team) { return String(team.owner || "").toLowerCase() === owner; }),
                readLocalTeamsForUser(owner)
            ).slice(0, 3);
        }

        function readCreatedTeams() {
            return readTeamsForUser(getCurrentUsername());
        }

        function saveTeamsForUser(username, teams) {
            try {
                localStorage.setItem(getTeamStorageKey(username), JSON.stringify(teams.slice(0, 3)));
                return true;
            } catch (e) {
                alert("Não foi possível salvar o time. Tente uma logo menor.");
                return false;
            }
        }

        function saveCreatedTeams(teams) {
            return saveTeamsForUser(getCurrentUsername(), teams);
        }

        async function loadAccountPrivateTeams() {
            if (typeof window.BSC_PRIVATE_API_REQUEST !== "function") return 0;
            const result = await window.BSC_PRIVATE_API_REQUEST({ action: "list" });
            if (!result || !Array.isArray(result.items)) throw new Error("O servidor não retornou uma lista válida de times.");
            serverPrivateTeams = result.items.map(function (entry) {
                const owner = String(entry.owner || "").trim().toLowerCase();
                const id = String(entry.id || "").trim();
                const anchor = String(entry.anchor || "").trim().toUpperCase();
                if (!owner || !id) return null;
                return {
                    name: String(entry.nome || "Time privado"),
                    logo: String(entry.logoUrl || ""),
                    playerTag: anchor ? (anchor.charAt(0) === "#" ? anchor : "#" + anchor) : "",
                    abbreviation: String(entry.sigla || ""),
                    createdAt: String(entry.createdAt || ""),
                    owner: owner,
                    privateId: id,
                    id: id,
                    region: String(entry.regiao || "SA").toUpperCase(),
                    roster: []
                };
            }).filter(Boolean);

            const currentOwner = getCurrentUsername().trim().toLowerCase();
            const own = serverPrivateTeams.filter(function (team) { return team.owner === currentOwner; });
            const local = readLocalTeamsForUser(currentOwner);
            // Recupera sem intervenção as logos antigas que ainda existem neste navegador.
            for (const remoteTeam of own) {
                const localTeam = local.find(function (team) {
                    return String(team.privateId || team.id || "") === String(remoteTeam.privateId || remoteTeam.id || "");
                });
                if (remoteTeam.logo || !localTeam || !/^data:image\//i.test(String(localTeam.logo || ""))) continue;
                try {
                    const uploaded = await window.BSC_PRIVATE_API_REQUEST({
                        action: "logoUpdate",
                        id: String(remoteTeam.privateId || remoteTeam.id || ""),
                        logo: String(localTeam.logo)
                    });
                    if (uploaded && uploaded.logoUrl) remoteTeam.logo = uploaded.logoUrl;
                } catch (error) {
                    console.warn("[BSC PRIVADOS] Migração automática de logo pendente:", error);
                }
            }
            if (!isAdminLogin()) {
                const merged = mergePrivateTeamLists(own, local).slice(0, 3);
                // Guarda apenas os times do próprio login; nunca grava os cadastros de outros usuários no navegador.
                try { localStorage.setItem(getTeamStorageKey(currentOwner), JSON.stringify(merged)); } catch (e) {}
            }
            return serverPrivateTeams.length;
        }

        // O registro criptografado contém roster e estado de leitura; somente o ADMIN o consulta.
        async function loadCentralPrivateTeams() {
            if (!isAdminLogin()) return 0;
            const encodedKey = window.BSC_DATA_KEY && window.BSC_DATA_KEY();
            if (!encodedKey || !window.crypto || !crypto.subtle) {
                throw new Error("Entre novamente como admin para carregar os times privados.");
            }
            function bytesFromBase64(value) {
                const binary = atob(String(value || "").replace(/\s/g, ""));
                const bytes = new Uint8Array(binary.length);
                for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
                return bytes;
            }

            function isPrivateRegistryPacket(bytes) {
                return bytes && bytes.length >= 32 &&
                    bytes[0] === 66 && bytes[1] === 83 && bytes[2] === 67 && bytes[3] === 49;
            }

            // O espelho é servido pelo mesmo domínio do site, sem API pública do GitHub,
            // sem limite de requisições e sem dependência de CORS entre domínios.
            const registryUrl = new URL("data/api/private_teams_registry.txt", document.baseURI);
            registryUrl.searchParams.set("v", String(Date.now()));
            const response = await fetch(registryUrl.toString(), {
                cache: "no-store",
                headers: { "Cache-Control": "no-cache" }
            });
            if (!response.ok) {
                throw new Error("O espelho privado do site respondeu HTTP " + response.status + ".");
            }
            const encodedRegistry = (await response.text()).replace(/\\s/g, "");
            const packed = bytesFromBase64(encodedRegistry);
            if (!isPrivateRegistryPacket(packed)) {
                throw new Error("O espelho do registro privado está vazio ou não contém um pacote BSC1 válido.");
            }
            if (packed.length < 32 || packed[0] !== 66 || packed[1] !== 83 ||
                packed[2] !== 67 || packed[3] !== 49) {
                throw new Error("O arquivo central de times privados está inválido.");
            }
            const key = await crypto.subtle.importKey(
                "raw", bytesFromBase64(encodedKey), { name: "AES-GCM" }, false, ["decrypt"]
            );
            const plain = await crypto.subtle.decrypt(
                { name: "AES-GCM", iv: packed.slice(4, 16) }, key, packed.slice(16)
            );
            const registry = JSON.parse(new TextDecoder().decode(plain));
            if (!registry || !Array.isArray(registry.times)) {
                throw new Error("O registro central não contém uma lista válida de times.");
            }

            centralPrivateTeams = registry.times.map(function (entry) {
                const owner = String(entry && entry.owner || "").trim().toLowerCase();
                const id = String(entry && (entry.id || entry.id_time) || "").trim();
                const anchor = String(entry && (entry.anchor || entry.playerTag || entry.player_tag) || "").trim().toUpperCase();
                if (!owner || !id) return null;
                const previous = serverPrivateTeams.find(function (team) {
                    return String(team.privateId || team.id || "") === id && team.owner === owner;
                }) || readLocalTeamsForUser(owner).find(function (team) {
                    return String(team.privateId || team.id || "") === id;
                }) || {};
                return {
                    name: String(entry.nome || entry.nome_time || previous.name || "Time privado"),
                    logo: String(entry.logo || entry.logoUrl || previous.logo || ""),
                    playerTag: anchor ? (anchor.charAt(0) === "#" ? anchor : "#" + anchor) : String(previous.playerTag || ""),
                    abbreviation: String(entry.sigla || entry.abbreviation || previous.abbreviation || ""),
                    createdAt: String(entry.createdAt || previous.createdAt || ""),
                    owner: owner,
                    privateId: id,
                    id: id,
                    region: String(entry.regiao || entry.region || previous.region || "SA").toUpperCase(),
                    roster: Array.isArray(entry.roster) ? entry.roster : (previous.roster || [])
                };
            }).filter(Boolean);
            window.BSC_PRIVATE_TEAMS_REGISTRY_READY = true;
            return centralPrivateTeams.length;
        }

        window.BSC_LOAD_ACCOUNT_PRIVATE_TEAMS = loadAccountPrivateTeams;
        window.BSC_LOAD_PRIVATE_TEAMS = loadCentralPrivateTeams;
        window.BSC_GET_PRIVATE_TEAMS = function (owner) { return readTeamsForUser(owner); };
        window.BSC_GET_ALL_PRIVATE_TEAMS = function () {
            if (!isAdminLogin()) return [];
            const seen = new Set();
            return serverPrivateTeams.concat(centralPrivateTeams).filter(function (team) {
                const key = String(team && (team.owner || "") || "").toLowerCase() + "::" + String(team && (team.privateId || team.id) || "");
                if (!team || !key || seen.has(key)) return false;
                seen.add(key); return true;
            }).map(function (team) { return Object.assign({}, team); });
        };

        async function enviarCadastroPrivado(team, account, password) {
            if (!PRIVATE_REGISTRATION_URL) {
                throw new Error("A integração ainda não foi conectada. O administrador precisa publicar o Apps Script e configurar a URL.");
            }
            const endpoint = String(PRIVATE_REGISTRATION_URL).trim();
            if (!/^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec$/.test(endpoint)) {
                throw new Error("A URL do cadastro privado não parece ser um endereço /exec válido do Apps Script.");
            }

            const payload = {
                action: "register",
                account: account,
                password: password,
                id: String(team.privateId || ""),
                nome: String(team.name || "").trim(),
                sigla: String(team.abbreviation || "").trim(),
                anchor: String(team.playerTag || "").trim().toUpperCase(),
                regiao: String(team.region || "SA").toUpperCase(),
                createdAt: String(team.createdAt || ""),
                logo: String(team.logo || "")
            };

            // Envia por formulário ao Apps Script e aguarda confirmação real.
            // Assim falhas no Drive/logo não ficam ocultas pelo modo no-cors.
            if (typeof window.BSC_PRIVATE_API_REQUEST !== "function") {
                throw new Error("O módulo de sincronização da conta não foi carregado. Atualize a página.");
            }
            const result = await window.BSC_PRIVATE_API_REQUEST(payload);
            if (!result || !result.ok) {
                throw new Error("O servidor não confirmou o cadastro do time.");
            }
            if (result.logoUrl) team.logo = String(result.logoUrl);
            return result;
        }

        function readVisibleTeamRecords() {
            const currentOwner = getCurrentUsername().trim().toLowerCase();
            if (!isAdminLogin()) {
                return readCreatedTeams().map(function (team, index) {
                    return { owner: currentOwner, team: team, index: index };
                });
            }
            // ADMIN usa a lista remota da planilha; o localStorage não define mais
            // quais proprietários aparecem neste dispositivo.
            const adminLocal = readLocalTeamsForUser(currentOwner);
            const all = mergePrivateTeamLists(serverPrivateTeams, centralPrivateTeams, adminLocal);
            return all.map(function (team) {
                const owner = String(team.owner || "").trim().toLowerCase();
                const ownerTeams = readTeamsForUser(owner);
                const id = String(team.privateId || team.id || "");
                const index = ownerTeams.findIndex(function (item) {
                    return String(item.privateId || item.id || "") === id;
                });
                return { owner: owner, team: team, index: index };
            }).filter(function (record) { return !!record.owner; }).sort(function (a, b) {
                const byOwner = a.owner.localeCompare(b.owner, "pt-BR");
                return byOwner || String(a.team && a.team.name || "").localeCompare(String(b.team && b.team.name || ""), "pt-BR");
            });
        }

        function updateCreatedTeams() {
            const ownTeams = readCreatedTeams();
            const records = readVisibleTeamRecords();
            if (isAdminLogin()) {
                dataCounter.textContent = String(records.length);
                dataCounter.setAttribute("aria-label", records.length + " time(s) privado(s) cadastrados no total");
            } else {
                dataCounter.textContent = (3 - ownTeams.length) + "/3";
                dataCounter.setAttribute("aria-label", (3 - ownTeams.length) + " vagas restantes de 3 para este login");
            }
            createTeamButton.disabled = ownTeams.length >= 3;
            createTeamButton.setAttribute("aria-disabled", ownTeams.length >= 3 ? "true" : "false");
            teamList.replaceChildren();
            if (!records.length) {
                const empty = document.createElement("div");
                empty.className = "side-created-team-empty";
                empty.textContent = isAdminLogin()
                    ? "Nenhum time cadastrado."
                    : "Nenhum time criado.";
                teamList.appendChild(empty);
                return;
            }

            records.forEach(function (record) {
                const team = record.team;
                const item = document.createElement("div");
                item.className = "side-created-team side-created-team-clickable";
                item.tabIndex = 0;
                item.setAttribute("role", "link");
                item.setAttribute("aria-label", "Abrir página do time " + (team.name || "Time"));
                const openTeamPage = function () {
                    const params = new URLSearchParams();
                    params.set("owner", record.owner);
                    params.set("team", String(team.privateId || team.id || ""));
                    if (team.createdAt) params.set("createdAt", team.createdAt);
                    else params.set("index", String(record.index));
                    window.location.href = "time.html?" + params.toString();
                };
                item.addEventListener("click", function (event) {
                    if (event.target.closest(".side-created-team-remove")) return;
                    openTeamPage();
                });
                item.addEventListener("keydown", function (event) {
                    if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        openTeamPage();
                    }
                });
                const logo = document.createElement("img");
                logo.className = "side-created-team-logo";
                logo.alt = "Logo de " + (team.name || "time");
                setTeamLogoImage(logo, team.logo);
                const info = document.createElement("div");
                info.className = "side-created-team-info";
                const name = document.createElement("strong");
                name.textContent = team.name || "Time sem nome";
                const details = document.createElement("span");
                const abbreviation = team.abbreviation ? team.abbreviation.toUpperCase() + " · " : "";
                details.textContent = abbreviation + (team.playerTag || "");
                info.append(name, details);
                if (isAdminLogin()) {
                    const ownerLabel = document.createElement("span");
                    ownerLabel.className = "side-created-team-owner";
                    ownerLabel.textContent = "Login: " + record.owner;
                    info.appendChild(ownerLabel);
                }
                const canManage = record.owner === getCurrentUsername().trim().toLowerCase();
                if (canManage) {
                    const remove = document.createElement("button");
                    remove.type = "button";
                    remove.className = "side-created-team-remove";
                    remove.textContent = "×";
                    remove.title = "Excluir " + (team.name || "time");
                    remove.setAttribute("aria-label", "Excluir time " + (team.name || ""));
                    remove.addEventListener("click", function () {
                        const current = readTeamsForUser(record.owner);
                        const target = current[record.index];
                        if (!target) return;
                        current.splice(record.index, 1);
                        if (saveTeamsForUser(record.owner, current)) updateCreatedTeams();
                    });
                    item.append(logo, info, remove);
                } else {
                    item.append(logo, info);
                }
                teamList.appendChild(item);
            });
        }

        function openCreateTeamDialog() {
            if (readCreatedTeams().length >= 3) return;
            let dialog = document.querySelector(".side-create-team-overlay");
            if (!dialog) {
                dialog = document.createElement("div");
                dialog.className = "side-create-team-overlay";
                dialog.innerHTML = `
                    <section class="side-create-team-dialog" role="dialog" aria-modal="true" aria-labelledby="sideCreateTeamTitle">
                        <button type="button" class="side-create-team-close" aria-label="Fechar">×</button>
                        <h2 id="sideCreateTeamTitle">Criar time</h2>
                        <p>Cada conta pode criar até 3 times privados. O roster é sincronizado com o bot.</p>
                        <form class="side-create-team-form">
                            <label>Nome do time<input name="teamName" maxlength="50" required placeholder="Ex.: Titans01"></label>
                            <label>Logo do time<input name="teamLogo" type="file" accept="image/*" required></label>
                            <label>ID de 1 player<input name="playerTag" maxlength="30" required placeholder="Ex.: #ABC123"></label>
                            <label>Sigla do time<input name="teamAbbreviation" maxlength="10" required placeholder="Ex.: t01"></label>
                            <label>Região do time<select name="teamRegion"><option value="SA">SA</option><option value="NA">NA</option><option value="EMEA">EMEA</option><option value="EA">EA</option><option value="CN">CN</option></select></label>
                            <label>Confirme a senha do login<input name="accountPassword" type="password" autocomplete="current-password" required placeholder="Senha da sua conta"></label>
                            <div class="side-create-team-error" role="alert"></div>
                            <button type="submit" class="side-create-team-submit">Salvar time</button>
                        </form>
                    </section>`;
                document.body.appendChild(dialog);
                dialog.addEventListener("click", function (event) {
                    if (event.target === dialog || event.target.closest(".side-create-team-close")) dialog.classList.remove("show");
                });
                dialog.querySelector(".side-create-team-form").addEventListener("submit", async function (event) {
                    event.preventDefault();
                    const form = event.currentTarget;
                    const error = form.querySelector(".side-create-team-error");
                    error.textContent = "";
                    const current = readCreatedTeams();
                    if (current.length >= 3) {
                        error.textContent = "Limite de 3 times atingido.";
                        updateCreatedTeams();
                        return;
                    }
                    const name = form.elements.teamName.value.trim();
                    const playerTag = form.elements.playerTag.value.trim().toUpperCase();
                    const abbreviation = form.elements.teamAbbreviation.value.trim();
                    const accountPassword = form.elements.accountPassword.value;
                    const file = form.elements.teamLogo.files && form.elements.teamLogo.files[0];
                    if (!name || !playerTag || !abbreviation || !accountPassword || !file) {
                        error.textContent = "Preencha tudo e escolha uma logo.";
                        return;
                    }
                    if (!file.type.startsWith("image/")) {
                        error.textContent = "Escolha uma imagem válida.";
                        return;
                    }
                    if (!playerTag.startsWith("#") || playerTag.length < 2) {
                        error.textContent = "O ID do player deve começar com # (ex.: #ABC123).";
                        return;
                    }
                    if (file.size > 3 * 1024 * 1024) {
                        error.textContent = "A logo deve ter no máximo 3 MB.";
                        return;
                    }
                    try {
                        if (window.BSC_IS_TRIAL && window.BSC_IS_TRIAL()) {
                            error.textContent = "Teste grátis não pode criar time. Entre com uma conta cadastrada.";
                            return;
                        }
                        const logo = await new Promise(function (resolve, reject) {
                            const reader = new FileReader();
                            reader.onload = function () { resolve(String(reader.result)); };
                            reader.onerror = reject;
                            reader.readAsDataURL(file);
                        });
                        const account = getCurrentUsername().trim();
                        if (typeof window.BSC_LOGIN !== "function" || !(await window.BSC_LOGIN(account, accountPassword))) {
                            error.textContent = "Senha incorreta.";
                            form.elements.accountPassword.value = "";
                            form.elements.accountPassword.focus();
                            return;
                        }

                        const createdAt = new Date().toISOString();
                        const owner = account.toLowerCase();
                        const privateId = "PRV_" + slugPrivateId(owner) + "_" + slugPrivateId(abbreviation || name) + "_" +
                            createdAt.replace(/[^0-9]/g, "").slice(-14);
                        const team = {
                            name, logo, playerTag, abbreviation, createdAt,
                            owner, privateId, region: String(form.elements.teamRegion.value || "SA").toUpperCase()
                        };

                        const registration = await enviarCadastroPrivado(team, account, accountPassword);
                        if (registration && registration.logoUrl) team.logo = String(registration.logoUrl);
                        current.push(team);
                        if (saveCreatedTeams(current)) {
                            form.reset();
                            dialog.classList.remove("show");
                            updateCreatedTeams();
                            alert(registration && registration.logoWarning
                                ? "Time cadastrado! A logo ficou pendente e será reenviada quando o Drive estiver autorizado. " + registration.logoWarning
                                : "Time cadastrado!");
                        }
                    } catch (e) {
                        error.textContent = e && e.message
                            ? e.message
                            : "Falha ao cadastrar. Verifique a conexão.";
                    }
                });
            }
            const form = dialog.querySelector(".side-create-team-form");
            form.reset();
            form.querySelector(".side-create-team-error").textContent = "";
            dialog.classList.add("show");
            const firstInput = form.elements.teamName;
            if (firstInput) firstInput.focus();
        }

        createTeamButton.addEventListener("click", openCreateTeamDialog);
        updateCreatedTeams();

        // Carrega os cadastros do servidor em qualquer dispositivo, vinculados ao login.
        if (typeof window.BSC_PRIVATE_API_REQUEST === "function") {
            loadAccountPrivateTeams().then(function () {
                updateCreatedTeams();
            }).catch(function (error) {
                console.warn("[BSC PRIVADOS] Não foi possível carregar os times desta conta:", error);
                // Para ADMIN, o registro central já é a fonte completa dos times.
                // Não exibe um segundo aviso redundante enquanto a lista central carrega.
                if (isAdminLogin()) return;
                const note = document.createElement("div");
                note.className = "side-created-team-empty";
                note.textContent = /sess[aã]o privada/i.test(String(error && error.message || ""))
                    ? "Saia e entre novamente para sincronizar."
                    : "Falha ao carregar os times. Atualize a página.";
                teamList.appendChild(note);
            });
        }
        if (isAdminLogin()) {
            loadCentralPrivateTeams().then(function () {
                updateCreatedTeams();
            }).catch(function (error) {
                console.error("[BSC PRIVADOS] Falha ao carregar detalhes centrais:", error);
                updateCreatedTeams();
                // Não confunde falha de sincronização com ausência real de times.
                if (!readVisibleTeamRecords().length) {
                    const note = document.createElement("div");
                    note.className = "side-created-team-empty";
                    const details = String(error && error.message || error || "Erro desconhecido");
                    note.textContent = "Falha ao carregar times: " +
                        details.slice(0, 180);
                    teamList.appendChild(note);
                }
            });
        }

        const styleSection = document.createElement("div");
        styleSection.className = "side-nav-section side-style-section";
        styleSection.appendChild(createSectionTitle("ESTILO DA INTERFACE"));
        const switcher = document.createElement("div");
        switcher.className = "platform-switcher";
        switcher.setAttribute("aria-label", "Escolher tipo de interface");

        [
            ["pc", "PC", "element/pc.png"],
            ["tablet", "TABLET", "element/tablet.png"],
            ["mobile", "CELULAR", "element/smart.png"]
        ].forEach(([value, text, icon]) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "platform-switch-btn";
            btn.dataset.platform = value;
            btn.setAttribute("aria-label", "Usar interface " + text);
            btn.innerHTML = '<img src="' + icon + '" alt=""><span>' + text + '</span>';
            btn.addEventListener("click", function () { setPlatform(value, true); });
            switcher.appendChild(btn);
        });
        styleSection.appendChild(switcher);
        if (window.BSC_I18N) nav.appendChild(window.BSC_I18N.buildSelector());
        nav.appendChild(styleSection);

        aside.appendChild(nav);
        document.body.appendChild(backdrop);
        document.body.appendChild(toggle);
        document.body.appendChild(aside);
        if (window.BSC_I18N) window.BSC_I18N.apply(aside);
        if (!document.querySelector(".bsc-social-footer")) {
            const footer=document.createElement("footer");
            footer.className="bsc-social-footer";
            footer.innerHTML = typeof window.BSC_FOOTER_HTML === "function" ? window.BSC_FOOTER_HTML() : "";
            document.body.appendChild(footer);
        }

        // L.I.B é carregada somente para a sessão ADMIN real (nunca para o teste grátis).
        const libUser = String(window.BSC_USER && window.BSC_USER() || "").trim().toLowerCase();
        const libIsAdmin = libUser === "admin" && !(window.BSC_IS_TRIAL && window.BSC_IS_TRIAL());
        if (libIsAdmin && !document.querySelector("script[data-lib-ai-chat]")) {
            const libScript = document.createElement("script");
            libScript.src = "lib-ai-chat.js?v=20261229-admin6";
            libScript.dataset.libAiChat = "1";
            document.body.appendChild(libScript);
        }

        function updateState(open, save = true) {
            document.body.classList.toggle("side-nav-open", open);
            document.body.classList.toggle("side-nav-closed", !open);
            toggle.setAttribute("aria-label", open ? "Fechar menu" : "Abrir menu");
            toggle.title = open ? "Fechar menu" : "Abrir menu";
            if (save) saveNavState(open);
        }
        function openMenu() { updateState(true); }
        function closeMenu() { updateState(false); }

        toggle.addEventListener("click", function () {
            updateState(!document.body.classList.contains("side-nav-open"));
        });
        close.addEventListener("click", closeMenu);
        backdrop.addEventListener("click", closeMenu);
        // No PC, manter a navegação lateral fixa ao trocar de página.
        // Em telas compactas, recolher o menu continua liberando a área útil.
        aside.querySelectorAll("a:not(.side-screen-link)").forEach(a => a.addEventListener("click", function () {
            if (document.documentElement.getAttribute("data-platform") !== "pc") closeMenu();
        }));

        // Estado inicial.
        updateState(getNavOpenDefault(), false);
    }

    function syncAutoPlatform() {
        if (getSavedPlatform()) return;
        setPlatform(detectPlatform(), false);
    }

    function init() {
        const saved = getSavedPlatform();
        setPlatform(saved || detectPlatform(), false);
        window.addEventListener("resize", syncAutoPlatform, { passive: true });
        window.addEventListener("orientationchange", syncAutoPlatform, { passive: true });
        if (document.body) {
            createSideNav();
            setupDraftMobileWarning();
        } else {
            document.addEventListener("DOMContentLoaded", function () {
                createSideNav();
                setupDraftMobileWarning();
            }, { once: true });
        }
    }


    function setupDraftResponsiveBoard() {
        if (currentPage() !== "draft.html" && currentPage() !== "duels.html") return;

        const fit = function () {
            const board = document.getElementById("draft-board-capture");
            const area = document.getElementById("draft-area");
            if (!board || !area || board.offsetWidth === 0 || area.offsetWidth === 0) return;

            const platform = document.documentElement.getAttribute("data-platform");
            if (platform !== "mobile") {
                board.style.zoom = "";
                return;
            }

            // No celular, o tabuleiro inteiro precisa caber na área visível.
            // Medimos o tamanho original e calculamos a escala necessária.
            board.style.zoom = "1";
            board.style.transform = "none";

            const naturalWidth = board.offsetWidth;
            const naturalHeight = board.offsetHeight;
            if (!naturalWidth || !naturalHeight) return;

            const availableWidth = Math.max(100, area.clientWidth - 12);
            const availableHeight = Math.max(100, area.clientHeight - 8);
            const scale = Math.min(
                availableWidth / naturalWidth,
                availableHeight / naturalHeight,
                1
            );

            board.style.zoom = String(Math.max(0.34, scale));
        };

        window.addEventListener("resize", fit);
        window.addEventListener("orientationchange", function () { setTimeout(fit, 120); });
        window.addEventListener("bscinfosPlatformChanged", function () { setTimeout(fit, 80); });

        // O Draft é montado dinamicamente depois do carregamento da página.
        const observer = new MutationObserver(function () {
            if (document.getElementById("draft-board-capture")) {
                setTimeout(fit, 50);
            }
        });
        observer.observe(document.body, { childList: true, subtree: true });
        setTimeout(fit, 150);
        setTimeout(fit, 500);
    }

    init();
    setupDraftResponsiveBoard();

    window.BSCInfosPlatform = {
        get: function () { return document.documentElement.getAttribute("data-platform"); },
        set: function (platform) { setPlatform(platform, true); },
        reset: function () {
            try { localStorage.removeItem(PLATFORM_KEY); localStorage.removeItem(NAV_KEY); } catch (e) {}
            setPlatform(detectPlatform(), false);
        },
        openNav: function () {
            document.body.classList.add("side-nav-open");
            document.body.classList.remove("side-nav-closed");
            saveNavState(true);
        },
        closeNav: function () {
            document.body.classList.remove("side-nav-open");
            document.body.classList.add("side-nav-closed");
            saveNavState(false);
        }
    };
})();
