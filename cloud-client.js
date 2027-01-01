/* ===== O plano perfeito — conta e sincronização na nuvem (1.26.5) =====
   A conta agora vive na nuvem: login e senha valem em qualquer aparelho e os
   dados acompanham. O aparelho guarda uma cópia local (funciona offline) e
   sincroniza quando há conexão. Conflito: por chave de dados, vence o
   salvamento mais recente. Quem já usava só neste aparelho migra na primeira
   entrada: os dados locais sobem para a conta, sem apagar nada. */
(function () {
  'use strict';
  var rawSet = localStorage.setItem.bind(localStorage);
  var rawRemove = localStorage.removeItem.bind(localStorage);
  var applyingRemote = false;
  var pushTimer = null;
  var lastPull = 0;
  var cloudUser = null; // {login,name,isOwner}

  function $(id) { return document.getElementById(id); }
  function currentLogin() {
    try { return (window.state && state.profile && state.profile.login) || ''; } catch (e) { return ''; }
  }
  /* Normalização única do login (1.26.3), igual à do servidor: contas
     antigas podiam ter espaço/acento/maiúscula ("@leonardo assis"). A chave
     na nuvem vira "leonardo.assis"; digitar com espaço, ponto ou maiúscula
     entra na mesma conta. */
  function normalizeLogin(v) {
    return String(v || '').trim().replace(/^@+/, '').normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/[^a-z0-9._-]+/g, '.').replace(/\.{2,}/g, '.')
      .replace(/^[._-]+|[._-]+$/g, '').slice(0, 40).replace(/[._-]+$/g, '');
  }
  function validLogin(login) { return /^[a-z0-9._-]{3,40}$/.test(login || ''); }
  function tokenKey(login) { return 'opp_cloud_token_' + login; }
  function metaKey(login) { return 'opp_sync_meta_' + login; }
  /* O token fica guardado no login normalizado (leonardo.assis), mas o
     perfil neste aparelho pode ainda mostrar o login antigo com espaço
     ("leonardo assis"). Sem esta busca na forma normalizada, sincronizar,
     trocar a senha e o painel do dono não achavam a sessão e sumiam em
     silêncio (caso dele em 28/12: conta sincronizada, painel invisível). */
  function getToken(login) {
    try {
      var t = localStorage.getItem(tokenKey(login));
      if (t) return t;
      var norm = normalizeLogin(login);
      return norm && norm !== login ? localStorage.getItem(tokenKey(norm)) : null;
    } catch (e) { return null; }
  }
  function loadMeta(login) {
    try { return JSON.parse(localStorage.getItem(metaKey(login)) || 'null') || { keys: {}, lastSync: 0, everSynced: false }; }
    catch (e) { return { keys: {}, lastSync: 0, everSynced: false }; }
  }
  function saveMeta(login, meta) { try { rawSet(metaKey(login), JSON.stringify(meta)); } catch (e) {} }
  function syncable(key, login) {
    return !!login && /^opp_[a-z0-9_.]+$/.test(key) /* login normalizado pode ter ponto */ && key.slice(-(login.length + 1)) === '_' + login &&
      key.indexOf('opp_sync_meta_') !== 0 && key.indexOf('opp_cloud_token_') !== 0 &&
      key.indexOf('opp_backup_pre_sync_') !== 0;
  }
  function localKeys(login) {
    var out = [];
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i);
      if (k && syncable(k, login)) out.push(k);
    }
    return out;
  }
  function api(action, args, token) {
    var ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, 20000) : null;
    return fetch('/api/actions', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: action, args: args || {}, token: token || null }),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) { if (timer) clearTimeout(timer); return r; },
            function (e) { if (timer) clearTimeout(timer); throw e; }).then(function (r) {
      return r.json().catch(function () { throw new Error('resposta inválida'); }).then(function (body) {
        if (!body.ok) { var e = new Error(body.error || 'Algo deu errado.'); e.code = body.code; throw e; }
        return body.result;
      });
    });
  }
  var lastFeedbackAt = 0;
  function setStatus(text) {
    var el = $('cloudSyncStatus');
    if (el) {
      el.textContent = text;
      el.style.background = ''; el.style.border = ''; el.style.padding = '';
      el.style.borderRadius = '';
    }
    var m = $('cloudActivateMsg');
    if (m) m.textContent = '';
  }
  /* Feedback que a pessoa VÊ (1.26.4): mensagem em destaque no estado E
     colada no botão de ativação, com rolagem até ela. Antes a mensagem
     ficava acima da área visível, o botão não mudava nada durante a
     chamada e atualizações automáticas de estado apagavam o resultado —
     a pessoa tocava e "nada acontecia". */
  function showFeedback(text, kind) {
    lastFeedbackAt = Date.now();
    var el = $('cloudSyncStatus');
    if (el) {
      el.textContent = text;
      el.style.background = kind === 'erro' ? '#fdecea' : (kind === 'ok' ? '#e6f4ea' : '#fff8e1');
      el.style.border = '2px solid ' + (kind === 'erro' ? '#c62828' : (kind === 'ok' ? '#2e7d32' : '#f9a825'));
      el.style.padding = '10px 12px'; el.style.borderRadius = '10px';
    }
    var m = $('cloudActivateMsg');
    if (m) {
      m.textContent = text;
      m.style.background = kind === 'erro' ? '#fdecea' : (kind === 'ok' ? '#e6f4ea' : '#fff8e1');
      m.style.border = '2px solid ' + (kind === 'erro' ? '#c62828' : (kind === 'ok' ? '#2e7d32' : '#f9a825'));
      m.style.padding = '10px 12px'; m.style.borderRadius = '10px';
    }
    var box = $('cloudActivateBox');
    var target = (m && box && box.style.display !== 'none') ? m : (el || m);
    try { if (target && target.scrollIntoView) target.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {}
  }
  function setBusy(btn, busy, busyText) {
    if (!btn) return;
    try {
      if (busy) {
        if (!btn.dataset) btn.dataset = {};
        if (btn.dataset.origText == null && btn.textContent) btn.dataset.origText = btn.textContent;
        btn.disabled = true; btn.textContent = busyText; btn.style.opacity = '0.65';
      } else {
        btn.disabled = false;
        if (btn.dataset && btn.dataset.origText) btn.textContent = btn.dataset.origText;
        btn.style.opacity = '';
      }
    } catch (e) {}
  }
  function hasCloudToken(login) {
    return !!(login && (getToken(login) || getToken(normalizeLogin(login))));
  }
  function refreshIdentity(login) {
    var el = $('cloudLoginShow');
    if (el) el.textContent = login ? '@' + login : '';
    var note = $('cloudLoginNote');
    if (note) {
      var norm = normalizeLogin(login);
      note.textContent = (login && norm && norm !== login)
        ? 'Seu login na nuvem será @' + norm + ' — você pode entrar digitando com espaço ou com ponto, é a mesma conta.'
        : '';
      note.style.display = note.textContent ? 'block' : 'none';
    }
    var warn = $('cloudLocalWarn');
    if (warn) warn.style.display = (login && !hasCloudToken(login)) ? 'block' : 'none';
  }
  function statusIdle(login) {
    refreshIdentity(login);
    // Não apaga um resultado que a pessoa acabou de receber (sucesso/erro
    // da ativação) só porque uma sincronização automática passou por aqui.
    if (Date.now() - lastFeedbackAt < 120000) return;
    var meta = loadMeta(login);
    var dirty = Object.keys(meta.keys).filter(function (k) { return meta.keys[k].dirty; }).length;
    if (!hasCloudToken(login)) { setStatus('Conta só neste aparelho ainda. Toque em "Sincronizar agora" e confirme sua senha para ativar a nuvem — ou, se não lembra a senha, crie uma nova aqui embaixo, sem sair da conta.'); return; }
    if (dirty) setStatus('Há alterações esperando conexão para sincronizar (' + dirty + ').');
    else if (meta.lastSync) setStatus('Sincronizado com a nuvem em ' + new Date(meta.lastSync).toLocaleString('pt-BR') + '.');
    else setStatus('Sua conta já está na nuvem e sincronizada neste aparelho. Seu login é @' + login + '.');
  }

  /* Marca alterações locais para subir (vale para dados principais e jogos,
     porque tudo salva em chaves opp_*_<login>). */
  localStorage.setItem = function (key, value) {
    rawSet(key, value);
    if (applyingRemote) return;
    var login = currentLogin();
    if (login && syncable(key, login)) {
      var meta = loadMeta(login);
      meta.keys[key] = { ts: Date.now(), dirty: true };
      saveMeta(login, meta);
      schedulePush();
    }
  };
  localStorage.removeItem = function (key) {
    rawRemove(key);
    if (applyingRemote) return;
    var login = currentLogin();
    if (login && syncable(key, login)) {
      var meta = loadMeta(login);
      meta.keys[key] = { ts: Date.now(), dirty: true, deleted: true };
      saveMeta(login, meta);
      schedulePush();
    }
  };

  function schedulePush() {
    if (pushTimer) clearTimeout(pushTimer);
    pushTimer = setTimeout(function () { pushDirty().catch(function () {}); }, 1500);
  }

  function pushDirty() {
    var login = currentLogin();
    var token = login && getToken(login);
    if (!login || !token) return Promise.resolve(false);
    var meta = loadMeta(login);
    var items = [];
    Object.keys(meta.keys).forEach(function (k) {
      var m = meta.keys[k];
      if (!m.dirty) return;
      var v = m.deleted ? null : localStorage.getItem(k);
      if (v !== null && v.length > 2000000) return; // grande demais: fica só local
      items.push({ key: k, value: v, updatedAt: m.ts });
    });
    if (!items.length) { statusIdle(login); return Promise.resolve(true); }
    return api('push', { items: items }, token).then(function (res) {
      var meta2 = loadMeta(login);
      (res.accepted || []).forEach(function (k) { if (meta2.keys[k]) meta2.keys[k].dirty = false; });
      meta2.lastSync = Date.now(); meta2.everSynced = true;
      saveMeta(login, meta2);
      statusIdle(login);
      return true;
    }).catch(function (e) {
      if (e.code === 'SESSION_EXPIRED') setStatus('Sessão da nuvem expirada. Saia e entre de novo para sincronizar.');
      else statusIdle(login);
      throw e;
    });
  }

  function applyRemote(login, items) {
    var meta = loadMeta(login);
    var changed = false;
    applyingRemote = true;
    try {
      items.forEach(function (item) {
        var local = meta.keys[item.key];
        var localTs = local ? local.ts : 0;
        if (item.updated_at >= localTs) {
          if (localStorage.getItem(item.key) !== item.value) { rawSet(item.key, item.value); changed = true; }
          meta.keys[item.key] = { ts: item.updated_at, dirty: false };
        }
      });
    } finally { applyingRemote = false; }
    meta.lastSync = Date.now(); meta.everSynced = true;
    saveMeta(login, meta);
    return changed;
  }

  function refreshAppData(login) {
    try {
      loadDataFor(login); recomputePrefs(); applyName(); renderAll();
      if (typeof renderTaste === 'function') renderTaste();
      if (typeof renderPersonal === 'function') renderPersonal();
    } catch (e) {}
  }

  /* Primeira sincronização / migração: junta o que está no aparelho com o que
     está na nuvem. Se os dois lados têm dados e este aparelho nunca sincronizou,
     pergunta qual vale e guarda uma cópia local de segurança antes de trocar. */
  function syncNow(interactive) {
    var login = currentLogin();
    var token = login && getToken(login);
    if (!login) { if (interactive) showFeedback('Entre na sua conta para sincronizar.', 'erro'); return Promise.resolve(false); }
    if (!token) { if (interactive) showActivate(); else statusIdle(login); return Promise.resolve(false); }
    if (interactive) { setBusy($('cloudSyncBtn'), true, 'Sincronizando…'); showFeedback('Sincronizando com a nuvem…', 'info'); }
    else setStatus('Sincronizando com a nuvem…');
    return api('pull', {}, token).then(function (res) {
      lastPull = Date.now();
      var items = res.items || [];
      var meta = loadMeta(login);
      var local = localKeys(login);
      var serverKeys = {};
      items.forEach(function (i) { serverKeys[i.key] = i; });
      var mainKey = 'opp_data_v1_' + login;
      var localMain = localStorage.getItem(mainKey);
      var serverMain = serverKeys[mainKey];
      if (!meta.everSynced && serverMain && localMain && serverMain.value !== localMain) {
        var useCloud = true;
        if (interactive) {
          useCloud = window.confirm(
            'Encontrei dados na nuvem e dados diferentes neste aparelho para a conta @' + login + '.\n\n' +
            'OK = usar os dados da nuvem (os deste aparelho ficam guardados numa cópia de segurança local).\n' +
            'Cancelar = enviar os dados deste aparelho para a nuvem, por cima dos de lá.');
        }
        try { rawSet('opp_backup_pre_sync_' + login, localMain); } catch (e) {}
        if (useCloud) {
          applyRemote(login, items);
          refreshAppData(login);
        } else {
          var m2 = loadMeta(login);
          local.forEach(function (k) { m2.keys[k] = { ts: Date.now(), dirty: true }; });
          saveMeta(login, m2);
        }
      } else {
        var changed = applyRemote(login, items);
        // O que existe só neste aparelho sobe (migração de quem já usava).
        var m3 = loadMeta(login);
        local.forEach(function (k) {
          if (!serverKeys[k] && !(m3.keys[k] && !m3.keys[k].dirty && m3.everSynced)) {
            if (!m3.keys[k] || m3.keys[k].dirty) m3.keys[k] = { ts: (m3.keys[k] && m3.keys[k].ts) || Date.now(), dirty: true };
          }
        });
        saveMeta(login, m3);
        if (changed) refreshAppData(login);
      }
      return pushDirty().then(function () {
        if (interactive) {
          setBusy($('cloudSyncBtn'), false);
          showFeedback('Sincronizado com a nuvem ✓ em ' + new Date().toLocaleString('pt-BR') + '. Seu login é @' + login + '.', 'ok');
        } else statusIdle(login);
        return true;
      });
    }).catch(function (e) {
      var text;
      if (e.code === 'SESSION_EXPIRED') text = 'Sessão da nuvem expirada. Saia e entre de novo para sincronizar.';
      else if (e.code) text = 'Não consegui sincronizar: ' + e.message;
      else text = 'Sem internet agora: nada foi perdido, os dados continuam neste aparelho e sincronizam quando a conexão voltar.';
      if (interactive) { setBusy($('cloudSyncBtn'), false); showFeedback(text, 'erro'); }
      else setStatus(text);
      return false;
    });
  }

  function mirrorLocalAccount(name, login, password) {
    var acc = loadAccounts();
    var salt = 's' + Math.random().toString(36).slice(2, 8);
    var prev = acc[login] || {};
    acc[login] = {
      name: name, login: login, salt: salt, hash: hashPw(salt + '::' + password),
      reloginDays: prev.reloginDays == null ? 7 : prev.reloginDays, lastAccess: Date.now()
    };
    saveAccounts(acc);
    return acc[login];
  }
  function findLocalAccount(login) {
    var acc = loadAccounts();
    if (acc[login]) return acc[login];
    var norm = normalizeLogin(login);
    var keys = Object.keys(acc);
    for (var i = 0; i < keys.length; i++) {
      if (normalizeLogin(keys[i]) === norm) return acc[keys[i]];
    }
    return null;
  }
  function localAccountOk(login, password) {
    var a = findLocalAccount(login);
    return a && a.hash === hashPw(a.salt + '::' + password) ? a : null;
  }
  /* Copia conta/dados locais de um login antigo ("leonardo assis") para a
     forma normalizada ("leonardo.assis"), sem apagar o original: as chaves
     antigas ficam como cópia de segurança neste aparelho. Se já houver dado
     diferente na forma nova, ele é guardado em opp_backup_pre_sync_* antes
     de qualquer troca (ou preservado, quando overwrite=false). */
  function migrateLocalIdentity(oldLogin, newLogin, overwrite) {
    if (!oldLogin || !newLogin || oldLogin === newLogin) return;
    var snapshot = [];
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i);
      if (k) snapshot.push(k);
    }
    snapshot.forEach(function (key) {
      if (key.slice(-(oldLogin.length + 1)) !== '_' + oldLogin) return;
      if (key.indexOf('opp_cloud_token_') === 0 || key.indexOf('opp_sync_meta_') === 0) return;
      var newKey = key.slice(0, key.length - oldLogin.length) + newLogin;
      var value = localStorage.getItem(key);
      var existing = localStorage.getItem(newKey);
      if (existing !== null && existing !== value) {
        if (!overwrite) return;
        try { rawSet('opp_backup_pre_sync_' + newLogin + '_' + newKey.replace(/^opp_/, ''), existing); } catch (e) {}
      }
      if (key === 'opp_data_v1_' + oldLogin && value) {
        try {
          var parsed = JSON.parse(value);
          if (parsed && parsed.profile) { parsed.profile.login = newLogin; value = JSON.stringify(parsed); }
        } catch (e) {}
      }
      try { rawSet(newKey, value); } catch (e) {}
    });
    var oldToken = getToken(oldLogin);
    if (oldToken && !getToken(newLogin)) { try { rawSet(tokenKey(newLogin), oldToken); } catch (e) {} }
    var meta = loadMeta(oldLogin);
    if (meta && Object.keys(meta.keys || {}).length && !localStorage.getItem(metaKey(newLogin))) {
      var moved = { keys: {}, lastSync: meta.lastSync || 0, everSynced: !!meta.everSynced };
      Object.keys(meta.keys).forEach(function (key) {
        var nk = key.slice(-(oldLogin.length + 1)) === '_' + oldLogin
          ? key.slice(0, key.length - oldLogin.length) + newLogin : key;
        moved.keys[nk] = meta.keys[key];
      });
      saveMeta(newLogin, moved);
    }
  }
  function enterCloud(result, password, interactive) {
    cloudUser = result.user;
    var legacy = findLocalAccount(result.user.login);
    if (legacy && legacy.login && legacy.login !== result.user.login) {
      migrateLocalIdentity(legacy.login, result.user.login, false);
    }
    try { rawSet(tokenKey(result.user.login), result.token); } catch (e) {}
    var acc = mirrorLocalAccount(result.user.name, result.user.login, password);
    enterApp(acc);
    buildCloudCard();
    return syncNow(interactive).then(function () { saveLocal(); return pushDirty().catch(function () {}); });
  }

  function msg(text) { var m = $('authMsg'); if (m) m.textContent = text; }

  /* Cadastro: cria a conta na nuvem (e migra dados locais se já existiam
     neste aparelho com o mesmo login). Sem internet, cria só local e a
     migração acontece na primeira entrada com conexão. */
  document.addEventListener('submit', function (e) {
    if (e.target.id !== 'registerForm' && e.target.id !== 'loginForm') return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.target.id === 'registerForm') {
      var name = $('regName').value.trim(), rawLogin = $('regLogin').value.trim();
      var login = normalizeLogin(rawLogin);
      var pw = $('regPass').value, pw2 = $('regPass2').value;
      if (name.length < 2) return msg('Me conta seu nome com pelo menos 2 letras, para eu falar com você do jeito certo.');
      if (!validLogin(login)) return msg('Crie um login com pelo menos 3 caracteres. Espaço vira ponto: leonardo assis entra como @leonardo.assis.');
      if (rawLogin.replace(/^@+/, '').toLowerCase() !== login && typeof window.confirm === 'function' &&
          !window.confirm('Seu login na nuvem será @' + login + ' — espaço vira ponto e acento sai. Você poderá entrar digitando do seu jeito ou com ponto, é a mesma conta.\n\nContinuar com @' + login + '?')) {
        return msg('Nada foi criado. Ajuste o login e tente de novo.');
      }
      if (pw.length < 4) return msg('Sua senha precisa de pelo menos 4 caracteres.');
      if (pw !== pw2) return msg('As senhas não conferem. Confira e tente de novo.');
      msg('Criando sua conta na nuvem…');
      api('register', { name: name, login: login, password: pw }).then(function (result) {
        return enterCloud(result, pw, true);
      }).catch(function (err) {
        if (err.code === 'LOGIN_EXISTS') return msg('Esse login já existe na nuvem. Toque em "Entrar com meu login" e use a sua senha.');
        if (err.code) return msg(err.message);
        // Sem conexão: conta local por enquanto.
        if (findLocalAccount(login)) return msg('Esse login já existe neste aparelho. Tente entrar com ele.');
        var a = mirrorLocalAccount(name, login, pw);
        enterApp(a); saveLocal(); buildCloudCard();
        msg('');
        setStatus('Sem internet agora: conta criada neste aparelho. Na primeira entrada com conexão, ela sobe para a nuvem.');
      });
    } else {
      var login2 = normalizeLogin($('logLogin').value), pw3 = $('logPass').value;
      if (!login2 || !pw3) return msg('Confira o login e a senha.');
      msg('Entrando…');
      api('login', { login: login2, password: pw3 }).then(function (result) {
        return enterCloud(result, pw3, true);
      }).catch(function (err) {
        if (err.code === 'USER_NOT_FOUND') {
          // Conta antiga só neste aparelho: migra para a nuvem com o mesmo login/senha.
          var local = localAccountOk(login2, pw3);
          if (local) {
            msg('Conta encontrada neste aparelho. Levando ela e os seus dados para a nuvem como @' + login2 + '…');
            if (local.login && local.login !== login2) migrateLocalIdentity(local.login, login2, true);
            return api('register', { name: local.name, login: login2, password: pw3 })
              .then(function (result) { return enterCloud(result, pw3, true); })
              .catch(function (e2) { msg(e2.message || 'Não consegui migrar agora. Tente de novo.'); });
          }
          return msg('Não encontrei esse login. Confira o login ou crie uma conta.');
        }
        if (err.code === 'WRONG_PASSWORD') {
          if (localAccountOk(login2, pw3)) return msg('Já existe uma conta na nuvem com o login @' + login2 + ', mas com outra senha. Se ela for sua, entre com a senha da nuvem ou use "Esqueci minha senha". Se não for, entre na conta deste aparelho sem internet e, em Meu perfil > Segurança, ative a nuvem escolhendo outro login — seus dados vão junto.');
          return msg('Senha incorreta. Tente de novo — ou use "Esqueci minha senha".');
        }
        if (err.code) return msg(err.message);
        // Sem conexão: entra com a conta local deste aparelho.
        var local2 = localAccountOk(login2, pw3);
        if (local2) {
          if (local2.login && local2.login !== login2) {
            migrateLocalIdentity(local2.login, login2, true);
            local2 = mirrorLocalAccount(local2.name, login2, pw3);
          }
          enterApp(local2); buildCloudCard(); statusIdle(login2); return;
        }
        msg('Sem internet e sem conta neste aparelho com esse login. Conecte-se para entrar na sua conta da nuvem.');
      });
    }
  }, true);

  /* Sair: encerra a sessão da nuvem neste aparelho (dados locais ficam). */
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('#logoutBtn,#drawerLogout,#profileLogout');
    if (!t) return;
    var login = currentLogin();
    var token = login && getToken(login);
    if (token) api('logout', {}, token).catch(function () {});
    if (login) { try { rawRemove(tokenKey(login)); } catch (err) {} }
    cloudUser = null;
  }, true);

  /* Nome trocado no app também atualiza na nuvem. */
  document.addEventListener('click', function (e) {
    if (e.target.id !== 'saveNameBtn') return;
    setTimeout(function () {
      var login = currentLogin(); var token = login && getToken(login);
      if (token && state.profile.name) api('updateName', { name: state.profile.name }, token).catch(function () {});
    }, 300);
  });

  window.addEventListener('online', function () { syncNow(false); });
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && currentLogin() && Date.now() - lastPull > 60000) syncNow(false);
  });
  setInterval(function () { if (currentLogin()) pushDirty().catch(function () {}); }, 30000);

  /* ---- Esqueci minha senha: código liberado pelo suporte (Leonardo) ---- */
  function buildForgot() {
    var fb = $('forgotBox');
    if (!fb || $('cloudRecoveryForm')) return;
    fb.innerHTML =
      '<p class="small" style="margin-top:0"><strong>Esqueceu a senha?</strong> Peça um <strong>código de novo acesso</strong> ao suporte do app (Leonardo). Com o código, você cria uma senha nova aqui e os seus dados continuam os mesmos, em qualquer aparelho.</p>' +
      '<div id="cloudRecoveryForm">' +
      '<label>Seu login</label><input id="recLogin" autocomplete="username" placeholder="O login da sua conta">' +
      '<label>Código de novo acesso</label><input id="recCode" placeholder="Ex.: OPP-1A2B3C4D" style="text-transform:uppercase">' +
      '<label>Nova senha</label><input id="recPass" type="password" autocomplete="new-password" placeholder="Mínimo de 4 caracteres">' +
      '<div style="margin-top:12px"><button class="btn" type="button" id="recBtn" style="width:100%">Usar código e entrar</button></div></div>';
    $('recBtn').addEventListener('click', function () {
      var login = normalizeLogin($('recLogin').value);
      var code = $('recCode').value.trim().toUpperCase();
      var pw = $('recPass').value;
      if (!login || !code || pw.length < 4) return msg('Confira login, código e nova senha (mínimo de 4 caracteres) — nada foi alterado.');
      var rbtn = $('recBtn'); setBusy(rbtn, true, 'Conferindo o código…');
      msg('Conferindo o código…');
      api('redeemRecovery', { login: login, code: code, newPassword: pw })
        .then(function (result) { setBusy(rbtn, false); return enterCloud(result, pw, true); })
        .catch(function (err) { setBusy(rbtn, false); msg(err.code ? 'Não consegui usar o código: ' + err.message : 'Sem internet agora: nada foi alterado. Tente de novo quando conectar.'); });
    });
  }

  /* ---- Ativar a nuvem numa conta antiga só-local (botão Sincronizar agora) ----
     Feedback em TODAS as etapas (1.26.4): botão mostra "Ativando a nuvem…"
     e desabilita, sucesso/erro aparecem em destaque colados no botão com
     rolagem até a mensagem, campo vazio/curto avisa na hora. Ativar de novo
     numa conta que já está na nuvem reconhece e sincroniza, sem erro. */
  var activating = false;
  function showActivate() {
    var box = $('cloudActivateBox');
    if (box) {
      box.style.display = 'block';
      var norm = normalizeLogin(currentLogin());
      showFeedback('Para ativar a nuvem, digite a senha da sua conta no campo abaixo e toque em "Ativar a nuvem e sincronizar". Seu login na nuvem será @' + norm + ' — você pode entrar digitando com espaço ou com ponto, é a mesma conta. Os dados deste aparelho sobem sem apagar nada.', 'info');
      try { if (box.scrollIntoView) box.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {}
      var inp = $('cloudActivatePass'); if (inp) inp.focus();
    } else {
      showFeedback('Conta só neste aparelho ainda. Saia e entre de novo com internet para ativar a nuvem.', 'erro');
    }
  }
  function activateCloud() {
    var login = currentLogin();
    var btn = $('cloudActivateBtn');
    var pw = ($('cloudActivatePass') || {}).value || '';
    var altRaw = (($('cloudAltLogin') || {}).value || '').trim();
    if (activating) { showFeedback('Já estou ativando a nuvem… espera um instante que eu te mostro o resultado aqui.', 'info'); return Promise.resolve(false); }
    if (!login) { showFeedback('Entre na sua conta para ativar a nuvem.', 'erro'); return Promise.resolve(false); }
    // Já está na nuvem (tentativa anterior deu certo): reconhece e sincroniza.
    if (hasCloudToken(login) && !altRaw) {
      showFeedback('Sua conta já está na nuvem ✓ Sincronizando agora para confirmar…', 'info');
      return syncNow(true).then(function (ok) {
        if (ok) showFeedback('Sua conta já está na nuvem e sincronizada ✓ Sincronizado em ' + new Date().toLocaleString('pt-BR') + '. Seu login é @' + normalizeLogin(login) + ' — pode entrar digitando com espaço ou com ponto.', 'ok');
        return ok;
      });
    }
    if (!pw) {
      showFeedback('Falta a senha: digite a senha da sua conta no campo acima do botão e toque de novo em "Ativar a nuvem e sincronizar".', 'erro');
      var inp0 = $('cloudActivatePass'); if (inp0) inp0.focus();
      return Promise.resolve(false);
    }
    if (pw.length < 4) {
      showFeedback('Essa senha é curta demais (mínimo de 4 caracteres). Confira a senha que você definiu e tente de novo — nada foi alterado.', 'erro');
      var inp1 = $('cloudActivatePass'); if (inp1) inp1.focus();
      return Promise.resolve(false);
    }
    var local = localAccountOk(login, pw);
    if (!local) {
      showFeedback('Senha incorreta para a conta deste aparelho — nada foi alterado e a nuvem ainda não foi ativada. Confira a senha nova que você definiu; se não lembrar, crie outra aqui embaixo em "Esqueci minha senha", sem sair da conta.', 'erro');
      return Promise.resolve(false);
    }
    // Login da nuvem: o seu, só com espaço virando ponto (leonardo assis ->
    // leonardo.assis). Campo alternativo só entra se esse login já for de
    // outra conta na nuvem (colisão): aí ele escolhe outro, dados vão junto.
    var target = altRaw ? normalizeLogin(altRaw) : normalizeLogin(login);
    if (!validLogin(target)) { showFeedback('Esse login precisa de pelo menos 3 caracteres. Espaço vira ponto: leonardo assis entra como @leonardo.assis.', 'erro'); return Promise.resolve(false); }
    var acc = loadAccounts();
    if (target !== login && acc[target] && normalizeLogin(target) !== normalizeLogin(login)) {
      showFeedback('Já existe outra conta neste aparelho com o login @' + target + '. Escolha outro login no campo abaixo para ativar a nuvem sem misturar os dados — nada foi apagado.', 'erro');
      showAltLogin();
      return Promise.resolve(false);
    }
    activating = true;
    setBusy(btn, true, 'Ativando a nuvem…');
    showFeedback('Ativando a nuvem como @' + target + ' e subindo os seus dados… não feche o app.', 'info');
    function done(ok) { activating = false; setBusy(btn, false); return ok; }
    function collision() {
      showFeedback('Já existe uma conta na nuvem com o login @' + target + ', mas com outra senha — a ativação não foi concluída. Se ela for sua, saia e entre com a senha da nuvem, ou peça um código de novo acesso ao suporte. Se não for sua, escolha outro login no campo abaixo e toque de novo em "Ativar a nuvem e sincronizar" — seus dados deste aparelho vão junto, nada é apagado.', 'erro');
      showAltLogin();
      return done(false);
    }
    function failActivate(err) {
      showFeedback(err && err.code ? 'Não consegui ativar a nuvem: ' + err.message + ' Nada foi apagado; toque de novo em "Ativar a nuvem e sincronizar" para tentar outra vez.'
        : 'Sem internet agora: a nuvem ainda não foi ativada e nada foi perdido — os dados continuam neste aparelho. Quando a conexão voltar, toque de novo em "Ativar a nuvem e sincronizar".', 'erro');
      return done(false);
    }
    var work;
    if (altRaw) {
      // Login escolhido na mão: se já existir com a mesma senha, entra nela
      // (idempotente); com outra senha, é colisão de verdade.
      work = api('login', { login: target, password: pw })
        .then(function (result) { return finishActivate(result, pw, login); })
        .catch(function (err) {
          if (err.code === 'USER_NOT_FOUND') {
            return api('register', { name: local.name || state.profile.name || target, login: target, password: pw })
              .then(function (result) { return finishActivate(result, pw, login); });
          }
          throw err;
        });
    } else {
      work = api('login', { login: target, password: pw })
        .then(function (result) { return finishActivate(result, pw, login); })
        .catch(function (err) {
          if (err.code === 'USER_NOT_FOUND') {
            return api('register', { name: local.name || state.profile.name || target, login: target, password: pw })
              .then(function (result) { return finishActivate(result, pw, login); });
          }
          throw err;
        });
    }
    return work.then(function () { return done(true); }).catch(function (err) {
      if (err && (err.code === 'WRONG_PASSWORD' || err.code === 'LOGIN_EXISTS')) return collision();
      return failActivate(err);
    });
  }
  function showAltLogin() {
    var box = $('cloudActivateBox'); if (box) box.style.display = 'block';
    var wrap = $('cloudAltLoginWrap'); if (wrap) wrap.style.display = 'block';
    var inp = $('cloudAltLogin'); if (inp) inp.focus();
  }
  function finishActivate(result, pw, oldLogin) {
    cloudUser = result.user;
    var from = oldLogin || currentLogin();
    // Dados/conta locais do login antigo passam para a forma da nuvem
    // (espaço vira ponto), sem apagar o original deste aparelho.
    if (from && from !== result.user.login) migrateLocalIdentity(from, result.user.login, true);
    try { rawSet(tokenKey(result.user.login), result.token); } catch (e) {}
    var acc = mirrorLocalAccount(result.user.name, result.user.login, pw);
    if (from && from !== result.user.login) {
      var all = loadAccounts();
      delete all[from]; // a conta antiga vira a da nuvem; dados antigos ficam guardados
      saveAccounts(all);
      try { state.profile.login = result.user.login; state.profile.name = result.user.name; } catch (e) {}
      try { rawSet('opp_session_v1', result.user.login); } catch (e) {}
      try { saveLocal(); } catch (e) {}
      try { if (typeof updateProfileUI === 'function') updateProfileUI(); } catch (e) {}
    }
    refreshIdentity(result.user.login);
    renderPassSection();
    buildOwnerPanel();
    return syncNow(true).then(function (ok) {
      var box = $('cloudActivateBox');
      if (ok) {
        if (box) box.style.display = 'none';
        var inp = $('cloudActivatePass'); if (inp) inp.value = '';
        var alt = $('cloudAltLogin'); if (alt) alt.value = '';
        showFeedback('Nuvem ativada ✓ Sincronizado em ' + new Date().toLocaleString('pt-BR') + '. Seu login é @' + result.user.login + ' — pode entrar digitando com espaço ou com ponto, em qualquer aparelho.', 'ok');
      } else {
        // Conta criada/entrada na nuvem, mas a sincronização não terminou:
        // mantém a caixa aberta e diz exatamente o que falta.
        if (box) box.style.display = 'block';
        showFeedback('Sua conta já está na nuvem ✓ (@' + result.user.login + '), mas a sincronização dos dados não terminou agora. Nada foi perdido: toque em "Sincronizar agora" aqui em cima quando tiver internet e eu confirmo aqui.', 'info');
      }
      return ok;
    });
  }

  /* ---- Esqueci a senha estando logado numa conta só-local (1.26.3) ----
     A sessão logada NESTE aparelho é a prova: redefine a senha local sem
     precisar lembrar a atual. Só vale para conta ainda sem nuvem (sem
     token) — conta já na nuvem continua exigindo a senha atual para trocar,
     e o esqueci dela é o código de novo acesso do dono do sistema. */
  function resetLocalPassword() {
    var login = currentLogin();
    var m = $('cloudPassMsg');
    var next = ($('cloudNewPass') || {}).value || '';
    var conf = ($('cloudNewPass2') || {}).value || '';
    function say(t, kind) {
      if (m) {
        m.textContent = t;
        m.style.background = kind === 'erro' ? '#fdecea' : (kind === 'ok' ? '#e6f4ea' : '#fff8e1');
        m.style.border = '2px solid ' + (kind === 'erro' ? '#c62828' : (kind === 'ok' ? '#2e7d32' : '#f9a825'));
        m.style.padding = '10px 12px'; m.style.borderRadius = '10px';
      }
      showFeedback(t, kind || 'info');
    }
    if (!login) { say('Entre na sua conta neste aparelho para redefinir a senha.', 'erro'); return false; }
    if (hasCloudToken(login)) { say('Sua conta já está na nuvem e sincronizada: para trocar a senha, informe a senha atual acima.', 'info'); return false; }
    if (next.length < 4) { say('A nova senha precisa de pelo menos 4 caracteres — nada foi alterado.', 'erro'); return false; }
    if (next !== conf) { say('As senhas não conferem. Digite a nova senha igual nos dois campos — nada foi alterado.', 'erro'); return false; }
    var acc = loadAccounts();
    var a = acc[login];
    if (!a) { say('Não encontrei a conta @' + login + ' neste aparelho. Não saia da conta e peça ajuda ao suporte.', 'erro'); return false; }
    if (typeof window.confirm === 'function' && !window.confirm(
      'Definir uma nova senha para a conta @' + login + ' neste aparelho?\n\n' +
      'Você está logado aqui, e é isso que permite redefinir sem lembrar a senha antiga. ' +
      'Depois, ative a nuvem com a nova senha — não saia da conta antes disso.')) {
      say('Nada foi alterado. Quando quiser, toque em "Definir nova senha" de novo.', 'info');
      return false;
    }
    mirrorLocalAccount(a.name || state.profile.name || login, login, next);
    if ($('cloudNewPass')) $('cloudNewPass').value = '';
    if ($('cloudNewPass2')) $('cloudNewPass2').value = '';
    // Já deixa a ativação pronta com a nova senha: é só tocar no botão.
    var box = $('cloudActivateBox'); if (box) box.style.display = 'block';
    var inp = $('cloudActivatePass'); if (inp) inp.value = next;
    say('Senha redefinida ✓ Seu login na nuvem será @' + normalizeLogin(login) + ' — você pode entrar digitando com espaço ou com ponto. A senha nova já ficou preenchida no campo de ativação: agora toque no botão verde "Ativar a nuvem e sincronizar" — não saia da conta antes de ativar.', 'ok');
    try { var ab = $('cloudActivateBtn'); if (ab && ab.scrollIntoView) ab.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {}
    return true;
  }

  /* Seção de senha conforme o estado da conta:
     - só-local (sem token): criar nova senha sem a atual (sessão logada é a prova);
     - na nuvem (com token): trocar exigindo a senha atual. */
  function renderPassSection() {
    var host = $('cloudPassSection');
    if (!host) return;
    var login = currentLogin();
    if (login && !hasCloudToken(login)) {
      host.innerHTML =
        '<h4 style="margin:16px 0 6px">Esqueci minha senha — criar uma nova</h4>' +
        '<p class="small muted" style="margin-top:0">Você está logado neste aparelho, e é isso que prova que a conta é sua: dá para definir uma senha nova sem lembrar a antiga. Depois de redefinir, ative a nuvem com a nova senha.</p>' +
        '<label>Nova senha</label><input id="cloudNewPass" type="password" autocomplete="new-password" placeholder="Mínimo de 4 caracteres">' +
        '<label>Repita a nova senha</label><input id="cloudNewPass2" type="password" autocomplete="new-password" placeholder="A mesma senha de novo">' +
        '<div class="row" style="margin-top:10px"><button class="btn" type="button" id="cloudResetPassBtn">Definir nova senha</button></div>';
      $('cloudResetPassBtn').addEventListener('click', resetLocalPassword);
    } else {
      host.innerHTML =
        '<h4 style="margin:16px 0 6px">Trocar a senha</h4>' +
        '<label>Senha atual</label><input id="cloudCurPass" type="password" autocomplete="current-password">' +
        '<label>Nova senha</label><input id="cloudNewPass" type="password" autocomplete="new-password" placeholder="Mínimo de 4 caracteres">' +
        '<div class="row" style="margin-top:10px"><button class="btn secondary" type="button" id="cloudPassBtn">Trocar senha</button></div>';
      $('cloudPassBtn').addEventListener('click', function () {
        var login2 = currentLogin(); var token = login2 && getToken(login2);
        var cur = $('cloudCurPass').value, next = $('cloudNewPass').value;
        var m = $('cloudPassMsg'); var btn = $('cloudPassBtn');
        function say2(t, kind) {
          if (m) {
            m.textContent = t;
            m.style.background = kind === 'erro' ? '#fdecea' : '#e6f4ea';
            m.style.border = '2px solid ' + (kind === 'erro' ? '#c62828' : '#2e7d32');
            m.style.padding = '10px 12px'; m.style.borderRadius = '10px';
            try { if (m.scrollIntoView) m.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {}
          }
          showFeedback(t, kind);
        }
        if (!token) { say2('Ative a nuvem primeiro (botão Sincronizar agora) para trocar a senha.', 'erro'); return; }
        if (!cur) { say2('Digite a senha atual para trocar a senha — nada foi alterado.', 'erro'); $('cloudCurPass').focus(); return; }
        if (next.length < 4) { say2('A nova senha precisa de pelo menos 4 caracteres — nada foi alterado.', 'erro'); $('cloudNewPass').focus(); return; }
        setBusy(btn, true, 'Trocando a senha…');
        api('changePassword', { currentPassword: cur, newPassword: next }, token).then(function () {
          mirrorLocalAccount(state.profile.name, login2, next);
          $('cloudCurPass').value = ''; $('cloudNewPass').value = '';
          setBusy(btn, false);
          say2('Senha trocada ✓ Vale em todos os aparelhos; as outras sessões foram encerradas.', 'ok');
        }).catch(function (err) {
          setBusy(btn, false);
          say2(err.code ? 'Não consegui trocar a senha: ' + err.message : 'Sem internet agora: a senha não foi trocada. Tente de novo quando conectar.', 'erro');
        });
      });
    }
  }

  /* ---- Cartão da nuvem em Meu perfil > Segurança ---- */
  function buildCloudCard() {
    var anchor = $('reloginSelect');
    if (!anchor || $('cloudCard')) { refreshIdentity(currentLogin()); renderPassSection(); statusIdle(currentLogin()); return; }
    var card = anchor.closest('.card') || anchor.parentElement;
    var div = document.createElement('div');
    div.id = 'cloudCard';
    div.style.cssText = 'margin-top:18px;border-top:1px solid var(--line);padding-top:14px';
    div.innerHTML =
      '<h3 style="margin:0 0 6px">Conta na nuvem</h3>' +
      '<p class="small" style="margin-top:0">Seu login: <strong id="cloudLoginShow" style="font-size:1.1em"></strong></p>' +
      '<p class="small" id="cloudLoginNote" style="display:none;font-weight:700"></p>' +
      '<p class="small" id="cloudLocalWarn" style="display:none;font-weight:700">⚠️ Não saia da conta antes de ativar a nuvem / redefinir a senha. Você está logado neste aparelho — é isso que permite recuperar o acesso mesmo sem lembrar a senha antiga. Se sair agora, pode não conseguir entrar de novo.</p>' +
      '<p class="small muted" style="margin-top:0">Seu login e sua senha valem em qualquer aparelho — celular, iPhone ou computador — e os seus dados acompanham. Sem internet, o app continua funcionando com a cópia deste aparelho e sincroniza quando a conexão voltar.</p>' +
      '<p class="small" id="cloudSyncStatus" role="status" style="font-weight:700"></p>' +
      '<div class="row"><button class="btn secondary" type="button" id="cloudSyncBtn">Sincronizar agora</button></div>' +
      '<div id="cloudActivateBox" style="display:none;margin-top:10px">' +
      '<label>Senha da sua conta (a mesma deste aparelho)</label>' +
      '<input id="cloudActivatePass" type="password" autocomplete="current-password">' +
      '<div id="cloudAltLoginWrap" style="display:none;margin-top:10px">' +
      '<label>Escolha outro login para a nuvem (só se o seu já for de outra conta)</label>' +
      '<input id="cloudAltLogin" autocomplete="username" placeholder="Ex.: leonardo.assis2">' +
      '<p class="small muted" style="margin:4px 0 0">Espaço vira ponto. Seus dados deste aparelho vão junto para o login que você escolher — nada é apagado.</p></div>' +
      '<div class="row" style="margin-top:10px"><button class="btn" type="button" id="cloudActivateBtn">Ativar a nuvem e sincronizar</button></div>' +
      '<p class="small" id="cloudActivateMsg" role="status" style="font-weight:700"></p></div>' +
      /* Painel do dono logo após a conta na nuvem (1.26.5): antes ficava
         no fim da tela, depois de "Trocar a senha", recolhido num
         <details> pequeno — ele não achou a opção. */
      '<div id="ownerPanel"></div>' +
      '<div id="cloudPassSection"></div>' +
      '<p class="small" id="cloudPassMsg" role="status" style="font-weight:700"></p>';
    card.appendChild(div);
    $('cloudSyncBtn').addEventListener('click', function () { syncNow(true); });
    $('cloudActivateBtn').addEventListener('click', activateCloud);
    $('cloudActivatePass').addEventListener('keydown', function (e) { if (e.key === 'Enter') activateCloud(); });
    renderPassSection();
    buildOwnerPanel();
    statusIdle(currentLogin());
    // Conta ainda só-local: já abre a caixa de ativação, para a pessoa ver
    // onde digitar a senha sem precisar adivinhar o próximo passo.
    var lg = currentLogin();
    if (lg && !hasCloudToken(lg)) { var bx = $('cloudActivateBox'); if (bx) bx.style.display = 'block'; }
  }

  /* ---- Painel do dono do sistema (Leonardo): liberar código de novo acesso ----
     Seção VISÍVEL logo após a conta na nuvem (1.26.5): antes era um
     <details> recolhido no fim da tela, depois de "Trocar a senha", e ele
     não achou a opção; pior, com o login antigo com espaço o token não era
     encontrado e a seção nem carregava (sumia em silêncio). */
  function ownerSay(text, kind, isHtml) {
    var om = $('ownerMsg');
    if (!om) return;
    if (isHtml) om.innerHTML = text; else om.textContent = text;
    om.style.background = kind === 'erro' ? '#fdecea' : (kind === 'ok' ? '#e6f4ea' : '#fff8e1');
    om.style.border = '2px solid ' + (kind === 'erro' ? '#c62828' : (kind === 'ok' ? '#2e7d32' : '#f9a825'));
    om.style.padding = '10px 12px'; om.style.borderRadius = '10px';
    try { if (om.scrollIntoView) om.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {}
  }
  function claimOwnerPanel() {
    var login = currentLogin(); var token = login && getToken(login);
    var cbtn = $('ownerClaimBtn');
    if (!token) { ownerSay('Ative a nuvem primeiro (botão "Sincronizar agora" aqui em cima) para assumir o painel do dono.', 'erro'); return Promise.resolve(false); }
    if (!$('ownerSetupCode') || !$('ownerSetupCode').value.trim()) { ownerSay('Digite o código de instalação para assumir o painel.', 'erro'); if ($('ownerSetupCode')) $('ownerSetupCode').focus(); return Promise.resolve(false); }
    if (!$('ownerMasterNew') || $('ownerMasterNew').value.length < 6) { ownerSay('Crie uma senha-mestra com pelo menos 6 caracteres.', 'erro'); if ($('ownerMasterNew')) $('ownerMasterNew').focus(); return Promise.resolve(false); }
    setBusy(cbtn, true, 'Assumindo o painel…'); ownerSay('Assumindo o painel…', 'info');
    return api('ownerClaim', { setupCode: $('ownerSetupCode').value.trim().toUpperCase(), masterKey: $('ownerMasterNew').value }, token)
      .then(function () {
        return buildOwnerPanel().then(function () {
          ownerSay('Painel do dono assumido ✓ Agora você libera código de novo acesso para quem esquecer a senha, aqui nesta seção.', 'ok');
          showFeedback('Painel do dono assumido ✓ Agora você libera código de novo acesso para quem esquecer a senha, aqui em Meu perfil > Segurança, na seção "Painel do dono do sistema".', 'ok');
          return true;
        });
      })
      .catch(function (err) {
        setBusy(cbtn, false);
        ownerSay(err.code ? 'Não consegui assumir o painel: ' + err.message + ' Nada foi alterado — confira o código e tente de novo.' : 'Sem internet agora: nada foi alterado. Tente de novo quando conectar.', 'erro');
        return false;
      });
  }
  function releaseRecoveryCode() {
    var login = currentLogin(); var token = login && getToken(login);
    var rbtn = $('ownerReleaseBtn');
    if (!token) { ownerSay('Sessão da nuvem não encontrada neste aparelho. Saia e entre de novo para usar o painel.', 'erro'); return Promise.resolve(false); }
    if (!$('ownerTargetLogin') || !normalizeLogin($('ownerTargetLogin').value)) { ownerSay('Digite o login da pessoa para liberar o código.', 'erro'); if ($('ownerTargetLogin')) $('ownerTargetLogin').focus(); return Promise.resolve(false); }
    if (!$('ownerMaster') || !$('ownerMaster').value) { ownerSay('Digite a senha-mestra do painel.', 'erro'); if ($('ownerMaster')) $('ownerMaster').focus(); return Promise.resolve(false); }
    setBusy(rbtn, true, 'Gerando o código…'); ownerSay('Gerando o código…', 'info');
    return api('ownerReleaseRecovery', { login: normalizeLogin($('ownerTargetLogin').value), masterKey: $('ownerMaster').value }, token)
      .then(function (r) {
        setBusy(rbtn, false);
        ownerSay('Código para <strong>@' + r.login + '</strong> (' + r.name + '): <strong style="font-size:1.15em">' + r.code + '</strong><br>Vale até ' + new Date(r.expiresAt).toLocaleString('pt-BR') + '. Passe só para essa pessoa.', 'ok', true);
        return true;
      })
      .catch(function (err) {
        setBusy(rbtn, false);
        ownerSay(err.code ? 'Não consegui gerar o código: ' + err.message : 'Sem internet agora: nenhum código foi gerado. Tente de novo quando conectar.', 'erro');
        return false;
      });
  }
  function listOwnerUsers() {
    var login = currentLogin(); var token = login && getToken(login);
    var lbtn = $('ownerListBtn');
    if (!token) { ownerSay('Sessão da nuvem não encontrada neste aparelho. Saia e entre de novo para usar o painel.', 'erro'); return Promise.resolve(false); }
    if (!$('ownerMaster') || !$('ownerMaster').value) { ownerSay('Digite a senha-mestra do painel para ver as contas.', 'erro'); if ($('ownerMaster')) $('ownerMaster').focus(); return Promise.resolve(false); }
    setBusy(lbtn, true, 'Buscando as contas…'); ownerSay('Buscando as contas…', 'info');
    return api('ownerListUsers', { masterKey: $('ownerMaster').value }, token)
      .then(function (r) {
        setBusy(lbtn, false); ownerSay(r.users.length + ' conta(s) na nuvem:', 'ok');
        $('ownerList').innerHTML = '<ul class="small">' + r.users.map(function (u) {
          return '<li><strong>@' + u.login + '</strong> — ' + u.name + (u.is_owner ? ' (dono do sistema)' : '') +
            '<br><span class="muted">Conta criada em ' + new Date(u.created_at).toLocaleDateString('pt-BR') +
            (u.last_sync ? ' · última sincronização em ' + new Date(u.last_sync).toLocaleString('pt-BR') : ' · ainda sem sincronização') + '</span></li>';
        }).join('') + '</ul>';
        return true;
      })
      .catch(function (err) {
        setBusy(lbtn, false);
        ownerSay(err.code ? 'Não consegui ver as contas: ' + err.message : 'Sem internet agora. Tente de novo quando conectar.', 'erro');
        return false;
      });
  }
  function buildOwnerPanel() {
    var host = $('ownerPanel');
    if (!host) return Promise.resolve(false);
    var login = currentLogin(); var token = login && getToken(login);
    var head = '<h4 style="margin:18px 0 6px;font-size:1.05em">Painel do dono do sistema</h4>';
    if (!token) {
      host.innerHTML = head +
        '<p class="small muted" style="margin-top:0">Esta seção é de quem administra o sistema: é aqui que o dono libera código de novo acesso para quem esquecer a senha. Para assumir o painel, primeiro ative a nuvem da sua conta no botão "Sincronizar agora" aqui em cima — depois volte a esta seção e informe o código de instalação.</p>' +
        '<p class="small" id="ownerMsg" role="status" style="font-weight:700"></p>';
      return Promise.resolve(false);
    }
    host.innerHTML = head + '<p class="small muted" style="margin-top:0">Carregando o painel do dono…</p>';
    return api('me', {}, token).then(function (res) {
      cloudUser = res.user;
      if (!res.user.isOwner) {
        host.innerHTML = head +
          '<p class="small muted" style="margin-top:0">Esta seção é de quem administra o sistema. <strong>Se você é o dono:</strong> informe o código de instalação e crie a senha-mestra do painel — é uma vez só. Depois disso, este painel serve para liberar código de novo acesso para quem esquecer a senha. Se você não é o dono, pode ignorar esta seção.</p>' +
          '<label>Código de instalação</label><input id="ownerSetupCode" style="text-transform:uppercase" placeholder="OPP-XXXXXXXX" autocomplete="off">' +
          '<label>Crie a senha-mestra do painel</label><input id="ownerMasterNew" type="password" placeholder="Mínimo de 6 caracteres" autocomplete="new-password">' +
          '<div class="row" style="margin-top:10px"><button class="btn" type="button" id="ownerClaimBtn">Assumir o painel do dono</button></div>' +
          '<p class="small" id="ownerMsg" role="status" style="font-weight:700"></p>';
        $('ownerClaimBtn').addEventListener('click', claimOwnerPanel);
        return true;
      }
      host.innerHTML = head +
        '<p class="small muted" style="margin-top:0">Você já assumiu o painel ✓ Para quem esqueceu a senha: informe o login da pessoa e a senha-mestra. O código vale 24 horas, uma vez só — a pessoa usa em "Esqueci minha senha" e cria uma senha nova, sem perder os dados.</p>' +
        '<label>Login da pessoa</label><input id="ownerTargetLogin" placeholder="Ex.: gabriely">' +
        '<label>Senha-mestra do painel</label><input id="ownerMaster" type="password">' +
        '<div class="row" style="margin-top:10px"><button class="btn secondary" type="button" id="ownerReleaseBtn">Liberar código de novo acesso</button>' +
        '<button class="btn secondary" type="button" id="ownerListBtn">Ver contas</button></div>' +
        '<p class="small" id="ownerMsg" role="status" style="font-weight:700"></p><div id="ownerList"></div>';
      $('ownerReleaseBtn').addEventListener('click', releaseRecoveryCode);
      $('ownerListBtn').addEventListener('click', listOwnerUsers);
      return true;
    }).catch(function (err) {
      // Painel não pode sumir em silêncio: diz o que houve, com a seção visível.
      host.innerHTML = head +
        '<p class="small" id="ownerMsg" role="status" style="font-weight:700">' +
        (err && err.code === 'SESSION_EXPIRED'
          ? 'Sessão da nuvem expirada: saia e entre de novo para ver o painel do dono.'
          : 'Não consegui carregar o painel do dono agora (sem internet?). Feche e abra o app quando conectar — a seção continua aqui em Meu perfil > Segurança.') + '</p>';
      return false;
    });
  }

  function init() {
    buildForgot();
    var login = currentLogin();
    if (login) { buildCloudCard(); syncNow(false); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(init, 300); });
  else setTimeout(init, 300);
  window.oppCloudSync = syncNow;
  window.oppCloudActivate = activateCloud;
  window.oppCloudResetLocalPassword = resetLocalPassword;
  window.oppCloudNormalizeLogin = normalizeLogin;
  window.oppCloudBuildCard = buildCloudCard;
  window.oppCloudBuildOwnerPanel = buildOwnerPanel;
  window.oppCloudClaimOwner = claimOwnerPanel;
  window.oppCloudReleaseRecovery = releaseRecoveryCode;
})();
