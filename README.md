# Atualização automática da aba Info — O plano perfeito

> **Resumo em 1 frase:** depois desta configuração, a aba Info do app
> (geopolítica, política do Brasil, finanças e investimentos) se atualiza
> **sozinha, 3 vezes por dia — 07:30, 13:00 e 20:30, horário de Brasília** —
> sem você precisar subir arquivo nenhum.
>
> **Você não precisa de nenhuma senha, token ou chave de API.**
> As notícias vêm de feeds RSS públicos e gratuitos, e o deploy é feito
> pela integração Git do Cloudflare Pages. Se alguém pedir seu token do
> Cloudflare ou sua senha, não envie: **não é preciso para isto aqui**.

---

## O que vem neste pacote

| Arquivo | Para que serve |
|---|---|
| `index.html` | O app completo, já preparado para ler as notícias do `info.json` (se a atualização falhar, ele mostra as notícias embutidas — nunca fica vazio) |
| `info.json` | As notícias atuais da aba Info, geradas agora (5 de dezembro de 2026) |
| `manifest.json`, `sw.js`, `icon-192.png`, `icon-512.png` | Os arquivos do app instalável (PWA): manifesto, service worker e ícones |
| `.github/workflows/update.yml` | O robô do GitHub Actions: roda 3× ao dia, busca notícias novas e salva no repositório |
| `scripts/update_info.py` | O script que busca as notícias (só usa a biblioteca padrão do Python, não instala nada) |

Tempo estimado da configuração: **uns 15 minutos**, tudo por clique
(no GitHub e no Cloudflare). Não precisa digitar comando nenhum.

---

## Passo 1 — Criar o repositório no GitHub (5 min)

