// =============================
// 📂 SCRIPT PRINCIPAL
// Catálogo de aplicações, versão do build e status de rede
// =============================

const LISTA_ONLINE = "links.txt";
const LISTA_OFFLINE = "linksoff.txt";
const ICONE_CARD = "icons/icon-96.png";

const $ = id => document.getElementById(id);

// Armazenamento seguro (localStorage pode falhar em modo privado ou bloqueado)
const armazenamento = {
  get(chave) {
    try { return localStorage.getItem(chave); } catch { return null; }
  },
  set(chave, valor) {
    try { localStorage.setItem(chave, valor); } catch { /* ignora */ }
  }
};

// Escapa texto antes de inserir em HTML
function escaparHtml(texto) {
  return String(texto).replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

function notificar(opcoes) {
  if (typeof Swal !== "undefined") {
    return Swal.fire({ confirmButtonColor: "#004aad", ...opcoes });
  }
  console.info(`[PWA] ${opcoes.title ?? ""}`, opcoes.text ?? "");
}

// Aceita apenas http e https
function urlValida(texto) {
  try {
    const url = new URL(texto.trim());
    return url.protocol === "http:" || url.protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}

function nomeDoProjeto(url) {
  const partes = url.pathname.split("/").filter(Boolean);
  const nome = partes.at(-1) || url.hostname.replace(/^www\./, "");
  return nome.toUpperCase();
}

function criarAviso(texto) {
  const p = document.createElement("p");
  p.className = "aviso";
  p.textContent = texto;
  return p;
}

function criarCard(url) {
  const card = document.createElement("div");
  card.className = "card";

  const img = document.createElement("img");
  img.src = ICONE_CARD;
  img.alt = "";
  img.width = 42;
  img.height = 42;
  img.loading = "lazy";

  const corpo = document.createElement("div");

  const link = document.createElement("a");
  link.href = url.href;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.textContent = nomeDoProjeto(url);

  const endereco = document.createElement("small");
  endereco.textContent = url.href;
  endereco.title = url.href;

  corpo.append(link, endereco);
  card.append(img, corpo);
  return card;
}

async function carregarLista(arquivo) {
  const resposta = await fetch(arquivo, { cache: "no-cache" });
  if (!resposta.ok) throw new Error(`HTTP ${resposta.status} ao buscar ${arquivo}`);

  const linhas = (await resposta.text()).split(/\r?\n/);
  const urls = new Map(); // Map elimina duplicados pelo href

  for (const linha of linhas) {
    const texto = linha.trim();
    if (!texto || texto.startsWith("#")) continue;

    const url = urlValida(texto);
    if (url) urls.set(url.href, url);
    else console.warn("[PWA] Link ignorado (inválido):", texto);
  }

  const lista = $("lista");
  if (urls.size === 0) {
    lista.replaceChildren(criarAviso("Nenhuma aplicação cadastrada."));
    return;
  }

  lista.replaceChildren(...[...urls.values()].map(criarCard));
  console.log(`[PWA] ${urls.size} link(s) carregado(s) de ${arquivo}`);
}

async function iniciarCatalogo() {
  try {
    await carregarLista(LISTA_ONLINE);
  } catch (err) {
    console.warn("[PWA] Falha ao carregar links.txt:", err);
    try {
      await carregarLista(LISTA_OFFLINE);
      notificar({
        title: "Modo offline ativado",
        text: "Sem conexão. Mostrando a lista salva.",
        icon: "warning"
      });
    } catch (errOffline) {
      console.error("[PWA] Falha também na lista offline:", errOffline);
      $("lista").replaceChildren(criarAviso("Não foi possível carregar as aplicações."));
    }
  }
}

function iniciarVersao() {
  const versaoEl = $("versao");
  const exibir = (build, data) => {
    versaoEl.textContent = `Versão — ${build} — Registrada em ${data}`;
  };

  const salvoBuild = armazenamento.get("versaoCodigo");
  const salvoData = armazenamento.get("versaoData");
  if (salvoBuild && salvoData) exibir(salvoBuild, salvoData);

  (async () => {
    try {
      const resposta = await fetch(`version.json?t=${Date.now()}`, { cache: "no-store" });
      if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);

      const v = await resposta.json();
      const build = String(v.build ?? "—");
      const data = String(v.data ?? "—");

      if (build !== salvoBuild) {
        armazenamento.set("versaoCodigo", build);
        armazenamento.set("versaoData", data);

        // Só avisa quando já existia uma versão anterior registrada
        if (salvoBuild) {
          notificar({
            title: "Nova versão detectada!",
            html: `
              <div style="text-align:left;font-size:0.95rem;">
                🧱 <b>Versão:</b> ${escaparHtml(build)}<br>
                💬 <b>Mensagem:</b> ${escaparHtml(v.mensagem || "Atualização de versão")}<br>
                👤 <b>Autor:</b> ${escaparHtml(v.autor || "Desconhecido")}<br>
                🌿 <b>Branch:</b> ${escaparHtml(v.branch || "main")}<br>
                🔢 <b>Execução:</b> ${escaparHtml(v.execucao || "N/A")}<br>
                ⏰ <b>Registrada em:</b> ${escaparHtml(data)}
              </div>
            `,
            icon: "info",
            showConfirmButton: false,
            timer: 4500,
            background: "#f5f7fa",
            color: "#004aad"
          });
        }
      }

      exibir(build, data);
    } catch (err) {
      console.warn("[PWA] Erro ao verificar version.json:", err);
    }
  })();
}

function registrarServiceWorker() {
  if (!("serviceWorker" in navigator)) return;

  navigator.serviceWorker
    .register("service-worker.js")
    .catch(err => console.warn("[PWA] Falha ao registrar o service worker:", err));
}

function iniciarStatusDeRede() {
  const statusEl = $("status-rede");
  const toast = $("toast-status");
  let temporizador;

  function mostrarToast(msg, cor) {
    toast.textContent = msg;
    toast.style.background = cor;
    toast.classList.add("show");
    clearTimeout(temporizador);
    temporizador = setTimeout(() => toast.classList.remove("show"), 3000);
  }

  function atualizar(anunciar) {
    const online = navigator.onLine;
    statusEl.textContent = online ? "🟢 Online" : "🔴 Offline";
    statusEl.className = online ? "online" : "offline";

    if (anunciar) {
      mostrarToast(
        online ? "🟢 Conectado à Internet" : "🔴 Sem conexão",
        online
          ? "linear-gradient(90deg, #004aad, #00aaff)"
          : "linear-gradient(90deg, #8b0000, #b22222)"
      );
    }
  }

  window.addEventListener("online", () => atualizar(true));
  window.addEventListener("offline", () => atualizar(true));
  atualizar(false);
}

// Com "defer", o DOM já está pronto neste ponto
iniciarStatusDeRede();
iniciarCatalogo();
iniciarVersao();
registrarServiceWorker();