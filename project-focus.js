/* ===== O plano perfeito 1.28.0 — Iniciar projeto: foco e plano de ação em etapas =====
   Mesmo padrão do Iniciar meta (1.27.0, meta-focus.js), agora em Meus projetos.
   O plano fica dentro do projeto (moneyProjects[].focusPlan), então entra no
   salvamento da conta, na sincronização da nuvem e no backup JSON sem chave nova.
   O projeto continua como estava (nome, como ganha, próxima etapa, meta, ganhos,
   etapa e checklist, se houver): o plano de foco é uma camada de execução por
   período, em etapas com prazo — um não apaga nem duplica o outro.
   Ideia ainda não virada projeto não ganha plano solto: o botão "Virar projeto
   e iniciar" cria o projeto (ou reaproveita o de mesmo nome, sem duplicar) e
   já abre o plano dele. Projetos antigos sem plano continuam válidos. */
(function(){
  'use strict';
  if(typeof state==='undefined')return;

  function uid(p){return p+'-'+Date.now().toString(36)+'-'+Math.floor(Math.random()*1e6).toString(36)}
  function todayISO(){var d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
  function fmtDate(iso){if(!iso)return '';var p=String(iso).split('-');if(p.length!==3)return iso;return p[2]+'/'+p[1]+'/'+p[0]}
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  function projects(){if(!Array.isArray(state.moneyProjects))state.moneyProjects=[];return state.moneyProjects}
  function projectById(id){return projects().find(function(p){return p&&p.id===id})||null}
  function ensureIds(){
    var changed=false;
    projects().forEach(function(p){if(p&&!p.id){p.id=uid('projeto');changed=true}});
    if(changed&&state.profile&&state.profile.login&&typeof saveLocal==='function')saveLocal();
    return changed;
  }
  function planOf(p){return (p&&p.focusPlan&&Array.isArray(p.focusPlan.steps))?p.focusPlan:null}
  function planProgress(p){
    var plan=planOf(p);if(!plan||!plan.steps.length)return {done:0,total:0,pct:0};
    var done=plan.steps.filter(function(s){return s&&s.done}).length;
    return {done:done,total:plan.steps.length,pct:Math.round(done/plan.steps.length*100)};
  }
  function planStatusLabel(p){
    var plan=planOf(p);if(!plan)return 'Ainda não iniciado';
    if(plan.status==='pausada')return 'Foco pausado';
    if(plan.status==='encerrada')return 'Foco encerrado';
    var pr=planProgress(p);
    if(pr.total&&pr.done===pr.total)return 'Plano concluído ✓';
    return 'Em foco 🎯';
  }
  function defaultObjective(p){
    var name=(p&&p.name)||'Meu projeto';
    if(p&&+p.target>0)return name+' — chegar a '+(typeof BRL==='function'?BRL(p.target):('R$ '+p.target))+'/mês';
    return name;
  }
  /* Checklist que já exista no projeto (de versões anteriores): só lê e mostra,
     sem apagar, duplicar nem trocar o formato guardado. */
  function checklistOf(p){
    if(!p)return null;
    var keys=['checklist','tasks','items'];
    for(var i=0;i<keys.length;i++){
      if(Array.isArray(p[keys[i]])&&p[keys[i]].length)return {key:keys[i],items:p[keys[i]]};
    }
    return null;
  }
  function checklistText(item){
    if(item==null)return '';
    if(typeof item==='string')return item;
    return item.text||item.title||item.label||item.name||item.action||'';
  }
  function checklistDone(item){
    if(!item||typeof item==='string')return false;
    return !!(item.done||item.completed||item.checked);
  }
  function refresh(){
    if(typeof renderMoneyProjects==='function')renderMoneyProjects();
  }
  function setPlanStatus(p,status,msg){
    var plan=planOf(p);if(!plan)return;
    plan.status=status;
    plan.updatedAt=new Date().toISOString();
    if(status==='foco'&&!plan.startedAt)plan.startedAt=todayISO();
    if(typeof saveLocal==='function')saveLocal();
    refresh();
    if(typeof showAddToast==='function')showAddToast(msg);
  }

  /* ---------- editor do plano (janela sobre a tela, simples no celular) ---------- */
  var editorProjectId=null, editorMode='iniciar';
  function ensureEditor(){
    if(document.getElementById('projectFocusOverlay'))return;
    var style=document.createElement('style');
    style.textContent=
      '#projectFocusOverlay{position:fixed;inset:0;background:rgba(6,24,18,.55);z-index:9999;display:none;overflow:auto;padding:14px;box-sizing:border-box}'+
      '#projectFocusOverlay.open{display:block}'+
      '.pf-box{max-width:720px;margin:24px auto;background:var(--card,#fff);color:var(--text,#17211c);border-radius:16px;padding:18px;box-shadow:0 18px 50px rgba(0,0,0,.35);box-sizing:border-box}'+
      '.pf-box input{width:100%;box-sizing:border-box}'+
      '.pf-step{border:1px solid var(--border,#d8ded9);border-radius:12px;padding:12px;margin:10px 0;box-sizing:border-box}'+
      '.pf-step h4{margin:0 0 8px}.pf-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}'+
      '@media(max-width:560px){.pf-grid{grid-template-columns:1fr}.pf-box{margin:8px auto;padding:14px}}'+
      '.pf-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}.pf-msg{font-weight:700;margin-top:10px}'+
      '.project-focus-box,.project-checklist-box{border-top:1px dashed var(--border,#d8ded9);margin-top:10px;padding-top:10px}'+
      '.project-focus-steps,.project-checklist{margin:8px 0;padding-left:0;list-style:none}'+
      '.project-focus-steps li,.project-checklist li{display:flex;gap:8px;align-items:flex-start;margin:6px 0}'+
      '.project-focus-steps input[type=checkbox],.project-checklist input[type=checkbox]{width:auto;margin-top:3px;transform:scale(1.25);flex:0 0 auto}'+
      '.project-focus-steps span,.project-checklist span{overflow-wrap:anywhere}'+
      '.pf-toolbar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:12px 0 4px}';
    document.head.appendChild(style);
    var ov=document.createElement('div');
    ov.id='projectFocusOverlay';
    ov.innerHTML=
      '<div class="pf-box" role="dialog" aria-modal="true" aria-labelledby="pfTitle">'+
      '<h2 id="pfTitle">Iniciar projeto</h2>'+
      '<p class="muted" id="pfIntro"></p>'+
      '<label>Objetivo final</label><input id="pfObjective" type="text">'+
      '<div class="pf-grid"><div><label>Início do foco</label><input id="pfStart" type="date"></div>'+
      '<div><label>Fim do foco (opcional)</label><input id="pfEnd" type="date"></div></div>'+
      '<div class="pf-grid"><div><label>Em quantas etapas você quer dividir?</label>'+
      '<input id="pfCount" type="number" min="1" max="30" step="1" value="5"></div>'+
      '<div><label>&nbsp;</label><button class="btn secondary" type="button" id="pfApplyCount">Aplicar quantidade</button></div></div>'+
      '<div id="pfSteps"></div>'+
      '<button class="btn secondary" type="button" id="pfAddStep">+ Adicionar etapa</button>'+
      '<p class="pf-msg" id="pfMsg" role="status"></p>'+
      '<div class="pf-actions"><button class="btn" type="button" id="pfSave">Salvar plano e iniciar projeto</button>'+
      '<button class="btn ghost" type="button" id="pfCancel">Cancelar</button></div></div>';
    document.body.appendChild(ov);
    ov.addEventListener('click',function(e){if(e.target===ov)closeEditor()});
    document.getElementById('pfCancel').onclick=closeEditor;
    document.getElementById('pfAddStep').onclick=function(){
      var steps=readSteps();steps.push(blankStep(steps.length+1));drawSteps(steps);
    };
    document.getElementById('pfApplyCount').onclick=function(){
      var n=Math.max(1,Math.min(30,parseInt(document.getElementById('pfCount').value,10)||1));
      var steps=readSteps();
      while(steps.length<n)steps.push(blankStep(steps.length+1));
      steps=steps.slice(0,n);
      drawSteps(steps);
      setMsg('Pronto: '+n+' etapa(s). Agora escreva o que vai fazer e o prazo de cada uma.');
    };
    document.getElementById('pfSave').onclick=saveEditor;
  }
  function blankStep(n){return {id:uid('etapa'),title:'Etapa '+n,action:'',due:'',done:false,doneAt:''}}
  function setMsg(t){var m=document.getElementById('pfMsg');if(m)m.textContent=t||''}
  function drawSteps(steps){
    var box=document.getElementById('pfSteps');if(!box)return;
    box.innerHTML='';
    steps.forEach(function(s,i){
      var div=document.createElement('div');div.className='pf-step';div.dataset.stepId=s.id||uid('etapa');div.dataset.done=s.done?'1':'0';div.dataset.doneAt=s.doneAt||'';
      div.innerHTML=
        '<div class="row"><h4>Etapa '+(i+1)+' de '+steps.length+'</h4><span class="spacer"></span>'+
        '<button class="btn ghost" type="button" data-pf="up" aria-label="Mover etapa para cima">↑</button>'+
        '<button class="btn ghost" type="button" data-pf="down" aria-label="Mover etapa para baixo">↓</button>'+
        '<button class="btn ghost" type="button" data-pf="remove">Remover</button></div>'+
        '<label>Título da etapa</label><input data-pf-field="title" type="text" placeholder="Ex.: Etapa '+(i+1)+'">'+
        '<label>O que você vai fazer nesta etapa?</label><input data-pf-field="action" type="text" placeholder="Ex.: falar com 5 possíveis clientes, montar a primeira versão…">'+
        '<label>Prazo desta etapa</label><input data-pf-field="due" type="date">'+
        (s.done?'<p class="small muted">✓ Etapa já concluída'+(s.doneAt?' em '+esc(fmtDate(String(s.doneAt).slice(0,10))):'')+'</p>':'');
      div.querySelector('[data-pf-field="title"]').value=s.title||('Etapa '+(i+1));
      div.querySelector('[data-pf-field="action"]').value=s.action||'';
      div.querySelector('[data-pf-field="due"]').value=s.due||'';
      div.querySelector('[data-pf="remove"]').onclick=function(){
        var cur=readSteps();
        if(cur.length<=1){setMsg('O plano precisa de pelo menos uma etapa.');return}
        cur.splice(i,1);drawSteps(cur);
      };
      div.querySelector('[data-pf="up"]').onclick=function(){
        if(i===0)return;var cur=readSteps();var t=cur[i-1];cur[i-1]=cur[i];cur[i]=t;drawSteps(cur);
      };
      div.querySelector('[data-pf="down"]').onclick=function(){
        var cur=readSteps();if(i>=cur.length-1)return;var t=cur[i+1];cur[i+1]=cur[i];cur[i]=t;drawSteps(cur);
      };
      box.appendChild(div);
    });
    var count=document.getElementById('pfCount');if(count)count.value=steps.length;
  }
  function readSteps(){
    var out=[];
    document.querySelectorAll('#pfSteps .pf-step').forEach(function(div,i){
      out.push({
        id:div.dataset.stepId||uid('etapa'),
        title:(div.querySelector('[data-pf-field="title"]').value||'').trim()||('Etapa '+(i+1)),
        action:(div.querySelector('[data-pf-field="action"]').value||'').trim(),
        due:div.querySelector('[data-pf-field="due"]').value||'',
        done:div.dataset.done==='1',
        doneAt:div.dataset.doneAt||''
      });
    });
    return out;
  }
  function openEditor(p,mode){
    ensureEditor();ensureIds();
    editorProjectId=p.id;editorMode=mode||'iniciar';
    var plan=planOf(p);
    document.getElementById('pfTitle').textContent=
      editorMode==='editar'?'Editar plano de ação':(plan?'Retomar projeto':'Iniciar projeto');
    document.getElementById('pfIntro').textContent=
      'Você vai dar foco em “'+(p.name||'seu projeto')+'” neste período. O projeto continua como está '+
      '(próxima etapa, meta, ganhos e checklist): aqui você monta a execução em etapas com prazo.';
    document.getElementById('pfObjective').value=(plan&&plan.objective)||defaultObjective(p);
    document.getElementById('pfStart').value=(plan&&plan.focusStart)||todayISO();
    document.getElementById('pfEnd').value=(plan&&plan.focusEnd)||'';
    var steps;
    if(plan&&plan.steps.length){
      steps=plan.steps.map(function(s){
        return {id:s.id||uid('etapa'),title:s.title||'',action:s.action||'',due:s.due||'',done:!!s.done,doneAt:s.doneAt||''};
      });
    }else{
      steps=[blankStep(1),blankStep(2),blankStep(3),blankStep(4),blankStep(5)];
      if(p.next)steps[0].action=p.next;
    }
    drawSteps(steps);
    document.getElementById('pfSave').textContent=editorMode==='editar'?'Salvar alterações do plano':'Salvar plano e iniciar projeto';
    setMsg('');
    document.getElementById('projectFocusOverlay').classList.add('open');
    var first=document.querySelector('#pfSteps [data-pf-field="action"]');
    if(first)setTimeout(function(){try{first.focus()}catch(e){}},50);
  }
  function closeEditor(){
    var ov=document.getElementById('projectFocusOverlay');
    if(ov)ov.classList.remove('open');
    editorProjectId=null;
  }
  function saveEditor(){
    var p=projectById(editorProjectId);
    if(!p){setMsg('Não encontrei esse projeto. Feche e tente de novo.');return}
    var objective=(document.getElementById('pfObjective').value||'').trim()||defaultObjective(p);
    var start=document.getElementById('pfStart').value||todayISO();
    var end=document.getElementById('pfEnd').value||'';
    if(end&&end<start){setMsg('O fim do foco não pode ser antes do início. Ajuste as datas e salve de novo.');return}
    var raw=readSteps();
    var incomplete=raw.findIndex(function(s){return s.action&&!s.due});
    if(incomplete>=0){setMsg('Coloque o prazo da etapa '+(incomplete+1)+' para salvar o plano.');return}
    var steps=raw.filter(function(s){return s.action});
    if(!steps.length){setMsg('Escreva pelo menos uma etapa: o que você vai fazer e o prazo dela.');return}
    var old=planOf(p);
    p.focusPlan={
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
    if(typeof showAddToast==='function')showAddToast('✓ Plano salvo — projeto em foco com '+steps.length+' etapa(s)');
    var msg=document.getElementById('mpProjMsg');
    if(msg)msg.textContent='Plano de ação salvo no projeto “'+p.name+'”. Marque cada etapa como concluída conforme for avançando.';
  }

  /* ---------- checklist existente: acessível e preservado, sem duplicar ---------- */
  function checklistBox(p){
    var found=checklistOf(p);
    if(!found)return null;
    var box=document.createElement('div');box.className='project-checklist-box';
    var doneCount=found.items.filter(checklistDone).length;
    var head=document.createElement('div');head.className='row';
    var label=document.createElement('strong');label.textContent='Checklist do projeto';
    head.appendChild(label);
    var pill=document.createElement('span');pill.className='pill';
    pill.textContent=doneCount+' de '+found.items.length+' itens';
    head.appendChild(pill);box.appendChild(head);
    var hint=document.createElement('p');hint.className='muted small';hint.style.margin='6px 0 0';
    hint.textContent='Seu checklist continua aqui, como estava. O plano de foco abaixo é a execução deste período, em etapas com prazo — um não apaga o outro.';
    box.appendChild(hint);
    var ul=document.createElement('ul');ul.className='project-checklist';
    found.items.forEach(function(item,i){
      var li=document.createElement('li');
      var cb=document.createElement('input');cb.type='checkbox';cb.checked=checklistDone(item);
      cb.setAttribute('aria-label','Marcar item do checklist como concluído');
      cb.onchange=function(){
        var cur=found.items[i];
        if(cur&&typeof cur==='object'){
          if('completed' in cur)cur.completed=cb.checked;
          else if('checked' in cur)cur.checked=cb.checked;
          else cur.done=cb.checked;
        }else{
          found.items[i]={text:String(cur==null?'':cur),done:cb.checked};
        }
        if(typeof saveLocal==='function')saveLocal();
        refresh();
        if(typeof showAddToast==='function')showAddToast(cb.checked?'✓ Item do checklist concluído':'Item do checklist reaberto');
      };
      var txt=document.createElement('span');txt.textContent=checklistText(item);
      if(checklistDone(item))txt.style.textDecoration='line-through';
      li.appendChild(cb);li.appendChild(txt);ul.appendChild(li);
    });
    box.appendChild(ul);
    return box;
  }

  /* ---------- caixa do plano dentro do cartão do projeto ---------- */
  function planBox(p){
    var box=document.createElement('div');box.className='project-focus-box';
    var plan=planOf(p),pr=planProgress(p);
    var head=document.createElement('div');head.className='row';
    var label=document.createElement('strong');
    label.textContent=plan?('Plano de ação — '+planStatusLabel(p)):'Plano de ação';
    head.appendChild(label);
    var pill=document.createElement('span');pill.className='pill'+(plan&&plan.status==='foco'?' amber':'');
    pill.textContent=plan?(pr.done+' de '+pr.total+' etapas · '+pr.pct+'%'):'Ainda não iniciado';
    head.appendChild(pill);box.appendChild(head);
    if(plan){
      var info=document.createElement('p');info.className='muted small';info.style.margin='6px 0 0';
      info.textContent='Foco desde '+fmtDate(plan.focusStart||plan.startedAt)+(plan.focusEnd?' até '+fmtDate(plan.focusEnd):'')+
        (plan.objective?' · Objetivo: '+plan.objective:'');
      box.appendChild(info);
      var bar=document.createElement('div');bar.className='progress';bar.style.margin='8px 0 2px';
      bar.innerHTML='<i style="width:'+pr.pct+'%"></i>';box.appendChild(bar);
      var ul=document.createElement('ul');ul.className='project-focus-steps';
      plan.steps.forEach(function(s,i){
        var li=document.createElement('li');
        var cb=document.createElement('input');cb.type='checkbox';cb.checked=!!s.done;
        cb.setAttribute('aria-label','Marcar etapa '+(i+1)+' como concluída');
        cb.onchange=function(){
          s.done=cb.checked;s.doneAt=cb.checked?new Date().toISOString():'';
          plan.updatedAt=new Date().toISOString();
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
    }else{
      var hint=document.createElement('p');hint.className='muted small';hint.style.margin='6px 0 0';
      hint.textContent='Mesmo já planejado, quando quiser executar de verdade toque em Iniciar projeto: você dá foco neste período e divide a execução em etapas com prazo.';
      box.appendChild(hint);
    }
    var actions=document.createElement('div');actions.className='row';actions.style.marginTop='8px';
    function btn(text,cls,fn){var b=document.createElement('button');b.type='button';b.className='btn '+cls;b.textContent=text;b.onclick=fn;actions.appendChild(b);return b}
    if(!plan){
      btn('Iniciar projeto','',function(){openEditor(p,'iniciar')});
    }else if(plan.status==='foco'){
      btn('Editar plano','secondary',function(){openEditor(p,'editar')});
      btn('Pausar foco','ghost',function(){setPlanStatus(p,'pausada','Foco pausado — o plano continua guardado')});
      btn('Encerrar foco','ghost',function(){setPlanStatus(p,'encerrada','Foco encerrado — o plano continua guardado')});
    }else{
      btn('Retomar projeto','',function(){openEditor(p,'retomar')});
      btn('Editar plano','secondary',function(){openEditor(p,'editar')});
      if(plan.status==='pausada')btn('Encerrar foco','ghost',function(){setPlanStatus(p,'encerrada','Foco encerrado — o plano continua guardado')});
    }
    box.appendChild(actions);
    return box;
  }

  /* ---------- planilha/CSV dos projetos: status, etapas e progresso ---------- */
  function csvCell(v){
    var s=String(v==null?'':v);
    return /[";\n]/.test(s)?('"'+s.replace(/"/g,'""')+'"'):s;
  }
  function buildProjectsCsv(){
    var stageLabel=(typeof MP_STAGE_LABEL!=='undefined'&&MP_STAGE_LABEL)||
      {ideia:'Ideia',validando:'Validando',andamento:'Em andamento',ganhando:'Já ganhando dinheiro',pausado:'Pausado'};
    var rows=[['Projeto','Etapa do projeto','Como ganha dinheiro','Próxima etapa','Meta mensal (R$)','Já entrou (R$)',
      'Status do foco','Objetivo do foco','Início do foco','Fim do foco','Progresso do plano','Etapas do plano','Checklist do projeto']];
    projects().forEach(function(p){
      if(!p)return;
      var plan=planOf(p),pr=planProgress(p);
      var stepsTxt=plan?plan.steps.map(function(s,j){
        return (j+1)+'. '+(s.title||('Etapa '+(j+1)))+': '+(s.action||'')+(s.due?' (até '+fmtDate(s.due)+')':'')+(s.done?' ✓':'');
      }).join(' | '):'';
      var found=checklistOf(p);
      var checklistTxt=found?found.items.map(function(item){
        return checklistText(item)+(checklistDone(item)?' ✓':'');
      }).join(' | '):'';
      rows.push([
        p.name||'',stageLabel[p.stage]||p.stage||'Ideia',p.how||'',p.next||'',
        String(+p.target||0).replace('.',','),String(+p.earned||0).replace('.',','),
        planStatusLabel(p),plan?(plan.objective||''):'',
        plan?fmtDate(plan.focusStart||plan.startedAt):'',plan?fmtDate(plan.focusEnd):'',
        plan?(pr.done+' de '+pr.total+' etapas ('+pr.pct+'%)'):'',
        stepsTxt,checklistTxt
      ]);
    });
    return rows.map(function(r){return r.map(csvCell).join(';')}).join('\r\n');
  }
  function exportProjectsCsv(){
    var msg=document.getElementById('pfExportMsg');
    if(!projects().length){
      if(msg)msg.textContent='Nenhum projeto ainda para baixar. Adicione um projeto ou vire uma ideia em projeto primeiro.';
      if(typeof showAddToast==='function')showAddToast('Nenhum projeto ainda para baixar');
      return false;
    }
    var name='o-plano-perfeito-projetos-'+todayISO()+'.csv';
    if(typeof download==='function')download(name,buildProjectsCsv(),'text/csv;charset=utf-8');
    if(msg)msg.textContent='Planilha dos projetos baixada, com status do foco, etapas e progresso.';
    return true;
  }
  /* 1.30.5: planilha dos projetos só em Arquivos (central de downloads) */
  window.__oppDownloads=window.__oppDownloads||{};
  window.__oppDownloads.csvProjetos=exportProjectsCsv;

  /* ---------- Meus projetos: acrescenta checklist + plano sem redesenhar o cartão ---------- */
  var origRenderMoneyProjects=typeof renderMoneyProjects==='function'?renderMoneyProjects:null;
  if(origRenderMoneyProjects){
    renderMoneyProjects=function(){
      ensureIds();
      origRenderMoneyProjects();
      var cards=document.querySelectorAll('#mpProjectList .item');
      projects().forEach(function(p,i){
        var card=cards[i];if(!card)return;
        if(!card.querySelector('.project-checklist-box')){
          var cb=checklistBox(p);
          if(cb)card.appendChild(cb);
        }
        if(!card.querySelector('.project-focus-box'))card.appendChild(planBox(p));
      });
    };
  }

  /* ---------- Ideias: virar projeto e já iniciar, sem duplicar ---------- */
  function startFromIdea(name,how,first){
    ensureIds();
    var existing=projects().find(function(x){return x&&x.name===name})||null;
    if(!existing){
      var target=(state.moneyProfile&&+state.moneyProfile.goalIncome)||0;
      if(typeof addMoneyProject==='function')addMoneyProject(name,how,first,target);
      else{projects().push({id:uid('projeto'),name:name,how:how,next:first||'',target:target,earned:0,stage:'ideia'});if(typeof saveLocal==='function')saveLocal()}
      ensureIds();
      existing=projects().find(function(x){return x&&x.name===name})||null;
    }
    if(!existing)return null;
    refresh();
    var plan=planOf(existing);
    openEditor(existing,plan?(plan.status==='foco'?'editar':'retomar'):'iniciar');
    return existing;
  }
  var origRenderMoney=typeof renderMoney==='function'?renderMoney:null;
  if(origRenderMoney){
    renderMoney=function(){
      origRenderMoney();
      document.querySelectorAll('#mpIdeas .item').forEach(function(card){
        if(card.querySelector('.pf-idea-start'))return;
        var strong=card.querySelector('strong');
        var howEl=card.querySelector('.how'),firstEl=card.querySelector('.first');
        if(!strong)return;
        var name=strong.textContent,how=howEl?howEl.textContent:'',first=firstEl?firstEl.textContent:'';
        var row=card.querySelector('.row:last-child')||card;
        var b=document.createElement('button');b.type='button';b.className='btn pf-idea-start';
        b.textContent='Virar projeto e iniciar';
        b.onclick=function(){startFromIdea(name,how,first)};
        row.appendChild(b);
        var hint=document.createElement('p');hint.className='muted small';hint.style.margin='8px 0 0';
        hint.textContent='O plano de foco nasce junto com o projeto: nada fica duplicado se a ideia já for um projeto seu.';
        card.appendChild(hint);
      });
    };
  }

  /* expõe para testes */
  window.__oppProjectFocus={
    openEditor:openEditor,
    startFromIdea:startFromIdea,
    planProgress:planProgress,
    planStatusLabel:planStatusLabel,
    checklistOf:checklistOf,
    buildProjectsCsv:buildProjectsCsv,
    exportProjectsCsv:exportProjectsCsv
  };

  ensureIds();
  if(state.profile&&state.profile.login){
    if(typeof renderMoneyProjects==='function')renderMoneyProjects();
  }
})();
