/* ===== O plano perfeito 1.29.0 — Meu 2027 =====
   Painel da Vida, Semanas do ano, Agenda inteligente, Reflexão da noite e
   Quadro visual de sonhos. Tudo calculado só dos dados reais que a pessoa já
   registrou no app (metas, projetos, hábitos, finanças, saúde, livros,
   agenda, Jornal): área sem registro mostra "sem dados ainda", nunca uma
   porcentagem inventada. O único dado novo é state.meu2027 (reflexões,
   dias pulados e a preferência de mostrar valores dos sonhos), salvo na
   conta pelo saveLocal: sincroniza na nuvem e entra no backup JSON.
   Entrada: cartão "Meu 2027" no Início. Agenda inteligente também na aba
   Agenda e Quadro também em Sonhos. Reflexão da noite mora no Meu ano
   (cartão do Início); no Jornal fica só um atalho discreto, sem duplicar. */
(function(){
  'use strict';
  if(typeof state==='undefined')return;

  /* ---------- utilidades ---------- */
  function $(id){return document.getElementById(id)}
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  function pad(n){return String(n).padStart(2,'0')}
  function isoOf(d){return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())}
  function todayISO(){return isoOf(new Date())}
  function parseISO(iso){var p=String(iso||'').split('-');if(p.length!==3)return null;var d=new Date(+p[0],+p[1]-1,+p[2]);return isNaN(d)?null:d}
  function fmtDate(iso){var d=parseISO(iso);return d?pad(d.getDate())+'/'+pad(d.getMonth()+1)+'/'+d.getFullYear():(iso||'')}
  var MESES=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
  var DIAS=['domingo','segunda-feira','terça-feira','quarta-feira','quinta-feira','sexta-feira','sábado'];
  function fmtLong(iso){var d=parseISO(iso);return d?DIAS[d.getDay()]+', '+d.getDate()+' de '+MESES[d.getMonth()]+' de '+d.getFullYear():(iso||'')}
  function fmtShort(d){return d.getDate()+' de '+MESES[d.getMonth()]}
  function normSameLen(s){
    return String(s||'').split('').map(function(ch){
      var n=ch.normalize?ch.normalize('NFD'):ch;
      return (n[0]||ch).toLowerCase();
    }).join('');
  }
  function save(){if(typeof saveLocal==='function')saveLocal()}
  function toast(m){if(typeof showAddToast==='function')showAddToast(m)}
  function money(v){return typeof BRL==='function'?BRL(v):('R$ '+(+v||0).toFixed(2).replace('.',','))}

  function ensureMeu(){
    if(!state.meu2027||typeof state.meu2027!=='object')state.meu2027={};
    var m=state.meu2027;
    if(!m.reflections||typeof m.reflections!=='object')m.reflections={};
    if(!m.skipped||typeof m.skipped!=='object')m.skipped={};
    if(typeof m.showDreamValues!=='boolean')m.showDreamValues=false;
    return m;
  }

  /* ---------- Reflexão da noite: pergunta do dia (textos próprios) ---------- */
  var PERGUNTAS=[
    'O que de bom aconteceu hoje que merece ser lembrado?',
    'Qual foi a coisa mais importante que você fez hoje?',
    'O que você aprendeu hoje, mesmo que seja algo pequeno?',
    'Quem fez diferença no seu dia? Você agradeceu?',
    'O que ficou pendente hoje e qual é o primeiro passo amanhã?',
    'Em que momento de hoje você se sentiu mais você mesmo?',
    'O que você fez hoje pela sua saúde?',
    'Qual gasto de hoje valeu a pena? E qual não valeu?',
    'O que você diria para você mesmo de manhã, sabendo como o dia foi?',
    'Qual foi o maior desafio de hoje e como você lidou com ele?',
    'O que você quer fazer diferente amanhã?',
    'Qual sonho seu ficou um pouquinho mais perto hoje?',
    'Você cuidou de alguém hoje? Como foi?',
    'O que te fez sorrir hoje?',
    'Se hoje fosse um capítulo da sua história, qual seria o título?',
    'O que você evitou hoje que precisa encarar amanhã?',
    'Qual decisão de hoje você tomaria de novo?',
    'Como está seu corpo agora: cansado, leve, tenso? O que ele pede?',
    'O que você fez hoje só por prazer, sem obrigação?',
    'Qual conversa de hoje ficou na sua cabeça? Por quê?',
    'O que você conseguiu terminar hoje?',
    'Em que você gastou tempo demais hoje?',
    'Qual é a sua maior gratidão de hoje?',
    'O que amanhã precisa ter para ser um dia bom?',
    'Você avançou em alguma meta hoje? Qual foi o passo?',
    'O que você percebeu sobre você mesmo hoje?',
    'Se pudesse refazer uma hora do dia, qual seria e como?',
    'Qual palavra resume o seu dia? Por que ela?'
  ];
  function reflectionQuestion(iso){
    var d=parseISO(iso)||new Date();
    var start=new Date(d.getFullYear(),0,0);
    var doy=Math.floor((d-start)/86400000);
    return PERGUNTAS[((doy%PERGUNTAS.length)+PERGUNTAS.length)%PERGUNTAS.length];
  }
  function saveReflection(iso,answer){
    var m=ensureMeu();
    var a=String(answer||'').trim();
    if(!a)return false;
    m.reflections[iso]={q:reflectionQuestion(iso),a:a,at:new Date().toISOString()};
    delete m.skipped[iso];
    save();
    return true;
  }
  function skipReflection(iso){
    var m=ensureMeu();
    if(!m.reflections[iso]){m.skipped[iso]=true;save()}
  }
  function reflectionsCsv(){
    var m=ensureMeu();
    var rows=['Data;Pergunta;Resposta'];
    var escCsv=(typeof csvEscape==='function')?csvEscape:function(v){return '"'+String(v==null?'':v).replace(/"/g,'""')+'"'};
    Object.keys(m.reflections).sort().forEach(function(iso){
      var r=m.reflections[iso]||{};
      rows.push([fmtDate(iso),escCsv(r.q||''),escCsv(r.a||'')].join(';'));
    });
    return rows.join('\n')+'\n';
  }
  /* 1.30.5: CSV das reflexões só em Arquivos (central de downloads) */
  window.__oppDownloads=window.__oppDownloads||{};
  window.__oppDownloads.csvReflexoes=function(){
    if(!Object.keys(ensureMeu().reflections).length){if(typeof showAddToast==='function')showAddToast('Nada para baixar ainda');return}
    if(typeof download==='function')download('reflexoes-da-noite.csv',reflectionsCsv(),'text/csv;charset=utf-8');
  };

  /* ---------- Agenda inteligente: texto natural pt-BR ---------- */
  var WEEKDAYS={domingo:0,dom:0,segunda:1,seg:1,terca:2,ter:2,quarta:3,qua:3,quinta:4,qui:4,sexta:5,sex:5,sabado:6,sab:6};
  var MONTHS_NORM={janeiro:0,fevereiro:1,marco:2,abril:3,maio:4,junho:5,julho:6,agosto:7,setembro:8,outubro:9,novembro:10,dezembro:11};

  function parseAgendaText(text,now){
    now=now?new Date(now):new Date();
    var original=String(text||'');
    var norm=normSameLen(original);
    var spans=[];           // trechos de data/hora removidos do título
    var warnings=[];
    var date=null, time=null, dateCount=0, timeCount=0, invalid=null;

    function claim(start,len){spans.push([start,start+len])}
    function overlaps(start,end){
      return spans.some(function(s){return start<s[1]&&end>s[0]});
    }
    function validDate(y,m,d){
      var dt=new Date(y,m,d);
      return (dt.getFullYear()===y&&dt.getMonth()===m&&dt.getDate()===d)?dt:null;
    }
    function setDate(dt,why){
      dateCount++;
      if(dateCount===1){date=dt;if(why)warnings.push(why)}
    }

    var m;
    /* --- datas relativas --- */
    var relRe=/\b(depois de amanha|amanha|hoje)\b/g;
    while((m=relRe.exec(norm))){
      if(overlaps(m.index,m.index+m[0].length))continue;
      claim(m.index,m[0].length);
      var add=m[1]==='hoje'?0:(m[1]==='amanha'?1:2);
      var rd=new Date(now.getFullYear(),now.getMonth(),now.getDate()+add);
      setDate(rd);
    }
    /* --- "dia 15 de março (de 2027)" / "15 de março" --- */
    var dmRe=/\b(?:dia\s+)?(\d{1,2})\s+de\s+(janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)(?:\s+de\s+(\d{4}))?\b/g;
    while((m=dmRe.exec(norm))){
      if(overlaps(m.index,m.index+m[0].length))continue;
      claim(m.index,m[0].length);
      var y1=m[3]?+m[3]:now.getFullYear();
      var d1=validDate(y1,MONTHS_NORM[m[2]],+m[1]);
      if(!d1){invalid='O dia '+m[1]+' de '+MESES[MONTHS_NORM[m[2]]]+' não existe no calendário. Confira a data.';dateCount++;continue}
      var why1=null;
      if(!m[3]&&d1<new Date(now.getFullYear(),now.getMonth(),now.getDate())){
        d1=validDate(y1+1,MONTHS_NORM[m[2]],+m[1]);
        why1='Essa data já passou neste ano, então entendi '+fmtLong(isoOf(d1))+'. Confira na prévia.';
      }
      setDate(d1,why1);
    }
    /* --- "dia 15/03(/2027)" / "15/03" --- */
    var slashRe=/\b(?:dia\s+)?(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{2,4}))?\b/g;
    while((m=slashRe.exec(norm))){
      if(overlaps(m.index,m.index+m[0].length))continue;
      claim(m.index,m[0].length);
      var y2=m[3]?(+m[3]<100?2000+ +m[3]:+m[3]):now.getFullYear();
      var d2=validDate(y2,+m[2]-1,+m[1]);
      if(!d2){invalid='A data '+m[1]+'/'+m[2]+' não existe no calendário. Confira o dia e o mês.';dateCount++;continue}
      var why2=null;
      if(!m[3]&&d2<new Date(now.getFullYear(),now.getMonth(),now.getDate())){
        d2=validDate(y2+1,+m[2]-1,+m[1]);
        why2='Essa data já passou neste ano, então entendi '+fmtLong(isoOf(d2))+'. Confira na prévia.';
      }
      setDate(d2,why2);
    }
    /* --- dia da semana: "sexta", "sexta-feira", "próxima sexta", "sexta que vem" --- */
    var wdRe=/\b(proxima|proximo)?\s*(domingo|segunda|terca|quarta|quinta|sexta|sabado|dom|seg|ter|qua|qui|sex|sab)(?:-feira)?(\s+que\s+vem)?\b/g;
    while((m=wdRe.exec(norm))){
      if(overlaps(m.index,m.index+m[0].length))continue;
      /* "segunda" sozinho pode ser "segunda etapa": só vale com -feira,
         "próxima", "que vem", precedido de na/no/para, no fim da frase ou
         seguido de hora ("sexta 20h", "sexta de manhã"). E se outra data já
         foi entendida, não rouba a palavra do título. */
      var bare=(m[2]==='segunda'||m[2]==='terca'||m[2]==='quarta'||m[2]==='quinta'||m[2]==='sexta');
      var hasFeira=/-feira/.test(m[0]);
      if(bare&&!hasFeira&&!m[1]&&!m[3]){
        var before=norm.slice(0,m.index),after=norm.slice(m.index+m[0].length);
        var okContext=/(na|no|para|em|ou)\s*$/.test(before)||/^\s*$/.test(after)||
          /^\s*(,|\d|as\b|a noite|de manha|da manha|da tarde|da noite)/.test(after);
        if(!okContext)continue;
        if(dateCount>0&&!/\bou\s*$/.test(before))continue;
      }
      claim(m.index,m[0].length);
      var target=WEEKDAYS[m[2]];
      var diff=(target-now.getDay()+7)%7;
      if((m[1]||m[3])&&diff===0)diff=7;
      var wd=new Date(now.getFullYear(),now.getMonth(),now.getDate()+diff);
      setDate(wd,diff===0?'Entendi que é hoje, '+DIAS[target]+'. Confira na prévia.':null);
    }
    /* --- "dia 15" sozinho --- */
    var dayRe=/\bdia\s+(\d{1,2})\b/g;
    while((m=dayRe.exec(norm))){
      if(overlaps(m.index,m.index+m[0].length))continue;
      claim(m.index,m[0].length);
      var dd=+m[1];
      if(dd<1||dd>31){invalid='Dia '+dd+' não existe. Confira o dia do mês.';dateCount++;continue}
      var cand=validDate(now.getFullYear(),now.getMonth(),dd);
      var why3=null;
      if(!cand||cand<new Date(now.getFullYear(),now.getMonth(),now.getDate())){
        var nm=new Date(now.getFullYear(),now.getMonth()+1,1);
        cand=validDate(nm.getFullYear(),nm.getMonth(),dd);
        if(cand)why3='O dia '+dd+' deste mês já passou (ou não existe nele), então entendi '+fmtLong(isoOf(cand))+'. Confira na prévia.';
      }
      if(!cand){invalid='O dia '+dd+' não existe no próximo mês. Escolha a data na prévia.';dateCount++;continue}
      setDate(cand,why3);
    }

    /* --- hora --- */
    function setTime(h,min,why){
      timeCount++;
      if(timeCount>1)return;
      if(h>23||min>59){invalid='Hora '+pad(h)+':'+pad(min)+' não existe. Confira o horário.';return}
      time={h:h,min:min};
      if(why)warnings.push(why);
    }
    var noonRe=/\b(meio-dia|meio dia|meia-noite|meia noite)\b/g;
    while((m=noonRe.exec(norm))){
      if(overlaps(m.index,m.index+m[0].length))continue;
      claim(m.index,m[0].length);
      setTime(/meio/.test(m[1])?12:0,0);
    }
    var hRe=/\b(?:as\s+)?(\d{1,2})h(\d{2})?\b/g;
    while((m=hRe.exec(norm))){
      if(overlaps(m.index,m.index+m[0].length))continue;
      claim(m.index,m[0].length);
      setTime(+m[1],m[2]?+m[2]:0);
    }
    var colonRe=/\b(?:as\s+)?(\d{1,2}):(\d{2})\b/g;
    while((m=colonRe.exec(norm))){
      if(overlaps(m.index,m.index+m[0].length))continue;
      claim(m.index,m[0].length);
      setTime(+m[1],+m[2]);
    }
    var partRe=/\b(?:as\s+)?(\d{1,2})(?:\s*horas?)?\s+da\s+(manha|tarde|noite|madrugada)\b/g;
    while((m=partRe.exec(norm))){
      if(overlaps(m.index,m.index+m[0].length))continue;
      claim(m.index,m[0].length);
      var ph=+m[1];
      if((m[2]==='tarde'||m[2]==='noite')&&ph<12)ph+=12;
      if(m[2]==='madrugada'&&ph===12)ph=0;
      setTime(ph,0);
    }
    var asRe=/\bas\s+(\d{1,2})(?:\s*horas?)?\b/g;
    while((m=asRe.exec(norm))){
      if(overlaps(m.index,m.index+m[0].length))continue;
      claim(m.index,m[0].length);
      setTime(+m[1],0,'Entendi "às '+m[1]+'" como '+pad(+m[1])+':00. Confira na prévia.');
    }

    /* --- título: original sem os trechos de data/hora --- */
    spans.sort(function(a,b){return a[0]-b[0]});
    var title='',pos=0;
    spans.forEach(function(s){title+=original.slice(pos,s[0])+' ';pos=s[1]});
    title+=original.slice(pos);
    title=title.replace(/\s+/g,' ').trim();
    title=title.replace(/^(no|na|em|as|às|dia|de|para o|para a)\s+/i,'');
    title=title.replace(/\s+(no|na|em|as|às|dia|de|ou)$/i,'').trim();
    title=title.replace(/[,;.\-]+$/,'').trim();
    if(title)title=title.charAt(0).toUpperCase()+title.slice(1);

    if(dateCount>1)warnings.push('Você citou mais de uma data — usei a primeira. Confira a data na prévia antes de salvar.');
    if(timeCount>1)warnings.push('Você citou mais de uma hora — usei a primeira. Confira o horário na prévia.');
    if(!date&&!invalid)warnings.push('Não entendi o dia. Escolha a data na prévia para poder salvar — nada é salvo sem você confirmar.');
    if(!time&&!invalid)warnings.push('Você não disse a hora; sugeri 09:00 na prévia. Ajuste se for outro horário.');
    if(date&&time){
      var when=new Date(date.getFullYear(),date.getMonth(),date.getDate(),time.h,time.min);
      if(when<now)warnings.push('Atenção: '+fmtLong(isoOf(date))+' às '+pad(time.h)+':'+pad(time.min)+' já passou. Se era outra data, corrija na prévia.');
    }
    return {
      title:title,
      dateISO:date?isoOf(date):'',
      time:time?pad(time.h)+':'+pad(time.min):'09:00',
      hasTime:!!time,
      hasDate:!!date,
      invalid:invalid,
      warnings:warnings
    };
  }

  function eventKeyFor(iso,hour){
    var d=parseISO(iso);if(!d)return null;
    return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+d.getDate()+'-'+hour;
  }
  function saveAgendaEvent(title,iso,timeStr){
    var d=parseISO(iso);
    var tp=String(timeStr||'').split(':');
    var h=+tp[0],min=+tp[1]||0;
    if(!d||isNaN(h)||h<0||h>23||min<0||min>59||!String(title||'').trim())return null;
    if(!state.events||typeof state.events!=='object')state.events={};
    var key=eventKeyFor(iso,h);
    var text=String(title).trim()+(min?' · '+pad(h)+'h'+pad(min):'');
    if(!Array.isArray(state.events[key]))state.events[key]=[];
    var dup=state.events[key].some(function(e){return e&&e.text===text});
    if(dup)return {duplicate:true,key:key,text:text};
    state.events[key].push({text:text,done:false,min:min,src:'meu2027'});
    save();
    state.selYear=d.getFullYear();state.selMonth=d.getMonth();state.selDay=d.getDate();
    if(typeof renderCal==='function')renderCal();
    return {duplicate:false,key:key,text:text};
  }

  /* ---------- Painel da Vida: só sinais de dados reais registrados ---------- */
  function arr(v){return Array.isArray(v)?v:[]}
  function goalsOfYear(year){return arr(state.annualGoals).filter(function(g){return g&&(+g.year||year)===year})}
  function focusSteps(items){
    var done=0,total=0,next=null;
    items.forEach(function(it){
      var p=it&&it.focusPlan;
      if(p&&Array.isArray(p.steps))p.steps.forEach(function(s){
        total++;if(s.done)done++;else if(!next)next={item:it,step:s};
      });
    });
    return {done:done,total:total,next:next};
  }
  function signal(label,done,total,explain){
    if(!total)return null;
    return {label:label,done:done,total:total,pct:Math.round(done/total*100),explain:explain};
  }
  function infoSignal(label,text,explain){return {label:label,info:text,explain:explain}}
  function goalSignal(year,areas,label){
    var gs=goalsOfYear(year).filter(function(g){return areas.indexOf(g.area)>=0});
    if(!gs.length)return null;
    var done=gs.filter(function(g){return g.done}).length;
    return signal(label,done,gs.length,'Vem das suas metas de '+year+' nas áreas '+areas.join(' e ')+': '+done+' de '+gs.length+' marcadas como concluídas.');
  }
  function stepsSignal(items,label,explain){
    var f=focusSteps(items);
    if(!f.total)return null;
    return signal(label,f.done,f.total,explain+': '+f.done+' de '+f.total+' etapas concluídas.');
  }
  function allEvents(){
    var out=[];
    var ev=state.events||{};
    Object.keys(ev).forEach(function(k){
      var m=/^(\d{4})-(\d{2})-(\d{1,2})-(\d{1,2})$/.exec(k);
      if(!m||!Array.isArray(ev[k]))return;
      var iso=m[1]+'-'+m[2]+'-'+pad(+m[3]);
      ev[k].forEach(function(e){if(e)out.push({iso:iso,hour:+m[4],text:e.text||'',done:!!e.done})});
    });
    return out.sort(function(a,b){return a.iso<b.iso?-1:a.iso>b.iso?1:a.hour-b.hour});
  }

  function lifePanel(now){
    now=now?new Date(now):new Date();
    var year=now.getFullYear();
    var goals=goalsOfYear(year);
    var byArea=function(areas){return goals.filter(function(g){return areas.indexOf(g.area)>=0})};
    var areas=[];

    /* Carreira */
    (function(){
      var sig=[];
      var s1=goalSignal(year,['Carreira e trabalho','Estudos'],'Metas de carreira e estudos');if(s1)sig.push(s1);
      var s2=stepsSignal(byArea(['Carreira e trabalho','Estudos']),'Etapas dos planos de ação','Vem dos planos de ação (Iniciar meta) das metas de carreira/estudos');if(s2)sig.push(s2);
      var sessions=arr(state.studyPlans).reduce(function(n,p){return n+arr(p&&p.sessions).length},0);
      if(arr(state.studyPlans).length)sig.push(infoSignal('Planos de estudo',arr(state.studyPlans).length+' plano(s) · '+sessions+' sessão(ões) registrada(s)','Contagem real da sub-aba Estudo, sem porcentagem: sessão registrada não tem uma meta fixa para comparar.'));
      if(state.perf&&(state.perf.profession||state.perf.goal))sig.push(infoSignal('Profissão registrada',state.perf.profession||state.perf.goal,'Do seu perfil em Desempenho > Profissão.'));
      var next=focusSteps(byArea(['Carreira e trabalho','Estudos'])).next;
      areas.push({id:'carreira',name:'Carreira',icon:'💼',signals:sig,
        nextStep:next?('Próxima etapa do plano "'+(next.item.title||'')+'": '+(next.step.action||next.step.title||'')+(next.step.due?' (até '+fmtDate(next.step.due)+')':'')):
          (sig.length?'Registre a próxima etapa de uma meta de carreira ou uma sessão de estudo.':'Cadastre uma meta de carreira/estudos deste ano ou um plano de estudo para esta área começar a aparecer.'),
        actionTab:next?'sonhos':'desempenho',actionLabel:next?'Ver minhas metas':'Abrir Desempenho'});
    })();

    /* Saúde */
    (function(){
      var sig=[];
      var s1=goalSignal(year,['Saúde'],'Metas de saúde');if(s1)sig.push(s1);
      var s2=stepsSignal(byArea(['Saúde']),'Etapas dos planos de ação','Vem dos planos de ação (Iniciar meta) das metas de saúde');if(s2)sig.push(s2);
      var habitNames=['Treino ou caminhada','Dormir no horário','Estudar 30 min da profissão','Sem celular na última hora','Beber a meta de água','Luz do sol de manhã','Pausas longe da tela','Revisar o plano do dia seguinte'];
      var habits=state.habits||{};
      var touched=habitNames.filter(function(h){return h in habits});
      if(touched.length){
        var marked=habitNames.filter(function(h){return habits[h]}).length;
        sig.push(signal('Hábitos marcados agora',marked,habitNames.length,'Vem dos hábitos em Desempenho: '+marked+' de '+habitNames.length+' marcados neste momento. O app não guarda o histórico de dias dos hábitos, então isto é a foto de agora, não do ano.'));
      }
      var last7={};
      arr(state.foodLog).forEach(function(f){
        if(!f||!f.date)return;
        var d=parseISO(f.date);if(!d)return;
        var diff=Math.floor((new Date(now.getFullYear(),now.getMonth(),now.getDate())-d)/86400000);
        if(diff>=0&&diff<7)last7[f.date]=true;
      });
      var foodDays=Object.keys(last7).length;
      if(arr(state.foodLog).length)sig.push(signal('Alimentação registrada (7 dias)',foodDays,7,'Dias com registro de alimentação nos últimos 7 dias: '+foodDays+' de 7. Só conta o que você registrou em Saúde.'));
      if(state.workoutPlan&&state.workoutPlan.days)sig.push(infoSignal('Treino montado','Plano de treino salvo','Existe um plano de treino salvo na sua conta.'));
      var unmarked=habitNames.filter(function(h){return !habits[h]})[0];
      areas.push({id:'saude',name:'Saúde',icon:'💪',signals:sig,
        nextStep:unmarked?('Marque hoje um hábito simples: "'+unmarked+'".'):'Cadastre uma meta de saúde deste ano para acompanhar aqui.',
        actionTab:'desempenho',actionLabel:'Abrir Desempenho'});
    })();

    /* Amor/Família */
    (function(){
      var sig=[];
      var s1=goalSignal(year,['Família','Relacionamentos'],'Metas de família e relacionamentos');if(s1)sig.push(s1);
      var s2=stepsSignal(byArea(['Família','Relacionamentos']),'Etapas dos planos de ação','Vem dos planos de ação (Iniciar meta) das metas de família/relacionamentos');if(s2)sig.push(s2);
      var famRe=/(mae|pai|familia|esposa|marido|filho|filha|irmao|irma|avo|aniversario|namorad|casamento|jantar em familia)/;
      var fam=allEvents().filter(function(e){return famRe.test(normSameLen(e.text))});
      if(fam.length){
        var done=fam.filter(function(e){return e.done}).length;
        sig.push(signal('Momentos com a família na Agenda',done,fam.length,'Compromissos da Agenda com palavras como mãe, pai, família, esposa, filho ou aniversário: '+done+' de '+fam.length+' marcados como feitos. Se um momento não foi anotado na Agenda, ele não entra aqui.'));
      }
      var upcoming=fam.filter(function(e){return e.iso>=isoOf(now)&&!e.done})[0];
      areas.push({id:'familia',name:'Amor/Família',icon:'❤️',signals:sig,
        nextStep:upcoming?('Próximo momento marcado: '+upcoming.text+' em '+fmtDate(upcoming.iso)+'.'):
          'Marque um momento com quem você ama: escreva na Agenda inteligente, por exemplo "jantar com a mãe sexta 20h".',
        actionTab:'agenda',actionLabel:'Abrir Agenda inteligente',prefill:upcoming?'':'jantar com a família sexta 20h'});
    })();

    /* Dinheiro */
    (function(){
      var sig=[];
      var s1=goalSignal(year,['Finanças'],'Metas de finanças');if(s1)sig.push(s1);
      var s2=stepsSignal(byArea(['Finanças']),'Etapas dos planos de ação','Vem dos planos de ação (Iniciar meta) das metas de finanças');if(s2)sig.push(s2);
      var monthPrefix=year+'-'+pad(now.getMonth()+1);
      var monthExp=arr(state.expenses).filter(function(x){return x&&String(x.due||'').indexOf(monthPrefix)===0});
      if(monthExp.length){
        var paid=monthExp.filter(function(x){return x.paid}).length;
        sig.push(signal('Gastos do mês pagos',paid,monthExp.length,'Gastos com vencimento em '+MESES[now.getMonth()]+': '+paid+' de '+monthExp.length+' marcados como pagos em Finanças.'));
      }
      var projects=arr(state.moneyProjects);
      var s3=stepsSignal(projects,'Etapas dos projetos','Vem dos planos de ação (Iniciar projeto) dos seus projetos em Meus projetos');if(s3)sig.push(s3);
      var target=projects.reduce(function(n,p){return n+(+p.target||0)},0);
      var earned=projects.reduce(function(n,p){return n+(+p.earned||0)},0);
      if(target>0&&earned>0)sig.push(signal('Ganhos dos projetos',Math.min(earned,target),target,'Soma do que os projetos já renderam ('+money(earned)+') sobre a meta somada deles ('+money(target)+').'));
      if(state.goal&&+state.goal.now>0&&+state.goal.value>0){
        sig.push(signal('Objetivo financeiro',Math.min(+state.goal.now,+state.goal.value),+state.goal.value,'Do Objetivo em Finanças: '+money(state.goal.now)+' de '+money(state.goal.value)+'. Só aparece porque você registrou quanto já tem.'));
      }
      var invested=arr(state.apps).reduce(function(n,a){return n+(+a.bal||0)},0);
      if(arr(state.apps).length)sig.push(infoSignal('Aplicações',arr(state.apps).length+' aplicação(ões) · saldo somado '+money(invested),'Soma dos saldos cadastrados em Minhas aplicações, sem porcentagem: saldo não tem uma meta fixa aqui.'));
      var overdue=arr(state.expenses).filter(function(x){return x&&!x.paid&&String(x.due||'')<isoOf(now)})[0];
      var pnext=focusSteps(projects).next;
      var nextStep;
      if(overdue)nextStep='Confira o gasto vencido "'+(overdue.name||'')+'" ('+money(overdue.value)+', venceu em '+fmtDate(String(overdue.due).slice(0,10))+'): pague ou remarque.';
      else if(pnext)nextStep='Próxima etapa do projeto "'+(pnext.item.name||'')+'": '+(pnext.step.action||pnext.step.title||'')+(pnext.step.due?' (até '+fmtDate(pnext.step.due)+')':'');
      else if(sig.length)nextStep='Registre o aporte/gasto do mês para manter o retrato atualizado.';
      else nextStep='Cadastre um gasto, uma aplicação ou uma meta de finanças para esta área começar a aparecer.';
      areas.push({id:'dinheiro',name:'Dinheiro',icon:'💰',signals:sig,
        nextStep:nextStep,
        actionTab:'financas',actionLabel:'Abrir Finanças'});
    })();

    /* Eu */
    (function(){
      var sig=[];
      var s1=goalSignal(year,['Espiritualidade','Lazer e viagens','Outra'],'Metas pessoais');if(s1)sig.push(s1);
      var s2=stepsSignal(byArea(['Espiritualidade','Lazer e viagens','Outra']),'Etapas dos planos de ação','Vem dos planos de ação (Iniciar meta) das metas pessoais');if(s2)sig.push(s2);
      var books=arr(state.books);
      if(books.length){
        var read=books.filter(function(b){return b.read}).length;
        sig.push(signal('Livros lidos',read,books.length,'Da sua lista em Livros: '+read+' de '+books.length+' marcados como lidos.'));
      }
      var m=ensureMeu();
      var reflDates=Object.keys(m.reflections);
      if(reflDates.length){
        var last7=0;
        reflDates.forEach(function(iso){
          var d=parseISO(iso);if(!d)return;
          var diff=Math.floor((new Date(now.getFullYear(),now.getMonth(),now.getDate())-d)/86400000);
          if(diff>=0&&diff<7)last7++;
        });
        sig.push(signal('Reflexão da noite (7 dias)',last7,7,'Noites com reflexão respondida nos últimos 7 dias: '+last7+' de 7. Pular um dia não apaga o que já foi respondido.'));
      }
      var selfDone=((state.ikigai&&state.ikigai.saved)?1:0)+((state.moat&&state.moat.saved)?1:0);
      if(selfDone)sig.push(signal('Ikigai e MOAT pessoal',selfDone,2,'Quantos dos dois você já preencheu e salvou em Sonhos: '+selfDone+' de 2.'));
      if(arr(state.dreams).length)sig.push(infoSignal('Sonhos cadastrados',arr(state.dreams).length+' sonho(s) no quadro','Contagem dos sonhos em Sonhos; o progresso de cada um fica no Quadro de sonhos.'));
      var reading=books.filter(function(b){return !b.read})[0];
      var reflToday=!!m.reflections[isoOf(now)];
      areas.push({id:'eu',name:'Eu',icon:'🌱',signals:sig,
        nextStep:!reflToday?'Responda a Reflexão da noite de hoje (leva um minuto, aqui no Meu '+year+').':
          (reading?('Continue a leitura de "'+(reading.t||'seu livro')+'".'):'Cadastre um livro, um sonho ou uma meta pessoal para cuidar de você.'),
        actionTab:reading&&reflToday?'livros':'reflexao',actionLabel:reading&&reflToday?'Abrir Livros':'Responder a Reflexão da noite'});
    })();

    areas.forEach(function(a){
      var pcts=a.signals.filter(function(s){return typeof s.pct==='number'});
      a.pct=pcts.length?Math.round(pcts.reduce(function(n,s){return n+s.pct},0)/pcts.length):null;
      a.pctCount=pcts.length;
    });
    var measured=areas.filter(function(a){return a.pct!==null});
    var neglected=null;
    measured.forEach(function(a){if(!neglected||a.pct<neglected.pct)neglected=a});
    var unmeasured=areas.filter(function(a){return a.pct===null});
    return {year:year,areas:areas,neglected:neglected,unmeasured:unmeasured};
  }


  /* Painel de um ano que já passou: só entra registro com data daquele ano
     (metas do ano, etapas concluídas nele, compromissos, gastos e reflexões
     dele). Foto atual — hábitos marcados, livros, projetos, saldo — NÃO entra,
     para o ano anterior não se misturar com o ano de hoje. */
  function historicalPanel(year){
    var goals=goalsOfYear(year);
    var byArea=function(areas){return goals.filter(function(g){return areas.indexOf(g.area)>=0})};
    var inYear=function(iso){return String(iso||'').slice(0,4)===String(year)};
    function goalSig(areas,label){
      var gs=byArea(areas);if(!gs.length)return null;
      var done=gs.filter(function(g){return g.done}).length;
      return signal(label,done,gs.length,'Metas de '+year+' nesta área: '+done+' de '+gs.length+' marcadas como concluídas.');
    }
    function stepsSig(areas){
      var total=0,done=0;
      byArea(areas).forEach(function(g){
        var st=g.focusPlan&&Array.isArray(g.focusPlan.steps)?g.focusPlan.steps:[];
        total+=st.length;
        done+=st.filter(function(x){return x.done&&inYear(x.doneAt)}).length;
      });
      if(!total)return null;
      return signal('Etapas concluídas em '+year,done,total,'Etapas dos planos de ação das metas de '+year+' concluídas dentro de '+year+': '+done+' de '+total+'. Etapa concluída em outro ano não entra aqui.');
    }
    function mk(id,name,icon,areas,extra){
      var sig=[];var a=goalSig(areas,'Metas de '+year);if(a)sig.push(a);
      var b=stepsSig(areas);if(b)sig.push(b);
      (extra||[]).forEach(function(x){if(x)sig.push(x)});
      return {id:id,name:name,icon:icon,signals:sig,
        nextStep:'Leitura de '+year+': use o que ficou registrado para planejar o ano atual, sem apagar nada.',
        actionTab:'sonhos',actionLabel:'Ver metas e sonhos'};
    }
    var famRe=/(mae|pai|familia|esposa|marido|filho|filha|irmao|irma|avo|aniversario|namorad|casamento|jantar em familia)/;
    var fam=allEvents().filter(function(e){return inYear(e.iso)&&famRe.test(normSameLen(e.text))});
    var famSig=fam.length?signal('Momentos com a família em '+year,fam.filter(function(e){return e.done}).length,fam.length,
      'Compromissos de '+year+' na Agenda com palavras como mãe, pai, família ou aniversário: '+fam.filter(function(e){return e.done}).length+' de '+fam.length+' marcados como feitos.'):null;
    var exp=arr(state.expenses).filter(function(x){return x&&inYear(x.due)});
    var expSig=exp.length?signal('Gastos de '+year+' pagos',exp.filter(function(x){return x.paid}).length,exp.length,
      'Gastos com vencimento em '+year+': '+exp.filter(function(x){return x.paid}).length+' de '+exp.length+' marcados como pagos.'):null;
    var foodDays={};
    arr(state.foodLog).forEach(function(f){if(f&&inYear(f.date))foodDays[f.date]=true});
    var foodSig=Object.keys(foodDays).length?infoSignal('Alimentação registrada em '+year,Object.keys(foodDays).length+' dia(s) com registro','Dias de '+year+' com registro de alimentação em Saúde.'):null;
    var refl=Object.keys(ensureMeu().reflections).filter(inYear).length;
    var reflSig=refl?infoSignal('Reflexões da noite em '+year,refl+' noite(s) respondida(s)','Respostas salvas com data de '+year+'; dá para reler todas na seção Reflexão deste ano.'):null;
    var areas=[
      mk('carreira','Carreira','💼',['Carreira e trabalho','Estudos']),
      mk('saude','Saúde','💪',['Saúde'],[foodSig]),
      mk('familia','Amor/Família','❤️',['Família','Relacionamentos'],[famSig]),
      mk('dinheiro','Dinheiro','💰',['Finanças'],[expSig]),
      mk('eu','Eu','🌱',['Espiritualidade','Lazer e viagens','Outra'],[reflSig])
    ];
    areas.forEach(function(a){
      var pcts=a.signals.filter(function(x){return typeof x.pct==='number'});
      a.pct=pcts.length?Math.round(pcts.reduce(function(n,x){return n+x.pct},0)/pcts.length):null;
      a.pctCount=pcts.length;
    });
    var measured=areas.filter(function(a){return a.pct!==null});
    var neglected=null;
    measured.forEach(function(a){if(!neglected||a.pct<neglected.pct)neglected=a});
    return {year:year,areas:areas,neglected:neglected,
      unmeasured:areas.filter(function(a){return a.pct===null}),historical:true};
  }

  /* ---------- Semanas do ano (ISO 8601) ---------- */
  function isoWeeksInYear(year){
    /* 28 de dezembro sempre cai na última semana ISO do ano. */
    var d=new Date(Date.UTC(year,11,28));
    var day=(d.getUTCDay()+6)%7;
    d.setUTCDate(d.getUTCDate()-day+3);
    var firstThu=new Date(Date.UTC(d.getUTCFullYear(),0,4));
    var fday=(firstThu.getUTCDay()+6)%7;
    firstThu.setUTCDate(firstThu.getUTCDate()-fday+3);
    return 1+Math.round((d-firstThu)/(7*86400000));
  }
  function isoWeekStart(year,week){
    /* Semana 1 é a que contém 4 de janeiro; começa na segunda-feira. */
    var jan4=new Date(year,0,4);
    var monday=new Date(year,0,4-((jan4.getDay()+6)%7));
    return new Date(monday.getFullYear(),monday.getMonth(),monday.getDate()+(week-1)*7);
  }
  function isoWeekOf(date){
    var d=new Date(date.getFullYear(),date.getMonth(),date.getDate());
    var day=(d.getDay()+6)%7;
    var thu=new Date(d.getFullYear(),d.getMonth(),d.getDate()-day+3);
    var year=thu.getFullYear();
    var start=isoWeekStart(year,1);
    var week=1+Math.round((new Date(d.getFullYear(),d.getMonth(),d.getDate()-day)-start)/(7*86400000));
    return {year:year,week:week};
  }
  function weekData(year,week){
    var start=isoWeekStart(year,week);
    var end=new Date(start.getFullYear(),start.getMonth(),start.getDate()+6);
    var startISO=isoOf(start),endISO=isoOf(end);
    var inWeek=function(iso){return iso>=startISO&&iso<=endISO};
    var events=allEvents().filter(function(e){return inWeek(e.iso)});
    var stepsDue=[],stepsDone=[];
    arr(state.annualGoals).concat(arr(state.moneyProjects)).forEach(function(it){
      var p=it&&it.focusPlan;
      if(p&&Array.isArray(p.steps))p.steps.forEach(function(s){
        var label=(it.title||it.name||'')+': '+(s.action||s.title||'');
        if(s.due&&inWeek(String(s.due).slice(0,10)))stepsDue.push({label:label,due:String(s.due).slice(0,10),done:!!s.done});
        if(s.done&&s.doneAt&&inWeek(String(s.doneAt).slice(0,10)))stepsDone.push({label:label,doneAt:String(s.doneAt).slice(0,10)});
      });
    });
    var m=ensureMeu();
    var reflections=Object.keys(m.reflections).filter(inWeek).length;
    var expenses=arr(state.expenses).filter(function(x){return x&&x.due&&inWeek(String(x.due).slice(0,10))});
    var done=events.filter(function(e){return e.done}).length+stepsDone.length+reflections;
    var planned=events.length+stepsDue.length;
    return {year:year,week:week,start:start,end:end,startISO:startISO,endISO:endISO,
      events:events,stepsDue:stepsDue,stepsDone:stepsDone,reflections:reflections,
      expenses:expenses,done:done,planned:planned,hasData:!!(events.length||stepsDue.length||stepsDone.length||reflections||expenses.length)};
  }

  /* ---------- Quadro visual de sonhos (mesmos sonhos, sem novo cadastro) ---------- */
  function dreamCategory(d){
    var n=normSameLen(d&&d.name);
    var rules=[
      [/casa|apartamento|imovel|moradia/,'🏠','Casa'],
      [/carro|moto|veiculo/,'🚗','Veículo'],
      [/viagem|viajar|praia|exterior|santiago|ferias/,'✈️','Viagem'],
      [/curso|faculdade|estud|livro|idioma|ingles|concurso|formacao/,'📚','Estudo'],
      [/saude|peso|treino|corrida|academia/,'💪','Saúde'],
      [/familia|filho|casamento|mae|pai/,'❤️','Família'],
      [/negocio|empresa|loja|app|sistema|projeto|trabalho|emprego|carreira/,'💼','Trabalho'],
      [/dinheiro|reserva|invest|guardar|milhao|aposentadoria/,'💰','Dinheiro']
    ];
    for(var i=0;i<rules.length;i++)if(rules[i][0].test(n))return {icon:rules[i][1],label:rules[i][2]};
    return {icon:'⭐',label:'Sonho'};
  }
  function dreamTerm(d){
    return d.term==='curto'?'Curto prazo — até 1 ano':d.term==='medio'?'Médio prazo — de 1 a 5 anos':
      d.term==='vida'?'Para vida — mais de 10 anos':'Longo prazo — de 5 a 10 anos';
  }
  function linkedGoal(d){
    if(!d)return null;
    var gs=arr(state.annualGoals);
    var g=d.annualGoalId?gs.filter(function(x){return x.id===d.annualGoalId})[0]:null;
    if(!g&&d.id)g=gs.filter(function(x){return x.linkedDreamId===d.id})[0];
    return g||null;
  }
  function dreamProgress(d){
    var g=linkedGoal(d);
    if(g){
      var f=focusSteps([g]);
      if(f.total)return {pct:Math.round(f.done/f.total*100),source:'plano',done:f.done,total:f.total,goal:g};
      if(g.done)return {pct:100,source:'meta',goal:g};
    }
    var pct=Math.max(0,Math.min(100,Math.round(+d.prog||0)));
    return {pct:pct,source:'manual',goal:g};
  }
  function dreamBoardCanvas(){
    var m=ensureMeu();
    var dreams=arr(state.dreams);
    var W=1080,padX=64,cardH=150,gap=24,top=230;
    var H=top+Math.max(1,dreams.length)*(cardH+gap)+70;
    var c=document.createElement('canvas');c.width=W;c.height=H;
    var x=c.getContext('2d');
    var grad=x.createLinearGradient(0,0,W,H);
    grad.addColorStop(0,'#0b1f3a');grad.addColorStop(1,'#274a7c');
    x.fillStyle=grad;x.fillRect(0,0,W,H);
    x.fillStyle='#ffffff';x.font='800 64px system-ui,sans-serif';
    x.fillText('Meu quadro de sonhos',padX,110);
    x.font='400 34px system-ui,sans-serif';x.fillStyle='rgba(255,255,255,.85)';
    x.fillText('O plano perfeito · '+new Date().getFullYear(),padX,165);
    if(!dreams.length){
      x.font='400 36px system-ui,sans-serif';x.fillStyle='#ffffff';
      x.fillText('Nenhum sonho cadastrado ainda.',padX,top+60);
    }
    dreams.forEach(function(d,i){
      var y=top+i*(cardH+gap);
      x.fillStyle='rgba(255,255,255,.96)';
      if(x.roundRect){x.beginPath();x.roundRect(padX,y,W-padX*2,cardH,24);x.fill()}
      else x.fillRect(padX,y,W-padX*2,cardH);
      var cat=dreamCategory(d),prog=dreamProgress(d);
      x.font='56px system-ui,sans-serif';x.fillText(cat.icon,padX+28,y+72);
      x.fillStyle='#16233a';x.font='700 38px system-ui,sans-serif';
      var name=String(d.name||'Sonho');
      while(x.measureText(name).width>W-padX*2-260&&name.length>4)name=name.slice(0,-2);
      if(name!==String(d.name||'Sonho'))name+='…';
      x.fillText(name,padX+120,y+58);
      x.font='400 30px system-ui,sans-serif';x.fillStyle='#4d5a6e';
      var sub=cat.label+' · '+dreamTerm(d)+(m.showDreamValues&&+d.cost?' · '+money(d.cost):'');
      x.fillText(sub,padX+120,y+100);
      /* barra de progresso */
      var bx=padX+120,bw=W-padX*2-260,by=y+118;
      x.fillStyle='#efe9db';x.fillRect(bx,by,bw,14);
      x.fillStyle='#b98a2f';x.fillRect(bx,by,Math.round(bw*prog.pct/100),14);
      x.fillStyle='#0b1f3a';x.font='800 36px system-ui,sans-serif';
      x.fillText(prog.pct+'%',W-padX-110,y+72);
    });
    return c;
  }
  function shareDreamBoard(msgEl){
    var canvas=dreamBoardCanvas();
    var done=function(t){if(msgEl)msgEl.textContent=t};
    if(canvas.toBlob){
      canvas.toBlob(function(blob){
        if(!blob){done('Não consegui gerar a imagem neste aparelho.');return}
        var file=null;
        try{file=new File([blob],'quadro-de-sonhos.png',{type:'image/png'})}catch(e){}
        if(file&&navigator.canShare&&navigator.canShare({files:[file]})&&navigator.share){
          navigator.share({files:[file],title:'Meu quadro de sonhos'}).then(function(){
            done('Quadro compartilhado ✓');
          }).catch(function(){downloadBlob(blob);done('Imagem baixada: quadro-de-sonhos.png')});
        }else{
          downloadBlob(blob);
          done('Imagem baixada: quadro-de-sonhos.png — valores '+(ensureMeu().showDreamValues?'visíveis porque você ligou a opção':'ocultos')+'.');
        }
      },'image/png');
    }else done('Este navegador não gera a imagem do quadro.');
    function downloadBlob(blob){
      var a=document.createElement('a');
      a.href=URL.createObjectURL(blob);a.download='quadro-de-sonhos.png';a.click();
      setTimeout(function(){URL.revokeObjectURL(a.href)},800);
    }
  }

  /* ---------- estilos ---------- */
  function ensureStyles(){
    if($('meu2027Style'))return;
    var st=document.createElement('style');st.id='meu2027Style';
    st.textContent=
    '.m27-entry{background:linear-gradient(160deg,#0b1f3a,#274a7c 70%,#8a6414);color:#eef1f6;border:1px solid rgba(212,175,90,.45)}'+
    '.m27-entry h2{color:#fff;margin:0 0 6px}.m27-entry p{color:rgba(255,255,255,.92)}'+
    '.m27-chips{display:flex;gap:8px;flex-wrap:wrap;margin:10px 0}'+
    '.m27-chip{background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.35);color:#fff;border-radius:999px;padding:5px 11px;font-size:.86rem;font-weight:700}'+
    '#meu2027Overlay{position:fixed;inset:0;background:var(--bg,#f4f6f3);z-index:9998;display:none;overflow:auto}'+
    '#meu2027Overlay.open{display:block}'+
    '.m27-wrap{max-width:880px;margin:0 auto;padding:14px 14px 60px;box-sizing:border-box}'+
    '.m27-top{position:sticky;top:0;background:var(--bg,#f4f6f3);padding:10px 0;z-index:2}'+
    '.m27-nav{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}'+
    '.m27-areas{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:12px}'+
    '.m27-area{border:1px solid var(--line,#dbe3dc);border-radius:14px;padding:14px;background:var(--card,#fff);box-sizing:border-box;min-width:0}'+
    '.m27-area h3{margin:0 0 4px}.m27-area .m27-pct{font-size:1.7rem;font-weight:800;color:var(--green,#0f6b4a)}'+
    '.m27-area.neglected{outline:2px solid var(--amber,#d97706)}'+
    '.m27-sig{margin:8px 0;font-size:.92rem}.m27-sig small{display:block;color:var(--muted,#5a6b60)}'+
    '.m27-weeks{display:grid;grid-template-columns:repeat(auto-fill,minmax(46px,1fr));gap:6px;margin:12px 0}'+
    '.m27-week{border:1px solid var(--line,#dbe3dc);background:var(--card,#fff);color:var(--ink,#14201a);border-radius:10px;padding:9px 2px;font-weight:700;cursor:pointer;position:relative;box-sizing:border-box}'+
    '.m27-week.future{opacity:.38}.m27-week.neutral{opacity:.75}'+
    '.m27-week.lit1{background:#cdeeda}.m27-week.lit2{background:#7fd6a8;color:#07301f}.m27-week.lit3{background:#0f6b4a;color:#fff}'+
    '.m27-week.current{outline:3px solid var(--amber,#d97706);outline-offset:1px}'+
    '.m27-week.selected{box-shadow:inset 0 0 0 2px var(--ink,#14201a)}'+
    '.m27-week .dot{display:block;width:6px;height:6px;border-radius:50%;background:var(--amber,#d97706);margin:3px auto 0}'+
    '.m27-dreams{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:12px}'+
    '.m27-dream{border:1px solid var(--line,#dbe3dc);border-radius:16px;padding:16px;background:linear-gradient(160deg,var(--card,#fff),var(--chip,#e8efe9));box-sizing:border-box;min-width:0;overflow-wrap:anywhere}'+
    '.m27-dream .ico{font-size:2rem}.m27-dream h3{margin:6px 0 2px}'+
    '.m27-warn{background:var(--amberbg,#fef3c7);border-radius:10px;padding:9px 12px;margin:8px 0;font-size:.92rem}'+
    '.m27-preview{border:1px dashed var(--green,#0f6b4a);border-radius:12px;padding:12px;margin-top:10px}'+
    '.m27-hist{border-top:1px dashed var(--line,#dbe3dc);padding:10px 0;overflow-wrap:anywhere}'+
    '.m27-grid2{display:grid;grid-template-columns:1fr 1fr;gap:10px}'+
    '@media(max-width:560px){.m27-grid2{grid-template-columns:1fr}.m27-wrap{padding:10px 10px 50px}}';
    document.head.appendChild(st);
  }

  function goTo(tab){
    closeOverlay();
    if(typeof goTab==='function')goTab(tab);
  }

  /* ---------- Painel da Vida (tela) ---------- */
  function painelHtml(){
    var curYear=new Date().getFullYear();
    var p=viewYear===curYear?lifePanel():historicalPanel(viewYear);
    var h='<h2>Painel da Vida'+(viewYear===curYear?'':' de '+viewYear)+'</h2>'+
      (viewYear===curYear
        ?'<p class="muted">A evolução de cada área vem só do que você já registrou no app — metas, planos de ação, hábitos, finanças, saúde, livros, agenda e reflexões. '+
         'Área sem registro mostra <strong>sem dados ainda</strong>: não é nota zero, é só falta de registro. Embaixo de cada número está, em linguagem simples, de onde ele vem.</p>'
        :'<p class="muted">Você está consultando <strong>'+viewYear+'</strong>, guardado do jeito que ficou. Aqui só entra registro com data de '+viewYear+' — metas daquele ano, etapas concluídas nele, compromissos, gastos e reflexões dele. '+
         'A foto de hoje (hábitos marcados, livros, projetos) não entra, para um ano não se misturar com o outro. Nada aqui altera o ano atual.</p>');
    if(p.neglected){
      h+='<div class="m27-warn"><strong>Área que mais '+(viewYear===curYear?'pede atenção agora':'pediu atenção em '+viewYear)+': '+p.neglected.icon+' '+esc(p.neglected.name)+' ('+p.neglected.pct+'%).</strong> '+
        (viewYear===curYear?'Próximo passo: ':'')+esc(p.neglected.nextStep)+'</div>';
    }else{
      h+='<div class="m27-warn"><strong>'+(viewYear===curYear?'Ainda não há dados para montar o painel.</strong> Comece por um passo pequeno: cadastre uma meta deste ano, um sonho ou responda a Reflexão da noite — o painel se monta sozinho a partir daí.':'Sem registros de '+viewYear+' para montar o painel daquele ano.</strong> Se você usou o app em '+viewYear+', os registros continuam nas semanas, reflexões e metas deste ano, aqui embaixo.')+'</div>';
    }
    if(p.unmeasured.length&&p.neglected){
      h+='<p class="small muted">Ainda sem dados (não é nota zero): '+p.unmeasured.map(function(a){return a.icon+' '+esc(a.name)}).join(', ')+
        '. Cadastrar o primeiro item dessas áreas já faz elas aparecerem aqui.</p>';
    }
    h+='<div class="m27-areas">';
    p.areas.forEach(function(a){
      h+='<div class="m27-area'+(p.neglected&&p.neglected.id===a.id?' neglected':'')+'" data-area="'+a.id+'">'+
        '<h3>'+a.icon+' '+esc(a.name)+'</h3>';
      if(a.pct===null){
        h+='<div class="m27-pct" style="color:var(--muted,#5a6b60);font-size:1.15rem">sem dados ainda</div>'+
          '<p class="small muted">Nada registrado nesta área por enquanto — sem porcentagem inventada.</p>';
      }else{
        h+='<div class="m27-pct">'+a.pct+'%</div>'+
          '<div class="progress"><i style="width:'+a.pct+'%"></i></div>'+
          '<p class="small muted">Média de '+a.pctCount+' sinal(is) real(is) desta área.</p>';
      }
      a.signals.forEach(function(s){
        h+='<div class="m27-sig"><strong>'+esc(s.label)+':</strong> '+
          (typeof s.pct==='number'?s.done+' de '+s.total+' ('+s.pct+'%)':esc(s.info))+
          '<small>'+esc(s.explain)+'</small></div>';
      });
      h+='<p class="small"><strong>Próximo passo:</strong> '+esc(a.nextStep)+'</p>'+
        '<button class="btn secondary" type="button" data-m27-go="'+a.actionTab+'"'+(a.prefill?' data-m27-prefill="'+esc(a.prefill)+'"':'')+'>'+esc(a.actionLabel)+'</button>'+
        '</div>';
    });
    h+='</div>';
    return h;
  }
  function bindPainel(root){
    root.querySelectorAll('[data-m27-go]').forEach(function(b){
      b.onclick=function(){
        var tab=b.getAttribute('data-m27-go');
        if(tab==='reflexao'){
          var sec=$('m27SecReflexao');
          if(sec)sec.scrollIntoView({behavior:'smooth',block:'start'});
          return;
        }
        var pre=b.getAttribute('data-m27-prefill');
        goTo(tab);
        if(pre){
          var input=document.querySelector('#panel-agenda .m27-agenda-input');
          if(input){input.value=pre;input.focus();input.scrollIntoView({behavior:'smooth',block:'center'})}
        }
      };
    });
  }

  /* ---------- Semanas do ano (tela) ---------- */
  var viewYear=new Date().getFullYear(); /* ano consultado no overlay */
  var weeksYear=viewYear;
  var weeksSelected=null; /* {year,week} */
  function semanasHtml(){
    var now=new Date();
    var total=isoWeeksInYear(weeksYear);
    var cur=isoWeekOf(now);
    if(!weeksSelected||weeksSelected.year!==weeksYear){
      weeksSelected={year:weeksYear,week:(cur.year===weeksYear?cur.week:1)};
    }
    var first=isoWeekStart(weeksYear,1);
    var h='<h2>Semanas de '+weeksYear+'</h2>'+
      '<p class="muted">'+weeksYear+' tem <strong>'+total+' semanas</strong> no padrão ISO (semana começando na segunda-feira; a semana 1 é a que contém 4 de janeiro, então ela começa em '+fmtShort(first)+'). '+
      'Semana passada acende só conforme o avanço real registrado — compromisso feito, etapa concluída, reflexão respondida. Sem registro, ela fica neutra, sem punição. '+
      'A semana atual tem a borda dourada e as futuras ficam apagadas (o pontinho indica algo já planejado). Toque numa semana para ver o período e o resumo.</p>'+
      ((weeksYear===now.getFullYear()&&cur.year!==weeksYear)?'<p class="muted">Hoje ainda é a <strong>semana '+cur.week+' de '+cur.year+'</strong> no padrão ISO — a semana 1 de '+weeksYear+' começa em '+fmtShort(first)+'. Nada se perde: toque em ‹ '+cur.year+' para ver o ano que acabou.</p>':'')+
      '<div class="row"><button class="btn secondary" type="button" data-m27-year="-1">‹ '+(weeksYear-1)+'</button>'+
      '<strong>'+weeksYear+'</strong>'+
      '<button class="btn secondary" type="button" data-m27-year="1">'+(weeksYear+1)+' ›</button></div>'+
      '<div class="m27-weeks" role="group" aria-label="Semanas do ano">';
    for(var w=1;w<=total;w++){
      var d=weekData(weeksYear,w);
      var isCurrent=cur.year===weeksYear&&cur.week===w;
      var isFuture=d.startISO>isoOf(now)&&!isCurrent;
      var ratio=d.planned?d.done/Math.max(d.planned,d.done):(d.done?1:0);
      var cls='m27-week';
      if(isCurrent)cls+=' current';
      if(isFuture)cls+=' future';
      else if(d.done>0)cls+=' lit'+(ratio>=0.66?3:ratio>=0.33?2:1);
      else cls+=' neutral';
      if(weeksSelected.week===w)cls+=' selected';
      h+='<button type="button" class="'+cls+'" data-m27-week="'+w+'" aria-label="Semana '+w+', de '+fmtShort(d.start)+' a '+fmtShort(d.end)+'">'+w+
        (isFuture&&d.planned?'<span class="dot"></span>':'')+'</button>';
    }
    h+='</div><div class="m27-week-detail">'+weekDetailHtml(weeksSelected.year,weeksSelected.week)+'</div>';
    return h;
  }
  function weekDetailHtml(year,week){
    var d=weekData(year,week);
    var now=new Date();
    var cur=isoWeekOf(now);
    var when=(cur.year===year&&cur.week===week)?'semana atual':(d.endISO<isoOf(now)?'semana passada':'semana futura');
    var h='<h3 style="margin:6px 0">Semana '+week+' de '+year+' <span class="muted small">('+when+')</span></h3>'+
      '<p class="muted" style="margin:0 0 8px">De '+fmtLong(d.startISO)+' a '+fmtLong(d.endISO)+'.</p>';
    if(!d.hasData){
      h+='<p>Nenhum registro nesta semana ainda. '+(when==='semana futura'?'Que tal planejar um compromisso na Agenda inteligente abaixo?':'Sem problema: semana sem registro fica neutra, não conta contra você.')+'</p>';
      return h;
    }
    h+='<p><strong>Feito:</strong> '+d.done+' registro(s) · <strong>Planejado:</strong> '+d.planned+' item(ns)</p>';
    if(d.events.length){
      h+='<p class="small" style="margin:6px 0"><strong>Compromissos:</strong><br>'+
        d.events.slice(0,8).map(function(e){return (e.done?'✓ ':'• ')+esc(e.text)+' <span class="muted">('+fmtDate(e.iso)+' '+pad(e.hour)+'h)</span>'}).join('<br>')+
        (d.events.length>8?'<br><span class="muted">…e mais '+(d.events.length-8)+'</span>':'')+'</p>';
    }
    if(d.stepsDue.length){
      h+='<p class="small" style="margin:6px 0"><strong>Etapas com prazo nesta semana:</strong><br>'+
        d.stepsDue.slice(0,8).map(function(s){return (s.done?'✓ ':'• ')+esc(s.label)+' <span class="muted">(até '+fmtDate(s.due)+')</span>'}).join('<br>')+'</p>';
    }
    if(d.stepsDone.length)h+='<p class="small" style="margin:6px 0"><strong>Etapas concluídas nesta semana:</strong> '+d.stepsDone.length+'</p>';
    if(d.reflections)h+='<p class="small" style="margin:6px 0"><strong>Reflexões da noite respondidas:</strong> '+d.reflections+'</p>';
    if(d.expenses.length){
      var paid=d.expenses.filter(function(x){return x.paid}).length;
      h+='<p class="small" style="margin:6px 0"><strong>Gastos vencendo:</strong> '+d.expenses.length+' ('+paid+' pago(s))</p>';
    }
    return h;
  }
  function bindSemanas(root,rerender){
    root.querySelectorAll('[data-m27-year]').forEach(function(b){
      b.onclick=function(){
        setViewYear(weeksYear+ +b.getAttribute('data-m27-year'));
      };
    });
    root.querySelectorAll('[data-m27-week]').forEach(function(b){
      b.onclick=function(){
        weeksSelected={year:weeksYear,week:+b.getAttribute('data-m27-week')};
        rerender();
      };
    });
  }

  /* ---------- Agenda inteligente (bloco reutilizável) ---------- */
  function agendaWidgetHtml(){
    return '<h2>Agenda inteligente</h2>'+
      '<p class="muted">Escreva do seu jeito, como numa mensagem: <em>"jantar com a mãe sexta 20h"</em>, <em>"dentista amanhã 9h30"</em>, <em>"reunião dia 15 às 14h"</em>. '+
      'O app entende o título, o dia e a hora, mostra uma <strong>prévia editável</strong> e só salva na Agenda depois que você confirmar. Se faltar o dia ou a data não existir, ele avisa e não salva errado.</p>'+
      '<label>Escreva o compromisso</label>'+
      '<input class="m27-agenda-input" type="text" placeholder="Ex.: dentista amanhã 9h30" autocomplete="off">'+
      '<div class="row" style="margin-top:10px"><button class="btn m27-agenda-parse" type="button">Entender e mostrar prévia</button></div>'+
      '<div class="m27-agenda-preview"></div>'+
      '<p class="small muted">O compromisso entra na aba Agenda, na hora certa. Os avisos seguem a sua preferência em Meu perfil &gt; Notificações.</p>';
  }
  function bindAgendaWidget(root,onSaved){
    var input=root.querySelector('.m27-agenda-input');
    var btn=root.querySelector('.m27-agenda-parse');
    var box=root.querySelector('.m27-agenda-preview');
    if(!input||!btn||!box)return;
    function parse(){
      var text=input.value.trim();
      if(!text){box.innerHTML='<div class="m27-warn">Escreva o compromisso primeiro — por exemplo: "dentista amanhã 9h30".</div>';input.focus();return}
      var r=parseAgendaText(text);
      var h='<div class="m27-preview"><strong>Prévia — confira e ajuste se precisar:</strong>';
      if(r.invalid)h+='<div class="m27-warn">⚠️ '+esc(r.invalid)+'</div>';
      r.warnings.forEach(function(w){h+='<div class="m27-warn">'+esc(w)+'</div>'});
      h+='<label>O quê</label><input class="m27-pv-title" type="text" value="'+esc(r.title)+'" placeholder="Título do compromisso">'+
        '<div class="m27-grid2"><div><label>Dia</label><input class="m27-pv-date" type="date" value="'+esc(r.dateISO)+'"></div>'+
        '<div><label>Hora</label><input class="m27-pv-time" type="time" value="'+esc(r.time)+'"></div></div>'+
        (r.dateISO?'<p class="small muted">Entendi: <strong>'+esc(fmtLong(r.dateISO))+' às '+esc(r.time)+'</strong>.</p>':'')+
        '<div class="row" style="margin-top:10px"><button class="btn m27-pv-save" type="button">Salvar na Agenda</button>'+
        '<button class="btn ghost m27-pv-cancel" type="button">Cancelar</button></div>'+
        '<p class="small m27-pv-msg" role="status" style="font-weight:700"></p></div>';
      box.innerHTML=h;
      var msg=box.querySelector('.m27-pv-msg');
      box.querySelector('.m27-pv-cancel').onclick=function(){box.innerHTML=''};
      box.querySelector('.m27-pv-save').onclick=function(){
        var title=box.querySelector('.m27-pv-title').value.trim();
        var date=box.querySelector('.m27-pv-date').value;
        var time=box.querySelector('.m27-pv-time').value;
        if(!title){msg.textContent='Escreva o título do compromisso para salvar.';return}
        if(!date){msg.textContent='Escolha o dia para salvar — sem dia, nada é salvo.';return}
        if(!time){msg.textContent='Escolha a hora para salvar.';return}
        var res=saveAgendaEvent(title,date,time);
        if(!res){msg.textContent='Não consegui salvar: confira título, dia e hora.';return}
        if(res.duplicate&&!box.dataset.confirmedDup){
          box.dataset.confirmedDup='1';
          msg.textContent='Já existe "'+res.text+'" nesse dia e hora. Toque em Salvar de novo se quiser duplicar mesmo assim.';
          return;
        }
        delete box.dataset.confirmedDup;
        input.value='';
        box.innerHTML='<div class="m27-preview"><strong>✓ Salvo na Agenda:</strong> '+esc(res.text)+' — '+esc(fmtLong(date))+' às '+esc(time)+'.'+
          '<div class="row" style="margin-top:8px"><button class="btn secondary m27-pv-open" type="button">Ver na Agenda</button></div></div>';
        box.querySelector('.m27-pv-open').onclick=function(){goTo('agenda')};
        toast('✓ Compromisso salvo na Agenda');
        if(onSaved)onSaved();
      };
    }
    btn.onclick=parse;
    input.addEventListener('keydown',function(e){if(e.key==='Enter'){e.preventDefault();parse()}});
  }

  /* ---------- Reflexão da noite (bloco reutilizável) ---------- */
  function reflexaoHtml(year){
    if(year&&year!==new Date().getFullYear()){
      var n=Object.keys(ensureMeu().reflections).filter(function(iso){return iso.slice(0,4)===String(year)}).length;
      return '<h2>Reflexões de '+year+'</h2>'+
        '<p class="muted">'+n+' noite(s) respondida(s) em '+year+', guardadas na sua conta. Consultar não altera nada — a reflexão de hoje continua no ano atual.</p>'+
        '<p class="small m27-refl-msg" role="status" style="font-weight:700"></p>'+
        '<div class="m27-refl-history">'+historyHtml(year)+'</div>';
    }
    var m=ensureMeu();
    var iso=todayISO();
    var q=reflectionQuestion(iso);
    var saved=m.reflections[iso];
    var skipped=!!m.skipped[iso]&&!saved;
    var h='<h2>Reflexão da noite</h2>'+
      '<p class="muted">Uma pergunta por dia, para fechar o dia com calma. A resposta fica salva na data de hoje, na sua conta — sincroniza, entra no backup JSON e você pode reler no histórico. Pode pular sem culpa.</p>'+
      '<p style="font-size:1.08rem"><strong>'+esc(q)+'</strong></p>';
    if(saved)h+='<p class="small" style="color:var(--green,#0f6b4a);font-weight:700">✓ Respondida hoje. Você pode editar a resposta abaixo — continua sendo uma só, sem duplicar.</p>';
    if(skipped)h+='<p class="small muted">Você pulou a de hoje. Se mudar de ideia, é só responder abaixo.</p>';
    h+='<textarea class="m27-refl-text" rows="3" placeholder="Escreva com suas palavras…">'+esc(saved?saved.a:'')+'</textarea>'+
      '<div class="row" style="margin-top:10px"><button class="btn m27-refl-save" type="button">'+(saved?'Salvar edição':'Salvar reflexão')+'</button>'+
      (saved?'':'<button class="btn ghost m27-refl-skip" type="button">Pular hoje</button>')+
      '<button class="btn secondary m27-refl-hist" type="button">Ver histórico</button>'+
      '</div>'+
      '<p class="small m27-refl-msg" role="status" style="font-weight:700"></p>'+
      '<div class="m27-refl-history" hidden></div>';
    return h;
  }
  function historyHtml(year){
    var m=ensureMeu();
    var dates=Object.keys(m.reflections).filter(function(iso){return !year||iso.slice(0,4)===String(year)}).sort().reverse();
    if(!dates.length)return '<p class="muted">'+(year?'Nenhuma reflexão salva em '+year+'.':'Nenhuma reflexão salva ainda. A primeira pode ser a de hoje, aqui em cima.')+'</p>';
    return dates.slice(0,60).map(function(iso){
      var r=m.reflections[iso]||{};
      return '<div class="m27-hist"><strong>'+esc(fmtLong(iso))+'</strong>'+
        '<p class="small muted" style="margin:2px 0">'+esc(r.q||'')+'</p>'+
        '<p style="margin:2px 0">'+esc(r.a||'')+'</p></div>';
    }).join('')+(dates.length>60?'<p class="small muted">Mostrando as 60 mais recentes de '+dates.length+'.</p>':'');
  }
  function bindReflexao(root,onChanged){
    var text=root.querySelector('.m27-refl-text');
    var msg=root.querySelector('.m27-refl-msg');
    var saveBtn=root.querySelector('.m27-refl-save');
    if(saveBtn)saveBtn.onclick=function(){
      if(!text.value.trim()){msg.textContent='Escreva alguma coisa ou toque em "Pular hoje".';text.focus();return}
      saveReflection(todayISO(),text.value);
      toast('✓ Reflexão salva');
      if(onChanged)onChanged();
      refreshReflexaoWidgets();
    };
    var skipBtn=root.querySelector('.m27-refl-skip');
    if(skipBtn)skipBtn.onclick=function(){
      skipReflection(todayISO());
      if(onChanged)onChanged();
      refreshReflexaoWidgets();
    };
    var histBtn=root.querySelector('.m27-refl-hist');
    var histBox=root.querySelector('.m27-refl-history');
    if(histBtn&&histBox)histBtn.onclick=function(){
      histBox.hidden=!histBox.hidden;
      if(!histBox.hidden)histBox.innerHTML=historyHtml();
      histBtn.textContent=histBox.hidden?'Ver histórico':'Esconder histórico';
    };
  }
  function refreshReflexaoWidgets(){
    document.querySelectorAll('[data-m27-reflexao]').forEach(function(box){
      var draft=box.querySelector('.m27-refl-text');
      var draftVal=draft?draft.value:null;
      var saved=ensureMeu().reflections[todayISO()];
      box.innerHTML=reflexaoHtml();
      bindReflexao(box,refreshDynamic);
      /* preserva rascunho não salvo de outra cópia do bloco */
      if(draftVal&&(!saved||draftVal!==saved.a)){
        var t=box.querySelector('.m27-refl-text');
        if(t&&document.activeElement!==t)t.value=draftVal;
      }
    });
  }

  /* ---------- Quadro de sonhos (tela) ---------- */
  function sonhosHtml(){
    var m=ensureMeu();
    if(viewYear!==new Date().getFullYear()){
      var goals=goalsOfYear(viewYear);
      var hh='<h2>Quadro e metas de '+viewYear+'</h2>'+
        '<p class="muted">As metas de '+viewYear+' e os sonhos ligados a elas, guardados para consultar. O progresso histórico conta só etapas concluídas dentro de '+viewYear+'; '+
        'progresso manual de hoje não entra aqui, para um ano não se misturar com o outro. <strong>Valores ocultos</strong>, como sempre.</p>';
      if(!goals.length)return hh+'<p>Nenhuma meta registrada em '+viewYear+'.</p>';
      hh+='<div class="m27-dreams">';
      goals.forEach(function(g){
        var dream=arr(state.dreams).filter(function(d){return d.id===g.linkedDreamId||d.annualGoalId===g.id})[0];
        var st=g.focusPlan&&Array.isArray(g.focusPlan.steps)?g.focusPlan.steps:[];
        var doneInYear=st.filter(function(x){return x.done&&String(x.doneAt||'').slice(0,4)===String(viewYear)}).length;
        var cat=dream?dreamCategory(dream):{icon:'🎯',label:g.area||'Meta'};
        hh+='<div class="m27-dream"><div class="ico" aria-hidden="true">'+cat.icon+'</div>'+
          '<h3>'+esc(g.title||'Meta')+'</h3>'+
          '<p class="small muted" style="margin:0">'+esc(g.area||'')+(dream?' · sonho: '+esc(dream.name||''):'')+'</p>'+
          (st.length?'<div class="progress" style="margin:8px 0 4px"><i style="width:'+Math.round(doneInYear/st.length*100)+'%"></i></div>'+
            '<p class="small" style="margin:0"><strong>'+doneInYear+' de '+st.length+' etapas</strong> concluídas em '+viewYear+'</p>'
           :'<p class="small" style="margin:6px 0">'+(g.done?'Marcada como concluída.':'Sem plano de ação em etapas naquele ano.')+'</p>')+
          '</div>';
      });
      return hh+'</div>';
    }
    var dreams=arr(state.dreams);
    var h='<h2>Quadro visual de sonhos</h2>'+
      '<p class="muted">Os mesmos sonhos que você cadastrou em Sonhos, num quadro bonito para olhar e compartilhar — sem cadastro duplicado. '+
      'O progresso vem do plano de ação da meta vinculada, quando existe; senão, do progresso que você ajusta aqui. '+
      '<strong>Valores ficam ocultos por padrão</strong>, inclusive na imagem exportada.</p>'+
      '<div class="row"><button class="btn secondary m27-dream-values" type="button">'+(m.showDreamValues?'🙈 Ocultar valores':'👁 Mostrar valores')+'</button>'+
      '<button class="btn m27-dream-share" type="button">Compartilhar / baixar imagem</button></div>'+
      '<p class="small m27-dream-msg" role="status" style="font-weight:700"></p>';
    if(!dreams.length){
      h+='<p>Nenhum sonho ainda. Cadastre o primeiro em Sonhos — ele aparece aqui automaticamente, com ícone, prazo e progresso.</p>'+
        '<button class="btn" type="button" data-m27-gosonhos="1">Cadastrar meu primeiro sonho</button>';
      return h;
    }
    h+='<div class="m27-dreams">';
    dreams.forEach(function(d,i){
      var cat=dreamCategory(d),prog=dreamProgress(d);
      h+='<div class="m27-dream" data-dream-idx="'+i+'"><div class="ico" aria-hidden="true">'+cat.icon+'</div>'+
        '<h3>'+esc(d.name||'Sonho')+'</h3>'+
        '<p class="small muted" style="margin:0">'+esc(cat.label)+' · '+esc(dreamTerm(d))+
        (m.showDreamValues&&+d.cost?' · '+esc(money(d.cost)):'')+'</p>'+
        (d.step?'<p class="small" style="margin:6px 0">Próxima etapa: '+esc(d.step)+'</p>':'')+
        '<div class="progress" style="margin:8px 0 4px"><i style="width:'+prog.pct+'%"></i></div>'+
        '<p class="small" style="margin:0"><strong>'+prog.pct+'%</strong> '+
        (prog.source==='plano'?'— '+prog.done+' de '+prog.total+' etapas do plano de ação da meta vinculada':
         prog.source==='meta'?'— meta vinculada concluída':
         '— progresso ajustado por você')+'</p>';
      if(prog.source==='manual'){
        h+='<label class="small">Ajustar progresso</label>'+
          '<input class="m27-dream-range" type="range" min="0" max="100" step="5" value="'+prog.pct+'" aria-label="Progresso de '+esc(d.name||'sonho')+'">';
      }
      h+='</div>';
    });
    h+='</div>';
    return h;
  }
  function bindSonhos(root,rerender){
    var msg=root.querySelector('.m27-dream-msg');
    var valuesBtn=root.querySelector('.m27-dream-values');
    if(valuesBtn)valuesBtn.onclick=function(){
      var m=ensureMeu();m.showDreamValues=!m.showDreamValues;save();rerender();
    };
    var shareBtn=root.querySelector('.m27-dream-share');
    if(shareBtn)shareBtn.onclick=function(){shareDreamBoard(msg)};
    var goBtn=root.querySelector('[data-m27-gosonhos]');
    if(goBtn)goBtn.onclick=function(){goTo('sonhos')};
    root.querySelectorAll('.m27-dream-range').forEach(function(range){
      range.addEventListener('change',function(){
        var card=range.closest('.m27-dream');
        var idx=+card.getAttribute('data-dream-idx');
        var d=arr(state.dreams)[idx];
        if(!d)return;
        d.prog=+range.value;save();
        if(typeof renderDreams==='function')renderDreams();
        rerender();
        toast('✓ Progresso do sonho atualizado');
      });
    });
  }

  /* ---------- entrada no Início + tela Meu 2027 ---------- */
  function entrySummary(){
    var cur=isoWeekOf(new Date());
    var total=isoWeeksInYear(cur.year);
    var p=lifePanel();
    var refl=!!ensureMeu().reflections[todayISO()];
    return {
      week:'Semana '+cur.week+' de '+total+(cur.year!==new Date().getFullYear()?' de '+cur.year:' do ano'),
      neglected:p.neglected?('Atenção: '+p.neglected.icon+' '+p.neglected.name+' ('+p.neglected.pct+'%)'):'Painel da Vida: sem dados ainda',
      reflection:refl?'Reflexão de hoje ✓':'Reflexão da noite pendente'
    };
  }
  function renderEntry(){
    var card=$('meu2027Entry');
    if(!card)return;
    var s=entrySummary();
    var yr=new Date().getFullYear();
    var title=card.querySelector('h2');if(title)title.textContent='Meu '+yr;
    var btn=$('meu2027Open');if(btn)btn.textContent='Abrir Meu '+yr;
    card.querySelector('.m27-chips').innerHTML=
      '<span class="m27-chip">'+esc(s.week)+'</span>'+
      '<span class="m27-chip">'+esc(s.neglected)+'</span>'+
      '<span class="m27-chip">'+esc(s.reflection)+'</span>';
  }
  function ensureEntry(){
    var panel=$('panel-inicio');
    if(!panel||$('meu2027Entry'))return;
    var card=document.createElement('div');
    card.className='card m27-entry';card.id='meu2027Entry';
    card.innerHTML='<h2>Meu '+new Date().getFullYear()+'</h2>'+
      '<p style="margin:0">Seu ano num lugar só: Painel da Vida, as semanas do ano, agenda inteligente, reflexão da noite e o quadro dos seus sonhos.</p>'+
      '<div class="m27-chips"></div>'+
      '<div class="row"><button class="btn secondary" type="button" id="meu2027Open">Abrir Meu '+new Date().getFullYear()+'</button>'+
      '<button class="btn ghost" type="button" id="meu2027OpenRefl" style="color:#fff">Reflexão da noite</button></div>';
    panel.insertBefore(card,panel.firstChild);
    $('meu2027Open').onclick=function(){openOverlay()};
    $('meu2027OpenRefl').onclick=function(){openOverlay('m27SecReflexao')};
    renderEntry();
  }
  function section(id,html){
    return '<section class="card" id="'+id+'" style="scroll-margin-top:110px">'+html+'</section>';
  }
  function renderOverlay(){
    var ov=$('meu2027Overlay');
    if(!ov)return;
    var curYear=new Date().getFullYear();
    ov.innerHTML='<div class="m27-wrap">'+
      '<div class="m27-top"><div class="row"><h2 style="margin:0">Meu '+curYear+'</h2><span class="spacer"></span>'+
      '<button class="btn secondary" type="button" id="meu2027Close">Fechar</button></div>'+
      '<div class="row" style="margin-top:8px;align-items:center"><span class="small muted">Consultar ano:</span>'+
      '<button class="btn secondary" type="button" data-m27-viewyear="-1">‹ '+(viewYear-1)+'</button>'+
      '<strong>'+viewYear+'</strong>'+
      '<button class="btn secondary" type="button" data-m27-viewyear="1"'+(viewYear>=curYear?' disabled':'')+'>'+(viewYear+1)+' ›</button>'+
      (viewYear!==curYear?'<button class="btn ghost" type="button" data-m27-viewyear="0">Voltar para '+curYear+'</button>':'')+'</div>'+
      (viewYear!==curYear?'<p class="small muted" style="margin:6px 0 0">Você está consultando <strong>'+viewYear+'</strong> — Painel, semanas, reflexões e quadro/metas daquele ano, guardados sem apagar nem misturar com '+curYear+'.</p>':'')+
      '<nav class="m27-nav" aria-label="Partes do Meu '+new Date().getFullYear()+'">'+
      ['m27SecPainel:Painel da Vida','m27SecSemanas:Semanas','m27SecAgenda:Agenda inteligente','m27SecReflexao:Reflexão','m27SecSonhos:Sonhos'].map(function(x){
        var p=x.split(':');return '<button class="btn ghost" type="button" data-m27-anchor="'+p[0]+'">'+p[1]+'</button>';
      }).join('')+'</nav></div>'+
      section('m27SecPainel',painelHtml())+
      section('m27SecSemanas',semanasHtml())+
      '<section class="card" id="m27SecAgenda" style="scroll-margin-top:110px" data-m27-agenda="1">'+agendaWidgetHtml()+'</section>'+
      '<section class="card" id="m27SecReflexao" style="scroll-margin-top:110px" '+(viewYear===curYear?'data-m27-reflexao="1"':'')+'>'+reflexaoHtml(viewYear)+'</section>'+
      section('m27SecSonhos',sonhosHtml())+
      '</div>';
    $('meu2027Close').onclick=closeOverlay;
    ov.querySelectorAll('[data-m27-viewyear]').forEach(function(b){
      b.onclick=function(){
        var d=+b.getAttribute('data-m27-viewyear');
        setViewYear(d===0?new Date().getFullYear():viewYear+d);
      };
    });
    ov.querySelectorAll('[data-m27-anchor]').forEach(function(b){
      b.onclick=function(){
        var el=$(b.getAttribute('data-m27-anchor'));
        if(el)el.scrollIntoView({behavior:'smooth',block:'start'});
      };
    });
    bindPainel($('m27SecPainel'));
    bindSemanas($('m27SecSemanas'),function(){renderSemanasSection()});
    bindAgendaWidget($('m27SecAgenda'),refreshDynamic);
    bindReflexao($('m27SecReflexao'),refreshDynamic);
    bindSonhos($('m27SecSonhos'),function(){renderSonhosSection()});
  }
  function renderSemanasSection(){
    var sec=$('m27SecSemanas');if(!sec)return;
    sec.innerHTML=semanasHtml();
    bindSemanas(sec,renderSemanasSection);
  }
  function renderSonhosSection(){
    var sec=$('m27SecSonhos');if(!sec)return;
    sec.innerHTML=sonhosHtml();
    bindSonhos(sec,renderSonhosSection);
  }
  function refreshDynamic(){
    renderEntry();
    var painel=$('m27SecPainel');
    if(painel&&$('meu2027Overlay')&&$('meu2027Overlay').classList.contains('open')){
      painel.innerHTML=painelHtml();bindPainel(painel);
      renderSemanasSection();
    }
  }
  function setViewYear(y){
    viewYear=Math.max(2020,Math.min(new Date().getFullYear(),y));
    weeksYear=viewYear;weeksSelected=null;
    var ov=$('meu2027Overlay');
    var top=ov?ov.scrollTop:0;
    renderOverlay();
    if(ov)ov.scrollTop=top;
  }
  function openOverlay(sectionId){
    viewYear=new Date().getFullYear();weeksYear=viewYear;weeksSelected=null;
    ensureOverlay();
    $('meu2027Overlay').setAttribute('aria-label','Meu '+weeksYear);
    renderOverlay();
    $('meu2027Overlay').classList.add('open');
    $('meu2027Overlay').scrollTop=0;
    if(sectionId)setTimeout(function(){
      var el=$(sectionId);
      if(el)el.scrollIntoView({behavior:'smooth',block:'start'});
    },60);
  }
  function closeOverlay(){
    var ov=$('meu2027Overlay');
    if(ov)ov.classList.remove('open');
  }
  function ensureOverlay(){
    if($('meu2027Overlay'))return;
    var ov=document.createElement('div');
    ov.id='meu2027Overlay';
    ov.setAttribute('role','dialog');
    ov.setAttribute('aria-label','Meu '+new Date().getFullYear());
    document.body.appendChild(ov);
  }

  /* ---------- integrações nas abas existentes ---------- */
  function ensureAgendaCard(){
    var panel=$('panel-agenda');
    if(!panel||panel.querySelector('[data-m27-agenda]'))return;
    var card=document.createElement('div');
    card.className='card';card.setAttribute('data-m27-agenda','1');
    card.innerHTML=agendaWidgetHtml();
    panel.insertBefore(card,panel.firstChild);
    bindAgendaWidget(card,refreshDynamic);
  }
  function ensureJornalShortcut(){
    var panel=$('panel-info');
    if(!panel)return;
    var yr=new Date().getFullYear();
    var row=$('meu2027JornalShortcut');
    if(!row){
      row=document.createElement('div');
      row.className='row';row.id='meu2027JornalShortcut';row.style.margin='0 0 12px';
      panel.insertBefore(row,panel.firstChild);
    }
    row.innerHTML='<span class="small muted">A Reflexão da noite fica no Meu '+yr+'.</span>'+
      '<button class="btn ghost" type="button" id="meu2027JornalOpen">Abrir reflexão</button>';
    $('meu2027JornalOpen').onclick=function(){openOverlay('m27SecReflexao')};
  }
  function ensureSonhosButton(){
    var bar=$('dreamFilterBar');
    if(!bar||$('meu2027SonhosBtn'))return;
    var row=document.createElement('div');
    row.className='row';row.style.margin='8px 0 0';
    row.innerHTML='<button class="btn secondary" type="button" id="meu2027SonhosBtn">Ver quadro visual de sonhos</button>'+
      '<span class="small muted">Seus sonhos num quadro bonito para compartilhar, com valores ocultos por padrão.</span>';
    bar.parentNode.insertBefore(row,bar.nextSibling);
    $('meu2027SonhosBtn').onclick=function(){
      openOverlay();
      setTimeout(function(){
        var el=$('m27SecSonhos');
        if(el)el.scrollIntoView({behavior:'smooth',block:'start'});
      },60);
    };
  }
  function ensureSobreNote(){
    var panel=$('panel-sobre');
    if(!panel||$('meu2027Sobre'))return;
    var card=panel.querySelector('.card');
    if(!card)return;
    var p=document.createElement('p');
    p.id='meu2027Sobre';
    p.innerHTML='<strong>Novidade da versão 1.29.0 — Meu 2027 (vira Meu 2028, Meu 2029… a cada ano, sem apagar o anterior):</strong> no <strong>Início</strong> fica a entrada para o Painel da Vida (Carreira, Saúde, Amor/Família, Dinheiro e Eu, só com dados reais que você registrou), as Semanas do ano, a Agenda inteligente (escreva "dentista amanhã 9h30" e confirme a prévia), a Reflexão da noite (no cartão do Início, dentro do Meu ano) e o Quadro visual de sonhos com valores ocultos por padrão.';
    card.appendChild(p);
  }
  function ensureAll(){
    ensureStyles();
    ensureMeu();
    ensureEntry();
    ensureAgendaCard();
    ensureJornalShortcut();
    ensureSonhosButton();
    ensureSobreNote();
    renderEntry();
  }

  /* mantém a entrada atualizada quando o Início é redesenhado (login, sync) */
  var origRenderInicio=typeof renderInicio==='function'?renderInicio:null;
  if(origRenderInicio){
    renderInicio=function(){origRenderInicio();ensureAll()};
  }
  var origRenderAll=typeof renderAll==='function'?renderAll:null;
  if(origRenderAll){
    renderAll=function(){origRenderAll();ensureAll()};
  }

  window.__oppMeu2027={
    parseAgendaText:parseAgendaText,
    lifePanel:lifePanel,
    historicalPanel:historicalPanel,
    setViewYear:setViewYear,
    isoWeeksInYear:isoWeeksInYear,
    isoWeekStart:isoWeekStart,
    isoWeekOf:isoWeekOf,
    weekData:weekData,
    reflectionQuestion:reflectionQuestion,
    saveReflection:saveReflection,
    reflectionsCsv:reflectionsCsv,
    dreamProgress:dreamProgress,
    dreamCategory:dreamCategory,
    dreamBoardCanvas:dreamBoardCanvas,
    saveAgendaEvent:saveAgendaEvent,
    openOverlay:openOverlay,
    ensureAll:ensureAll
  };

  ensureAll();
})();
