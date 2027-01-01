#!/usr/bin/env python3
"""Gera public/index.html a partir da 1.25.2 + camada de nuvem (1.26.5) + Iniciar meta (1.27.0) + Iniciar projeto (1.28.0) + Pix em Gastos/Devedores (1.28.1) + editar recorrente em todos os meses (1.28.2) + Meu 2027 (1.29.0) + visual LA Ascendente/tema Ambiente (1.30.0) + faixa inferior/tema do sistema (1.30.1) + logo OP Clássico/splash marinho-dourado (1.30.2) + faixa inferior no instalado/botões duplicados do Início (1.30.3) + Sonhos sem duplicações/filtros compactos (1.30.4) + sem bloco de planilha em Sonhos/Metas (1.30.5).
Fonte: ../o-plano-perfeito-upload-1.25.2/index.html (versão publicada).
Não sobe nada ao GitHub: publicação é direto na Cloudflare (ver README)."""
import base64
import json
import pathlib
import re

ROOT = pathlib.Path(__file__).parent
src = (ROOT.parent / "o-plano-perfeito-upload-1.25.2" / "index.html").read_text(encoding="utf-8")
client = (ROOT / "cloud-client.js").read_text(encoding="utf-8")
meta_focus = (ROOT / "meta-focus.js").read_text(encoding="utf-8")
project_focus = (ROOT / "project-focus.js").read_text(encoding="utf-8")
recurring_edit = (ROOT / "recurring-expense-edit.js").read_text(encoding="utf-8")
meu_2027 = (ROOT / "meu-2027.js").read_text(encoding="utf-8")
visual_css = (ROOT / "visual-1.30.css").read_text(encoding="utf-8")
visual_js = (ROOT / "visual-1.30.js").read_text(encoding="utf-8")

repls = [
    ("<b>1.25.2</b>", "<b>1.30.5</b>"),
    ("Guarde bem essa senha: como a sua conta fica só neste aparelho, sem servidor, não há recuperação por e-mail se você esquecer.",
     "Sua conta fica na nuvem: com esse login e senha você entra em qualquer aparelho e os seus dados estão lá. Guarde bem a senha — se esquecer, peça um código de novo acesso ao suporte do app."),
    ("Já tem conta neste aparelho?", "Já tem conta?"),
    ('placeholder="O login que você cadastrou"', 'placeholder="Seu login da nuvem (ou o deste aparelho)"'),
    ("Sua conta, seu nome e suas preferências ficam guardados só neste aparelho. Quem usa todo dia entra direto; mas, por segurança, se você ficar um tempo sem abrir o app (7 dias, no padrão), ele pede login e senha de novo — dá para ajustar esse período em Meu perfil, na sub-aba Segurança. Cada pessoa que usar este aparelho pode ter a sua própria conta, com os seus próprios dados.",
     "Sua conta fica na nuvem: entre com o mesmo login e senha em qualquer aparelho — celular, iPhone ou computador — e os seus dados estão lá. Sem internet, o app continua com a cópia deste aparelho e sincroniza quando a conexão voltar. Quem usa todo dia entra direto; por segurança, se ficar um tempo sem abrir o app (7 dias, no padrão), ele pede login e senha de novo — dá para ajustar em Meu perfil, na sub-aba Segurança."),
    ("e todos os dados ficam salvos no aparelho, separados por conta — com backup completo em JSON na aba Arquivos, para levar suas informações de um aparelho para outro.",
     "e os dados ficam sincronizados na nuvem, separados por conta: entre com o mesmo login e senha em qualquer aparelho e está tudo lá — e o backup completo em JSON continua na aba Arquivos."),
    ("conta e dados ficam só no aparelho", "conta e dados ficam na nuvem, com cópia neste aparelho"),
    ("Tudo fica salvo na sua conta, neste aparelho.", "Tudo fica salvo na sua conta, sincronizado na nuvem."),
    ("fica guardado aqui, salvo na sua conta neste aparelho", "fica guardado na sua conta, sincronizado na nuvem"),
    ("✓ Tudo de Finanças salvo neste aparelho, na sua conta", "✓ Tudo de Finanças salvo na sua conta e sincronizado com a nuvem"),
]
for old, new in repls:
    if old not in src:
        print("AVISO: trecho não encontrado:", old[:70])
    src = src.replace(old, new)

# Textos dinâmicos da tela de entrada
src = src.replace(
    "'Entre com o login e a senha que você cadastrou neste aparelho para abrir o seu plano.'",
    "'Entre com o seu login e senha. Vale em qualquer aparelho — os seus dados estão na nuvem, do jeitinho que você deixou.'")
src = src.replace(
    "'Seus dados estão guardados aqui, do jeitinho que você deixou.'",
    "'Seus dados estão guardados na nuvem e neste aparelho, do jeitinho que você deixou.'")
src = src.replace(
    "msg:login?'Você saiu da conta @'+login+'. Seus dados continuam guardados neste aparelho — é só entrar de novo quando quiser.':''",
    "msg:login?'Você saiu da conta @'+login+'. Seus dados continuam na nuvem e neste aparelho — é só entrar de novo, aqui ou em outro aparelho, quando quiser.':''")

