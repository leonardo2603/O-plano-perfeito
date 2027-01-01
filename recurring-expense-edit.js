/* ===== O plano perfeito 1.28.2 — editar gasto recorrente em todos os meses =====
   Causa do defeito: cada ocorrência já nascia vinculada à série
   (recurring/recType/recCount/recIndex/recGroup), mas a edição substituía
   só state.expenses[editingExpense] e a tela dizia "Só esta cobrança muda".
   Agora, ao editar uma cobrança recorrente, a pessoa escolhe o alcance:
   "Todos os meses" (padrão, pedido do Leonardo), "Deste mês em diante" ou
   "Só este mês" (exceção desvinculada, sem duplicar nem quebrar a série).
   Cobrança já paga nunca é reescrita em silêncio: por padrão ela é
   preservada e a mensagem informa quantas foram preservadas; só muda se a
   pessoa marcar explicitamente "Também alterar as já pagas". Os campos
   propagados são nome, forma de pagamento (desc, inclui Pix), categoria,
   valor e dia/data de vencimento (cada ocorrência mantém seu período).
   Tudo continua dentro de state.expenses: salva na conta, sincroniza e
   entra no backup JSON/CSV sem chave nova. Excluir continua excluindo só a
   cobrança clicada (fluxo atual, sem escopo) — registrado como limitação. */
