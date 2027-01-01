# O plano perfeito — versão nuvem (1.30.5, 2027-01-01)

Conta e sincronização na nuvem: login e senha valem em qualquer aparelho
(Android, iPhone pelo Safari, computador) e os dados acompanham. Banco D1
**separado** do Casa Cheia (`o-plano-perfeito-db`), custo zero no plano gratuito.

## Como funciona

- `public/index.html` — o app (gerado por `build.py` a partir da 1.25.2
  publicada + `meta-focus.js` + `project-focus.js` +
  `recurring-expense-edit.js` + `meu-2027.js` + `cloud-client.js` +
  `visual-1.30.css`/`visual-1.30.js`). Não
  editar o HTML gerado na mão: editar os `.js`/`build.py` e rodar
  `python3 build.py`.
- `functions/api/actions.js` — API (Pages Function): cadastro, login, sessão
  (token guardado só como hash), troca de senha, pull/push dos dados,
  recuperação por código e painel do dono do sistema.
- Senhas com PBKDF2-SHA256 + salt no servidor. Muse não vê senhas nem dados.
- Dados: uma linha por chave local do usuário (`opp_data_v1_<login>`, jogos,
  Mente em Forma etc.). O aparelho guarda cópia local, funciona offline e
  sincroniza ao reconectar. **Conflito: por chave, vence o salvamento mais
  recente.** Se na primeira sincronização houver dados diferentes no aparelho
  e na nuvem, o app pergunta qual vale e guarda cópia local de segurança
  (`opp_backup_pre_sync_<login>`) antes de trocar.
- Migração de quem já usava: entrar com o mesmo login/senha de sempre no
  aparelho onde os dados estão — a conta sobe para a nuvem com os dados,
  sem apagar nada. Backup JSON (aba Arquivos) continua existindo.
- 1.26.1: quem já está logado numa conta só-local ativa a nuvem sem sair:
  Meu perfil > Segurança > "Sincronizar agora" pede a senha da conta, cria/
  entra na conta da nuvem com o mesmo login, sobe os dados e mostra o
  resultado ou o motivo do erro (nunca botão mudo).
- 1.26.2: quem está logado numa conta ainda só-local e não lembra login/
  senha se recupera sem sair: Meu perfil > Segurança mostra o login, avisa
  para não sair antes de ativar a nuvem/redefinir a senha, e permite criar
  senha nova sem a atual (a sessão logada neste aparelho é a prova; só vale
  sem token/nuvem). Depois de redefinir, a ativação já fica preenchida com a
  nova senha. Conta já na nuvem continua exigindo a senha atual para trocar.
- 1.26.3: login antigo com espaço/acento/maiúscula ("@leonardo assis",
  decisão dele: manter o login, só trocar o espaço por ponto) ativa a nuvem
  como @leonardo.assis. Normalização idêntica no cliente e no servidor
  (espaço→ponto, acento sai, minúscula) no cadastro, login, ativação,
  recuperação e painel: entrar digitando com espaço ou com ponto cai na
  mesma conta. A tela de ativação mostra qual será o login na nuvem; conta/
  dados locais migram para a forma normalizada sem apagar o original. Se a
  forma normalizada já for de outra conta na nuvem (colisão), erro claro e
  campo para escolher outro login mantendo os dados locais. Chaves de dados
  com ponto no login sincronizam (regex cliente+servidor aceita ponto).
- 1.26.4: feedback da ativação nunca mudo — botão mostra "Ativando a
  nuvem…" e desabilita, sucesso/erro em destaque colados no botão com
  rolagem até a mensagem, campo vazio/curto avisa na hora, erro não limpa
  o campo, atualizações automáticas não apagam o resultado por 2 min,
  ativar de novo numa conta já na nuvem reconhece e sincroniza
  (idempotente), caixa de ativação já abre para conta só-local e nenhum
  botão da tela de Segurança fica mudo. Diagnóstico do caso dele: a
  mensagem ficava acima da área visível, o botão não mudava durante a
  chamada e o estado automático sobrescrevia o resultado; o campo limpo
  era o app reaberto (DOM novo) sem a senha preenchida.
- 1.26.5: seção "Painel do dono do sistema" visível e aberta em Meu
  perfil > Segurança, logo após a conta na nuvem (antes era um <details>
  recolhido no fim da tela, depois de "Trocar a senha", e ele não achou).
  Diagnóstico do caso dele: com o perfil ainda no login antigo com espaço,
  o token (guardado no login normalizado) não era encontrado por
  sincronizar/trocar senha/painel, e a seção sumia em silêncio — getToken
  agora busca também na forma normalizada. Sem token, a seção aparece
  explicando que é preciso ativar a nuvem primeiro; código errado/certo e
  liberar código têm feedback em destaque com rolagem, sem botão mudo.
