# Smartube para Samsung Smart TV (Tizen) — módulo TizenBrew

Smartube é o YouTube da TV (`youtube.com/tv`) **sem anúncios e sem Shorts**, com
**SponsorBlock** (pula patrocínios e outros trechos), **velocidade de reprodução persistente**, **timer de desligar** e um **menu próprio**
navegável pelo controle remoto. É a versão para TVs Samsung do app Smartube Android.

Ele roda como um **módulo do [TizenBrew](https://github.com/reisxd/TizenBrew)** do tipo
`mods` (modificação de site) — o mesmo modelo usado pelo
[TizenTube](https://github.com/reisxd/TizenTube).

## Por que mudou (o esqueleto antigo não funcionava)

O esqueleto anterior abria o YouTube dentro de um `<webview>` e injetava scripts com
`executeScript`/`addContentScript`. Esses métodos são da API de *Chrome Apps* e **não
existem nos apps web do Tizen**. A alternativa com `<iframe>` também não serve: a página
do YouTube é de outra origem (a política de mesma origem impede acessar o conteúdo) e
pode bloquear a exibição em frames.

O TizenBrew resolve isso: ele abre `youtube.com/tv` e injeta o nosso script **dentro da
própria página** (via protocolo de depuração do Chromium), já no início do carregamento
do documento. Assim o script tem acesso total ao DOM e aos dados do YouTube.

## Funcionalidades

- **Bloqueio de anúncios** (técnica *json-prune*, portada do `js/adblock.js`): remove
  `adPlacements`, `playerAds`, `adSlots`, `adBreakHeartbeatParams`, `adBreakParams` e
  itens de anúncio das listas, antes de o YouTube usar os dados. Ganchos em
  `JSON.parse`, `Response.json`, `ytInitialPlayerResponse` e `ytInitialData`.
  Mantida a **verificação barata** (procura marcadores no texto antes de percorrer o
  objeto) para não pesar no processador da TV.
- **Ocultar Shorts**: remove `reelShelfRenderer`, `reelItemRenderer`,
  `shortsLockupViewModel`, blocos da interface de TV que abrem Shorts
  (`reelWatchEndpoint`) e prateleiras que ficam vazias.
- **Pular anúncios em tempo de execução**: um loop de 1 s clica em "Pular" e avança
  (sem som) anúncios que escaparem do filtro.
- **SponsorBlock**: pula automaticamente trechos marcados pela comunidade
  (patrocínios, autopromoção etc.) — veja a seção [SponsorBlock](#sponsorblock).
- **Velocidade persistente**: 0,5x · 0,75x · 1x · 1,25x · 1,5x · 1,75x · 2x (salva).
- **Timer de desligar**: 15 / 30 / 45 / 60 / 90 / 120 min — pausa o vídeo ao terminar.
- **Menu Smartube** (painel escuro à esquerda, destaque vermelho, foco grande):
  - abre/fecha com a **tecla AMARELA** (alternativa: **tecla VERMELHA**);
  - **▲/▼** navega, **OK** (ou **►**) seleciona, **VOLTAR** fecha;
  - enquanto o menu está aberto, as teclas **não** chegam ao YouTube;
  - com o menu fechado, o **VOLTAR funciona normalmente no YouTube** (o truque antigo
    de "VOLTAR duas vezes" foi removido para não conflitar).
  - Itens: Bloquear anúncios, Ocultar Shorts, Velocidade, Timer de desligar,
    SponsorBlock (liga/desliga), Categorias do SponsorBlock (submenu),
    Recarregar YouTube, Fechar menu.
- Configurações salvas no `localStorage` do youtube.com. **Mudanças em anúncios/Shorts
  valem depois de recarregar** (use o item "Recarregar YouTube").
- **Login**: pelo próprio YouTube TV, com código em `youtube.com/activate`.

## SponsorBlock

Integração com o [SponsorBlock](https://sponsor.ajay.app) — projeto aberto e
comunitário de Ajay Ramachandran e colaboradores, que marca trechos dos vídeos do
YouTube. Os dados vêm da API oficial (`sponsor.ajay.app`), documentada em
<https://wiki.sponsor.ajay.app/w/API_Docs>. Obrigado ao SponsorBlock e à sua
comunidade!

**Licença dos dados**: o banco de dados e a API do SponsorBlock seguem a licença
[CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) (atribuição,
uso **não comercial**, compartilhamento pela mesma licença), conforme a página oficial
[Database and API License](https://github.com/ajayyy/SponsorBlock/wiki/Database-and-API-License)
(conferida em 13/12/2026). Uso pessoal e gratuito, como o deste módulo, é compatível;
uso comercial exige permissão do autor.

**Como funciona**
- O Smartube detecta o ID do vídeo atual pela URL do YouTube TV
  (`#/watch?v=...`) ou pelos dados do player, e percebe quando você troca de vídeo.
- Busca os trechos uma vez por vídeo (ficam em cache enquanto a página estiver aberta).
- Durante a reprodução (evento `timeupdate` + verificação a cada 1 s), quando o vídeo
  entra num trecho de uma categoria ativada, ele pula para o fim do trecho e mostra
  um aviso, por exemplo **"Patrocínio pulado"**.
- Cada trecho é pulado **uma única vez** por vídeo: se você voltar para dentro dele,
  ele não é pulado de novo.
- **Nada é feito durante anúncios.**
- Só são usados trechos do tipo "pular" (`skip`). Destaques (`poi_highlight`),
  marcações de vídeo inteiro (`full`) e trechos de "silenciar" (`mute`) são ignorados.
- Erros de rede são silenciosos (o vídeo continua normal); depois de uma falha, nova
  tentativa só após 1 minuto.

**Categorias** (em *Menu → Categorias do SponsorBlock*):

| Categoria | Nome na API | Padrão |
|---|---|---|
| Patrocínio | `sponsor` | Ativado |
| Autopromoção | `selfpromo` | Ativado |
| Lembrete de interação (inscreva-se, curta…) | `interaction` | Ativado |
| Introdução / vinheta | `intro` | Desativado |
| Encerramento / créditos | `outro` | Desativado |
| Prévia / recapitulação | `preview` | Desativado |
| Música: trecho sem música | `music_offtopic` | Desativado |
| Enrolação / tangente | `filler` | Desativado |

No submenu: **▲/▼** escolhe, **OK** liga/desliga, **VOLTAR** (ou o item **Voltar**, ou
**◄**) retorna ao menu principal. O item **SponsorBlock** do menu principal é a chave
geral (liga/desliga tudo). As escolhas ficam salvas no `localStorage` e valem na hora,
sem recarregar.

**Privacidade**: o ID do vídeo **não** é enviado ao servidor. O Smartube calcula o
SHA-256 do ID e envia só os **4 primeiros caracteres** do hash
(`GET /api/skipSegments/<prefixo>`). O servidor devolve os trechos de todos os vídeos
com esse prefixo, e o filtro pelo vídeo certo é feito na própria TV. O SHA-256 usa
`crypto.subtle` quando disponível e, nas TVs antigas, uma implementação em JavaScript
puro (ES5) incluída no script. Com o SponsorBlock desligado, nenhuma requisição é feita.

## Instalação na TV

### 1. Instalar o TizenBrew (instruções oficiais)
Siga o guia oficial: <https://github.com/reisxd/TizenBrew/blob/main/docs/README.md>.
Resumo do método recomendado (**TizenBrew Installer**), para TVs com Tizen 3.0+ (2017 ou mais novas):

1. Na TV, abra **Apps**, digite `12345` no controle, ligue o **Developer mode** e em
   **Host PC IP** coloque o IP do seu computador. Clique em OK e **reinicie a TV**.
2. No computador, baixe e execute o **TizenBrew Installer** da
   [página de releases](https://github.com/reisxd/TizenBrewInstaller/releases/latest)
   (no Linux/macOS pode ser preciso `chmod +x` no arquivo).
3. Clique em **Install TizenBrew**. Em Tizen 7 ou superior será pedido login na conta
   Samsung para gerar o certificado — siga as instruções na tela.

### 2. Adicionar o módulo Smartube no TizenBrew
Abra o TizenBrew na TV e aperte a tecla **VERDE** para abrir o **gerenciador de módulos**
(*Module Manager*). Há duas opções:

**a) Pelo GitHub (mais simples para uso pessoal)**
1. Publique esta pasta em um repositório público no GitHub (com o `dist/userScript.js`
   já gerado e commitado — ele está incluído).
2. No gerenciador, escolha **Add GitHub Module** e digite `seu-usuario/seu-repositorio`
   (sem `gh/` na frente; o TizenBrew adiciona sozinho).

**b) Pelo npm (recomendado para distribuir)**
1. Ajuste o campo `name` do `package.json` para um nome livre no npm (ex.:
   `@seu-usuario/smartube-tizen`) e publique: `npm login` e `npm publish --access public`.
2. No gerenciador, escolha **Add NPM Module** e digite o nome do pacote.

O TizenBrew baixa os arquivos pelo CDN **jsDelivr** (`cdn.jsdelivr.net/gh/...` ou
`cdn.jsdelivr.net/npm/...`). Depois de atualizar o repositório, o jsDelivr pode levar
algumas horas para servir a versão nova (cache).

Depois de adicionado, o **Smartube** aparece na lista do TizenBrew; ao abrir, carrega o
YouTube TV já com o script. Aperte a tecla **AMARELA** para abrir o menu.

## Estrutura

```
smartube-tizen/
├── package.json          # manifesto do módulo TizenBrew (packageType "mods")
├── src/                  # código-fonte (ES5, módulos CommonJS)
│   ├── index.js          # ponto de entrada do userscript
│   ├── main.js           # inicialização, teclas do controle, itens do menu
│   ├── prune.js          # lógica json-prune (anúncios / Shorts)
│   ├── hooks.js          # ganchos JSON.parse / Response.json / ytInitial*
│   ├── playback.js       # loop: pular anúncios + velocidade
│   ├── timer.js          # timer de desligar
│   ├── sponsorblock.js   # SponsorBlock: busca, filtro e pulo de trechos
│   ├── sha256.js         # SHA-256 (crypto.subtle + fallback ES5 puro)
│   ├── videoid.js        # detecção do ID do vídeo atual
│   ├── ui.js             # menu sobreposto (com submenus) + toast
│   ├── style.js          # CSS do menu
│   ├── keys.js           # códigos de tecla do controle
│   └── settings.js       # configurações no localStorage
├── dist/userScript.js    # script final gerado (é o que o TizenBrew injeta)
├── scripts/build.js      # build sem dependências (junta src/ em um IIFE)
├── scripts/check-es5.js  # confere se o dist é ES5 válido
├── test/                 # testes automatizados (node:test + jsdom)
└── assets/               # icon.png e banner.png originais
```

Campos usados no `package.json` (conforme o
[MODULES.md do TizenBrew](https://github.com/reisxd/TizenBrew/blob/main/docs/MODULES.md)):
`packageType: "mods"`, `appName`, `websiteURL: "https://www.youtube.com/tv"`,
`main: "dist/userScript.js"`, `evaluateScriptOnDocumentStart: true` e `keys`
(teclas registradas via TVInputDevice: amarela, vermelha e teclas de mídia).

## Como gerar o build

Requer Node.js 18+.

```bash
npm install        # só dependências de desenvolvimento (jsdom, acorn) para os testes
npm run build      # gera dist/userScript.js
npm run check:es5  # verifica que o dist é ES5 puro (para o Chromium antigo da TV)
```

O código-fonte já é escrito em ES5 e o build apenas junta os módulos num único arquivo,
sem dependências em tempo de execução. **Sempre rode o build e commite o
`dist/userScript.js`** antes de publicar.

## Como rodar os testes

```bash
npm test
```

Faz o build, a checagem ES5 e roda os testes em `test/`:
- `prune.test.js`: remoção de chaves de anúncio e de Shorts em JSON de exemplo, sem
  mexer no conteúdo normal; verificação barata; opções liga/desliga.
- `hooks.test.js`: gancho do `JSON.parse` (inclusive reviver e erros), `Response.json`
  e `ytInitialPlayerResponse`/`ytInitialData`.
- `sponsorblock.test.js`: SHA-256 (vetores NIST e comparação com o Node), leitura do
  ID do vídeo, filtro de trechos por categoria/tipo, e a lógica de pular com `fetch`
  simulado (pula uma vez, não pula em anúncio, respeita a chave geral e as categorias,
  troca de vídeo, cache, erros de rede, 404).
- `userscript.test.js`: carrega o `dist/userScript.js` no jsdom como se fosse o
  TizenBrew (document start em `youtube.com/tv`) e testa menu, navegação
  (▲/▼/OK/amarela/vermelha/VOLTAR), bloqueio das teclas para o YouTube, persistência,
  velocidade, timer, o loop de pular anúncios, o submenu do SponsorBlock (navegação,
  Voltar, persistência) e o pulo de patrocínio de ponta a ponta.

## Limitações

- **Não foi testado numa TV real** neste ambiente — apenas em Node/jsdom. Teste na sua TV.
- **SponsorBlock — o que foi verificado (13/12/2026), fora da TV**:
  - A API responde com `Access-Control-Allow-Origin: *`, então o navegador permite a
    requisição feita a partir da página do YouTube (CORS ok).
  - A página `youtube.com/tv` não define `connect-src` na sua Content-Security-Policy
    (só `require-trusted-types-for 'script'` e regras de `script-src`/`object-src`/
    `base-uri`), então a CSP não bloqueia o `fetch` para `sponsor.ajay.app`.
  - O código do Smartube (`sha256` + `buildUrl` + `filterSegments`) foi executado contra
    a API real: a URL com prefixo de hash é aceita (HTTP 200) e os trechos do vídeo certo
    são extraídos corretamente. Se o vídeo não tem trechos, a resposta traz só outros
    vídeos (filtrados na TV) ou um 404 quando nenhum vídeo tem aquele prefixo; os dois
    casos viram "nenhum trecho".
- **SponsorBlock — ainda não verificado**: execução na TV real; se a URL do YouTube TV
  sempre traz `v=<id>` e se o player expõe `getVideoData()`; se a rede da TV/firmware
  bloqueia o domínio por algum motivo.
- Pular trechos muda o `currentTime` do vídeo; em alguns modelos o player do YouTube TV
  pode reagir de forma diferente (ex.: travar por um instante).
- O YouTube muda as chaves internas dos dados com frequência; o bloqueio de anúncios e
  Shorts pode parar de funcionar e precisar de ajuste em `src/prune.js` e nos seletores
  de `src/playback.js`.
- Os códigos das teclas (amarela 405, vermelha 403, VOLTAR 10009) podem variar conforme
  o modelo da TV; ajuste em `src/keys.js` se necessário.
- Ativar/desativar anúncios ou Shorts só vale depois de recarregar a página.
- Se você mudar a velocidade pelo próprio player do YouTube, o Smartube volta para a
  velocidade salva no menu em até 1 segundo.
- O timer de desligar não é salvo: ele é zerado se a página for recarregada.
- O script não sai do app (o "Sair do app" do esqueleto antigo foi removido); use a
  tecla HOME/VOLTAR da TV normalmente.