(function(){
  'use strict';
  if(typeof state==='undefined'||typeof startExpenseEdit!=='function')return;
  var $=function(id){return document.getElementById(id)};
  var editingRef=null; /* objeto da ocorrência aberta para edição */

  function seriesOf(x){
    if(!x||!x.recurring||!x.recGroup)return x?[x]:[];
    return (state.expenses||[]).filter(function(o){return o&&o.recurring&&o.recGroup===x.recGroup});
  }
  function isRecurringSeries(x){return !!(x&&x.recurring&&x.recGroup&&seriesOf(x).length>1)}
  function parseISO(iso){
    var p=String(iso||'').split('-');if(p.length!==3)return null;
    var d=new Date(Date.UTC(+p[0],+p[1]-1,+p[2]));
    return isNaN(d.getTime())?null:d;
  }
  function toISO(d){
    return d.getUTCFullYear()+'-'+String(d.getUTCMonth()+1).padStart(2,'0')+'-'+String(d.getUTCDate()).padStart(2,'0');
  }
  /* Nova data da ocorrência: aplica o deslocamento feito na cobrança editada
     (mudança de dia/mês) mantendo o período de cada ocorrência. */
  function shiftedDue(occDue,oldDue,newDue,recType){
    var occ=parseISO(occDue),oldD=parseISO(oldDue),newD=parseISO(newDue);
    if(!occ||!oldD||!newD)return occDue;
    if(recType==='diario'||recType==='semanal'){
      var diff=Math.round((newD-oldD)/86400000);
      return toISO(new Date(occ.getTime()+diff*86400000));
    }
    var monthDiff=(newD.getUTCFullYear()-oldD.getUTCFullYear())*12+(newD.getUTCMonth()-oldD.getUTCMonth());
    var target=new Date(Date.UTC(occ.getUTCFullYear(),occ.getUTCMonth()+monthDiff,1));
    var last=new Date(Date.UTC(target.getUTCFullYear(),target.getUTCMonth()+1,0)).getUTCDate();
    target.setUTCDate(Math.min(newD.getUTCDate(),last));
    return toISO(target);
  }
  function scopeTargets(x,scope){
    var all=seriesOf(x);
    if(scope==='one')return [x];
    if(scope==='from'){
      return all.filter(function(o){
        if(o.recIndex!=null&&x.recIndex!=null)return o.recIndex>=x.recIndex;
        return String(o.due||'')>=String(x.due||'');
      });
    }
    return all;
  }
  function selectedScope(){
    var r=document.querySelector('input[name="gEditScope"]:checked');
    return r?r.value:'all';
  }
  function updatePaidNote(){
    var note=$('gEditScopePaidNote'),wrap=$('gEditScopePaidWrap');
    if(!note||!editingRef)return;
    var targets=scopeTargets(editingRef,selectedScope());
    var paid=targets.filter(function(o){return o.paid}).length;
    if(wrap)wrap.hidden=!(paid>0&&selectedScope()!=='one');
    if(selectedScope()==='one'){
      note.textContent='Só esta cobrança muda e ela sai da recorrência; as outras continuam como estão.';
    }else if(paid>0){
      note.textContent=paid+' cobrança(s) já paga(s) neste alcance: por padrão ela(s) fica(m) preservada(s), sem reescrever o histórico.';
    }else{
      note.textContent='Nenhuma cobrança paga neste alcance.';
    }
  }
  function ensureScopeUI(){
    if($('gEditScopeBox'))return;
    var form=$('expenseForm'),btn=$('gSubmitBtn');
    if(!form||!btn)return;
    var box=document.createElement('div');
    box.className='recurrence-box';box.id='gEditScopeBox';box.hidden=true;
    box.innerHTML=
      '<p style="margin:12px 0 6px"><strong>Este gasto é recorrente.</strong> '+
      'Onde você quer aplicar esta alteração?</p>'+
      '<label class="check-row" for="gEditScopeAll"><input type="radio" name="gEditScope" id="gEditScopeAll" value="all" checked>'+
      '<span><strong>Todos os meses</strong><small>Ajusta todas as cobranças desta recorrência.</small></span></label>'+
      '<label class="check-row" for="gEditScopeFrom"><input type="radio" name="gEditScope" id="gEditScopeFrom" value="from">'+
      '<span><strong>Deste mês em diante</strong><small>Os meses anteriores ficam como estão.</small></span></label>'+
      '<label class="check-row" for="gEditScopeOne"><input type="radio" name="gEditScope" id="gEditScopeOne" value="one">'+
      '<span><strong>Só este mês</strong><small>Esta cobrança vira exceção e sai da recorrência.</small></span></label>'+
      '<div id="gEditScopePaidWrap" hidden>'+
      '<label class="check-row" for="gEditIncludePaid"><input type="checkbox" id="gEditIncludePaid">'+
      '<span><strong>Também alterar as já pagas</strong><small>Sem marcar, cobrança paga fica preservada do jeito que foi paga.</small></span></label></div>'+
      '<p class="small" id="gEditScopePaidNote" role="status" style="margin:8px 0 0;font-weight:700"></p>';
    btn.parentElement.parentElement.insertBefore(box,btn.parentElement);
    box.querySelectorAll('input[name="gEditScope"]').forEach(function(r){
      r.addEventListener('change',updatePaidNote);
    });
  }
  function hideScopeUI(){
    var box=$('gEditScopeBox');if(box)box.hidden=true;
    var inc=$('gEditIncludePaid');if(inc)inc.checked=false;
    var all=$('gEditScopeAll');if(all)all.checked=true;
    editingRef=null;
  }

  var origStart=startExpenseEdit;
  window.startExpenseEdit=function(i){
    origStart(i);
    var x=(state.expenses||[])[i];
    ensureScopeUI();
    if(isRecurringSeries(x)){
      editingRef=x;
      var box=$('gEditScopeBox');if(box)box.hidden=false;
      var all=$('gEditScopeAll');if(all)all.checked=true;
      var inc=$('gEditIncludePaid');if(inc)inc.checked=false;
      updatePaidNote();
      var msg=$('expenseMsg');
      if(msg)msg.textContent='Editando "'+(x.name||'gasto')+'" (recorrente, cobrança '+(x.recIndex||1)+' de '+(x.recCount||seriesOf(x).length)+'): altere os campos, escolha onde aplicar e toque em Salvar alterações.';
    }else{
      hideScopeUI();
    }
  };
  var origCancel=(typeof cancelExpenseEdit==='function')?cancelExpenseEdit:null;
  if(origCancel){
    window.cancelExpenseEdit=function(){origCancel();hideScopeUI()};
  }

  function applyRecurringEdit(e){
    var x=editingRef;
    if(!x||!isRecurringSeries(x))return false;
    e.preventDefault();e.stopPropagation();
    var name=($('gName').value||'').trim();
    var payType=$('gPayType')?$('gPayType').value:'';
    var bankName=($('gBank')&&$('gBank').value||'').trim();
    var desc=(typeof expenseDescFromForm==='function')?expenseDescFromForm():'';
    var category=$('gCategory').value||'Outros';
    var value=+$('gValue').value||0;
    var due=$('gDue').value||'';
    var msg=$('expenseMsg');
    if(!name||!payType||!category||!(value>0)||!due){
      if(msg)msg.textContent='Preencha nome, forma de pagamento (dinheiro, Pix ou cartão), categoria, valor e data de vencimento.';
      return true;
    }
    if(payType==='cartao'&&!bankName){
      if(msg)msg.textContent='Você marcou Cartão: informe o nome do banco do cartão.';
      return true;
    }
    var scope=selectedScope();
    var includePaid=!!($('gEditIncludePaid')&&$('gEditIncludePaid').checked);
    var oldDue=x.due||due,recType=x.recType||'mensal';
    var targets=scopeTargets(x,scope);
    var changed=0,preservedPaid=0;
    if(scope==='from'){
      /* Divide a série: daqui em diante vira uma nova série vinculada. */
      var newGroup='rec-'+Date.now();
      var sorted=targets.slice().sort(function(a,b){
        if(a.recIndex!=null&&b.recIndex!=null)return a.recIndex-b.recIndex;
        return String(a.due||'')<String(b.due||'')?-1:1;
      });
      sorted.forEach(function(o,idx){
        o.recGroup=newGroup;o.recCount=sorted.length;o.recIndex=idx+1;
      });
    }
    targets.forEach(function(o){
      if(o.paid&&scope!=='one'&&!includePaid){preservedPaid++;return}
      o.name=name;o.desc=desc;o.category=category;o.value=value;
      o.due=(o===x)?due:shiftedDue(o.due,oldDue,due,recType);
      changed++;
    });
    if(scope==='one'){
      x.recurring=false;x.recType=null;x.recCount=null;x.recIndex=null;
      x.recExceptionFrom=x.recGroup||null;x.recGroup=null;
    }
    editingExpense=-1;
    if(typeof saveLocal==='function')saveLocal();
    var form=$('expenseForm');if(form)form.reset();
    if($('gRecCount'))$('gRecCount').value=3;
    if($('gRecType'))$('gRecType').value='mensal';
    var bf=$('gRecurrenceFields');if(bf)bf.hidden=true;
    var bk=$('gBankFields');if(bk)bk.hidden=true;
    var rc=$('gRecurring');if(rc){rc.checked=false;rc.disabled=false}
    var btn=$('gSubmitBtn');if(btn)btn.textContent='Anotar gasto';
    var cb=$('gCancelEdit');if(cb)cb.hidden=true;
    hideScopeUI();
    if(typeof renderExpenses==='function')renderExpenses();
    if(typeof finCalc==='function')finCalc();
    var scopeLabel=scope==='all'?'todos os meses':(scope==='from'?'deste mês em diante':'só este mês');
    var text='Pronto: gasto "'+name+'" atualizado ('+scopeLabel+'): '+changed+' cobrança(s) alterada(s)'+
      (preservedPaid?(', '+preservedPaid+' já paga(s) preservada(s)'):'')+'.';
    if(msg)msg.textContent=text;
    if(typeof showAddToast==='function')showAddToast('✓ Gasto recorrente atualizado ('+scopeLabel+')');
    return true;
  }
  /* Captura no documento: roda antes do submit original do formulário,
     que só alterava a cobrança aberta. Fora de edição recorrente, não
     interfere em nada (criar, editar gasto comum, outros formulários). */
  document.addEventListener('submit',function(e){
    if(e.target&&e.target.id==='expenseForm'&&editingRef&&isRecurringSeries(editingRef)){
      applyRecurringEdit(e);
    }
  },true);
  ensureScopeUI();
})();
