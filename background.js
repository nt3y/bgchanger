/**
 * @name Profile Background Skin Selector
 * @description Replaces the default profile background picker with a custom all-skins selector.
 */
(() => {
  const LOG = "[PenguBackgroundSelector]";
  const STYLE_ID = "pengu-background-selector-style";
  const SKINS_URL = "/lol-game-data/assets/v1/skins.json";
  const PROFILE_URL = "/lol-summoner/v1/current-summoner/summoner-profile";

  let skinsPromise = null;
  let allSkins = [];
  let selectedSkin = null;
  let visibleStart = -1;
  let visibleEnd = -1;
  let layoutKey = "";
  let opening = false;

  const state = {
    query: "",
    champion: "all",
    sort: "name",
    rarities: new Set(),
    view: "grid",
  };

  const rarityNames = {
    transcendent: "Transcendent",
    exalted: "Exalted",
    ultimate: "Ultimate",
    mythic: "Mythic",
    legendary: "Legendary",
    epic: "Epic",
    normal: "Other",
  };

  const rarityOrder = ["ultimate", "mythic", "legendary", "epic", "normal"];

  function normalizeRarity(raw) {
    const value = String(raw || "normal")
      .replace(/^k/i, "")
      .replace("NoRarity", "normal")
      .toLowerCase();

    return rarityNames[value] ? value : "normal";
  }

  function imageList(skin) {
    return [
      skin.splashPath,
      skin.uncenteredSplashPath,
      skin.tilePath,
      skin.loadScreenPath,
    ].filter(Boolean);
  }

  function championFromPath(skin) {
    return String(skin.splashPath || skin.uncenteredSplashPath || skin.tilePath || skin.loadScreenPath || "")
      .match(/Characters\/([^/]+)\//i)?.[1] || "";
  }

  function prettyName(name) {
    return String(name || "")
      .replace(/([a-z])([A-Z])/g, "$1 $2")
      .replace(/_/g, " ")
      .trim();
  }

  function escapeHtml(value) {
    return String(value || "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }[char]));
  }

  async function getSkins() {
    if (allSkins.length) return allSkins;
    if (skinsPromise) return skinsPromise;

    skinsPromise = fetch(SKINS_URL, { cache: "force-cache" })
      .then((response) => response.json())
      .then((payload) => {
        const list = Array.isArray(payload) ? payload : Object.values(payload || {});

        allSkins = list
          .filter((skin) => skin && skin.id && imageList(skin).length)
          .map((skin) => {
            const champion = prettyName(skin.championName || skin.alias || championFromPath(skin));
            const name = prettyName(skin.name || champion || "Skin");
            const rarity = normalizeRarity(skin.rarity);

            return {
              id: Number(skin.id),
              name,
              champion,
              rarity,
              images: imageList(skin),
              search: `${name} ${champion} ${rarityNames[rarity]}`.toLowerCase(),
            };
          })
          .sort((a, b) => a.name.localeCompare(b.name) || a.id - b.id);

        console.log(LOG, "loaded", allSkins.length, "background skins");
        return allSkins;
      });

    return skinsPromise;
  }

  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    if (!document.head) return;

    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      .pengu-bg-modal {
        position: fixed;
        top: 42px;
        left: 50%;
        transform: translateX(-50%);
        width: min(920px, calc(100vw - 150px));
        height: min(560px, calc(100vh - 130px));
        z-index: 999999;
        display: grid;
        grid-template-columns: 250px 1fr;
        grid-template-rows: minmax(0, 1fr) 62px;
        background:
          radial-gradient(circle at 76% 18%, rgba(10, 200, 185, 0.08), transparent 28%),
          linear-gradient(135deg, #020910 0%, #07121c 48%, #010509 100%);
        color: #f0e6d2;
        font-family: Spiegel, Arial, sans-serif;
        border: 1px solid rgba(120, 90, 40, 0.7);
        box-sizing: border-box;
      }

      .pengu-bg-side {
        border-right: 1px solid rgba(120, 90, 40, 0.42);
        padding: 18px 20px 14px;
        background: rgba(1, 10, 19, 0.48);
        min-width: 0;
        overflow: hidden;
      }

      .pengu-bg-brand {
        display: flex;
        align-items: center;
        gap: 10px;
        margin-bottom: 18px;
        color: #f0e6d2;
        font-family: Georgia, serif;
        font-size: 18px;
        letter-spacing: 0.12em;
        text-transform: uppercase;
      }

      .pengu-bg-logo {
        width: 38px;
        height: 38px;
        background: url(/fe/lol-navigation/images/lol-logo.png) center / contain no-repeat;
        filter: drop-shadow(0 0 8px rgba(200, 170, 110, 0.25));
      }

      .pengu-bg-input-wrap {
        position: relative;
        margin-bottom: 18px;
      }

      .pengu-bg-search {
        width: 100%;
        height: 36px;
        border: 1px solid #2b3a42;
        border-radius: 5px;
        background: rgba(1, 10, 19, 0.62);
        color: #f0e6d2;
        padding: 0 15px 0 50px;
        outline: none;
        font-size: 14px;
        box-sizing: border-box;
      }

      .pengu-bg-search:focus,
      .pengu-bg-select:focus,
      .pengu-bg-skin-filter:focus {
        border-color: #c8aa6e;
        box-shadow: 0 0 0 1px rgba(200, 170, 110, 0.25);
      }

      .pengu-bg-search-icon {
        position: absolute;
        left: 16px;
        top: 9px;
        width: 16px;
        height: 16px;
        border: 2px solid #c9c1b1;
        border-radius: 50%;
        opacity: 0.9;
      }

      .pengu-bg-search-icon::after {
        content: "";
        position: absolute;
        width: 10px;
        height: 3px;
        right: -8px;
        bottom: -4px;
        background: #c9c1b1;
        transform: rotate(45deg);
      }

      .pengu-bg-section-title {
        margin: 0 0 10px;
        color: #c8aa6e;
        font-size: 15px;
        letter-spacing: 0.12em;
        text-transform: uppercase;
      }

      .pengu-bg-label {
        margin: 10px 0 6px;
        color: #c9c1b1;
        font-size: 14px;
      }

      .pengu-bg-select,
      .pengu-bg-skin-filter {
        width: 100%;
        height: 34px;
        border: 1px solid #2b3a42;
        border-radius: 4px;
        background: rgba(1, 10, 19, 0.62);
        color: #f0e6d2;
        padding: 0 15px;
        outline: none;
        font-size: 14px;
        box-sizing: border-box;
      }

      .pengu-bg-rarities {
        margin-top: 12px;
        display: grid;
        gap: 8px;
      }

      .pengu-bg-rarity {
        height: 24px;
        display: grid;
        grid-template-columns: 28px 1fr 24px;
        align-items: center;
        gap: 10px;
        color: #c9c1b1;
        cursor: pointer;
        font-size: 13px;
      }

      .pengu-bg-rarity img {
        width: 20px;
        height: 20px;
        object-fit: contain;
      }

      .pengu-bg-rarity input {
        width: 20px;
        height: 20px;
        margin: 0;
        appearance: none;
        border: 1px solid #3c4b53;
        border-radius: 3px;
        background: rgba(1, 10, 19, 0.6);
      }

      .pengu-bg-rarity input:checked {
        border-color: #c8aa6e;
        background: linear-gradient(#c8aa6e, #785a28);
        box-shadow: inset 0 0 0 4px #07121c;
      }

      .pengu-bg-clear {
        margin-top: 14px;
        width: 154px;
        height: 36px;
        border: 1px solid #2b3a42;
        border-radius: 4px;
        background: transparent;
        color: #c9c1b1;
        font-weight: 700;
        letter-spacing: 0.08em;
        cursor: pointer;
      }

      .pengu-bg-main {
        min-width: 0;
        display: grid;
        grid-template-rows: 68px minmax(0, 1fr);
        padding: 44px 22px 0 22px;
      }

      .pengu-bg-top {
        display: grid;
        grid-template-columns: 1fr 190px 46px 46px;
        gap: 8px;
        align-items: start;
      }

      .pengu-bg-title {
        font-family: Georgia, serif;
        font-size: 20px;
        font-weight: 700;
        letter-spacing: 0.04em;
        text-transform: uppercase;
      }

      .pengu-bg-count {
        margin-top: 8px;
        color: #a09b8c;
        font-size: 14px;
      }

      .pengu-bg-sort,
      .pengu-bg-view {
        height: 38px;
        border: 1px solid #2b3a42;
        border-radius: 5px;
        background: rgba(1, 10, 19, 0.58);
        color: #c9c1b1;
        font-size: 13px;
      }

      .pengu-bg-view {
        color: #7f8589;
        font-size: 19px;
        cursor: pointer;
      }

      .pengu-bg-view.active {
        color: #c8aa6e;
        border-color: #c8aa6e;
      }

      .pengu-bg-close,
      .pengu-bg-min,
      .pengu-bg-box {
        position: absolute;
        top: 10px;
        width: 28px;
        height: 28px;
        border: 0;
        background: transparent;
        color: #c9c1b1;
        font-size: 31px;
        line-height: 34px;
        cursor: pointer;
      }

      .pengu-bg-close { right: 12px; }
      .pengu-bg-box { right: 50px; font-size: 19px; }
      .pengu-bg-min { right: 88px; }

      .pengu-bg-scroll {
        min-height: 0;
        overflow-y: auto;
        overflow-x: hidden;
        padding-right: 10px;
        scrollbar-width: thin;
        scrollbar-color: #26343b transparent;
      }

      .pengu-bg-scroll::-webkit-scrollbar {
        width: 10px;
      }

      .pengu-bg-scroll::-webkit-scrollbar-track {
        background: transparent;
      }

      .pengu-bg-scroll::-webkit-scrollbar-thumb {
        background: #26343b;
        border-radius: 999px;
      }

      .pengu-bg-canvas {
        position: relative;
      }

      .pengu-bg-card {
        position: absolute;
        width: 160px;
        height: 226px;
        border: 1px solid rgba(70, 55, 20, 0.8);
        border-radius: 8px;
        overflow: hidden;
        background: #010a13 center / cover no-repeat;
        cursor: pointer;
        box-sizing: border-box;
        transition: border-color 0.14s ease, box-shadow 0.14s ease, transform 0.14s ease;
      }

      .pengu-bg-card:hover,
      .pengu-bg-card.selected {
        border-color: #c8aa6e;
        box-shadow: 0 0 0 1px #c8aa6e, 0 0 18px rgba(200, 170, 110, 0.28);
      }

      .pengu-bg-card.selected {
        transform: translateY(-2px);
      }

      .pengu-bg-card img {
        width: 100%;
        height: 100%;
        display: block;
        object-fit: cover;
      }

      .pengu-bg-info {
        position: absolute;
        left: 0;
        right: 0;
        bottom: 0;
        min-height: 50px;
        display: grid;
        grid-template-columns: 26px 1fr;
        align-items: center;
        gap: 6px;
        padding: 8px 10px;
        background: rgba(1, 10, 19, 0.82);
        box-sizing: border-box;
      }

      .pengu-bg-info img {
        width: 21px;
        height: 21px;
        object-fit: contain;
      }

      .pengu-bg-card-name {
        color: #f0e6d2;
        font-size: 12px;
        line-height: 16px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .pengu-bg-card-champ {
        margin-top: 3px;
        color: #a09b8c;
        font-size: 11px;
      }

      .pengu-bg-card.list {
        width: 100%;
        height: 112px;
      }

      .pengu-bg-card.list .pengu-bg-info {
        left: 154px;
        top: 0;
        min-height: 100%;
        grid-template-columns: 34px 1fr;
        background: linear-gradient(90deg, rgba(1, 10, 19, 0.8), rgba(1, 10, 19, 0.94));
      }

      .pengu-bg-footer {
        grid-column: 1 / -1;
        display: grid;
        grid-template-columns: 120px 1fr 180px;
        align-items: center;
        gap: 14px;
        padding: 8px 20px;
        border-top: 1px solid rgba(120, 90, 40, 0.42);
        background: rgba(1, 10, 19, 0.78);
      }

      .pengu-bg-exit,
      .pengu-bg-apply {
        height: 40px;
        border-radius: 4px;
        cursor: pointer;
        font-weight: 700;
        letter-spacing: 0.08em;
      }

      .pengu-bg-exit {
        border: 1px solid #c8aa6e;
        color: #f0e6d2;
        background: transparent;
      }

      .pengu-bg-apply {
        border: 1px solid #c8aa6e;
        color: #f0e6d2;
        background: linear-gradient(#9b742d, #644119);
        font-size: 14px;
      }

      .pengu-bg-apply:disabled {
        opacity: 0.5;
        cursor: default;
      }

      .pengu-bg-status {
        color: #c8aa6e;
        font-size: 14px;
        overflow: hidden;
        white-space: nowrap;
        text-overflow: ellipsis;
      }
    `;

    document.head.appendChild(style);
  }

  function filteredSkins() {
    const query = state.query.toLowerCase();
    const rarities = state.rarities;
    let list = allSkins.filter((skin) => {
      if (state.champion !== "all" && skin.champion !== state.champion) return false;
      if (rarities.size && !rarities.has(skin.rarity)) return false;
      if (query && !skin.search.includes(query)) return false;
      return true;
    });

    list = [...list];
    if (state.sort === "champion") {
      list.sort((a, b) => a.champion.localeCompare(b.champion) || a.name.localeCompare(b.name));
    } else if (state.sort === "rarity") {
      list.sort((a, b) => rarityOrder.indexOf(a.rarity) - rarityOrder.indexOf(b.rarity) || a.name.localeCompare(b.name));
    } else {
      list.sort((a, b) => a.name.localeCompare(b.name) || a.id - b.id);
    }

    return list;
  }

  function iconForRarity(rarity) {
    if (rarity === "normal") return "";
    return `/lol-game-data/assets/v1/rarity-gem-icons/${rarity}.png`;
  }

  function setImage(img, skin, index = 0) {
    if (!img || !skin.images[index]) return;
    img.src = skin.images[index];
    img.loading = "eager";
    img.decoding = "async";
    img.alt = skin.name;
    img.onerror = () => {
      if (skin.images[index + 1]) setImage(img, skin, index + 1);
    };
  }

  function setStatus(text) {
    const status = document.querySelector(".pengu-bg-status");
    if (status) status.textContent = text || "";
  }

  function createCard(skin, index, cols, cardW, cardH, gap, padding) {
    const card = document.createElement("button");
    card.type = "button";
    card.className = `pengu-bg-card${state.view === "list" ? " list" : ""}`;
    card.dataset.skinId = String(skin.id);
    if (selectedSkin && selectedSkin.id === skin.id) card.classList.add("selected");

    const icon = iconForRarity(skin.rarity);
    card.innerHTML = `
      <img>
      <div class="pengu-bg-info">
        ${icon ? `<img src="${icon}" alt="">` : `<span></span>`}
        <div>
          <div class="pengu-bg-card-name">${escapeHtml(skin.name)}</div>
          <div class="pengu-bg-card-champ">${escapeHtml(skin.champion)}</div>
        </div>
      </div>
    `;

    const row = Math.floor(index / cols);
    const col = index % cols;
    card.style.left = state.view === "list" ? `${padding}px` : `${padding + col * (cardW + gap)}px`;
    card.style.top = `${padding + row * (cardH + gap)}px`;
    card.style.width = state.view === "list" ? `calc(100% - ${padding * 2}px)` : `${cardW}px`;
    card.style.height = `${cardH}px`;
    card.style.backgroundImage = `url("${skin.images[0]}")`;
    setImage(card.querySelector("img"), skin);

    card.addEventListener("click", () => {
      selectedSkin = skin;
      document.querySelectorAll(".pengu-bg-card.selected").forEach((node) => node.classList.remove("selected"));
      card.classList.add("selected");
      const apply = document.querySelector(".pengu-bg-apply");
      if (apply) apply.disabled = false;
      setStatus(`Selected ${skin.name}`);
    });

    return card;
  }

  function renderGrid() {
    const root = document.querySelector(".pengu-bg-modal");
    const scroll = root?.querySelector(".pengu-bg-scroll");
    const canvas = root?.querySelector(".pengu-bg-canvas");
    const count = root?.querySelector(".pengu-bg-count");
    if (!root || !scroll || !canvas || !count) return;

    const list = filteredSkins();
    const gap = state.view === "list" ? 12 : 12;
    const padding = 0;
    const cardW = state.view === "list" ? Math.max(280, scroll.clientWidth - 14) : 160;
    const cardH = state.view === "list" ? 84 : 226;
    const cols = state.view === "list" ? 1 : Math.max(1, Math.floor((scroll.clientWidth - 18 + gap) / (cardW + gap)));
    const rows = Math.ceil(list.length / cols);
    const height = Math.max(scroll.clientHeight, padding + rows * (cardH + gap) + 16);
    const nextLayoutKey = `${state.view}:${cols}:${list.length}:${scroll.clientWidth}`;

    count.textContent = `${list.length.toLocaleString()} skins`;
    canvas.style.height = `${height}px`;

    const startRow = Math.max(0, Math.floor(scroll.scrollTop / (cardH + gap)) - 2);
    const endRow = Math.min(rows, Math.ceil((scroll.scrollTop + scroll.clientHeight) / (cardH + gap)) + 3);
    const start = startRow * cols;
    const end = Math.min(list.length, endRow * cols);

    if (start === visibleStart && end === visibleEnd && layoutKey === nextLayoutKey) return;

    visibleStart = start;
    visibleEnd = end;
    layoutKey = nextLayoutKey;
    canvas.innerHTML = "";

    const fragment = document.createDocumentFragment();
    for (let i = start; i < end; i++) {
      fragment.appendChild(createCard(list[i], i, cols, cardW, cardH, gap, padding));
    }
    canvas.appendChild(fragment);
  }

  function refreshGrid() {
    visibleStart = -1;
    visibleEnd = -1;
    layoutKey = "";
    const scroll = document.querySelector(".pengu-bg-scroll");
    if (scroll) scroll.scrollTop = 0;
    renderGrid();
    requestAnimationFrame(renderGrid);
  }

  async function applySelected() {
    if (!selectedSkin) {
      setStatus("Select a skin first.");
      return;
    }

    setStatus("Applying...");
    const response = await fetch(PROFILE_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        key: "backgroundSkinId",
        value: selectedSkin.id,
      }),
    });

    if (!response.ok) {
      const text = await response.text().catch(() => "");
      throw new Error(`Apply failed: ${response.status} ${text}`);
    }

    setStatus(`Applied ${selectedSkin.name}`);
    console.log(LOG, "applied backgroundSkinId", selectedSkin.id);
  }

  function closeModal() {
    document.querySelector(".pengu-bg-modal")?.remove();
    visibleStart = -1;
    visibleEnd = -1;
    layoutKey = "";
  }

  function modalHtml(champions) {
    return `
      <div class="pengu-bg-side">
        <div class="pengu-bg-brand"><div class="pengu-bg-logo"></div><div>Skin Selector</div></div>
        <div class="pengu-bg-input-wrap">
          <div class="pengu-bg-search-icon"></div>
          <input class="pengu-bg-search" type="search" placeholder="Search skins...">
        </div>

        <div class="pengu-bg-section-title">Filters</div>
        <div class="pengu-bg-label">Champion</div>
        <select class="pengu-bg-select">
          <option value="all">All Champions</option>
          ${champions.map((champion) => `<option value="${escapeHtml(champion)}">${escapeHtml(champion)}</option>`).join("")}
        </select>

        <div class="pengu-bg-label">Skin Name</div>
        <input class="pengu-bg-skin-filter" type="search" placeholder="Filter by skin name...">

        <div class="pengu-bg-label">Rarity</div>
        <div class="pengu-bg-rarities">
          ${rarityOrder.map((rarity) => `
            <label class="pengu-bg-rarity">
              ${iconForRarity(rarity) ? `<img src="${iconForRarity(rarity)}" alt="">` : `<span></span>`}
              <span>${rarityNames[rarity]}</span>
              <input type="checkbox" value="${rarity}">
            </label>
          `).join("")}
        </div>
        <button class="pengu-bg-clear" type="button">CLEAR FILTERS</button>
      </div>

      <main class="pengu-bg-main">
        <div class="pengu-bg-top">
          <div>
            <div class="pengu-bg-title">All Skins</div>
            <div class="pengu-bg-count">Loading skins...</div>
          </div>
          <select class="pengu-bg-sort">
            <option value="name">Sort by: Name A-Z</option>
            <option value="champion">Sort by: Champion</option>
            <option value="rarity">Sort by: Rarity</option>
          </select>
          <button class="pengu-bg-view pengu-bg-grid active" type="button" title="Grid view">▦</button>
          <button class="pengu-bg-view pengu-bg-list" type="button" title="List view">☷</button>
        </div>
        <div class="pengu-bg-scroll"><div class="pengu-bg-canvas"></div></div>
      </main>

      <button class="pengu-bg-min" type="button">−</button>
      <button class="pengu-bg-box" type="button">□</button>
      <button class="pengu-bg-close" type="button">×</button>

      <footer class="pengu-bg-footer">
        <button class="pengu-bg-exit" type="button">EXIT</button>
        <div class="pengu-bg-status"></div>
        <button class="pengu-bg-apply" type="button" disabled>APPLY</button>
      </footer>
    `;
  }

  async function openModal() {
    if (opening) return;
    opening = true;

    injectStyle();
    closeModal();
    selectedSkin = null;
    state.query = "";
    state.champion = "all";
    state.sort = "name";
    state.rarities.clear();
    state.view = "grid";

    const modal = document.createElement("div");
    modal.className = "pengu-bg-modal";
    modal.innerHTML = modalHtml([]);
    document.body.appendChild(modal);

    const search = modal.querySelector(".pengu-bg-search");
    const skinFilter = modal.querySelector(".pengu-bg-skin-filter");
    const select = modal.querySelector(".pengu-bg-select");
    const sort = modal.querySelector(".pengu-bg-sort");
    const scroll = modal.querySelector(".pengu-bg-scroll");
    const apply = modal.querySelector(".pengu-bg-apply");
    setStatus("Loading skins...");

    function setQuery(value) {
      state.query = value.trim();
      search.value = value;
      skinFilter.value = value;
      refreshGrid();
    }

    search.addEventListener("input", () => setQuery(search.value));
    skinFilter.addEventListener("input", () => setQuery(skinFilter.value));
    select.addEventListener("change", () => {
      state.champion = select.value;
      refreshGrid();
    });
    sort.addEventListener("change", () => {
      state.sort = sort.value;
      refreshGrid();
    });
    modal.querySelectorAll(".pengu-bg-rarity input").forEach((input) => {
      input.addEventListener("change", () => {
        if (input.checked) state.rarities.add(input.value);
        else state.rarities.delete(input.value);
        refreshGrid();
      });
    });
    modal.querySelector(".pengu-bg-clear").addEventListener("click", () => {
      state.query = "";
      state.champion = "all";
      state.rarities.clear();
      search.value = "";
      skinFilter.value = "";
      select.value = "all";
      modal.querySelectorAll(".pengu-bg-rarity input").forEach((input) => {
        input.checked = false;
      });
      refreshGrid();
    });
    modal.querySelector(".pengu-bg-grid").addEventListener("click", () => {
      state.view = "grid";
      modal.querySelector(".pengu-bg-grid").classList.add("active");
      modal.querySelector(".pengu-bg-list").classList.remove("active");
      refreshGrid();
    });
    modal.querySelector(".pengu-bg-list").addEventListener("click", () => {
      state.view = "list";
      modal.querySelector(".pengu-bg-list").classList.add("active");
      modal.querySelector(".pengu-bg-grid").classList.remove("active");
      refreshGrid();
    });
    modal.querySelector(".pengu-bg-close").addEventListener("click", closeModal);
    modal.querySelector(".pengu-bg-exit").addEventListener("click", closeModal);
    modal.querySelector(".pengu-bg-min").addEventListener("click", closeModal);
    modal.querySelector(".pengu-bg-box").addEventListener("click", () => setStatus("Already full size."));
    apply.addEventListener("click", async () => {
      try {
        await applySelected();
      } catch (error) {
        console.error(LOG, error);
        setStatus(error.message || "Apply failed.");
      }
    });
    scroll.addEventListener("scroll", renderGrid, { passive: true });
    window.addEventListener("resize", renderGrid, { passive: true });

    requestAnimationFrame(renderGrid);

    try {
      await getSkins();
      const champions = [...new Set(allSkins.map((skin) => skin.champion).filter(Boolean))]
        .sort((a, b) => a.localeCompare(b));
      select.innerHTML = `
        <option value="all">All Champions</option>
        ${champions.map((champion) => `<option value="${escapeHtml(champion)}">${escapeHtml(champion)}</option>`).join("")}
      `;
      setStatus("");
      refreshGrid();
      setTimeout(renderGrid, 120);
    } finally {
      opening = false;
    }
  }

  function getProfileButton(event) {
    return event.target?.closest?.(".style-profile-skin-picker-button");
  }

  function suppressProfileButton(event) {
    if (!getProfileButton(event)) return;
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
  }

  function interceptProfileButton(event) {
    if (!getProfileButton(event)) return;
    suppressProfileButton(event);
    openModal().catch((error) => {
      console.error(LOG, error);
      setStatus(error.message || "Could not open selector.");
      opening = false;
    });
  }

  document.addEventListener("pointerdown", suppressProfileButton, true);
  document.addEventListener("mousedown", suppressProfileButton, true);
  document.addEventListener("mouseup", suppressProfileButton, true);
  document.addEventListener("click", interceptProfileButton, true);
  injectStyle();
})();
