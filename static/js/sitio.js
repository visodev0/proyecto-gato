(function () {
  "use strict";
  const root = document.documentElement;
  const temaBtns = document.querySelectorAll(".tema-btn");
  const syncTema = () => temaBtns.forEach((b) => b.setAttribute("aria-pressed", String(root.dataset.tema === "oscuro")));
  syncTema();
  temaBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const dark = root.dataset.tema !== "oscuro";
      if (dark) root.dataset.tema = "oscuro"; else delete root.dataset.tema;
      try { localStorage.setItem("pg-tema", dark ? "oscuro" : "claro"); } catch {  }
      syncTema();
    });
  });
  const menuBtn = document.querySelector(".menu-btn");
  const nav = document.getElementById("nav");
  if (menuBtn && nav) {
    const setMenu = (open) => { nav.classList.toggle("abierto", open); menuBtn.setAttribute("aria-expanded", String(open)); };
    menuBtn.addEventListener("click", () => setMenu(!nav.classList.contains("abierto")));
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && nav.classList.contains("abierto")) { setMenu(false); menuBtn.focus(); }
    });
  }
  const ntForm = document.querySelector("[data-nt-buscar]");
  if (ntForm) newsSearch(ntForm);
  function newsSearch(form) {
    const d = form.dataset;
    const input = form.querySelector("[data-q]");
    const sug = form.querySelector(".nt-sug");
    const res = document.querySelector("[data-nt-res]");
    const normal = document.querySelector("[data-nt-normal]");
    const count = res.querySelector("[data-nt-n]");
    const catsBox = res.querySelector("[data-nt-gatos]");
    const list = res.querySelector("[data-nt-lista]");
    const months = d.meses.split(",");
    const paw = document.querySelector(".nt-sinfoto");
    const BATCH = 30;
    let data = null, loading = null, limit = BATCH, timer = 0, active = -1;
    const fold = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
    const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
    const fecha = (f) => `${+f.slice(8, 10)} ${months[+f.slice(5, 7) - 1]} ${f.slice(0, 4)}`;
    const fill = (tpl, q, n) => tpl.replace("{q}", q).replace("{n}", n);
    function folded(s) {
      let out = "";
      const pos = [];
      for (let i = 0; i < s.length; i++) {
        const f = fold(s[i]);
        for (let k = 0; k < f.length; k++) { out += f[k]; pos.push(i); }
      }
      return { out, pos };
    }
    function mark(s, words) {
      const { out, pos } = folded(s);
      const hits = new Array(s.length).fill(false);
      for (const w of words) {
        for (let i = out.indexOf(w); i !== -1; i = out.indexOf(w, i + 1)) {
          if (i > 0 && /[a-z0-9]/.test(out[i - 1])) continue;
          for (let k = i; k < i + w.length; k++) hits[pos[k]] = true;
        }
      }
      let html = "", open = false;
      for (let i = 0; i < s.length; i++) {
        if (hits[i] !== open) { html += hits[i] ? "<mark>" : "</mark>"; open = hits[i]; }
        html += esc(s[i]);
      }
      return open ? html + "</mark>" : html;
    }
    function snippet(n, words) {
      const at = Math.max(0, n.k.indexOf(" " + words[0]));
      const start = Math.max(0, at - 80);
      const cut = n.x.slice(start, start + 220);
      return (start ? "…" : "") + cut + (n.x.length > start + 220 ? "…" : "");
    }
    function load() {
      if (!loading) {
        count.textContent = d.tCargando;
        loading = fetch(d.indice)
          .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
          .then((j) => {
            const keyOf = (s) => " " + fold(s).replace(/[^a-z0-9]/g, " ");
            j.noticias.forEach((n) => { n.k = keyOf(n.x); n.kt = keyOf(n.t); });
            j.gatos.forEach((g) => { g.k = fold(g.n); });
            data = j;
          })
          .catch(() => { loading = null; count.textContent = d.tError; });
      }
      return loading;
    }
    function photo(n) {
      if (!n.i) return paw ? paw.outerHTML : '<span class="nt-sinfoto"></span>';
      const img = `<img src="${d.base}${esc(n.i)}" alt="" loading="lazy" decoding="async" width="480" height="360">`;
      return n.s ? `<span class="sens">${img}<span class="sens-capa"><b>${esc(d.sensible)}</b></span></span>` : img;
    }
    function catCard(g) {
      const img = g.f
        ? `<img src="${d.base}fotos/${esc(g.i)}-m.webp" alt="" loading="lazy" decoding="async" width="440" height="440">`
        : (paw ? paw.outerHTML : "");
      return `<a class="nt-gato" href="${d.prefix}gatos/${encodeURIComponent(g.s)}/"><span class="nt-gato-im${g.x ? " sens" : ""}">${img}</span>`
        + `<span><b>${esc(g.n)}</b><small>${esc(d["e" + g.e[0].toUpperCase() + g.e.slice(1)] || "")}</small>`
        + `<span class="nt-gato-link">${esc(d.tFicha)} →</span></span></a>`;
    }
    function search() {
      const q = input.value.trim();
      const words = fold(q).split(/[^a-z0-9]+/).filter(Boolean);
      res.hidden = !words.length;
      normal.hidden = !!words.length;
      if (!words.length) return;
      if (!data) { load().then(() => { if (data) search(); }); return; }
      const found = data.noticias.filter((n) => words.every((w) => n.kt.includes(" " + w) || n.k.includes(" " + w)));
      const whole = words.join(" ");
      catsBox.innerHTML = data.gatos.filter((g) => g.k === whole).map(catCard).join("");
      count.textContent = found.length === 1 ? fill(d.tUno, q) : found.length ? fill(d.tN, q, found.length) : fill(d.tNinguna, q);
      let html = "", year = "";
      for (const n of found.slice(0, limit)) {
        if (n.f.slice(0, 4) !== year) { year = n.f.slice(0, 4); html += `<h2 class="nt-anio">${year}</h2>`; }
        html += `<a class="nt-fila" href="${d.base}${n.u}" hreflang="es"><time datetime="${n.f}">${fecha(n.f)}</time>`
          + `<div><h3>${mark(n.t, words)}</h3><p>${mark(snippet(n, words), words)}</p></div>${photo(n)}</a>`;
      }
      if (found.length > limit) html += `<p class="nt-mas"><button type="button" class="btn s" data-nt-mas>${esc(d.tMas)} (${found.length - limit})</button></p>`;
      list.innerHTML = html;
    }
    function suggest() {
      const w = fold(input.value.trim());
      const items = data && w ? data.gatos.filter((g) => g.k.startsWith(w) && g.k !== w).slice(0, 6) : [];
      active = -1;
      sug.innerHTML = items.map((g, i) => `<li role="option" id="nt-sug-${i}" data-nombre="${esc(g.n)}">${esc(g.n)}`
        + `<span>${esc(d["e" + g.e[0].toUpperCase() + g.e.slice(1)] || "")}</span></li>`).join("");
      sug.hidden = !items.length;
      input.setAttribute("aria-expanded", String(!sug.hidden));
      input.removeAttribute("aria-activedescendant");
    }
    function closeSug() { sug.hidden = true; input.setAttribute("aria-expanded", "false"); input.removeAttribute("aria-activedescendant"); }
    function pick(name) { input.value = name; closeSug(); run(); }
    function run() {
      limit = BATCH;
      const q = input.value.trim();
      const url = new URL(location.href);
      if (q) url.searchParams.set("q", q); else url.searchParams.delete("q");
      history.replaceState(null, "", url);
      search();
    }
    input.addEventListener("input", () => {
      if (input.value.trim() && !data) load().then(suggest); else suggest();
      clearTimeout(timer);
      timer = setTimeout(run, 200);
    });
    input.addEventListener("keydown", (e) => {
      const opts = [...sug.querySelectorAll("li")];
      if (e.key === "Escape" && !sug.hidden) { e.preventDefault(); closeSug(); return; }
      if (!opts.length || sug.hidden) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        active = (active + (e.key === "ArrowDown" ? 1 : -1) + opts.length) % opts.length;
        opts.forEach((o, i) => o.setAttribute("aria-selected", String(i === active)));
        input.setAttribute("aria-activedescendant", opts[active].id);
      } else if (e.key === "Enter" && active >= 0) {
        e.preventDefault();
        pick(opts[active].dataset.nombre);
      }
    });
    input.addEventListener("blur", () => setTimeout(closeSug, 150));
    sug.addEventListener("mousedown", (e) => e.preventDefault());
    sug.addEventListener("click", (e) => { const li = e.target.closest("li"); if (li) pick(li.dataset.nombre); });
    form.addEventListener("submit", (e) => { e.preventDefault(); closeSug(); clearTimeout(timer); run(); });
    list.addEventListener("click", (e) => { if (e.target.closest("[data-nt-mas]")) { limit += BATCH; search(); } });
    const q0 = new URLSearchParams(location.search).get("q");
    if (q0) { input.value = q0; search(); }
  }
  const box = document.querySelector("[data-filtros]");
  if (!box) return;
  const cards = [...document.querySelectorAll("[data-lista] .card")];
  const chips = [...box.querySelectorAll(".chip")];
  const search = box.querySelector("[data-buscar]");
  const count = box.querySelector("[data-cuenta]");
  const empty = document.querySelector("[data-vacio]");
  const template = box.dataset.textoN;
  const norm = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
  let filter = "todos";
  const matches = (c, f) => {
    const d = c.dataset;
    switch (f) {
      case "todos": return true;
      case "urgentes": return d.urgente === "1";
      case "apadrinados": return d.apadrinado === "1";
      case "macho": case "hembra": return d.sexo === f;
      case "cachorro": case "adulto": case "mayor": return d.edad === f;
      default: return d.estado === f;
    }
  };
  const BATCH = 60;
  const more = document.querySelector("[data-mas]");
  let limit = BATCH;
  function apply() {
    const q = norm(search.value);
    let n = 0;
    cards.forEach((c) => {
      const match = matches(c, filter) && (!q || norm(c.dataset.nombre).includes(q));
      if (match) n++;
      c.hidden = !match || n > limit;
    });
    count.textContent = template.replace("{n}", n);
    empty.hidden = n > 0;
    if (more) more.hidden = n <= limit;
  }
  function select(f) {
    filter = chips.some((c) => c.dataset.f === f) ? f : "todos";
    chips.forEach((c) => c.setAttribute("aria-pressed", String(c.dataset.f === filter)));
    limit = BATCH;
    apply();
  }
  if (more) more.addEventListener("click", () => {
    const before = cards.filter((c) => !c.hidden).length;
    limit += BATCH;
    apply();
    const next = cards.filter((c) => !c.hidden)[before];
    if (next) next.focus();
  });
  chips.forEach((c) => c.addEventListener("click", () => {
    select(c.dataset.f);
    history.replaceState(null, "", filter === "todos" ? location.pathname : "#" + filter);
  }));
  search.addEventListener("input", () => { limit = BATCH; apply(); });
  select(decodeURIComponent(location.hash.slice(1)) || "todos");
})();
document.querySelectorAll(".sens-ver, .sens-ocultar").forEach((b) => {
  b.addEventListener("click", (e) => {
    e.preventDefault();
    b.closest(".sens").classList.toggle("visto", b.classList.contains("sens-ver"));
  });
});
document.querySelectorAll("[data-copiar]").forEach((b) => {
  const label = b.textContent;
  b.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(b.dataset.copiar);
      b.textContent = b.dataset.ok;
      setTimeout(() => { b.textContent = label; }, 1800);
    } catch {  }
  });
});