- 1.27.0: Iniciar meta — meta anual ganha botão para dar foco naquele
  período do ano e montar plano de ação em pequenas etapas com prazo
  (`annualGoals[].focusPlan`, dentro da chave de dados da conta: sincroniza
  e entra no backup JSON sem chave nova). Sonho pode ser anexado como meta
  do ano vinculada (`linkedDreamId`), sem duplicar/apagar o sonho. Progresso
  por etapas, editar, pausar/encerrar foco sem apagar plano e retomar;
  planilha conjunta mostra status/etapas/progresso.
- 1.28.0: Iniciar projeto — cada projeto em Meus projetos ganha botão para
  dar foco naquele período e montar plano de ação em etapas com prazo
  (`moneyProjects[].focusPlan`, mesmo padrão do Iniciar meta: dentro da chave
  de dados da conta, sincroniza e entra no backup JSON sem chave nova).
  Objetivo já preenchido, início hoje editável, fim opcional, quantidade de
  etapas escolhida, progresso, editar, pausar/encerrar sem apagar e retomar.
  Projeto, próxima etapa e checklist existente ficam preservados e acessíveis
  (o plano é camada de execução por período, não substitui o checklist).
  Ideia ainda não virada projeto: "Virar projeto e iniciar" cria o projeto
  (ou reaproveita o de mesmo nome, sem duplicar) e já abre o plano. Planilha
  CSV dos projetos (botão em Meus projetos) com status do foco, etapas,
  progresso e checklist.
- 1.28.1: Pix nas formas de pagamento — Gastos do mês (inclusive
  recorrentes) e Devedores/parcelas ganharam Dinheiro/Pix/Cartão, igual a
  Entradas e Saídas e à Escala de trabalho, que já tinham Pix. A forma
  continua no campo `desc` do gasto/devedor ("Dinheiro" | "Pix" |
  "Cartão — banco"), então lista, CSVs, backup JSON e sincronização já
  carregam o Pix sem chave nova; gastos antigos intactos. Aplicações/
  aporte e Objetivo não têm forma de pagamento (são projeção, não
  transação). Correção aplicada no `build.py` (pix_repls) sobre a base
  1.25.2; teste em `tests/test-pix-pagamento.mjs` (25/25).
- 1.28.2: editar gasto recorrente propaga para a série — causa: as
  ocorrências já tinham vínculo (`recGroup`/`recIndex`), mas a edição
  substituía só a cobrança aberta. Agora editar cobrança recorrente em
  Gastos do mês oferece alcance "Todos os meses" (padrão, pedido dele),
  "Deste mês em diante" (divide a série) ou "Só este mês" (exceção
  desvinculada, `recExceptionFrom`, sem duplicar). Nome, forma/Pix,
  categoria, valor e dia de vencimento propagam mantendo o período de cada
  ocorrência. Cobrança paga é preservada por padrão, com aviso de quantas;
  só muda marcando "Também alterar as já pagas". Módulo
  `recurring-expense-edit.js`; teste `tests/test-recorrente-editar.mjs`
  (22/22). Limitação: excluir continua excluindo só a cobrança clicada,
  sem escolha de alcance.