1. Entre no GitHub (https://github.com) com a conta que você já criou.
2. Clique no **+** no canto superior direito → **New repository**.
3. **Repository name:** `o-plano-perfeito`
4. Deixe em **Public** (público). O app não tem nenhum dado seu dentro:
   seus sonhos e finanças ficam salvos no seu celular, não no repositório.
5. **NÃO** marque "Add a README file". Clique em **Create repository**.

### Enviar os arquivos deste pacote

1. Na página do repositório vazio, clique em **uploading an existing file**
   (ou **Add file → Upload files**).
2. Arraste **a pasta inteira** `github-auto-update` para dentro — ou, se
   preferir, arraste todos os arquivos dela de uma vez, mantendo as
   pastinhas `.github/workflows/` e `scripts/` como estão.
   > **Atenção:** a pasta `.github` começa com ponto e às vezes some na
   > hora de arrastar. Depois do upload, confira na lista de arquivos se
   > aparece `.github/workflows/update.yml`. Se não aparecer, crie na mão:
   > **Add file → Create new file**, digite o nome
   > `.github/workflows/update.yml`, cole o conteúdo do arquivo e salve
   > com **Commit new file**.
3. Clique em **Commit changes** (o botão verde).

## Passo 2 — Ligar o repositório ao Cloudflare Pages (5 min)

1. Entre no Cloudflare (https://dash.cloudflare.com).
2. No menu, vá em **Compute → Workers & Pages** → **Create application**
   → **Pages** → **Import an existing Git repository** (ou **Connect to Git**).
3. Se pedir, autorize o GitHub e escolha o repositório
   **`o-plano-perfeito`**.
4. Na tela de configuração, preencha assim:
   - **Production branch:** `main`
   - **Framework preset:** `None`
   - **Build command:** deixe em branco (ou `exit 0`)
   - **Build output directory:** `/` (a raiz — é onde está o `index.html`)
5. Clique em **Save and Deploy** e espere o primeiro deploy terminar.
6. Anote o endereço novo que aparecer, parecido com
   `https://o-plano-perfeito.pages.dev`.

> ⚠️ **O endereço vai mudar.** O endereço atual do app
> (`https://tight-king-7aee.leooliveira2603.workers.dev/`) foi feito por
> upload direto e **não atualiza sozinho** — por isso estamos criando
> este projeto novo ligado ao GitHub. Depois que o projeto novo estiver
> no ar, **instale o app de novo a partir do endereço novo** (Chrome →
> três pontinhos → Instalar app). O endereço antigo pode ser ignorado.
> Seus dados não se perdem com a troca: antes, faça o backup na aba
> **Arquivos → Exportar backup completo (JSON)** e importe no app novo.

## Passo 3 — Liberar o robô para salvar as notícias (2 min)

Sem este passo, o workflow falha na hora de salvar o `info.json`:

1. No GitHub, abra o repositório `o-plano-perfeito`.
2. Vá em **Settings → Actions → General**.
3. Em **Workflow permissions**, marque **Read and write permissions**.
4. Clique em **Save**.

## Passo 4 — Testar na hora (3 min)

Não precisa esperar até as 07:30:

1. No repositório, vá em **Actions** (no menu de cima).
2. Clique em **Atualizar Info 3x ao dia** (na lista da esquerda).
3. Clique em **Run workflow → Run workflow** (botão verde).
4. Espere 1 a 2 minutos e recarregue a página: a execução tem que
   aparecer com um ✅ verde.
5. Abra o endereço novo do Cloudflare Pages, vá na aba **Info** e confira
   se aparece a data e a hora de hoje em "Última atualização".
   (Se a notícia ainda for a antiga, feche o app por completo e abra
   de novo — o service worker guarda uma cópia e pode demorar um pouco
   para trocar.)

Pronto. A partir daí, **todo dia às 07:30, 13:00 e 20:30** o GitHub roda
sozinho, busca as notícias e o Cloudflare republica o site.

---

## Como funciona (para você saber o que está acontecendo)

1. **GitHub Actions** acorda nos 3 horários e roda
   `scripts/update_info.py`.
2. O script baixa os feeds RSS da **BBC Brasil, DW Brasil, Poder360,
   InfoMoney, CNN Brasil e G1** (todos públicos e gratuitos, sem chave
   de API) e monta o `info.json` com até 3 notícias por categoria:
   Geopolítica, Política BR, Finanças e Investimentos.
3. Os itens de **Teorias** (sempre com o aviso "não verificado"),
   **Eventos** (Web Summit Rio 2027 e Futurecom) e o recado de
   **Empregos** (suporte de TI no Rio) são fixos e não dependem de notícia.
4. Se houver notícia nova, o robô faz o commit e o push. O **Cloudflare
   Pages republica sozinho a cada push** — é assim que a notícia chega
   no seu celular.
5. Se **não houver notícia nova**, não há commit nem deploy: isso
   economiza os builds gratuitos do Cloudflare (são 500 por mês; no
   máximo 3 por dia ≈ 90 por mês).
6. Se **todas as fontes estiverem fora do ar**, o script mantém o
   `info.json` antigo e não quebra nada: o app continua mostrando as
   últimas notícias que conseguiu buscar.

**O que NÃO é atualizado automaticamente:** seus sonhos, finanças,
livros, agenda e hábitos — esses são seus dados, ficam salvos no seu
celular e nenhum robô mexe neles. As sugestões de livros novos ao
marcar um livro como lido já funcionam dentro do app, sem precisar
de atualização.

---

## Se algo der errado

| Problema | O que fazer |
|---|---|
| A execução no Actions ficou vermelha (❌) | Clique nela e leia o erro. O mais comum é a permissão do Passo 3: confira se está em **Read and write**. |
| A execução está verde, mas a notícia não mudou | Pode não haver notícia nova ainda (o script só salva quando muda). Rode de novo com **Run workflow** e veja se aparece um commit novo em **Code**. |
| O endereço novo não abre / dá 404 | Confira no Cloudflare se o **Build output directory** está como `/` e se o `index.html` está na raiz do repositório. |
| O botão Instalar não aparece no endereço novo | Abra o endereço novo no Chrome, recarregue uma vez, feche o app por completo e abra de novo. Os 5 arquivos (`index.html`, `manifest.json`, `sw.js`, ícones) precisam estar na raiz do repositório. |
| "Não acho a pasta .github" | Veja a observação do Passo 1: crie o arquivo na mão com **Add file → Create new file**. |
| Uma fonte de notícias saiu do ar | Não precisa fazer nada: o script ignora só ela e usa as outras. |

---

## Trocar os horários

Quer outros horários? Edite o arquivo `.github/workflows/update.yml` e
mude as linhas de `cron`. O GitHub usa o horário UTC (3 horas a mais
que Brasília, pois aqui não há horário de verão):

- `30 10 * * *` = 07:30 em Brasília
- `0 16 * * *` = 13:00 em Brasília
- `30 23 * * *` = 20:30 em Brasília

Exemplo: para atualizar às 08:00, use `0 11 * * *`.

---

*Pacote preparado em 5 de dezembro de 2026. Fontes de notícias: RSS
públicos da BBC Brasil, DW Brasil, Poder360, InfoMoney, CNN Brasil e
G1 — nenhuma exige chave de API, cadastro ou pagamento.*
