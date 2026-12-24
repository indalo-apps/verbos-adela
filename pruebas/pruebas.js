// Pruebas de Irregular Verbs. Uso: npm install && npx playwright install chromium && npm test
// Cada prueba repite un fallo que ya ocurrió (auditoría de la 50) o comprueba los datos de los 88 verbos.
const http = require("http"), fs = require("fs"), path = require("path"), assert = require("assert");
const { chromium } = require("playwright");
const AXE = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const RAIZ = path.join(__dirname, ".."), KEY = "adela-irregular-v1";
const HTML = fs.readFileSync(path.join(RAIZ, "index.html"), "utf8");
const VERSION = HTML.match(/name="app-version" content="(\d+)"/)[1];
let publicada = null, soloAviso = false, lento = 0;
const TIPOS = { ".html": "text/html", ".js": "text/javascript", ".png": "image/png", ".json": "application/json", ".webmanifest": "application/manifest+json" };
const srv = http.createServer((q, s) => {
  let u = q.url.split("?")[0]; if (u === "/") u = "/index.html";
  const f = path.join(RAIZ, path.normalize(u));
  const dar = () => {
    if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { s.writeHead(404); return s.end(); }
    let b = fs.readFileSync(f);
    if (u === "/index.html" && publicada && (!soloAviso || /[?&]v=\d{10,}/.test(q.url))) b = b.toString().replace(`content="${VERSION}"`, `content="${publicada}"`);
    s.writeHead(200, { "content-type": TIPOS[path.extname(f)] || "application/octet-stream" }); s.end(b);
  };
  lento ? setTimeout(dar, lento) : dar();
});
(async () => {
  await new Promise(r => srv.listen(0, r));
  const U = `http://localhost:${srv.address().port}/`, nav = await chromium.launch();
  let bien = 0, mal = 0;
  const abiertos = [];
  const abrir = async (estado, hash = "", o = {}) => {
    const c = await nav.newContext({ viewport: { width: 390, height: 664 }, reducedMotion: "reduce", serviceWorkers: "block", ...o }); abiertos.push(c);
    await c.addInitScript(([k, s]) => { if (s && !localStorage.getItem(k)) localStorage.setItem(k, s); }, [KEY, typeof estado === "string" ? estado : estado && JSON.stringify(estado)]);
    const g = await c.newPage(); g.errores = []; g.on("pageerror", e => g.errores.push(e.message));
    await g.goto(U + hash); await g.waitForTimeout(150); return g;
  };
  const prueba = async (n, f) => {
    try { await f(); bien++; console.log("✓", n); } catch (e) { mal++; console.log("✗", n, "\n   ", String(e.message).slice(0, 900)); }
    while (abiertos.length) await abiertos.pop().close(); publicada = null; soloAviso = false; lento = 0;
  };
  const B = { lv: { go: 2 }, intro: 1, seenVersion: +VERSION };
  const dia = n => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

  await prueba("la versión coincide en todos los sitios y tiene novedades", async () => {
    assert(fs.readFileSync(path.join(RAIZ, "sw.js"), "utf8").includes(`irregular-verbs-${VERSION}"`));
    assert.equal(JSON.parse(fs.readFileSync(path.join(RAIZ, "version.json"))).version, +VERSION);
    const g = await abrir(B); assert(await g.evaluate(v => CHANGELOG[v].length > 0, VERSION));
  });
  await prueba("88 verbos: formas, frases con hueco, traducción y familia", async () => {
    const g = await abrir(B);
    const m = await g.evaluate(() => {
      const m = []; if (V.length !== 88) m.push("no son 88");
      V.forEach(v => {
        ["past", "part"].forEach((k, i) => { if (v[k] === "—") return; const s = gapSentence(v, k); if (!s || !s.es) m.push(v.inf + " " + k + " sin hueco o traducción"); else if (/\*/.test(s.html)) m.push(v.inf + " asteriscos"); });
        const n = FAMS.filter(f => f.vs.includes(v.inf)).length; if (n > 1) m.push(v.inf + " en dos familias");
      });
      FAMS.forEach(f => f.vs.forEach(n => { if (!V.some(v => v.inf === n)) m.push("familia con " + n); })); return m;
    });
    assert.deepEqual(m, []);
  });
  await prueba("la forma de otro verbo nunca es «casi»; una errata sí", async () => {
    const g = await abrir(B);
    const r = await g.evaluate(() => {
      const get = n => V.find(v => v.inf === n), all = [...new Set(V.flatMap(v => [v.inf, v.past, v.part].filter(x => x !== "—").flatMap(opts)))], m = [];
      V.forEach(v => ["past", "part"].forEach(k => { if (v[k] !== "—") all.forEach(a => { if (!correct(a, v[k]) && isNear(hint(v, k, a))) m.push(v.inf + "→" + a); }); }));
      return { m, buy: hint(get("buy"), "past", "brought"), errata: isNear(hint(get("buy"), "past", "bougt")), punto: correct("Went. ", get("go").past), showed: isNear(hint(get("show"), "part", "showed")), gotten: isNear(hint(get("get"), "part", "gotten")) };
    });
    assert.deepEqual(r.m, ["show→showed"]); assert(/brought.*bring/.test(r.buy)); assert(r.errata && r.punto && r.showed && r.gotten);
  });
  await prueba("con las trampas apagadas solo salen palabras que existen, y nunca una válida como falsa", async () => {
    const g = await abrir(B);
    const r = await g.evaluate(() => {
      const real = new Set(V.flatMap(v => [v.inf, v.past, v.part].filter(x => x !== "—").flatMap(x => [norm(x), ...opts(x)]))), m = new Set();
      for (let i = 0; i < 40; i++) V.forEach(v => {
        const t = makeTrap(v), f = [v.inf, v.past, v.part];
        if (t.every((x, j) => norm(x) === norm(f[j]))) m.add("trampa igual " + v.inf);
        t.forEach(x => { if (x !== "—" && !real.has(norm(x))) m.add("inventada " + x); });
        [1, 2].forEach(j => { const k = j === 1 ? "past" : "part"; if (norm(t[j]) !== norm(f[j]) && okForms(v, k).includes(norm(t[j]))) m.add("válida " + v.inf + " " + t[j]); });
        ["past", "part"].forEach(k => { if (v[k] !== "—") trapsFor(v, k).forEach(x => { if (!real.has(norm(x)) || okForms(v, k).includes(norm(x))) m.add(v.inf + " " + x); }); });
      });
      return [...m];
    });
    assert.deepEqual(r, []);
    const h = await abrir(B, "#elegir");
    const malas = await h.evaluate(() => { const real = new Set(V.flatMap(v => [v.past, v.part, v.inf]).filter(x => x !== "—").flatMap(x => [norm(x), ...opts(x)])), m = []; for (let i = 0; i < 400; i++) { choiceQ(); const o = [...document.querySelectorAll("#chOpts .opt")].map(x => x.textContent); if (new Set(o).size !== 4 || o.some(x => !real.has(norm(x)))) m.push(o.join()); } return m.slice(0, 3); });
    assert.deepEqual(malas, []);
  });
  await prueba("dominado: solo escribiendo bien en dos días distintos", async () => {
    const g = await abrir({ ...B, lv: {} });
    const r = await g.evaluate(([ayer, man]) => {
      const v = V[0]; for (let i = 0; i < 9; i++) mark(v, true); const juegos = lv(v);
      const w = V[1]; for (let i = 0; i < 9; i++) mark(w, true, "w"); const mismoDia = lv(w), nx = S.d[w.inf].nx;
      S.d[w.inf].w = ayer; mark(w, true, "w"); const otroDia = lv(w), nx2 = S.d[w.inf].nx;
      const z = V[2]; for (let i = 0; i < 9; i++) mark(z, true, "m"); mark(w, true); const baja = lv(w);
      return { juegos, mismoDia, nx: nx === man, otroDia, nx2, sig: lv(z), baja };
    }, [dia(-1), dia(1)]);
    assert.deepEqual(r, { juegos: 3, mismoDia: 3, nx: true, otroDia: 4, nx2: dia(3), sig: 2, baja: 4 });
  });
  await prueba("los dominados de versiones anteriores se conservan y entran en el repaso", async () => {
    const g = await abrir({ ...B, lv: { go: 4, be: 4 } });
    assert.deepEqual(await g.evaluate(() => [nMastered(), V.filter(isDue).length, pickToday().filter(v => lv(v) === 4).length]), [2, 2, 2]);
  });
  await prueba("Hoy: todos los grupos, primero lo que toca, al menos uno nuevo y se queda hecho", async () => {
    const g = await abrir({ ...B, lv: {}, grp: "ABB" });
    assert((await g.evaluate(() => { const s = new Set(); for (let i = 0; i < 80; i++) pickToday().forEach(v => s.add(v.group)); return s.size; })) >= 4);
    const lv = {}; ["go", "be", "see", "do", "eat", "win"].forEach(x => lv[x] = 1);
    const h = await abrir({ ...B, lv }, "#hoy");
    assert.deepEqual(await h.evaluate(() => { const l = pickToday(); return [l.length, new Set(l).size, l.filter(v => lv(v) === 0).length]; }), [5, 5, 1]);
    for (let i = 0; i < 5; i++) { await h.click("#qGo"); await h.click("#qGo"); }
    await h.click("#toHome"); assert(/hecho/.test(await h.innerText("#hoyBtn")));
    await h.reload(); assert(/hecho/.test(await h.innerText("#hoyBtn")));
  });
  await prueba("examen: se sigue tras recargar y una actualización no lo corta", async () => {
    const g = await abrir(B, "#examen"); await g.click('[data-n="10"]');
    for (let i = 0; i < 3; i++) { await g.click("#qGo"); await g.click("#qGo"); }
    publicada = String(+VERSION + 1);
    await g.evaluate(() => { const n = Date.now; Date.now = () => n() + 130000; document.dispatchEvent(new Event("visibilitychange")); });
    await g.waitForTimeout(1600);
    assert(/4 de 10/.test(await g.innerText("#p-write .qtop"))); assert(await g.$("#updBar"));
    publicada = null; await g.reload(); await g.click("#qCont"); assert(/4 de 10/.test(await g.innerText("#p-write .qtop")));
    for (let i = 0; i < 7; i++) { await g.click("#qGo"); await g.click("#qGo"); }
    assert(/Tu nota/.test(await g.innerText("#p-write"))); await g.reload(); assert(!(await g.$("#qCont")));
  });
  await prueba("una actualización sin nada a medias sí entra sola, y solo lo intenta una vez", async () => {
    const ver = g => g.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    let g = await abrir(B); publicada = String(+VERSION + 1); await ver(g); await g.waitForURL(/v=/, { timeout: 9000 });
    assert.equal(await g.evaluate(() => String(APP_VERSION)), publicada); assert.deepEqual(g.errores, []);
    // si la web sigue dando la versión vieja (mala cobertura), no entra en bucle: enseña el aviso
    publicada = null; g = await abrir(B); publicada = String(+VERSION + 1); soloAviso = true; await ver(g); await g.waitForURL(/v=/, { timeout: 9000 });
    let n = 0; g.on("framenavigated", () => n++); await g.waitForSelector("#updBar", { timeout: 5000 }); await g.waitForTimeout(1500); assert.equal(n, 0);
  });
  await prueba("restaurar: valida, pregunta y se puede deshacer", async () => {
    const g = await abrir({ ...B, lv: { go: 4, be: 4, see: 4 } }, "#ajustes");
    const poner = async o => { await g.click("#bkShow"); await g.fill("#bkIn", "IV1:" + Buffer.from(JSON.stringify(o)).toString("base64")); await g.click("#bkGo"); };
    await poner({ lv: null }); assert(/No se ha podido/.test(await g.innerText("#bkMsg"))); assert.equal(await g.evaluate(() => nMastered()), 3);
    await poner({ lv: {} }); await g.click("#cfNo"); assert.equal(await g.evaluate(() => nMastered()), 3);
    await poner({ lv: { go: 4, falso: 4, be: 99 }, ach: null, rec: { crono: "<b>x</b>" } }); await g.click("#cfOk");
    assert.deepEqual(await g.evaluate(() => [S.lv, S.rec]), [{ go: 4 }, {}]);
    await g.reload(); assert.deepEqual(g.errores, []); await g.click("#bkPrev"); assert.equal(await g.evaluate(() => nMastered()), 3);
    const ida = await g.evaluate(() => { mark(V[5], true, "w"); const o = x => JSON.stringify(Object.entries(x).map(([k, y]) => [k, y.n, y.w, y.nx]).sort()); return [o(readCode(makeCode()).d.d), o(S.d)]; }); assert.equal(ida[0], ida[1]);
  });
  await prueba("datos ilegibles: se apartan, se avisa y la app arranca", async () => {
    for (const x of ['{"lv":{"go":4', '{"lv":null}', "[1]"]) {
      const g = await abrir(x); assert.deepEqual(g.errores, []);
      assert.equal(await g.evaluate(k => localStorage.getItem(k + "-ilegible"), KEY), x); assert(/apartado/.test(await g.innerText("#toasts")));
    }
  });
  await prueba("dos ventanas no se pisan", async () => {
    const g = await abrir(B), h = await g.context().newPage(); await h.goto(U);
    await g.evaluate(() => mark(V[0], true)); await h.waitForTimeout(150); await h.evaluate(() => mark(V[1], true));
    assert.deepEqual(Object.keys(await h.evaluate(k => JSON.parse(localStorage.getItem(k)).lv, KEY)).sort(), ["be", "beat", "go"]);
  });
  await prueba("tarjetas: hay que girar, tandas de 10, un solo «Deshacer» y nombre para el lector", async () => {
    const g = await abrir({ ...B, lv: {} }, "#tarjetas"); assert(!(await g.isVisible("#cYes")));
    const inf = await g.innerText("#cInf"); assert((await g.getAttribute("#flip", "aria-label")).startsWith(inf + ":"));
    for (let i = 0; i < 10; i++) { await g.click("#cTurn"); await g.click(i ? "#cYes" : "#cNo"); }
    assert.equal(await g.locator(".toast", { hasText: "Deshacer" }).count(), 1); assert(/9 te las sabías · 1 para repasar/.test(await g.innerText("#cEnd")));
    await g.click(".toast button:text('Deshacer')"); assert(/10 de 10/.test(await g.innerText("#cCount"))); assert.equal(await g.evaluate(() => Object.keys(S.lv).length), 9);
  });
  await prueba("ahorcado: la pista no enseña la respuesta y no hay botones muertos", async () => {
    const g = await abrir(B, "#ahorcado");
    const m = [], ps = await g.evaluate(() => V.filter(v => v.part !== "—").flatMap(v => ["past", "part"].map(k => [v.inf, k])));
    for (const [inf, k] of ps) {
      const r = await g.evaluate(([inf, k]) => { const v = V.find(x => x.inf === inf); DAILY = null; const vieja = gPool; pool0 = v; window.__r = Math.random; Math.random = () => k === "past" ? .1 : .9; const s = SET; const copia = V.splice(0, V.length, v); try { playHangman(); document.getElementById("gStart").click(); document.getElementById("hHintBtn").click(); } finally { V.splice(0, V.length, ...copia); Math.random = window.__r; } return [document.getElementById("hHint").textContent, opts(v[k])]; }, [inf, k]);
      if (!r[0].includes("___") || r[0].includes("*") || r[1].some(f => r[0].toLowerCase().split(/[^a-z]+/).includes(f))) m.push(inf + " " + k + ": " + r[0]);
    }
    assert.deepEqual(m, []); assert.equal(await g.locator("#hAudio").count(), 0);
  });
  await prueba("une las parejas: nunca dos con un significado común", async () => {
    const g = await abrir({ ...B, tmode: "libre" }, "#traduce");
    const m = await g.evaluate(() => { const m = []; for (let i = 0; i < 150; i++) { playTranslate(); $("gStart").click(); const es = [...$("tcR").querySelectorAll(".tw")].map(x => x.textContent.replace(/\(.*?\)/g, "").split(",").map(y => y.trim())); if (es.length !== 5) m.push("faltan"); const t = es.flat(); if (new Set(t).size !== t.length) m.push(t.join()); } return m; });
    assert.deepEqual(m, []);
  });
  await prueba("une las tres formas: tocar otra vez suelta la ficha, y se puede completar un verbo", async () => {
    const g = await abrir({ ...B, tmode: "libre" }, "#unir"); await g.click("#gStart");
    const f = g.locator("#lg button"), sel = () => g.locator("#lg .sel").count();
    await f.nth(0).click(); assert.equal(await sel(), 1); await f.nth(0).click(); assert.equal(await sel(), 0);
    const ix = await g.evaluate(() => { const w = [...$("lg").children].map(x => x.textContent), v = V.find(v => w.includes(v.inf) && w.includes(v.past) && w.includes(v.part) && new Set([v.inf, v.past, v.part]).size === 3) || V.find(v => w.includes(v.inf) && w.filter(x => x === v.past).length >= 2); const us = []; return [v.inf, v.past, v.part].map(x => { const i = w.findIndex((y, j) => y === x && !us.includes(j)); us.push(i); return i; }); });
    for (const i of ix) await f.nth(i).click(); assert.equal(await g.innerText("#gScore"), "1");
  });
  await prueba("el Reto del día no se completa con 0 puntos", async () => {
    const g = await abrir({ ...B, tmode: "libre" }); await g.evaluate(() => { const d = dailyInfo(); d.game = "crono"; DAILY = d; go("crono"); });
    await g.click("#gStart"); await g.click("#gFinish"); assert(/pendiente/.test(await g.innerText("#p-game"))); assert(!(await g.evaluate(() => (S.daily || {}).last)));
  });
  await prueba("escribir cabe con el teclado abierto", async () => {
    for (const w of [390, 320]) { const g = await abrir(B, "#escribir", { viewport: { width: w, height: 400 } }); await g.waitForTimeout(200);
      const y = await g.evaluate(() => [document.querySelector("#p-write .big").getBoundingClientRect().top, $("qGo").getBoundingClientRect().bottom, innerHeight]); assert(y[0] >= 0 && y[1] <= y[2], w + ": " + y); }
  });
  await prueba("examen de un grupo de 3 verbos: solo ofrece «Todos»", async () => {
    const g = await abrir({ ...B, grp: "ABA" }, "#examen"); assert.equal(await g.locator("#p-write [data-n]").count(), 1);
  });
  await prueba("sin voz en inglés, se avisa", async () => {
    const g = await abrir(B, "#estudiar"); await g.evaluate(() => { VOICES = []; }); await g.locator(".spk").first().click(); await g.waitForTimeout(2800); assert(/voz en inglés/.test(await g.innerText("#toasts")));
  });
  await prueba("sin conexión funciona, y con red muy lenta abre la copia en unos 3 segundos", async () => {
    const g = await abrir(B, "", { serviceWorkers: "allow" }); await g.waitForFunction(() => navigator.serviceWorker.controller);
    lento = 9000; const t = Date.now(); await g.goto(U + "?a=1", { waitUntil: "commit" }); assert(Date.now() - t < 6000, "tardó " + (Date.now() - t)); lento = 0;
    await g.context().setOffline(true); await g.goto(U + "#estudiar"); await g.reload(); assert.equal(await g.locator(".vitem").count(), 88);
  });
  await prueba("todas las pantallas: axe, 44 px, sin desbordes ni errores", async () => {
    const m = [];
    for (const [w, tema] of [[390, "light"], [390, "dark"], [320, "light"]]) for (const v of ["", "progreso", "estudiar", "tarjetas", "escribir", "elegir", "examen", "familias", "formas", "logros", "ajustes", "hoy", "crono", "parejas", "ahorcado", "unir", "torre", "hueco", "traduce", "duelo"]) {
      const g = await abrir({ ...B, mineOpen: true, tmode: "libre", lv: { go: 1, be: 4, see: 3, cut: 2 } }, v && "#" + v, { viewport: { width: w, height: 664 }, colorScheme: tema });
      if (await g.$("#gStart")) await g.click("#gStart"); if (v === "tarjetas") await g.click("#cTurn"); if (v === "familias") await g.locator("summary").nth(0).click().catch(() => {}) , await g.locator("#p-familias summary").first().click(); if (v === "escribir") await g.click("#qGo");
      await g.waitForTimeout(200); await g.addScriptTag({ content: AXE });
      const r = await g.evaluate(async () => {
        const r = await axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa", "best-practice"] });
        const p = [...document.querySelectorAll("button,summary,input,select")].filter(e => { const b = e.getBoundingClientRect(); return b.width && b.height && (b.height < 43.5 || (b.width < 43.5 && !(e.closest(".kbd") && b.width >= 34))); }).map(e => (e.id || e.className || e.textContent) + " " + Math.round(e.getBoundingClientRect().width) + "x" + Math.round(e.getBoundingClientRect().height));
        return [...r.violations.map(x => x.id + " " + x.nodes[0].target), ...new Set(p), ...(document.documentElement.scrollWidth > innerWidth ? ["desborda"] : [])];
      });
      [...r, ...g.errores].forEach(x => m.push(`${w} ${tema} ${v || "inicio"}: ${x}`)); await abiertos.pop().close();
    }
    assert.deepEqual(m, []);
  });
  console.log(`\n${bien} bien, ${mal} mal`); await nav.close(); srv.close(); process.exit(mal ? 1 : 0);
})();
