// =============================
// ⚙️ SERVICE WORKER — Repositório PWA
// Estratégia: rede primeiro, cache como fallback offline.
// version.json sempre vem direto da rede.
// O deploy.yml substitui __BUILD__ a cada publicação, o que muda
// os bytes do arquivo e faz o navegador instalar a nova versão.
// =============================

const BUILD = "__BUILD__";
const PREFIXO_CACHE = "repositorio-";
const CACHE = `${PREFIXO_CACHE}${BUILD}`;

const ARQUIVOS_ESSENCIAIS = [
  "./",
  "./index.html",
  "./style.css",
  "./script.js",
  "./links.txt",
  "./linksoff.txt",
  "./manifest.webmanifest",
  "./icons/icon-96.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];

// =============================
// 📥 INSTALAÇÃO
// =============================
self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // allSettled: um arquivo faltando não impede a instalação
    await Promise.allSettled(ARQUIVOS_ESSENCIAIS.map(url => cache.add(url)));
    await self.skipWaiting();
  })());
});

// =============================
// 🧹 ATIVAÇÃO — remove caches antigos do projeto
// =============================
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const chaves = await caches.keys();
    await Promise.all(
      chaves
        .filter(k => k.startsWith(PREFIXO_CACHE) && k !== CACHE)
        .map(k => caches.delete(k))
    );
    await self.clients.claim();
  })());
});

// =============================
// 🔄 FETCH
// =============================
self.addEventListener("fetch", event => {
  const req = event.request;

  // Só intercepta GET (POST e similares passam direto)
  if (req.method !== "GET") return;

  const url = new URL(req.url);

  // Recursos de outras origens (CDNs) seguem sem interferência
  if (url.origin !== self.location.origin) return;

  // version.json: sempre da rede; cache só como última opção
  if (url.pathname.endsWith("/version.json")) {
    event.respondWith(
      fetch(req, { cache: "no-store" }).catch(() => caches.match(req))
    );
    return;
  }

  event.respondWith(redePrimeiro(req, event));
});

async function redePrimeiro(req, event) {
  const cache = await caches.open(CACHE);

  try {
    const resposta = await fetch(req);
    if (resposta.ok) {
      event.waitUntil(cache.put(req, resposta.clone()));
    }
    return resposta;
  } catch {
    const emCache = await cache.match(req);
    if (emCache) return emCache;

    // Navegação offline sem cache específico: entrega a página principal
    if (req.mode === "navigate") {
      const index = await cache.match("./index.html");
      if (index) return index;
    }

    return new Response("Offline - conteúdo não disponível", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8" }
    });
  }
}

// =============================
// 📤 COMUNICAÇÃO COM O FRONT-END
// =============================
self.addEventListener("message", event => {
  const tipo = event.data?.type;

  if (tipo === "GET_VERSION") {
    event.source?.postMessage({ type: "VERSION", versao: BUILD });
  }

  if (tipo === "SKIP_WAITING") {
    self.skipWaiting();
  }
});