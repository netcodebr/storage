# 🗂️ Ambiente de Projetos e Aplicações

Catálogo PWA que lista, em um só lugar, as ferramentas e aplicações publicadas no GitHub Pages.

## Estrutura

| Arquivo | Função |
|---|---|
| `index.html` | Estrutura da página |
| `style.css` | Tema escuro, layout responsivo e acessibilidade |
| `script.js` | Carrega os links, exibe a versão e monitora a rede |
| `service-worker.js` | Cache offline (rede primeiro, cache como fallback) |
| `manifest.webmanifest` | Instalação como aplicativo |
| `links.txt` | Lista principal de links (um por linha) |
| `version.json` / `new.json` | Gerados automaticamente pelo workflow |
| `.github/workflows/deploy.yml` | Versão, histórico e deploy automáticos |

## Adicionar uma aplicação

Inclua uma nova URL `https://` em `links.txt`, uma por linha. Linhas iniciadas com `#` são ignoradas e URLs repetidas aparecem uma única vez. Ao fazer `push` na `main`, o site é publicado automaticamente.

## Modo offline

O `links.txt` é guardado no cache do navegador sempre que carregado online. Sem conexão, a última lista salva é exibida. O `linksoff.txt` é gerado no build como cópia do `links.txt`.

## Atualizar o service worker

Cada deploy substitui `__BUILD__` no `service-worker.js` publicado, o que cria uma nova versão de cache e remove as antigas. Não edite o valor no repositório.