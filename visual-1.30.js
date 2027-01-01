/* ===== O plano perfeito 1.30.5 — visual LA Ascendente (Cloudflare) =====
   Cena de ponta a ponta + vidro no Início, seletor Claro/Escuro/Ambiente
   no topo e o relógio do Ambiente (claro de dia, escuro à noite — só
   muda sozinho para quem escolheu Ambiente; Claro/Escuro desliga).
   A preferência mora no aparelho (opp_theme_pref) e na conta
   (state.profile.theme, que já sincronizava e entra no backup JSON).
   Nenhum dado novo, nenhuma função alterada. */
(function(){
  'use strict';
  function $(id){return document.getElementById(id)}
  function ambientTheme(){var h=new Date().getHours();return (h>=6&&h<18)?'light':'dark'}
  /* 1.30.1: barra do sistema (meta theme-color) acompanha o tema
     resolvido — Claro creme, Escuro/Ambiente à noite marinho escuro.
     Sem isso o Android mantinha a cor antiga na faixa inferior. */
  function syncChromeTheme(){
    var resolved=document.documentElement.getAttribute('data-theme')==='dark'?'dark':'light';
    var color=resolved==='dark'?'#0a1526':'#f6f3ec';
    var meta=document.querySelector('meta[name="theme-color"]');
    if(meta&&meta.getAttribute('content')!==color)meta.setAttribute('content',color);
    return color;
  }
  function currentMode(){
    var m=document.documentElement.getAttribute('data-theme-mode');
    if(m==='light'||m==='dark'||m==='ambient')return m;
    try{m=localStorage.getItem('opp_theme_pref')}catch(e){}
    return (m==='light'||m==='dark'||m==='ambient')?m:'light';
  }

  /* ---------- Início: cena (montanhas LA Ascendente) + vidro ---------- */
  function ensureHero(){
    var hero=document.querySelector('header.hero');
    if(!hero||hero.querySelector('.hero-scene'))return;
    var scene=document.createElement('div');
    scene.setAttribute('aria-hidden','true');
    scene.innerHTML='<svg class="hero-scene" viewBox="0 0 430 248" preserveAspectRatio="xMidYMid slice" aria-hidden="true">'+
      '<defs><linearGradient id="oppSky130" x1="0" y1="0" x2="0" y2="1">'+
      '<stop offset="0" stop-color="#0b1f3a"/><stop offset=".62" stop-color="#274a7c"/><stop offset="1" stop-color="#c98f3d"/>'+
      '</linearGradient></defs>'+
      '<rect width="430" height="248" fill="url(#oppSky130)"/>'+
      '<circle cx="322" cy="74" r="30" fill="#e8c87a"/>'+
      '<circle cx="322" cy="74" r="46" fill="none" stroke="#e8c87a" stroke-opacity=".35" stroke-width="2"/>'+
      '<path d="M0 248 110 128l62 62 58-84 84 96 116-74v120z" fill="#0b1f3a" fill-opacity=".82"/>'+
      '<path d="M0 248 84 168l70 52 66-66 92 70 118-58v82z" fill="#081630"/>'+
      '<path d="M40 226 150 150l60 40 70-58" fill="none" stroke="#d4af5a" stroke-width="3" stroke-linecap="round"/>'+
      '<circle cx="280" cy="132" r="5" fill="#d4af5a"/></svg>';
    var glass=document.createElement('div');
    glass.className='hero-glass';
    while(hero.firstChild)glass.appendChild(hero.firstChild);
    hero.appendChild(scene.firstChild);
    hero.appendChild(glass);
  }

  /* ---------- seletor de tema no topo ---------- */
  function ensureThemeSeg(){
    var bar=document.querySelector('.topbar');
    if(!bar||$('themeSeg'))return;
    var seg=document.createElement('div');
    seg.className='theme-seg';seg.id='themeSeg';
    seg.setAttribute('role','group');seg.setAttribute('aria-label','Tema: claro, escuro ou ambiente pelo horário');
    seg.innerHTML='<button type="button" data-theme-opt="light" aria-pressed="false">Claro</button>'+
      '<button type="button" data-theme-opt="dark" aria-pressed="false">Escuro</button>'+
      '<button type="button" data-theme-opt="ambient" aria-pressed="false">Ambiente</button>';
    var profile=$('profileBtn');
    if(profile)bar.insertBefore(seg,profile);else bar.appendChild(seg);
    seg.addEventListener('click',function(e){
      var b=e.target.closest?e.target.closest('[data-theme-opt]'):null;
      if(!b)return;
      if(typeof applyTheme==='function')applyTheme(b.getAttribute('data-theme-opt'));
      if(typeof saveLocal==='function')saveLocal();
    });
    /* reflete o modo atual sem trocar nada */
    var mode=currentMode();
    seg.querySelectorAll('[data-theme-opt]').forEach(function(b){
      var on=b.getAttribute('data-theme-opt')===mode;
      b.classList.toggle('active',on);
      b.setAttribute('aria-pressed',String(on));
    });
  }

  /* ---------- Ambiente: só segue o horário quem escolheu Ambiente ---------- */
  function tickAmbient(){
    if(currentMode()==='ambient'){
      var resolved=ambientTheme();
      if(document.documentElement.getAttribute('data-theme')!==resolved&&typeof applyTheme==='function'){
        applyTheme('ambient');
      }
    }
    syncChromeTheme();
  }
  if(window.MutationObserver){
    new MutationObserver(syncChromeTheme).observe(document.documentElement,
      {attributes:true,attributeFilter:['data-theme']});
  }
  setInterval(tickAmbient,60000);
  document.addEventListener('visibilitychange',function(){if(!document.hidden)tickAmbient()});

  /* ---------- Sobre: novidades da 1.30.0/1.30.1/1.30.3/1.30.4/1.30.5 ---------- */
  function ensureSobreNote(){
    var panel=$('panel-sobre');
    if(!panel||$('visual130Sobre'))return;
    var card=panel.querySelector('.card');
    if(!card)return;
    var p=document.createElement('p');
    p.id='visual130Sobre';
    p.innerHTML='<strong>Novidade da versão 1.30.5:</strong> todas as planilhas/CSV centralizadas na aba Arquivos, sem botões de baixar espalhados pelas outras telas. '+
      '<strong>Versão 1.30.4:</strong> tela Sonhos só com filtros de prazo em chips compactos — só o selecionado fica dourado — e botões secundários discretos no tema escuro. '+
      '<strong>Versão 1.30.3:</strong> logo OP Clássico marinho e dourado no ícone, menu, entrada/login e tela de carregamento; faixa inferior sem o verde antigo e Início sem os botões duplicados das abas. '+
      '<strong>Correção da versão 1.30.1:</strong> a faixa inferior do app instalado agora acompanha o tema Claro, Escuro ou Ambiente, sem a linha verde antiga. '+
      '<strong>Visual novo da 1.30.0:</strong> identidade azul-marinho e dourado em todo o app, '+
      'número principal em destaque, cena de ponta a ponta com vidro no Início e no Meu ano, e telas de trabalho '+
      '(Finanças, formulários e tabelas) sólidas e legíveis. Tema <strong>Claro</strong>, <strong>Escuro</strong> ou '+
      '<strong>Ambiente</strong> (claro de dia, escuro à noite, pelo horário) no topo da tela e em Meu perfil &gt; Aparência — '+
      'o Ambiente só muda sozinho se você escolher; tocar em Claro ou Escuro desliga. A preferência fica salva neste aparelho e na sua conta.';
    card.appendChild(p);
  }

  function refreshInstalledShell(){
    try{
      if(/\.(workers\.dev|pages\.dev)$/.test(location.hostname)&&window.fetch){
        fetch('manifest.json?v=1.30.5',{cache:'no-store'}).catch(function(){});
      }
      if('serviceWorker' in navigator&&navigator.serviceWorker.getRegistration){
        navigator.serviceWorker.getRegistration().then(function(reg){
          if(reg&&reg.update)reg.update().catch(function(){});
        }).catch(function(){});
      }
    }catch(e){}
  }
  function ensureAll(){syncChromeTheme();ensureHero();ensureThemeSeg();ensureSobreNote()}
  ensureAll();refreshInstalledShell();
  /* o Início pode ser redesenhado no login/sync: garante a cena de novo */
  var origRenderInicio=typeof renderInicio==='function'?renderInicio:null;
  if(origRenderInicio&&!origRenderInicio.__oppVisual130){
    var wrapped=function(){origRenderInicio();ensureAll()};
    wrapped.__oppVisual130=true;
    renderInicio=wrapped;
  }

  window.__oppTheme={mode:currentMode,ambientTheme:ambientTheme,syncChromeTheme:syncChromeTheme,
    resolved:function(){return document.documentElement.getAttribute('data-theme')}};
})();
