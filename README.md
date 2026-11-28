# Touchline

Plataforma de análise de futebol e apoio à decisão em apostas desportivas. Site estático (HTML, CSS e JavaScript), compatível com GitHub Pages e sem dependências de build.

## Estrutura

```
index.html            Dashboard
pages/                Restantes secções
assets/
  css/                base, layout, components, pages
  js/
    config.js         Origem dos dados e caminhos
    api.js            Acesso a dados (fetch de JSON)
    ui.js             Comportamento comum (menu lateral)
    lib/              Formatação, odds, apostas, preferências e armazenamento
    components/       Fragmentos de interface reutilizáveis
    pages/            Um módulo por página
  data/               Dados em JSON
  images/
```

## Executar

Os módulos JavaScript e o `fetch` exigem HTTP. Abrir o `index.html` diretamente (`file://`) não funciona. Usar o Live Server do VS Code ou qualquer servidor estático:

```
python3 -m http.server 8000
```

## Dados

As páginas leem ficheiros JSON de `assets/data/`. Para ligar a uma API, alterar `DATA_BASE_URL` em `assets/js/config.js` e manter o formato dos dados.

As apostas do Bet Tracker e as preferências (formato de odds e moeda) ficam guardadas no `localStorage` do navegador.

## Publicar

Enviar o conteúdo para um repositório e ativar GitHub Pages (Settings → Pages).
