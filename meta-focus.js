/* ===== O plano perfeito 1.27.0 — Iniciar meta: foco e plano de ação em etapas =====
   O plano fica dentro da meta anual (annualGoals[].focusPlan), então entra no
   salvamento da conta, na sincronização da nuvem e no backup JSON sem chave nova.
   Sonho anexado como meta do ano vira uma meta anual vinculada (linkedDreamId),
   sem duplicar nem apagar o sonho original. Dados antigos sem plano continuam
   válidos: o plano só nasce quando a pessoa toca em "Iniciar meta". */
(function(){
  'use strict';
  if(typeof state==='undefined')return;

  function uid(p){return p+'-'+Date.now().toString(36)+'-'+Math.floor(Math.random()*1e6).toString(36)}
  function todayISO(){var d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
  function fmtDate(iso){if(!iso)return '';var p=String(iso).split('-');if(p.length!==3)return iso;return p[2]+'/'+p[1]+'/'+p[0]}
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  function goals(){if(!Array.isArray(state.annualGoals))state.annualGoals=[];return state.annualGoals}
  function dreams(){if(!Array.isArray(state.dreams))state.dreams=[];return state.dreams}
  function goalById(id){return goals().find(function(g){return g&&g.id===id})||null}
  function dreamById(id){return dreams().find(function(d){return d&&d.id===id})||null}
  function ensureIds(){
    var changed=false;
    dreams().forEach(function(d){if(d&&!d.id){d.id=uid('sonho');changed=true}});
    goals().forEach(function(g){if(g&&!g.id){g.id=uid('meta');changed=true}});
    if(changed&&state.profile&&state.profile.login&&typeof saveLocal==='function')saveLocal();
    return changed;
  }
  function planOf(g){return (g&&g.focusPlan&&Array.isArray(g.focusPlan.steps))?g.focusPlan:null}
  function planProgress(g){
    var p=planOf(g);if(!p||!p.steps.length)return {done:0,total:0,pct:0};
    var done=p.steps.filter(function(s){return s&&s.done}).length;
    return {done:done,total:p.steps.length,pct:Math.round(done/p.steps.length*100)};
  }
  function planStatusLabel(g){
    var p=planOf(g);if(!p)return 'Ainda não iniciada';
    if(p.status==='pausada')return 'Foco pausado';
    if(p.status==='encerrada')return 'Foco encerrado';
    var pr=planProgress(g);
    if(pr.total&&pr.done===pr.total)return 'Plano concluído ✓';
    return 'Em foco 🎯';
  }
  function linkedGoalForDream(d){
    if(!d)return null;
    var g=d.annualGoalId?goalById(d.annualGoalId):null;
    if(!g)g=goals().find(function(x){return x&&x.linkedDreamId===d.id})||null;
    if(g&&d.annualGoalId!==g.id)d.annualGoalId=g.id;
    return g;
  }
  function attachDreamAsAnnualGoal(d){
    ensureIds();
    var existing=linkedGoalForDream(d);
    if(existing)return existing;
    var year=new Date().getFullYear();
    var g={
      id:uid('meta'),
      title:d.name||'Meta do ano',
      year:year,
      area:'Outra',
      month:0,
      why:d.step?('Próxima etapa do sonho: '+d.step):'',
      done:false,
      createdAt:Date.now(),
      linkedDreamId:d.id,
      value:+d.cost||0,
      dreamTerm:d.term||''
    };
    goals().push(g);
    d.annualGoalId=g.id;
    if(typeof saveLocal==='function')saveLocal();
    return g;
  }
  function refresh(){
    if(typeof renderDreams==='function')renderDreams();
    if(typeof renderAnnualGoals==='function')renderAnnualGoals();
    if(typeof renderSonhosPlanilha==='function')renderSonhosPlanilha();
  }
  function setPlanStatus(g,status,msg){
    var p=planOf(g);if(!p)return;
    p.status=status;
    p.updatedAt=new Date().toISOString();
    if(status==='foco'&&!p.startedAt)p.startedAt=todayISO();
    if(typeof saveLocal==='function')saveLocal();
    refresh();
    if(typeof showAddToast==='function')showAddToast(msg);
  }

  /* ---------- editor do plano (janela sobre a tela, simples no celular) ---------- */
  var editorGoalId=null, editorMode='iniciar';
  function ensureEditor(){
    if(document.getElementById('metaFocusOverlay'))return;
    var style=document.createElement('style');
    style.textContent=
      '#metaFocusOverlay{position:fixed;inset:0;background:rgba(6,24,18,.55);z-index:9999;display:none;overflow:auto;padding:14px}'+
      '#metaFocusOverlay.open{display:block}'+
      '.mf-box{max-width:720px;margin:24px auto;background:var(--card,#fff);color:var(--text,#17211c);border-radius:16px;padding:18px;box-shadow:0 18px 50px rgba(0,0,0,.35)}'+
      '.mf-step{border:1px solid var(--border,#d8ded9);border-radius:12px;padding:12px;margin:10px 0}'+
      '.mf-step h4{margin:0 0 8px}.mf-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}'+
      '@media(max-width:560px){.mf-grid{grid-template-columns:1fr}.mf-box{margin:8px auto;padding:14px}}'+
      '.mf-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}.mf-msg{font-weight:700;margin-top:10px}'+
      '.meta-focus-box{border-top:1px dashed var(--border,#d8ded9);margin-top:10px;padding-top:10px}'+
      '.meta-focus-steps{margin:8px 0;padding-left:0;list-style:none}.meta-focus-steps li{display:flex;gap:8px;align-items:flex-start;margin:6px 0}'+
      '.meta-focus-steps input[type=checkbox]{width:auto;margin-top:3px;transform:scale(1.25)}';
    document.head.appendChild(style);
    var ov=document.createElement('div');
    ov.id='metaFocusOverlay';
    ov.innerHTML=
      '<div class="mf-box" role="dialog" aria-modal="true" aria-labelledby="mfTitle">'+
      '<h2 id="mfTitle">Iniciar meta</h2>'+
      '<p class="muted" id="mfIntro"></p>'+
      '<label>Objetivo final</label><input id="mfObjective" type="text">'+
      '<div class="mf-grid"><div><label>Início do foco</label><input id="mfStart" type="date"></div>'+
      '<div><label>Fim do foco (opcional)</label><input id="mfEnd" type="date"></div></div>'+
      '<div class="mf-grid"><div><label>Em quantas pequenas metas você quer dividir?</label>'+
      '<input id="mfCount" type="number" min="1" max="30" step="1" value="5"></div>'+
      '<div><label>&nbsp;</label><button class="btn secondary" type="button" id="mfApplyCount">Aplicar quantidade</button></div></div>'+
      '<div id="mfSteps"></div>'+
      '<button class="btn secondary" type="button" id="mfAddStep">+ Adicionar etapa</button>'+
      '<p class="mf-msg" id="mfMsg" role="status"></p>'+
      '<div class="mf-actions"><button class="btn" type="button" id="mfSave">Salvar plano e iniciar meta</button>'+
      '<button class="btn ghost" type="button" id="mfCancel">Cancelar</button></div></div>';
    document.body.appendChild(ov);
    ov.addEventListener('click',function(e){if(e.target===ov)closeEditor()});
    document.getElementById('mfCancel').onclick=closeEditor;
    document.getElementById('mfAddStep').onclick=function(){
      var steps=readSteps(false);steps.push(blankStep(steps.length+1));drawSteps(steps);
    };
    document.getElementById('mfApplyCount').onclick=function(){
      var n=Math.max(1,Math.min(30,parseInt(document.getElementById('mfCount').value,10)||1));
      var steps=readSteps(false);
      while(steps.length<n)steps.push(blankStep(steps.length+1));
      steps=steps.slice(0,n);
      drawSteps(steps);
      setMsg('Pronto: '+n+' etapa(s). Agora escreva o que vai fazer e o prazo de cada uma.');
    };
    document.getElementById('mfSave').onclick=saveEditor;
  }
  function blankStep(n){return {id:uid('etapa'),title:'Etapa '+n,action:'',due:'',done:false,doneAt:''}}
  function setMsg(t){var m=document.getElementById('mfMsg');if(m)m.textContent=t||''}
  function drawSteps(steps){
    var box=document.getElementById('mfSteps');if(!box)return;
    box.innerHTML='';
    steps.forEach(function(s,i){
      var div=document.createElement('div');div.className='mf-step';div.dataset.stepId=s.id||uid('etapa');div.dataset.done=s.done?'1':'0';div.dataset.doneAt=s.doneAt||'';
      div.innerHTML=
        '<div class="row"><h4>Pequena meta '+(i+1)+' de '+steps.length+'</h4><span class="spacer"></span>'+
        '<button class="btn ghost" type="button" data-mf="up" aria-label="Mover etapa para cima">↑</button>'+
        '<button class="btn ghost" type="button" data-mf="down" aria-label="Mover etapa para baixo">↓</button>'+
        '<button class="btn ghost" type="button" data-mf="remove">Remover</button></div>'+
        '<label>Título da etapa</label><input data-mf-field="title" type="text" placeholder="Ex.: Etapa '+(i+1)+'">'+
        '<label>O que você vai fazer nesta etapa?</label><input data-mf-field="action" type="text" placeholder="Ex.: ir à Caixa Econômica, resolver a documentação…">'+
        '<label>Prazo desta etapa</label><input data-mf-field="due" type="date">'+
        (s.done?'<p class="small muted">✓ Etapa já concluída'+(s.doneAt?' em '+esc(fmtDate(String(s.doneAt).slice(0,10))):'')+'</p>':'');
      div.querySelector('[data-mf-field="title"]').value=s.title||('Etapa '+(i+1));
      div.querySelector('[data-mf-field="action"]').value=s.action||'';
      div.querySelector('[data-mf-field="due"]').value=s.due||'';
      div.querySelector('[data-mf="remove"]').onclick=function(){
        var cur=readSteps(false);
        if(cur.length<=1){setMsg('O plano precisa de pelo menos uma etapa.');return}
        cur.splice(i,1);drawSteps(cur);
      };
      div.querySelector('[data-mf="up"]').onclick=function(){
        if(i===0)return;var cur=readSteps(false);var t=cur[i-1];cur[i-1]=cur[i];cur[i]=t;drawSteps(cur);
      };
      div.querySelector('[data-mf="down"]').onclick=function(){
        var cur=readSteps(false);if(i>=cur.length-1)return;var t=cur[i+1];cur[i+1]=cur[i];cur[i]=t;drawSteps(cur);
      };
      box.appendChild(div);
    });
    var count=document.getElementById('mfCount');if(count)count.value=steps.length;
  }
  function readSteps(onlyFilled){
    var out=[];
    document.querySelectorAll('#mfSteps .mf-step').forEach(function(div,i){
      var s={
        id:div.dataset.stepId||uid('etapa'),
        title:(div.querySelector('[data-mf-field="title"]').value||'').trim()||('Etapa '+(i+1)),
        action:(div.querySelector('[data-mf-field="action"]').value||'').trim(),
        due:div.querySelector('[data-mf-field="due"]').value||'',
        done:div.dataset.done==='1',
        doneAt:div.dataset.doneAt||''
      };
      if(!onlyFilled||s.action)out.push(s);
    });
    return out;
  }
  function openEditor(g,mode){
    ensureEditor();ensureIds();
    editorGoalId=g.id;editorMode=mode||'iniciar';
    var p=planOf(g);
    document.getElementById('mfTitle').textContent=
      editorMode==='editar'?'Editar plano de ação':(p?'Retomar meta':'Iniciar meta');
    document.getElementById('mfIntro').textContent=
      'Você vai dar foco em “'+(g.title||'sua meta')+'” neste período do ano. Divida a meta principal em pequenas metas: escreva o que vai fazer em cada etapa e o prazo dela.';
    document.getElementById('mfObjective').value=(p&&p.objective)||g.title||'';
    document.getElementById('mfStart').value=(p&&p.focusStart)||todayISO();
    document.getElementById('mfEnd').value=(p&&p.focusEnd)||'';
    var steps=p&&p.steps.length?p.steps.map(function(s){
      return {id:s.id||uid('etapa'),title:s.title||'',action:s.action||'',due:s.due||'',done:!!s.done,doneAt:s.doneAt||''};
    }):[blankStep(1),blankStep(2),blankStep(3),blankStep(4),blankStep(5)];
    drawSteps(steps);
    document.getElementById('mfSave').textContent=editorMode==='editar'?'Salvar alterações do plano':'Salvar plano e iniciar meta';
    setMsg('');
    document.getElementById('metaFocusOverlay').classList.add('open');
    var first=document.querySelector('#mfSteps [data-mf-field="action"]');
    if(first)setTimeout(function(){first.focus()},50);
  }
  function closeEditor(){
    var ov=document.getElementById('metaFocusOverlay');
    if(ov)ov.classList.remove('open');
    editorGoalId=null;
  }
  function saveEditor(){
    var g=goalById(editorGoalId);
    if(!g){setMsg('Não encontrei essa meta. Feche e tente de novo.');return}
    var objective=(document.getElementById('mfObjective').value||'').trim()||g.title||'';
    var start=document.getElementById('mfStart').value||todayISO();
    var end=document.getElementById('mfEnd').value||'';
    if(end&&end<start){setMsg('O fim do foco não pode ser antes do início. Ajuste as datas e salve de novo.');return}
    var raw=readSteps(false);
    var incomplete=raw.findIndex(function(s){return s.action&&!s.due});
    if(incomplete>=0){setMsg('Coloque o prazo da pequena meta '+(incomplete+1)+' para salvar o plano.');return}
    var steps=raw.filter(function(s){return s.action});
    if(!steps.length){setMsg('Escreva pelo menos uma pequena meta: o que você vai fazer e o prazo dela.');return}
    var old=planOf(g);
    g.focusPlan={
      status:editorMode==='editar'&&old?old.status:'foco',
      objective:objective,
      focusStart:start,
      focusEnd:end,
      startedAt:(old&&old.startedAt)||start,
      createdAt:(old&&old.createdAt)||new Date().toISOString(),
      updatedAt:new Date().toISOString(),
      steps:steps
    };
    if(typeof saveLocal==='function')saveLocal();
    closeEditor();
    refresh();
    if(typeof showAddToast==='function')showAddToast('✓ Plano salvo — meta em foco com '+steps.length+' etapa(s)');
    var msg=document.getElementById('metaMsg');
    if(msg)msg.textContent='Plano de ação salvo na meta “'+g.title+'”. Marque cada pequena meta como concluída conforme for avançando.';
  }

  /* ---------- caixa do plano dentro do cartão da meta/sonho ---------- */
  function planBox(g,compact){
    var box=document.createElement('div');box.className='meta-focus-box';
    var p=planOf(g),pr=planProgress(g);
    var head=document.createElement('div');head.className='row';
    var label=document.createElement('strong');
    label.textContent=p?('Plano de ação — '+planStatusLabel(g)):'Plano de ação';
    head.appendChild(label);
    var pill=document.createElement('span');pill.className='pill'+(p&&p.status==='foco'?' amber':'');
    pill.textContent=p?(pr.done+' de '+pr.total+' etapas · '+pr.pct+'%'):'Ainda não iniciada';
    head.appendChild(pill);box.appendChild(head);
    if(p){
      var info=document.createElement('p');info.className='muted small';info.style.margin='6px 0 0';
      info.textContent='Foco desde '+fmtDate(p.focusStart||p.startedAt)+(p.focusEnd?' até '+fmtDate(p.focusEnd):'')+
        (p.objective&&p.objective!==g.title?' · Objetivo: '+p.objective:'');
      box.appendChild(info);
      var bar=document.createElement('div');bar.className='progress';bar.style.margin='8px 0 2px';
      bar.innerHTML='<i style="width:'+pr.pct+'%"></i>';box.appendChild(bar);
      if(!compact){
        var ul=document.createElement('ul');ul.className='meta-focus-steps';
        p.steps.forEach(function(s,i){
          var li=document.createElement('li');
          var cb=document.createElement('input');cb.type='checkbox';cb.checked=!!s.done;
          cb.setAttribute('aria-label','Marcar etapa '+(i+1)+' como concluída');
          cb.onchange=function(){
            s.done=cb.checked;s.doneAt=cb.checked?new Date().toISOString():'';
            p.updatedAt=new Date().toISOString();
            if(typeof saveLocal==='function')saveLocal();
            refresh();
            if(typeof showAddToast==='function')showAddToast(cb.checked?'✓ Etapa concluída':'Etapa reaberta');
          };
          var txt=document.createElement('span');
          txt.innerHTML='<strong>'+esc(s.title||('Etapa '+(i+1)))+':</strong> '+esc(s.action||'')+
            (s.due?' <span class="muted small">— até '+esc(fmtDate(s.due))+'</span>':'')+
            (s.done?' <span class="muted small">✓ concluída</span>':'');
          if(s.done)txt.style.textDecoration='line-through';
          li.appendChild(cb);li.appendChild(txt);ul.appendChild(li);
        });
        box.appendChild(ul);
      }
    }else{
      var hint=document.createElement('p');hint.className='muted small';hint.style.margin='6px 0 0';
      hint.textContent='Quando quiser dar foco nesta meta, toque em Iniciar meta e monte o plano em pequenas etapas com prazo.';
      box.appendChild(hint);
    }
    var actions=document.createElement('div');actions.className='row';actions.style.marginTop='8px';
    function btn(text,cls,fn){var b=document.createElement('button');b.type='button';b.className='btn '+cls;b.textContent=text;b.onclick=fn;actions.appendChild(b);return b}
    if(!p){
      btn('Iniciar meta','',function(){openEditor(g,'iniciar')});
    }else if(p.status==='foco'){
      btn('Editar plano','secondary',function(){openEditor(g,'editar')});
      btn('Pausar foco','ghost',function(){setPlanStatus(g,'pausada','Foco pausado — o plano continua guardado')});
      btn('Encerrar foco','ghost',function(){setPlanStatus(g,'encerrada','Foco encerrado — o plano continua guardado')});
    }else{
      btn('Retomar meta','',function(){openEditor(g,'retomar')});
      btn('Editar plano','secondary',function(){openEditor(g,'editar')});
      if(p.status==='pausada')btn('Encerrar foco','ghost',function(){setPlanStatus(g,'encerrada','Foco encerrado — o plano continua guardado')});
    }
    box.appendChild(actions);
    return box;
  }

  /* ---------- metas anuais: acrescenta a caixa sem redesenhar o cartão ---------- */
  var origRenderAnnualGoals=typeof renderAnnualGoals==='function'?renderAnnualGoals:null;
  if(origRenderAnnualGoals){
    renderAnnualGoals=function(){
      ensureIds();
      origRenderAnnualGoals();
      var intro=document.getElementById('metasIntro');
      if(intro&&intro.textContent.indexOf('Iniciar meta')<0){
        intro.textContent+=' Quando quiser dar foco em uma meta neste período do ano, toque em Iniciar meta e divida o plano em pequenas metas com prazo.';
      }
      var cur=new Date().getFullYear();
      var years=[];goals().forEach(function(g){var y=+g.year||cur;if(years.indexOf(y)<0)years.push(y)});
      years.sort(function(a,b){return b-a});
      var ordered=[];
      years.forEach(function(y){
        var gs=goals().filter(function(g){return (+g.year||cur)===y});
        gs.sort(function(a,b){
          if(!!a.done!==!!b.done)return a.done?1:-1;
          var ma=+a.month||13,mb=+b.month||13;if(ma!==mb)return ma-mb;
          return (+a.createdAt||0)-(+b.createdAt||0);
        });
        ordered=ordered.concat(gs);
      });
      var cards=document.querySelectorAll('#metaList .meta-item');
      ordered.forEach(function(g,i){
        var card=cards[i];if(!card||card.querySelector('.meta-focus-box'))return;
        if(g.linkedDreamId&&dreamById(g.linkedDreamId)){
          var link=document.createElement('p');link.className='muted small';link.style.margin='6px 0 0';
          link.textContent='Sonho anexado como meta do ano'+(+g.value?' · Valor: '+(typeof BRL==='function'?BRL(g.value):g.value):'');
          card.appendChild(link);
        }
        card.appendChild(planBox(g,false));
      });
    };
  }

  /* ---------- sonhos: anexar como meta do ano / iniciar a meta vinculada ---------- */
  var origRenderDreams=typeof renderDreams==='function'?renderDreams:null;
  if(origRenderDreams){
    renderDreams=function(){
      ensureIds();
      origRenderDreams();
      var f=state.dreamFilter;
      var arr=dreams().filter(function(d){return f==='all'||d.term===f});
      var cards=document.querySelectorAll('#dreamList .item');
      arr.forEach(function(d,i){
        var card=cards[i];if(!card||card.querySelector('.meta-focus-box'))return;
        var g=linkedGoalForDream(d);
        if(g){
          card.appendChild(planBox(g,true));
        }else{
          var box=document.createElement('div');box.className='meta-focus-box';
          var hint=document.createElement('p');hint.className='muted small';hint.style.margin='0 0 8px';
          hint.textContent='Quer bater este sonho neste ano? Anexe como meta do ano — o sonho continua aqui, sem duplicar.';
          box.appendChild(hint);
          var b=document.createElement('button');b.type='button';b.className='btn secondary';
          b.textContent='Anexar como meta do ano';
          b.onclick=function(){
            var created=attachDreamAsAnnualGoal(d);
            refresh();
            if(typeof showAddToast==='function')showAddToast('✓ Sonho anexado como meta de '+created.year);
            var msg=document.getElementById('dreamMsg');
            if(msg)msg.textContent='“'+d.name+'” agora também é meta de '+created.year+'. Toque em Iniciar meta quando quiser dar foco e montar o plano em etapas.';
          };
          box.appendChild(b);
          card.appendChild(box);
        }
      });
    };
  }

  /* ---------- planilha/CSV: status, etapas e progresso do plano ---------- */
  var origPlanilhaData=typeof sonhosPlanilhaData==='function'?sonhosPlanilhaData:null;
  if(origPlanilhaData){
    sonhosPlanilhaData=function(){
      var data=origPlanilhaData();
      var cur=new Date().getFullYear();
      var metas=goals().slice().sort(function(a,b){
        var ya=+a.year||cur,yb=+b.year||cur;if(ya!==yb)return ya-yb;
        var ma=(+a.month>=1&&+a.month<=12)?+a.month:13,mb=(+b.month>=1&&+b.month<=12)?+b.month:13;
        if(ma!==mb)return ma-mb;
        if(!!a.done!==!!b.done)return a.done?1:-1;
        return (+a.createdAt||0)-(+b.createdAt||0);
      });
      data.metaRows.forEach(function(row,i){
        var g=metas[i];if(!g)return;
        var p=planOf(g),pr=planProgress(g);
        if(+g.value){row.valor=typeof BRL==='function'?BRL(g.value):String(g.value);row.valorNum=+g.value}
        if(p){
          row.status=(g.done?'✓ Concluída · ':'')+planStatusLabel(g)+' · '+pr.done+' de '+pr.total+' etapas ('+pr.pct+'%)';
          var stepsTxt=p.steps.map(function(s,j){
            return (j+1)+'. '+(s.title||('Etapa '+(j+1)))+': '+(s.action||'')+(s.due?' (até '+fmtDate(s.due)+')':'')+(s.done?' ✓':'');
          }).join(' | ');
          row.obs=(row.obs&&row.obs!=='—'?row.obs+' · ':'')+'Plano de ação: '+stepsTxt;
        }else{
          row.status=(g.done?'✓ Concluída':'Em andamento')+' · ainda não iniciada';
        }
      });
      var termOrder={curto:0,medio:1,longo:2,vida:3};
      var ds=dreams().slice().sort(function(a,b){
        var ta=(termOrder[a.term]==null?2:termOrder[a.term]),tb=(termOrder[b.term]==null?2:termOrder[b.term]);
        if(ta!==tb)return ta-tb;
        return String(a.name||'').localeCompare(String(b.name||''),'pt-BR');
      });
      data.dreamRows.forEach(function(row,i){
        var d=ds[i];if(!d)return;
        var g=linkedGoalForDream(d);if(!g)return;
        var pr=planProgress(g);
        row.status+=' · meta de '+(+g.year||cur)+': '+planStatusLabel(g)+(planOf(g)?' · '+pr.done+' de '+pr.total+' etapas ('+pr.pct+'%)':'');
      });
      return data;
    };
  }

  /* expõe para testes e para o fluxo a partir do sonho */
  window.__oppMetaFocus={
    attachDreamAsAnnualGoal:attachDreamAsAnnualGoal,
    openEditor:openEditor,
    planProgress:planProgress,
    planStatusLabel:planStatusLabel
  };

  ensureIds();
  if(state.profile&&state.profile.login){
    if(typeof renderDreams==='function')renderDreams();
    if(typeof renderAnnualGoals==='function')renderAnnualGoals();
  }
})();