# 1.30.0 — visual LA Ascendente + tema Claro/Escuro/Ambiente (horário).
# Ambiente só muda sozinho para quem escolheu Ambiente: quem estava no
# antigo "automático" (aparelho) ou sem preferência abre no Claro, nunca
# escurece sem a pessoa escolher. Preferência no aparelho
# (opp_theme_pref) e na conta (state.profile.theme, que já sincronizava).
visual_repls = [
    ('<meta name="theme-color" content="#0a4d34"/>',
     '<meta name="theme-color" content="#0b1f3a"/>'),
    ("background_color:'#f4f6f3',theme_color:'#0a4d34'",
     "background_color:'#0b1f3a',theme_color:'#0b1f3a'"),
    ("x.fillStyle='#0a4d34';x.fillRect(0,0,size,size);x.strokeStyle='#ffffff'",
     "x.fillStyle='#0b1f3a';x.fillRect(0,0,size,size);x.strokeStyle='#d4af5a'"),
    # bootstrap antes da pintura: resolve o Ambiente pelo horário
    ("<script>(function(){try{var t=localStorage.getItem('opp_theme_pref');if(t==='light'||t==='dark')document.documentElement.setAttribute('data-theme',t);",
     "<script>(function(){try{var t=localStorage.getItem('opp_theme_pref');if(t!=='light'&&t!=='dark'&&t!=='ambient')t='light';var h=new Date().getHours();var r=t==='ambient'?((h>=6&&h<18)?'light':'dark'):t;document.documentElement.setAttribute('data-theme-mode',t);document.documentElement.setAttribute('data-theme',r);var m=document.querySelector('meta[name=\"theme-color\"]');if(m)m.setAttribute('content',r==='dark'?'#0a1526':'#f6f3ec');"),
    # applyTheme: três modos, data-theme sempre resolvido
    ("function applyTheme(theme){var t=(theme==='light'||theme==='dark')?theme:'system';state.profile.theme=t;try{localStorage.setItem('opp_theme_pref',t)}catch(e){}if(t==='system'){document.documentElement.removeAttribute('data-theme')}else{document.documentElement.setAttribute('data-theme',t)}document.querySelectorAll('[data-theme-opt]').forEach(function(b){b.classList.toggle('active',b.getAttribute('data-theme-opt')===t)});var ts=$('themeStatus');if(ts)ts.textContent=t==='light'?'Aparência atual: tema claro.':t==='dark'?'Aparência atual: tema escuro.':'Aparência atual: automático — segue o tema claro ou escuro do seu aparelho.'}",
     "function applyTheme(theme){var t=(theme==='light'||theme==='dark'||theme==='ambient')?theme:'light';state.profile.theme=t;try{localStorage.setItem('opp_theme_pref',t)}catch(e){}var h=new Date().getHours();var resolved=t==='ambient'?((h>=6&&h<18)?'light':'dark'):t;document.documentElement.setAttribute('data-theme-mode',t);document.documentElement.setAttribute('data-theme',resolved);var metaTheme=document.querySelector('meta[name=\"theme-color\"]');if(metaTheme)metaTheme.setAttribute('content',resolved==='dark'?'#0a1526':'#f6f3ec');document.querySelectorAll('[data-theme-opt]').forEach(function(b){var on=b.getAttribute('data-theme-opt')===t;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on))});var ts=$('themeStatus');if(ts)ts.textContent=t==='light'?'Aparência atual: tema claro. Para o app seguir o horário, escolha Ambiente.':t==='dark'?'Aparência atual: tema escuro. Para o app seguir o horário, escolha Ambiente.':'Aparência atual: Ambiente — claro de dia (6h–18h) e escuro à noite, pelo horário deste aparelho. Agora está '+(resolved==='dark'?'escuro':'claro')+'. Toque em Claro ou Escuro para desligar.'}"),
    ("applyTheme(state.profile.theme||'system')", "applyTheme(state.profile.theme||'light')"),
    ("var gt='system';try{gt=localStorage.getItem('opp_theme_pref')||'system'}catch(e){}",
     "var gt='light';try{gt=localStorage.getItem('opp_theme_pref')||'light'}catch(e){}"),
    ("theme:'system'", "theme:'light'"),
    # Aparência em Meu perfil: Claro / Escuro / Ambiente
    ("Defina a aparência do app: tema claro, tema escuro ou automático, seguindo o aparelho.",
     "Defina a aparência do app: Claro, Escuro ou Ambiente — claro de dia e escuro à noite, pelo horário. O Ambiente só muda sozinho se você escolher; tocar em Claro ou Escuro desliga. A preferência fica salva neste aparelho e na sua conta."),
    ('<span class="theme-swatch" style="background:#f4f6f3"></span>Tema claro',
     '<span class="theme-swatch" style="background:#f6f3ec"></span>Claro'),
    ('<span class="theme-swatch" style="background:#0e1511"></span>Tema escuro',
     '<span class="theme-swatch" style="background:#0a1526"></span>Escuro'),
    ('data-theme-opt="system"><span class="theme-swatch" style="background:linear-gradient(90deg,#f4f6f3 50%,#0e1511 50%)"></span>Automático',
     'data-theme-opt="ambient"><span class="theme-swatch" style="background:linear-gradient(90deg,#e8c87a 50%,#0b1f3a 50%)"></span>Ambiente'),
    # sem "bem-vindo de volta": direto ao plano
    ('<h2 id="authTitle">Bem-vindo ao O plano perfeito</h2>',
     '<h2 id="authTitle">O plano perfeito</h2>'),
    ("$('authTitle').textContent='Que bom te ver de novo!';",
     "$('authTitle').textContent='Seu plano, hoje.';"),
    ("$('authTitle').textContent=useLogin?'Que bom te ver de novo!':'Bem-vindo ao O plano perfeito';",
     "$('authTitle').textContent=useLogin?'Seu plano, hoje.':'O plano perfeito';"),
    ('>Olá! Que bom te ver por aqui.</p>', '>Seu plano, hoje.</p>'),
    ("$('heroGreeting').textContent=n?('Olá, '+n+'! Que bom te ver por aqui.'):'Olá! Que bom te ver por aqui.';",
     "$('heroGreeting').textContent=n?('Olá, '+n+' — seu plano, hoje.'):'Seu plano, hoje.';"),
]
for old, new in visual_repls:
    assert old in src, "Visual 1.30.0: trecho não encontrado: " + old[:80]
    src = src.replace(old, new)