- 1.29.0: Meu 2027 — entrada no Início (sem aba nova) com cinco funções
  inspiradas em planner de ano novo, adaptadas com textos/layout próprios:
  (1) Painel da Vida (Carreira, Saúde, Amor/Família, Dinheiro, Eu) calculado
  só de dados reais já registrados (metas/planos de ação, hábitos, finanças,
  saúde/alimentação, livros, agenda, reflexões); área sem registro mostra
  "sem dados ainda" sem porcentagem inventada, cada número explica a origem
  e a área mais negligenciada vem com próximo passo acionável; (2) Semanas
  do ano em grade ISO (2027 tem 52 semanas, semana 1 começa 04/01; ano
  trocável 2020–2035): atual destacada, passadas acesas só conforme avanço
  real registrado, neutras sem dado, futuras apagadas, toque mostra período
  e resumo feito/planejado; (3) Agenda inteligente em pt-BR ("jantar com a
  mãe sexta 20h", "dentista amanhã 9h30", "reunião dia 15 às 14h") com
  prévia editável antes de salvar — sem dia ou data inexistente não salva,
  ambiguidade avisa; salva na Agenda existente (minutos no texto e no campo
  `min` do evento), também como cartão no topo da aba Agenda; (4) Reflexão
  da noite com pergunta diária rotativa própria, no Meu ano (cartão do
  Início; no Jornal fica só um atalho discreto, sem formulário duplicado):
  salva na data sem duplicar (editar substitui), pode pular, histórico e
  CSV das reflexões; (5) Quadro visual de sonhos com os sonhos existentes
  (sem duplicar cadastro), ícone/categoria pelo nome, progresso real (plano
  de ação da meta vinculada ou ajuste manual), valores ocultos por padrão
  (inclusive na imagem) e compartilhar/baixar PNG gerado no aparelho.
  Único dado novo: `state.meu2027` (reflexões, dias pulados, mostrar
  valores), incluído por `build.py` nas listas de salvar/carregar/troca de
  conta/importar backup — sincroniza na nuvem e entra no backup JSON;
  contas antigas sem o campo abrem com estrutura vazia. Módulo
  `meu-2027.js`; teste `tests/test-meu-2027.mjs` (70/70, conta vazia e
  populada, 390px). Virada de ano: o rótulo acompanha o ano atual sozinho
  (Meu 2028 em 2028, mesmo com o app aberto na virada), a grade recalcula
  semanas/datas ISO do novo ano (2028: 52 semanas, semana 1 começa 03/01;
  01–02/01/2028 ainda são a semana 52 de 2027, com aviso na tela) e o ano
  anterior fica guardado para consultar pelo seletor "Consultar ano" no
  topo — Painel de 2027 (só registros com data de 2027, sem a foto atual),
  semanas, reflexões e quadro/metas daquele ano, sem apagar nem misturar
  com o ano atual. Teste `tests/test-meu-ano-virada.mjs` (36/36, datas
  simuladas 2027-12-31, 2028-01-01 e 2028-01-03). Limitações: hábitos não têm histórico de dias no app
  (painel mostra a foto de agora, avisando); avisos de compromisso seguem a
  preferência de Notificações existente, sem lembrete novo por evento.
- 1.30.0: visual LA Ascendente (protótipo aprovado por Leonardo) —
  azul-marinho + dourado em todas as superfícies, serifada (Fraunces) em
  títulos e números com número principal dominante, grade de 8pt, escala
  de fonte enxuta (13/16/24/40–56), cena de ponta a ponta com vidro em
  camadas só onde é vitrine (Início, Meu 2027, quadro de sonhos, login);
  Finanças, formulários e tabelas sólidos e legíveis, sem vidro. Sem
  degradê roxo, sem emoji decorativo nos títulos do Meu ano e sem
  "bem-vindo de volta" ("Seu plano, hoje."). Tema Claro / Escuro /
  Ambiente no topo e em Meu perfil > Aparência: Ambiente segue o horário
  (claro 6h–18h, escuro à noite, conferido a cada minuto e ao voltar ao
  app) e só muda sozinho para quem escolheu Ambiente — tocar em Claro ou
  Escuro desliga; quem estava no antigo "automático" (aparelho) ou sem
  preferência abre no Claro, nunca escurece sem escolher. Preferência no
  aparelho (`opp_theme_pref`) e na conta (`state.profile.theme`, que já
  sincronizava e entra no backup JSON — nenhum dado novo). Jogos só com
  moldura/cores da casa, jogabilidade e tela cheia interna intactas.
  Módulos `visual-1.30.css`/`visual-1.30.js` + repls de tema no
  `build.py`; teste `tests/test-visual-1.30.mjs` (tema/horário,
  contraste WCAG AA, overflow 390px e screenshots claro/escuro de
  Início, Meu 2027, Finanças, Sonhos/Metas e Agenda em
  `tests/screenshots-1.30.0/`). Limitações: ícones de área/sonho do Meu
  ano continuam em emoji (são o ícone do item, não decoração); cores
  próprias dos jogos e das categorias da regra de Finanças foram
  mantidas por serem funcionais.
- 1.30.1: correção da faixa/linha verde na parte inferior do app
  instalado em Ambiente escuro (print do Leonardo). Causa: resíduo da
  identidade antiga fora da tela — manifest embutido em `data:` ainda com
  `theme_color` verde `#0a4d34`, meta `theme-color` estática, `html` sem
  fundo explícito e cache do service worker antigo. Agora o manifest
  embutido é limpo no `build.py` (fundo creme, tema marinho), a meta
  acompanha o tema resolvido antes da pintura, ao trocar Claro/Escuro/
  Ambiente e na virada de horário (bootstrap + `applyTheme` +
  `visual-1.30.js`), `html`/`body` têm fundo do tema e o cache sobe para
  `o-plano-perfeito-v3-1.30.1` (publicado, kit e embutido). Botões,
  funções e dados intactos. Se o Android segurar a cor antiga da barra,
  fechar e reabrir o app instalado atualiza; em último caso, reinstalar
  o atalho. Não anunciar em vídeo antes do teste dele no aparelho.
- 1.30.2: logo OP Clássico escolhido por Leonardo (opção 2), marinho e
  dourado, sem traços/pontos brancos — ícone do app (192/512), favicon,
  apple-touch-icon, cabeçalho do menu lateral, tela de entrada/login e
  kit de download (o gerador de ícones desenha o mesmo OP). A página de
  carregamento/splash antes de entrar, montada pelo Android a partir do
  manifest, agora usa fundo marinho `#0b1f3a`, ícone OP e nome do app nos
  manifests publicado, embutido e do kit — sem fundo creme/verde antigo.
  Título do menu compactado para "O plano perfeito" caber sem cortar.
  Cache `o-plano-perfeito-v3-1.30.3`. Limitação: os PNG são binários e
  uma futura republicação pelo GitHub pode reverter os ícones se o
  repositório não tiver os binários novos; depois de qualquer subida,
  conferir e, se preciso, redeployar direto. Se o Android segurar o
  ícone/splash antigo, fechar e reabrir atualiza; em último caso,
  reinstalar o atalho. Não anunciar em vídeo antes do teste dele.
- 1.30.3: faixa verde ainda visível no aparelho do Leonardo após a
  1.30.1 e botões duplicados do Início. A barra inferior do Android no
  PWA instalado é pintada pelo manifesto gravado na instalação, então
  manifest/ícones ganharam URL versionada (`?v=1.30.3`), meta inicial
  marinho, service worker com `updateViaCache: "none"` + `update()` e
  busca do manifest sem cache ao abrir; resíduos `#0a4d34` do HTML
  gerado foram limpos (variáveis antigas e entrada do Meu ano). Se o
  Android ainda segurar o manifesto antigo, a atualização pode levar
  algumas aberturas; reinstalar o atalho força, sem apagar a conta na
  nuvem (entrar de novo com o mesmo login). Também saíram do Início os
  quatro botões amarelos que duplicavam as abas ("Ver meus sonhos",
  "Ver finanças", "Ver livros", "Ver favoritos"), mantendo números e
  texto explicativo, sem espaço vazio no lugar. Não anunciar em vídeo
  antes do teste dele no aparelho.
- 1.30.4: tela Sonhos sem duplicações (print do Leonardo). A barra de
  filtros tinha todos os botões dourados/grandes e misturava prazo com
  Metas anuais/Ikigai/MOAT pessoal, que já vivem nas sub-abas do menu.
  Ficam só Todos/Curto/Médio/Longo/Para vida em chips compactos, só o
  selecionado dourado e `aria-pressed` sincronizado; Metas/Ikigai/MOAT
  continuam acessíveis pelo menu. Causa raiz da hierarquia: no tema
  escuro, `:root[data-theme="dark"] .btn` vencia `.btn.secondary` por
  especificidade e pintava todo secundário de dourado — corrigido para
  secundário/ghost discretos em todo o app (filtros de Sonhos, planilha,
  Entradas/Saídas, Gastos, Devedores, Jornal e chips de Estudo em chips
  compactos; ação principal continua dourada no escuro). "Ver quadro
  visual de sonhos" vira ação secundária compacta. Auditoria do app
  inteiro: removido o cartão "Por onde começar hoje?" do Início
  (Primícia/Agenda/Desempenho duplicavam o menu), Anterior/Próximo da
  Agenda rebaixados a secundários, "Estudei hoje" do cartão de estudo
  sem competir em dourado com "Abrir", presets da regra de divisão,
  frequência e tema com selecionado único legível, e botão destrutivo
  vermelho também no escuro. OP Clássico, splash,
  faixa inferior, dados e funções preservados; cache/manifest/ícones
  versionados para `1.30.4`. Não anunciar em vídeo antes do teste dele.
- 1.30.5: decisão do Leonardo — "Focamos tudo em arquivos se alguém
  quiser baixar as planilhas". Removido o bloco "Ver em planilha — sonhos
  e metas juntos" de Sonhos/Metas e centralizados em Arquivos todos os
  downloads de planilha/CSV: Sonhos/Metas, Finanças (visão geral, gastos,
  devedores, aplicações, objetivo e completa), Estudo, Escala, Projetos
  e Reflexões da noite (estas duas faltavam na central), além de modelo
  de orçamento e backup JSON sem duplicar no topo de Arquivos. Saíram os
  botões de baixar das telas de origem (inclusive "Baixar treino", que já
  estava em Arquivos) e o despacho da central chama as funções em
  `window.__oppDownloads`, sem depender de botão de origem. Também
  saíram "Conhecer os planos" do Sobre (menu já tem Planos) e Trocar
  nome/Sair do hero do Início (Meu perfil/menu já têm; Sair do perfil
  religado direto). Tabela da sub-aba Planilha, compartilhamento
  contextual não-CSV, importar backup, dados e funções intactos.
  Cache/manifest/ícones versionados para `1.30.5`. Não anunciar em vídeo
  antes do teste dele.
- Esqueci a senha: código de novo acesso de uso único (24h) liberado pelo
  Leonardo no painel do dono (Meu perfil > Segurança), igual ao Casa Cheia.
  Primeira vez: ele assume o painel com o código de instalação único e cria
  a senha-mestra.
- `public/sw.js` — rede primeiro (atualização chega na hora), cache só
  offline; `/api/` nunca passa pelo cache.

## Publicar

```
python3 build.py
../casa-cheia-cloudflare/node_modules/.bin/wrangler d1 migrations apply o-plano-perfeito-db --remote
../casa-cheia-cloudflare/node_modules/.bin/wrangler pages deploy public --project-name o-plano-perfeito --branch main
```

(`--branch main` é obrigatório: sem ele o deploy vai para preview e o
domínio principal continua na versão anterior — conferido na 1.26.2.)

O projeto Pages está ligado ao GitHub (leonardo2603/O-plano-perfeito): um push
na main republica o repositório. Em 2027-01-01, com autorização do Leonardo, a
1.27.0 (incluindo 1.26.1–1.26.5) subiu para a main (commit d44a023) e, no
mesmo dia, a 1.28.0 com Iniciar projeto também subiu (commit 2885d04) e a
1.28.1 com Pix padronizado subiu com autorização dele (commit c620518), com
`index.html`/`sw.js` na raiz, cópias em `public/`, `functions/`,
`migrations/` e `wrangler.toml`; produção conferida em 1.28.1 com Pix em
Gastos/Devedores e API respondendo. Subidas futuras ao GitHub só com
autorização dele.

## Testes locais (banco D1 local isolado, nenhum dado real)

```
../casa-cheia-cloudflare/node_modules/.bin/wrangler d1 migrations apply o-plano-perfeito-db --local
../casa-cheia-cloudflare/node_modules/.bin/wrangler pages dev public --port 8791
node tests/test-api.mjs http://127.0.0.1:8791 <codigo-de-instalacao>
node tests/test-client.mjs http://127.0.0.1:8791
node tests/test-activate.mjs http://127.0.0.1:8791
node tests/test-reset.mjs http://127.0.0.1:8791
node tests/test-login-espaco.mjs http://127.0.0.1:8791
node tests/test-feedback.mjs http://127.0.0.1:8791
node tests/test-owner-panel.mjs http://127.0.0.1:8791 <codigo-de-instalacao-de-teste>
node tests/test-project-focus.mjs   # jsdom + Chrome headless em /tmp/opp-test (ver cabeçalho)
node tests/test-pix-pagamento.mjs   # Chrome headless 390px, app gerado (ver cabeçalho)
node tests/test-recorrente-editar.mjs # idem: escopos da edição recorrente
node tests/test-meu-2027.mjs        # idem: Meu 2027 (painel/semanas/agenda/reflexão/sonhos)
node tests/test-visual-1.30.mjs     # idem: tema Claro/Escuro/Ambiente, contraste, overflow, screenshots
```

28/12/2026: API 22/22 e cliente 6/6 (cadastro, outro aparelho, migração,
conflito, senha errada, isolamento, troca de senha, painel do dono,
recuperação, offline/reconexão).

## Versão do Muse (lista-de-sonhos)

Mantém o comportamento dela (dados no servidor do Muse): a nuvem nova é da
versão instalada/Cloudflare, que é a que as pessoas usam nos aparelhos.
Textos da tela de entrada da versão Cloudflare foram atualizados para a
conta na nuvem; a do Muse segue coerente com o ambiente dela.