# 1.30.1 — faixa verde inferior no app instalado (print do Leonardo em
# Ambiente escuro). A causa era resíduo da identidade antiga fora da tela:
# o manifest embutido em data: ainda trazia theme_color verde (#0a4d34) e
# background antigo, o service worker embutido/cache ainda era o v3 e a
# meta theme-color era estática. Aqui o manifest embutido é decodificado,
# limpo e recodificado; o cache embutido e o kit de download sobem para
# 1.30.1. O manifest.json publicado já estava marinho/creme. A meta e o
# fundo html/body acompanham o tema resolvido (bootstrap + applyTheme +
# visual-1.30.js), sem tocar nos botões nem em função/dado algum.
_manifest_m = re.search(r'(<link rel="manifest" href="data:application/json;base64,)([^"]+)(")', src)
assert _manifest_m, "1.30.1: manifest embutido não encontrado"
_manifest = json.loads(base64.b64decode(_manifest_m.group(2)).decode("utf-8"))
_manifest["background_color"] = "#0b1f3a"
_manifest["theme_color"] = "#0b1f3a"
_manifest["icons"] = [
    {"src": "icon-192.png?v=1.30.5", "sizes": "192x192", "type": "image/png", "purpose": "any"},
    {"src": "icon-512.png?v=1.30.5", "sizes": "512x512", "type": "image/png", "purpose": "any"},
    {"src": "icon-512.png?v=1.30.5", "sizes": "512x512", "type": "image/png", "purpose": "maskable"},
]
_manifest_b64 = base64.b64encode(
    json.dumps(_manifest, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
).decode("ascii")
src = src[:_manifest_m.start(2)] + _manifest_b64 + src[_manifest_m.end(2):]
assert "#0a4d34" not in json.dumps(_manifest), "1.30.1: verde antigo restou no manifest embutido"
assert """ "var CACHE = 'o-plano-perfeito-v3';" """.strip() in src, "1.30.1: cache do kit SW não encontrado"
src = src.replace(
    """ "var CACHE = 'o-plano-perfeito-v3';" """.strip(),
    """ "var CACHE = 'o-plano-perfeito-v3-1.30.5';" """.strip())
def _renew_embedded_sw(match):
    code = base64.b64decode(match.group(1)).decode("utf-8")
    code = code.replace("o-plano-perfeito-v3'", "o-plano-perfeito-v3-1.30.5'")
    return "data:application/javascript;base64," + base64.b64encode(code.encode("utf-8")).decode("ascii")
src, _sw_count = re.subn(r'data:application/javascript;base64,([A-Za-z0-9+/=]+)', _renew_embedded_sw, src)
assert _sw_count == 2, "1.30.1: service workers embutidos esperados=2, achei %s" % _sw_count

# 1.30.3 — logo OP Clássico escolhido por Leonardo (opção 2), marinho e
# dourado, sem traços/pontos brancos. Os PNG publicados são os ativos
# aprovados; aqui o kit de download passa a gerar o mesmo desenho e a
# tela de entrada/login ganha o símbolo. A página de carregamento/splash
# do app instalado é montada pelo Android a partir do manifest: fundo
# marinho + ícone OP + nome, sem fundo creme/verde antigo.
_logo_old = "function makeIconBlob(size,cb){var c=document.createElement('canvas');c.width=size;c.height=size;var x=c.getContext('2d');x.fillStyle='#0b1f3a';x.fillRect(0,0,size,size);x.strokeStyle='#d4af5a';x.lineWidth=size*0.055;x.beginPath();x.arc(size/2,size/2,size*0.41,0,Math.PI*2);x.stroke();x.fillStyle='#ffffff';x.font='700 '+(size*0.35)+'px Georgia, \"Times New Roman\", serif';x.textAlign='center';x.textBaseline='middle';x.fillText('OP',size/2,size*0.47);x.fillStyle='#d97706';var bw=size*0.34,bh=size*0.042,bx=(size-bw)/2,by=size*0.665;x.beginPath();if(x.roundRect){x.roundRect(bx,by,bw,bh,bh/2)}else{x.rect(bx,by,bw,bh)}x.fill();if(c.toBlob){c.toBlob(cb,'image/png')}else{var a=document.createElement('a');a.href=c.toDataURL('image/png');a.download='icon-'+size+'.png';a.click()}}"
_logo_new = "function makeIconBlob(size,cb){var c=document.createElement('canvas');c.width=size;c.height=size;var x=c.getContext('2d');var grad=x.createLinearGradient(0,0,size,size);grad.addColorStop(0,'#11284c');grad.addColorStop(1,'#081630');x.fillStyle=grad;x.fillRect(0,0,size,size);x.strokeStyle='#d4af5a';x.lineWidth=Math.max(2,size*0.014);x.beginPath();x.arc(size/2,size/2,size*0.38,0,Math.PI*2);x.stroke();x.fillStyle='#d4af5a';x.font='700 '+(size*0.36)+'px Georgia, \"Times New Roman\", serif';x.textAlign='center';x.textBaseline='middle';x.fillText('OP',size/2,size*0.515);if(c.toBlob){c.toBlob(cb,'image/png')}else{var a=document.createElement('a');a.href=c.toDataURL('image/png');a.download='icon-'+size+'.png';a.click()}}"
assert _logo_old in src, "1.30.4: gerador de ícone do kit não encontrado"
src = src.replace(_logo_old, _logo_new)
_auth_old = '<div class="welcome-box">\n<h2 id="authTitle">O plano perfeito</h2>'
_auth_new = '<div class="welcome-box">\n<img class="auth-logo" src="icon-192.png?v=1.30.5" alt="Logo OP Clássico do O plano perfeito"/>\n<h2 id="authTitle">O plano perfeito</h2>'
assert _auth_old in src, "1.30.4: caixa de login não encontrada"
src = src.replace(_auth_old, _auth_new, 1)

# 1.30.3 — faixa verde ainda visível no aparelho do Leonardo + botões
# duplicados do Início. A barra inferior do Android no PWA instalado é
# pintada pelo manifesto gravado na instalação (theme_color antigo), não
# só pela meta da página: por isso manifest/ícones ganham URL versionada,
# o service worker registra com updateViaCache="none" + update() e os
# resíduos verdes do HTML gerado são limpos. Também saem os quatro
# botões amarelos do Início que duplicavam as abas/menu, mantendo os
# números e o texto explicativo.
_green_repls = [
    ("--green:#0f6b4a;--green2:#0a4d34", "--green:#0b1f3a;--green2:#0b1f3a"),
    ("--bg:#0e1511;--card:#16211a;--ink:#edf3ee;--muted:#a7b8ab;--line:#2a3a2f;--chip:#223129",
     "--bg:#0a1526;--card:#122036;--ink:#eef1f6;--muted:#a7b2c4;--line:#24365a;--chip:#182a47"),
    ("background:rgba(10,30,20,.72)", "background:rgba(8,22,48,.72)"),
    ("if(m)m.href='manifest.json';var a=document.querySelector('link[rel=\"apple-touch-icon\"]');if(a)a.href='icon-192.png';var f=document.querySelector('link[rel=\"icon\"]');if(f)f.href='icon-192.png';",
     "if(m)m.href='manifest.json?v=1.30.5';var a=document.querySelector('link[rel=\"apple-touch-icon\"]');if(a)a.href='icon-192.png?v=1.30.5';var f=document.querySelector('link[rel=\"icon\"]');if(f)f.href='icon-192.png?v=1.30.5';"),
    ("navigator.serviceWorker.register(scriptUrl).then(function(){",
     "navigator.serviceWorker.register(scriptUrl,{updateViaCache:'none'}).then(function(reg){if(reg&&reg.update)reg.update().catch(function(){});"),
]
for _old, _new in _green_repls:
    assert _old in src, "1.30.4: resíduo/trecho não encontrado: " + _old[:80]
    src = src.replace(_old, _new)
_buttons_old = '<div class="row" style="margin-top:16px"><button class="btn" type="button" data-goto="sonhos">Ver meus sonhos</button><button class="btn secondary" type="button" data-goto="financas">Ver finanças</button><button class="btn secondary" type="button" data-goto="livros">Ver livros</button><button class="btn secondary" type="button" data-goto="favoritos">Ver favoritos</button></div>\n<p class="small muted" style="margin-bottom:0">Os números acima são atualizados na hora, conforme você usa as outras abas.</p>'
_buttons_new = '<p class="small muted" style="margin:16px 0 0">Os números acima são atualizados na hora, conforme você usa as outras abas.</p>'
assert _buttons_old in src, "1.30.4: botões duplicados do Início não encontrados"
src = src.replace(_buttons_old, _buttons_new, 1)


# 1.30.4 — tela Sonhos sem coisa desnecessária (print do Leonardo):
# a barra misturava filtros de prazo com Metas anuais/Ikigai/MOAT, que já
# vivem nas sub-abas do menu, e todos os botões ficavam dourados/grandes.
# Ficam só os cinco prazos, com rótulos curtos e aria-pressed sincronizado;
# o acesso a Metas/Ikigai/MOAT continua pelo menu/sub-abas (setSonhosView
# intacto). A hierarquia dos secundários no escuro é corrigida no CSS.
_dream_bar_old = '<div class="row" id="dreamFilterBar" role="group" aria-label="Prazos dos sonhos, metas anuais, Ikigai e MOAT pessoal"><button class="btn secondary filter-dream on" data-f="all" type="button">Todos</button><button class="btn secondary filter-dream" data-f="curto" type="button">Curto prazo (até 1 ano)</button><button class="btn secondary filter-dream" data-f="medio" type="button">Médio prazo (de 1 a 5 anos)</button><button class="btn secondary filter-dream" data-f="longo" type="button">Longo prazo (de 5 a 10 anos)</button><button class="btn secondary filter-dream" data-f="vida" type="button">Para vida (mais de 10 anos)</button><button class="btn secondary filter-dream" data-f="metas" type="button">Metas anuais</button><button class="btn secondary filter-dream" data-f="ikigai" type="button">Ikigai</button><button class="btn secondary filter-dream" data-f="moat" type="button">MOAT pessoal</button></div>'
_dream_bar_new = '<div class="row" id="dreamFilterBar" role="group" aria-label="Filtrar sonhos por prazo"><button class="btn secondary filter-dream on" data-f="all" type="button" aria-pressed="true">Todos</button><button class="btn secondary filter-dream" data-f="curto" type="button" aria-pressed="false">Curto prazo</button><button class="btn secondary filter-dream" data-f="medio" type="button" aria-pressed="false">Médio prazo</button><button class="btn secondary filter-dream" data-f="longo" type="button" aria-pressed="false">Longo prazo</button><button class="btn secondary filter-dream" data-f="vida" type="button" aria-pressed="false">Para vida</button></div>'
assert _dream_bar_old in src, "1.30.4: barra de filtros de Sonhos não encontrada"
src = src.replace(_dream_bar_old, _dream_bar_new, 1)
_sync_old = "function syncSonhosNav(){document.querySelectorAll('.filter-dream').forEach(function(b){var f=b.dataset.f;if(f==='metas'||f==='ikigai'||f==='moat')b.classList.toggle('on',sonhosView===f);else b.classList.toggle('on',sonhosView==='dreams'&&state.dreamFilter===f)});"
_sync_new = "function syncSonhosNav(){document.querySelectorAll('.filter-dream').forEach(function(b){var on=sonhosView==='dreams'&&state.dreamFilter===b.dataset.f;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on?'true':'false')});"
assert _sync_old in src, "1.30.4: syncSonhosNav não encontrado"
src = src.replace(_sync_old, _sync_new, 1)
_click_old = "document.querySelectorAll('.filter-dream').forEach(function(b){b.onclick=function(){if(b.dataset.f==='metas'||b.dataset.f==='ikigai'||b.dataset.f==='moat'){setSonhosView(b.dataset.f);window.scrollTo({top:0,behavior:'smooth'});return}state.dreamFilter=b.dataset.f;setSonhosView('dreams');renderDreams()}});"
_click_new = "document.querySelectorAll('.filter-dream').forEach(function(b){b.onclick=function(){state.dreamFilter=b.dataset.f;setSonhosView('dreams');renderDreams()}});"
assert _click_old in src, "1.30.4: clique dos filtros de Sonhos não encontrado"
src = src.replace(_click_old, _click_new, 1)


# Auditoria geral de botões (pedido complementar do Leonardo): sai o cartão
# "Por onde começar hoje?" do Início, que só repetia Primícia/Agenda/
# Desempenho do menu; Anterior/Próximo da Agenda viram secundários
# discretos (navegação, não ação principal); no cartão do plano de estudo,
# "Estudei hoje" deixa de competir em dourado com "Abrir" (no detalhe do
# plano ele continua sendo a ação principal única).
_inicio_card = '<div class="card"><h3>Por onde começar hoje?</h3><p class="muted" style="margin-top:0">Use o Início como ponto de partida: confira o saldo, veja quantos sonhos estão ativos e retome de onde parou.</p><div class="row"><button class="btn secondary" type="button" data-goto="primicia">Primícia do dia</button><button class="btn secondary" type="button" data-goto="agenda">Abrir agenda</button><button class="btn secondary" type="button" data-goto="desempenho">Desempenho</button></div></div>\n'
assert _inicio_card in src, "1.30.4 auditoria: cartão duplicado do Início não encontrado"
src = src.replace(_inicio_card, "", 1)
for _old, _new in [
    ('<button class="btn" id="calPrev"', '<button class="btn secondary" id="calPrev"'),
    ('<button class="btn" id="calNext"', '<button class="btn secondary" id="calNext"'),
    ('<button class="btn amber" type="button" data-act="studied">Estudei hoje</button>',
     '<button class="btn secondary" type="button" data-act="studied">Estudei hoje</button>'),
]:
    assert _old in src, "1.30.4 auditoria: trecho não encontrado: " + _old[:80]
    src = src.replace(_old, _new, 1)

# 1.30.5 — decisão do Leonardo: tirar o bloco "Ver em planilha — sonhos e
# metas juntos" de Sonhos e de Metas, porque a planilha/CSV já está na aba
# Arquivos (e a tabela completa continua na sub-aba Planilha). Sai o botão
# com o texto explicativo ligado a ele; função, CSV e dados intactos.
for _planilha_row in [
    '<div class="row" style="margin:12px 0"><button class="btn secondary" id="openPlanilhaFromDreams" type="button">Ver em planilha — sonhos e metas juntos</button><span class="small muted">Todos os seus sonhos e metas anuais numa tabela só, organizada por prazo e ano, com opção de baixar em CSV.</span></div>\n',
    '<div class="row" style="margin:14px 0 0"><button class="btn secondary" id="openPlanilhaFromMetas" type="button">Ver em planilha — sonhos e metas juntos</button><span class="small muted">Todas as suas metas anuais e sonhos numa tabela só, organizada por ano e prazo, com opção de baixar em CSV.</span></div>\n',
]:
    assert _planilha_row in src, "1.30.5: bloco de planilha não encontrado: " + _planilha_row[:80]
    src = src.replace(_planilha_row, "", 1)
assert "Ver em planilha — sonhos e metas juntos" not in src, "1.30.5: bloco de planilha restou"
assert 'id="planilhaCard"' in src and 'data-dl="csvSonhosMetas"' in src, "1.30.5: planilha/CSV de Arquivos não preservados"

# Direção do Leonardo: "Focamos tudo em arquivos se alguém quiser baixar as
# planilhas" + tirar outros repetitivos. Arquivos vira a central única de
# planilhas/CSV (inclui Projetos e Reflexões, que faltavam lá); somem os
# botões de baixar/exportar das telas de origem, "Conhecer os planos" do
# Sobre (menu já tem Planos) e Trocar nome/Sair do hero do Início (Meu
# perfil/menu já têm). Compartilhamento contextual não-CSV, salvar,
# adicionar, iniciar, filtros e ações do fluxo ficam.
def _rm1305(old, label):
    global src
    assert old in src, "1.30.5: não encontrado " + label + ": " + old[:100]
    src = src.replace(old, "", 1)

# handlers mortos dos blocos removidos de Sonhos/Metas
_rm1305("if($('openPlanilhaFromDreams'))$('openPlanilhaFromDreams').addEventListener('click',function(){openSonhosPlanilha('dreams')});\n", "handler Sonhos")
_rm1305("if($('openPlanilhaFromMetas'))$('openPlanilhaFromMetas').addEventListener('click',function(){openSonhosPlanilha('metas')});\n", "handler Metas")
# Sobre: Conhecer os planos repete o menu
_rm1305('<div class="row" style="margin:12px 0"><button class="btn secondary" type="button" data-goto="planos">Conhecer os planos</button></div>\n', "Conhecer os planos")
# Início/hero: Trocar nome e Sair repetem Meu perfil/menu; fica só Instalar
_rm1305('<button class="btn secondary" id="editNameBtn" type="button">Trocar nome</button><button class="btn secondary" id="logoutBtn" type="button" style="display:none">Sair da conta</button>', "Trocar nome/Sair do hero")
_rm1305('<div id="editNameBox" style="display:none;margin-top:14px;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.25);border-radius:8px;padding:14px"><label style="color:#fff;margin-top:0">Como você quer ser chamado?</label><div class="row"><input id="editNameInput" placeholder="Seu nome" style="max-width:320px;background:#fff;color:#14201a"><button class="btn amber" id="saveNameBtn" type="button">Salvar nome</button></div></div>\n', "caixa Trocar nome")
# Meu perfil > Sair chamava o botão removido: chama doLogout direto
assert "if($('profileLogout'))$('profileLogout').addEventListener('click',function(){var lb=$('logoutBtn');if(lb)lb.click()});" in src
src = src.replace("if($('profileLogout'))$('profileLogout').addEventListener('click',function(){var lb=$('logoutBtn');if(lb)lb.click()});",
                  "if($('profileLogout'))$('profileLogout').addEventListener('click',function(){if(typeof doLogout==='function')doLogout()});", 1)
for _h in ["$('logoutBtn').addEventListener('click',doLogout);",
           "$('editNameBtn').addEventListener('click',function(){var b=$('editNameBox');b.style.display=b.style.display==='none'?'':'none';if(state.profile.name)$('editNameInput').value=state.profile.name});"]:
    assert _h in src, "1.30.5 handler hero: " + _h[:80]
    src = src.replace(_h, "", 1)
_save_name_start = "$('saveNameBtn').addEventListener('click',function(){"
assert _save_name_start in src
_i = src.index(_save_name_start); _j = src.index("});", _i) + 3
src = src[:_i] + src[_j:]

# Botões de planilha/CSV nas telas de origem (função fica em Arquivos)
for _old, _label in [
    ('<div class="row"><button class="btn secondary" id="csvFinance">Baixar planilha CSV — visão geral</button></div>\n', "CSV visão geral"),
    ('<span class="spacer"></span><button class="btn secondary" id="csvExpenses">Baixar CSV do mês</button>', "CSV gastos"),
    ('<span class="spacer"></span><button class="btn secondary" id="csvDebtors" type="button">Baixar planilha (CSV)</button><span class="small muted" id="csvDebtorsMsg" role="status">Só os devedores, todos os meses, numa planilha separada.</span>', "CSV devedores"),
    ('<div class="row"><button class="btn secondary" id="csvApps" type="button">Baixar planilha (CSV)</button><span class="small muted" id="csvAppsMsg" role="status">Só as suas aplicações, uma por linha, com projeções e o ano a ano.</span></div>', "CSV aplicações"),
    ('<div class="row" style="margin-top:10px"><button class="btn secondary" id="csvGoal" type="button">Baixar planilha (CSV)</button><span class="small muted" id="csvGoalMsg" role="status">Só o seu objetivo: meta, progresso e a projeção ano a ano.</span></div>', "CSV objetivo"),
    ('<div class="row"><button class="btn" id="csvAllFinance" type="button">Baixar planilha completa de Finanças (CSV)</button><span class="small muted">Visão geral, sua regra, todos os gastos, devedores, aplicações e a meta — para abrir no Excel ou no Google Planilhas.</span></div>\n', "CSV completa Finanças"),
    ('<div class="row" style="margin-top:10px"><button class="btn secondary" id="csvEstudo" type="button">Baixar planilha (CSV)</button><span class="small muted" id="csvEstudoMsg" role="status">Só os seus planos de estudo, organizados em colunas — para abrir no Excel ou no Google Planilhas.</span></div>\n', "CSV estudo"),
    ('<div class="row" style="margin-top:10px"><button class="btn secondary" id="csvEscala" type="button">Baixar planilha (CSV)</button><span class="small muted" id="csvEscalaMsg" role="status">Todas as suas escalas, de todos os meses, organizadas em colunas — para abrir no Excel ou no Google Planilhas.</span></div>\n', "CSV escala"),
    ('<button class="btn" id="csvSonhosMetas" type="button">Baixar planilha (CSV)</button>', "CSV na sub-aba Planilha"),
    ('<button class="btn secondary" id="dlTreino" type="button">Baixar treino</button>', "Baixar treino na origem"),
    # Arquivos: topo repetia modelo/backup da central logo abaixo; importar fica
    ('<h3 style="margin-top:18px">Modelos e backup</h3><div class="row"><button class="btn secondary" id="tplBudget">Modelo CSV — orçamento mensal</button><button class="btn" id="exportJson">Exportar backup completo (JSON)</button></div>\n', "Modelos e backup duplicados em Arquivos"),
]:
    _rm1305(_old, _label)
# texto do bloco da planilha completa de Finanças não promete botão local
assert "A planilha continua aqui — agora também em uma versão completa" in src
src = src.replace("A planilha continua aqui — agora também em uma versão completa, com todas as seções de Finanças em um arquivo só.",
                  "As planilhas de Finanças ficam reunidas na aba Arquivos, inclusive a versão completa com todas as seções em um arquivo só.", 1)
assert "baixe a planilha em CSV para abrir no Excel ou no Google Planilhas" in src
src = src.replace("Use o filtro para ver só um tipo, e baixe a planilha em CSV para abrir no Excel ou no Google Planilhas.",
                  "Use o filtro para ver só um tipo. Para baixar em CSV, abra a aba Arquivos.", 1)
for _old, _new in [
    ("O arquivo CSV baixa exatamente as linhas que estão na tabela, respeitando o filtro escolhido, e abre no Excel e no Google Planilhas.",
     "Para baixar a planilha em CSV, abra a aba Arquivos — lá ficam todas as planilhas do app."),
    ("Use o filtro para ver só um tipo, e baixe a planilha em CSV para abrir no Excel ou no Google Planilhas. A tabela mostra",
     "Use o filtro para ver só um tipo. Para baixar em CSV, abra a aba Arquivos. A tabela mostra"),
    ("com filtro por tipo e download em CSV para abrir no Excel ou no Google Planilhas",
     "com filtro por tipo (o download em CSV fica na aba Arquivos)"),
    ("e baixa uma planilha (CSV) separada de cada sub-aba — Devedores, Minhas aplicações e Objetivo — além da planilha completa de Finanças e dos gráficos do seu progresso.",
     "e baixa todas as planilhas (CSV) na aba Arquivos — visão geral, gastos, devedores, aplicações, objetivo e a completa de Finanças — além dos gráficos do seu progresso."),
    ("O treino fica salvo na sua conta e você pode baixar para guardar ou imprimir.",
     "O treino fica salvo na sua conta e você pode baixar para guardar ou imprimir na aba Arquivos."),
    ("Anexe arquivos para organizar nesta sessão, baixe modelos de planilha e faça o backup completo do app (JSON)",
     "Anexe arquivos para organizar nesta sessão e baixe aqui todas as planilhas, modelos e o backup completo do app (JSON)"),
]:
    assert _old in src, "1.30.5 texto: " + _old[:90]
    src = src.replace(_old, _new, 1)

# Registro único de downloads: Arquivos chama a função, sem botão de origem
for _id in ["csvFinance", "csvExpenses", "csvDebtors", "csvApps", "csvGoal",
            "csvAllFinance", "csvEstudo", "csvEscala", "tplBudget", "exportJson"]:
    for _pat in ["if($('%s'))$('%s').onclick=function(){" % (_id, _id),
                 "$('%s').onclick=function(){" % _id]:
        if _pat in src:
            src = src.replace(_pat, "window.__oppDownloads=window.__oppDownloads||{};window.__oppDownloads.%s=function(){" % _id, 1)
            break
    else:
        raise AssertionError("1.30.5: handler de download não encontrado: " + _id)
assert "if($('csvSonhosMetas'))$('csvSonhosMetas').addEventListener('click',function(){" in src
src = src.replace("if($('csvSonhosMetas'))$('csvSonhosMetas').addEventListener('click',function(){",
                  "window.__oppDownloads=window.__oppDownloads||{};window.__oppDownloads.csvSonhosMetas=function(){", 1)
assert "showAddToast('✓ Planilha baixada — '+rows.length+' linha(s)');\n});" in src
src = src.replace("showAddToast('✓ Planilha baixada — '+rows.length+' linha(s)');\n});",
                  "showAddToast('✓ Planilha baixada — '+rows.length+' linha(s)');\n};", 1)
assert "if($('dlTreino'))$('dlTreino').addEventListener('click',wkDownload);" in src
src = src.replace("if($('dlTreino'))$('dlTreino').addEventListener('click',wkDownload);",
                  "window.__oppDownloads=window.__oppDownloads||{};window.__oppDownloads.dlTreino=wkDownload;", 1)

# Arquivos ganha as planilhas que faltavam: Projetos e Reflexões
assert '<h3 class="dl-group">Desempenho</h3>' in src
src = src.replace('<h3 class="dl-group">Desempenho</h3>',
    '<h3 class="dl-group">Meu ano e projetos</h3>\n'
    '<div class="dl-item"><button class="btn secondary" type="button" data-dl="csvProjetos" data-dl-name="Planilha de Meus projetos">Planilha — Meus projetos (CSV)</button><span class="small muted">Seus projetos com etapa, próxima ação, meta, ganhos, foco, etapas do plano e checklist.</span></div>\n'
    '<div class="dl-item"><button class="btn secondary" type="button" data-dl="csvReflexoes" data-dl-name="Planilha das Reflexões da noite">Planilha — Reflexões da noite (CSV)</button><span class="small muted">Data, pergunta e resposta de cada reflexão salva.</span></div>\n'
    '<h3 class="dl-group">Desempenho</h3>', 1)
assert "Os botões nas sub-abas de origem continuam existindo e baixam o mesmo arquivo." in src
src = src.replace("Todos os downloads do app reunidos aqui, um botão para cada arquivo — planilhas dos seus dados, backup e modelos. Os botões nas sub-abas de origem continuam existindo e baixam o mesmo arquivo.",
                  "Todas as planilhas e downloads do app reunidos aqui, um botão para cada arquivo — é aqui que você baixa CSV, backup e modelos.", 1)
# área vazia das duas novas + despacho pelo registro
assert "case 'dlTreino':" in src
src = src.replace("case 'dlTreino':",
    "case 'csvProjetos':return !(state.moneyProjects||[]).length?'Nada para baixar ainda — adicione um projeto em Desempenho > Meus projetos e a planilha se monta sozinha.':'';\n"
    "    case 'csvReflexoes':return !Object.keys(((state.meu2027||{}).reflections)||{}).length?'Nada para baixar ainda — responda a primeira Reflexão da noite e a planilha se monta sozinha.':'';\n"
    "    case 'dlTreino':", 1)
_old_dispatch = """    var origin=$(target);
    if(origin){origin.click();downloadsMsgTxt('✓ Baixando: '+name+' — confira a pasta de downloads do aparelho.')}"""
assert _old_dispatch in src
src = src.replace(_old_dispatch,
    """    var fn=(window.__oppDownloads||{})[target];
    if(typeof fn==='function'){fn();downloadsMsgTxt('✓ Baixando: '+name+' — confira a pasta de downloads do aparelho.')}
    else{var origin=$(target);if(origin){origin.click();downloadsMsgTxt('✓ Baixando: '+name+' — confira a pasta de downloads do aparelho.')}}""", 1)
assert "Cada botão chama o mesmo download da sub-aba de origem" in src
src = src.replace("Cada botão chama o mesmo download da sub-aba de origem; área vazia avisa",
                  "Cada botão chama a função registrada em __oppDownloads; área vazia avisa", 1)

# 1.28.1 — Pix nas formas de pagamento (pedido do Leonardo: em Gastos do
# mês não tinha Pix; Entradas e Saídas e Escala já tinham). Padroniza
# Dinheiro/Pix/Cartão em Gastos do mês (inclusive recorrentes, que usam o
# mesmo formulário) e em Devedores/parcelas. A forma continua salva no
# campo desc ("Dinheiro" | "Pix" | "Cartão — banco"), então lista, CSV,
# backup JSON e sincronização já carregam o Pix sem chave nova e gastos
# antigos ficam intactos. Aplicações/aporte e Objetivo não ganham Pix:
# são projeção (saldo/aporte mensal/rendimento), não transação.
pix_repls = [
    # Gastos do mês: opção no cadastro/edição
    ('<select required id="gPayType"><option value="">Selecione: dinheiro ou cartão</option><option value="dinheiro">Dinheiro</option><option value="cartao">Cartão</option></select>',
     '<select required id="gPayType"><option value="">Selecione: dinheiro, Pix ou cartão</option><option value="dinheiro">Dinheiro</option><option value="pix">Pix</option><option value="cartao">Cartão</option></select>'),
    ("escolhe Dinheiro ou Cartão — e, se for cartão, o app pergunta o nome do banco",
     "escolhe Dinheiro, Pix ou Cartão — e, se for cartão, o app pergunta o nome do banco"),
    ("Pagando em dinheiro, fica registrado só como “Dinheiro”.",
     "Pagando em dinheiro ou Pix, fica registrado só como “Dinheiro” ou “Pix”."),
    ("forma de pagamento (dinheiro ou cartão), categoria, valor e data de vencimento",
     "forma de pagamento (dinheiro, Pix ou cartão), categoria, valor e data de vencimento"),
    # Gastos: salvar e reler na edição
    ("function expenseDescFromForm(){var t=$('gPayType')?$('gPayType').value:'';var bank=($('gBank')&&$('gBank').value||'').trim();if(t==='dinheiro')return'Dinheiro';",
     "function expenseDescFromForm(){var t=$('gPayType')?$('gPayType').value:'';var bank=($('gBank')&&$('gBank').value||'').trim();if(t==='dinheiro')return'Dinheiro';if(t==='pix')return'Pix';"),
    ("var dsc=x.desc||'';var pt='',bk='';if(/^dinheiro/i.test(dsc))pt='dinheiro';else if(/^cart/i.test(dsc)){pt='cartao';var mm=dsc.match(/^Cartão\\s*[—–:\\-]\\s*(.+)$/i);if(mm)bk=mm[1].trim()}if($('gPayType'))",
     "var dsc=x.desc||'';var pt='',bk='';if(/^dinheiro/i.test(dsc))pt='dinheiro';else if(/^pix/i.test(dsc))pt='pix';else if(/^cart/i.test(dsc)){pt='cartao';var mm=dsc.match(/^Cartão\\s*[—–:\\-]\\s*(.+)$/i);if(mm)bk=mm[1].trim()}if($('gPayType'))"),
    # Devedores/parcelas: mesma padronização
    ('<label for="dPayType">Como foi? Dinheiro ou cartão</label><select required id="dPayType"><option value="">Selecione: dinheiro ou cartão</option><option value="dinheiro">Dinheiro</option><option value="cartao">Cartão</option></select>',
     '<label for="dPayType">Como foi? Dinheiro, Pix ou cartão</label><select required id="dPayType"><option value="">Selecione: dinheiro, Pix ou cartão</option><option value="dinheiro">Dinheiro</option><option value="pix">Pix</option><option value="cartao">Cartão</option></select>'),
    ("Se foi em dinheiro, fica registrado só como “Dinheiro”.",
     "Se foi em dinheiro ou Pix, fica registrado só como “Dinheiro” ou “Pix”."),
    ("dinheiro ou cartão — e, se foi no cartão, o nome do banco",
     "dinheiro, Pix ou cartão — e, se foi no cartão, o nome do banco"),
    ("categoria, dinheiro ou cartão, vencimento e recorrência",
     "categoria, dinheiro, Pix ou cartão, vencimento e recorrência"),
    ("forma (dinheiro ou cartão), valor e vencimento",
     "forma (dinheiro, Pix ou cartão), valor e vencimento"),
    ("forma (dinheiro ou cartão), categoria da dívida, valor e data de vencimento",
     "forma (dinheiro, Pix ou cartão), categoria da dívida, valor e data de vencimento"),
    ("Forma (dinheiro ou cartão);Valor (R$)",
     "Forma (dinheiro, Pix ou cartão);Valor (R$)"),
    ("function debtorDescFromForm(){var t=$('dPayType')?$('dPayType').value:'';var bank=($('dBank')&&$('dBank').value||'').trim();if(t==='dinheiro')return'Dinheiro';",
     "function debtorDescFromForm(){var t=$('dPayType')?$('dPayType').value:'';var bank=($('dBank')&&$('dBank').value||'').trim();if(t==='dinheiro')return'Dinheiro';if(t==='pix')return'Pix';"),
    ("var dsc=x.desc||'';var pt='',bk='';if(/^dinheiro/i.test(dsc))pt='dinheiro';else if(/^cart/i.test(dsc)){pt='cartao';var mm=dsc.match(/^Cartão\\s*[—–:\\-]\\s*(.+)$/i);if(mm)bk=mm[1].trim()}if($('dPayType'))",
     "var dsc=x.desc||'';var pt='',bk='';if(/^dinheiro/i.test(dsc))pt='dinheiro';else if(/^pix/i.test(dsc))pt='pix';else if(/^cart/i.test(dsc)){pt='cartao';var mm=dsc.match(/^Cartão\\s*[—–:\\-]\\s*(.+)$/i);if(mm)bk=mm[1].trim()}if($('dPayType'))"),
    # Textos que ainda diziam só "dinheiro ou cartão"
    ("<strong>forma</strong>: dinheiro ou cartão — e, se for cartão, o <strong>nome do banco</strong>",
     "<strong>forma</strong>: dinheiro, Pix ou cartão — e, se for cartão, o <strong>nome do banco</strong>"),
    ("Devedor;Forma (dinheiro ou cartão);Categoria da dívida",
     "Devedor;Forma (dinheiro, Pix ou cartão);Categoria da dívida"),
]
for old, new in pix_repls:
    assert old in src, "Pix 1.28.1: trecho não encontrado: " + old[:80]
    src = src.replace(old, new)

# 1.29.0 — Meu 2027: o único dado novo é state.meu2027 (reflexões da noite,
# dias pulados, mostrar/ocultar valores dos sonhos). Ele entra nas quatro
# listas fixas de campos da base (salvar, carregar, trocar de conta e
# importar backup), então sincroniza na nuvem dentro da chave da conta e
# entra no backup JSON (que exporta o state inteiro). Contas antigas sem o
# campo continuam válidas: o módulo cria a estrutura vazia ao abrir.
meu2027_repls = [
    # saveLocal: grava junto com os demais dados da conta
    ("flowFreq:state.flowFreq}",
     "flowFreq:state.flowFreq,meu2027:state.meu2027}"),
    # resetUserData: troca de conta limpa também o Meu 2027
    ("updatedAt:''};wsEditingId=null;wsMonthFilter='';",
     "updatedAt:''};state.meu2027=null;wsEditingId=null;wsMonthFilter='';"),
    # loadDataFor: carrega da conta (nuvem/aparelho)
    ("if(d.flowFreq)state.flowFreq=validFreq(d.flowFreq);syncAllShiftEvents();",
     "if(d.flowFreq)state.flowFreq=validFreq(d.flowFreq);state.meu2027=(d.meu2027&&typeof d.meu2027==='object')?d.meu2027:null;syncAllShiftEvents();"),
    # importar backup JSON: restaura as reflexões junto
    ("if(d.habits)state.habits=d.habits;syncAllShiftEvents();",
     "if(d.habits)state.habits=d.habits;if(d.meu2027&&typeof d.meu2027==='object')state.meu2027=d.meu2027;syncAllShiftEvents();"),
]
for old, new in meu2027_repls:
    assert src.count(old) == 1, "Meu 2027 1.29.0: trecho não único/encontrado: " + old[:80]
    src = src.replace(old, new)

# Ícone/logo marinho-dourado (1.30.0): troca os PNG embutidos antigos
# (verdes) pelo icon-192.png publicado junto.
src = re.sub(r'(<link rel="icon"[^>]*href=")data:image/png;base64,[^"]+(")', r'\g<1>icon-192.png?v=1.30.5\g<2>', src)
src = re.sub(r'(<link rel="apple-touch-icon"[^>]*href=")data:image/png;base64,[^"]+(")', r'\g<1>icon-192.png?v=1.30.5\g<2>', src)
src = re.sub(r'(drawer-head"><img src=")data:image/png;base64,[^"]+(")', r'\g<1>icon-192.png?v=1.30.5\g<2>', src)
assert "</head>" in src
src = src.replace("</head>", "<style>\n" + visual_css + "\n</style>\n</head>", 1)
assert "</body>" in src
# Última ocorrência: há um "</body>" dentro de um texto do kit de download.
src = src.replace(
    "Atualize a etapa e os ganhos conforme anda — e mande a próxima etapa direto para a Agenda.",
    "Atualize a etapa e os ganhos conforme anda, mande a próxima etapa direto para a Agenda e, quando quiser executar de verdade, toque em Iniciar projeto para dar foco neste período e dividir a execução em etapas com prazo — o projeto e o checklist continuam como estavam.")
src = src.replace("marcando como concluídas conforme avança;", "marcando como concluídas conforme avança e tocando em Iniciar meta para dar foco numa meta e montar o plano de ação em pequenas etapas com prazo;")
pos = src.rfind("</body>")
src = src[:pos] + "<script>\n" + meta_focus + "\n</script>\n<script>\n" + project_focus + "\n</script>\n<script>\n" + recurring_edit + "\n</script>\n<script>\n" + meu_2027 + "\n</script>\n<script>\n" + client + "\n</script>\n<script>\n" + visual_js + "\n</script>\n" + src[pos:]

out = ROOT / "public" / "index.html"
out.write_text(src, encoding="utf-8")
print("gerado", out, len(src), "bytes; versão 1.30.5:", "1.30.5" in src, "; logo OP/splash:", 'class="auth-logo"' in src and "manifest.json?v=1.30.5" in src, "; faixa inferior:", "#0a4d34" not in src and "Ver meus sonhos" not in src, "; downloads centralizados em Arquivos:", "Ver em planilha — sonhos e metas juntos" not in src and 'data-dl="csvSonhosMetas"' in src and 'data-dl="csvProjetos"' in src and 'data-dl="csvReflexoes"' in src and 'id="csvFinance"' not in src and "Conhecer os planos" not in src, "; Sonhos enxuto:", 'data-f="metas"' not in src and 'data-f="ikigai"' not in src and 'data-f="moat"' not in src and 'aria-label="Filtrar sonhos por prazo"' in src, "; tema Ambiente:", "data-theme-opt=\"ambient\"" in src and "themeSeg" in src and "hero-scene" in src, "; Meu 2027:", "Painel da Vida" in src and "Agenda inteligente" in src and "meu2027:state.meu2027" in src, "; editar recorrente:", "Todos os meses" in src and "gEditScopeBox" in src, "; Iniciar meta:", "Iniciar meta" in src, "; Iniciar projeto:", "Iniciar projeto" in src, "; Pix gastos:", 'id="gPayType"><option value="">Selecione: dinheiro, Pix ou cartão' in src, "; Pix devedores:", 'id="dPayType"><option value="">Selecione: dinheiro, Pix ou cartão' in src)
