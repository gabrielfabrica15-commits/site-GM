/* Fabrik no site: aviso de cookies, janela do WhatsApp e envio do lead.
 *
 * O mesmo arquivo vai em todos os sites; muda só o que está na tag <script>:
 *   <script id="fabrik-script" async src="https://coleta.camelfabrica.tech/t/CHAVE.js"></script>
 *   <script src="fabrik-site.js" defer data-marca="Nome da empresa"
 *           data-planos="Plano A|Plano B" data-pixel-meta="ID do Pixel"
 *           data-google-ads="AW-ID/rótulo da conversão"></script>
 *   (data-pixel-meta e data-google-ads são opcionais: sem eles, nada da
 *   Meta nem do Google é carregado.)
 *
 * - Script do Fabrik (fabrik-script): descobre de onde a pessoa veio. Sem o
 *   "Aceitar" ele não guarda identificador no navegador; só registra o lead.
 * - Aviso de cookies: Aceitar chama fabrik.consentir(); Recusar, fabrik.negar().
 *   Qualquer elemento com o atributo data-fabrik-cookies abre o aviso de novo.
 * - fabrikSite.enviarLead({ nome, telefone, email, plano }, via, espera):
 *   manda o lead ao Fabrik e devolve uma promessa: true quando o Fabrik
 *   confirmou que gravou; false se não confirmou em `espera` ms.
 * - Janela do WhatsApp: todo link de WhatsApp pede antes nome, WhatsApp e,
 *   se quiser, o plano; o lead vai ao Fabrik e o WhatsApp abre na hora.
 *   Quem já mandou um formulário nesta visita vai direto.
 * - Pixel da Meta: só carrega depois do "Aceitar" (quem recusa não é
 *   rastreado pela Meta). Registra a visita (PageView) e, a cada lead
 *   enviado, o evento Lead com o nome do plano; nunca nome nem telefone.
 * - Google Ads: igual ao Pixel. Só depois do "Aceitar"; a cada lead enviado,
 *   a conversão (send_to = AW-ID/rótulo), sem dado da pessoa.
 * No navegador só fica a escolha dos cookies e a marca "já preencheu";
 * nunca nome ou telefone.
 */
(function () {
  'use strict';
  var eu = document.currentScript;
  var MARCA = (eu && eu.getAttribute('data-marca')) || 'nós';
  var PLANOS = ((eu && eu.getAttribute('data-planos')) || '').split('|').filter(Boolean);
  var WHATSAPP = /^(https?:\/\/(wa\.me|api\.whatsapp\.com|web\.whatsapp\.com|chat\.whatsapp\.com)\/|whatsapp:)/i;
  var TELEFONE = /^[1-9][0-9]9[0-9]{8}$/;
  var COOKIES = 'fabrik_cookies';
  var CONTATO = 'fabrik_contato';
  var PIXEL = (eu && eu.getAttribute('data-pixel-meta')) || '';
  if (!/^[0-9]{10,20}$/.test(PIXEL)) PIXEL = '';
  var GOOGLE = (eu && eu.getAttribute('data-google-ads')) || '';
  if (!/^AW-[0-9]{6,20}\/[A-Za-z0-9_-]{4,64}$/.test(GOOGLE)) GOOGLE = '';
  var aviso = null, janela = null, destino = null, pixelLigado = false, googleLigado = false;

  function ler(onde, chave) { try { return window[onde].getItem(chave); } catch (e) { return null; } }
  function gravar(onde, chave, valor) { try { window[onde].setItem(chave, valor); } catch (e) {} }

  function comFabrik(acao) {
    if (window.fabrik && window.fabrik.v) { acao(window.fabrik); return; }
    var script = document.getElementById('fabrik-script');
    if (script) script.addEventListener('load', function () { if (window.fabrik) acao(window.fabrik); });
  }

  function escapar(texto) {
    return String(texto).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ---------- Pixel da Meta (só com o "Aceitar") ---------- */

  function ligarPixel() {
    if (!PIXEL || pixelLigado) return;
    pixelLigado = true;
    if (!window.fbq) {
      // Código oficial da Meta, sem o <noscript> (sem JavaScript não há aviso nem aceite).
      var f = window, n = f.fbq = function () {
        if (n.callMethod) n.callMethod.apply(n, arguments); else n.queue.push(arguments);
      };
      if (!f._fbq) f._fbq = n;
      n.push = n; n.loaded = true; n.version = '2.0'; n.queue = [];
      var s = document.createElement('script');
      s.async = true;
      s.src = 'https://connect.facebook.net/en_US/fbevents.js';
      document.head.appendChild(s);
    }
    window.fbq('consent', 'grant');
    window.fbq('init', PIXEL);
    window.fbq('track', 'PageView');
  }

  function desligarPixel() { if (pixelLigado && window.fbq) window.fbq('consent', 'revoke'); }

  function pixelLead(plano) {
    if (!pixelLigado || !window.fbq || ler('localStorage', COOKIES) !== 'sim') return;
    window.fbq('track', 'Lead', plano ? { content_name: plano } : {});
  }

  /* ---------- Google Ads (só com o "Aceitar") ---------- */

  var PERMITE = { ad_storage: 'granted', ad_user_data: 'granted', ad_personalization: 'granted' };
  var NEGA = { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' };

  function ligarGoogle() {
    if (!GOOGLE || googleLigado) return;
    googleLigado = true;
    var conta = GOOGLE.split('/')[0];
    window.dataLayer = window.dataLayer || [];
    if (!window.gtag) window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('consent', 'default', { ad_storage: 'granted', ad_user_data: 'granted',
      ad_personalization: 'granted', analytics_storage: 'denied' });
    window.gtag('js', new Date());
    window.gtag('config', conta);
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(conta);
    document.head.appendChild(s);
  }

  function googleLead() {
    if (!googleLigado || !window.gtag || ler('localStorage', COOKIES) !== 'sim') return;
    window.gtag('event', 'conversion', { send_to: GOOGLE, transport_type: 'beacon' });
  }

  function anuncios(aceitou) {
    if (aceitou) {
      if (pixelLigado) window.fbq('consent', 'grant'); else ligarPixel();
      if (googleLigado) window.gtag('consent', 'update', PERMITE); else ligarGoogle();
    } else {
      desligarPixel();
      if (googleLigado && window.gtag) window.gtag('consent', 'update', NEGA);
    }
  }

  /* ---------- Aviso de cookies ---------- */

  function fecharAviso() { if (aviso) { aviso.remove(); aviso = null; } }

  function responder(aceitou) {
    gravar('localStorage', COOKIES, aceitou ? 'sim' : 'nao');
    fecharAviso();
    anuncios(aceitou);
    comFabrik(function (fabrik) { if (aceitou) fabrik.consentir(); else fabrik.negar(); });
  }

  function mostrarAviso() {
    if (aviso) return;
    aviso = document.createElement('section');
    aviso.className = 'fabrik-cookies';
    aviso.setAttribute('aria-label', 'Aviso de cookies');
    aviso.innerHTML =
      '<p><strong>Cookies</strong> Usamos cookies para saber como você chegou até a ' + escapar(MARCA) +
      ' e medir nossos anúncios. Você pode recusar: o site funciona do mesmo jeito.</p>' +
      '<div class="fabrik-cookies-botoes">' +
      '<button type="button" class="fabrik-recusar">Recusar</button>' +
      '<button type="button" class="fabrik-aceitar">Aceitar</button>' +
      '</div>';
    aviso.querySelector('.fabrik-recusar').addEventListener('click', function () { responder(false); });
    aviso.querySelector('.fabrik-aceitar').addEventListener('click', function () { responder(true); });
    document.body.appendChild(aviso);
  }

  /* ---------- Lead ---------- */

  function enviarLead(lead, via, espera) {
    gravar('sessionStorage', CONTATO, '1');
    pixelLead(lead.plano);
    googleLead();
    var campos = { nome: lead.nome, telefone: lead.telefone, email: lead.email, procedimento: lead.plano || null };
    return new Promise(function (resolver) {
      var desistiu = setTimeout(function () { resolver(false); }, espera || 12000);
      comFabrik(function (fabrik) {
        Promise.resolve(fabrik.lead(campos, via === 'whatsapp' ? 'whatsapp' : 'formulario'))
          .then(function (ok) { clearTimeout(desistiu); resolver(ok !== false); },
                function () { clearTimeout(desistiu); resolver(false); });
      });
    });
  }

  /* ---------- Janela do WhatsApp ---------- */

  function apenasDigitos(telefone) {
    var numero = String(telefone || '').replace(/\D/g, '');
    return numero.length === 13 && numero.indexOf('55') === 0 ? numero.slice(2) : numero;
  }

  // A mensagem do link é mantida; só ganha a apresentação da pessoa na frente.
  function comMensagem(endereco, nome, plano) {
    var url;
    try { url = new URL(endereco); } catch (e) { return endereco; }
    var original = (url.searchParams.get('text') || '').replace(/^Ol[aá][!,.]?\s*/i, '');
    var texto = 'Olá! Sou ' + nome + '.' +
      (original ? ' ' + original : plano ? ' Tenho interesse no plano ' + plano + '.' : ' Vim pelo site da ' + MARCA + '.');
    url.searchParams.set('text', texto);
    return url.toString();
  }

  function abrir(endereco) {
    var aba = window.open(endereco, '_blank');
    if (aba) { aba.opener = null; return; }
    setTimeout(function () { location.href = endereco; }, 400); // bloqueador de janela: abre na mesma aba
  }

  function montarJanela() {
    janela = document.createElement('dialog');
    janela.className = 'fabrik-whats';
    janela.setAttribute('aria-labelledby', 'fabrik-whats-titulo');
    janela.innerHTML =
      '<form method="dialog" class="fabrik-whats-form" novalidate>' +
      '<button type="button" class="fabrik-whats-fechar" aria-label="Fechar">×</button>' +
      '<h2 id="fabrik-whats-titulo">Fale com a ' + escapar(MARCA) + ' no WhatsApp</h2>' +
      '<p class="fabrik-whats-texto">Deixe seu nome e WhatsApp para a gente te atender mais rápido.</p>' +
      '<label for="fabrik-whats-nome">Seu nome</label>' +
      '<input id="fabrik-whats-nome" name="nome" autocomplete="name" required minlength="2" maxlength="100">' +
      '<label for="fabrik-whats-telefone">Seu WhatsApp com DDD</label>' +
      '<input id="fabrik-whats-telefone" name="telefone" type="tel" inputmode="tel" autocomplete="tel" placeholder="(00) 90000-0000" required maxlength="20">' +
      (PLANOS.length
        ? '<label for="fabrik-whats-plano">Plano de interesse <span>(opcional)</span></label>' +
          '<select id="fabrik-whats-plano" name="plano"><option value="">Ainda não sei</option>' +
          PLANOS.map(function (p) { return '<option>' + escapar(p) + '</option>'; }).join('') + '</select>'
        : '') +
      '<div class="fabrik-isca" aria-hidden="true"><label>Não preencha<input name="website" tabindex="-1" autocomplete="off"></label></div>' +
      '<p class="fabrik-whats-erro" role="alert" hidden></p>' +
      '<button type="submit" class="fabrik-whats-continuar">Continuar no WhatsApp</button>' +
      '<p class="fabrik-whats-aviso">Usamos seu nome e telefone só para a ' + escapar(MARCA) + ' entrar em contato com você.</p>' +
      '</form>';
    document.body.appendChild(janela);
    var formulario = janela.querySelector('form');
    var erro = janela.querySelector('.fabrik-whats-erro');
    function mostrarErro(texto, campo) { erro.textContent = texto; erro.hidden = false; campo.focus(); }
    janela.querySelector('.fabrik-whats-fechar').addEventListener('click', function () { janela.close(); });
    janela.addEventListener('click', function (evento) { if (evento.target === janela) janela.close(); });
    formulario.addEventListener('input', function () { erro.hidden = true; });
    formulario.addEventListener('submit', function (evento) {
      evento.preventDefault();
      var nome = formulario.nome.value.trim().replace(/\s+/g, ' ');
      var telefone = apenasDigitos(formulario.telefone.value);
      if (formulario.website.value) { janela.close(); return; }
      if (nome.length < 2) { mostrarErro('Informe seu nome.', formulario.nome); return; }
      if (!TELEFONE.test(telefone)) { mostrarErro('Informe um WhatsApp válido, com DDD e 9 dígitos.', formulario.telefone); return; }
      var plano = formulario.plano && PLANOS.indexOf(formulario.plano.value) >= 0 ? formulario.plano.value : '';
      enviarLead({ nome: nome, telefone: telefone, plano: plano }, 'whatsapp');
      abrir(comMensagem(destino, nome.split(' ')[0], plano));
      janela.close();
      formulario.reset();
    });
  }

  document.addEventListener('click', function (evento) {
    if (evento.defaultPrevented || evento.button !== 0 || evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey) return;
    var link = evento.target && evento.target.closest ? evento.target.closest('a[href]') : null;
    if (!link || !WHATSAPP.test(link.href) || ler('sessionStorage', CONTATO) === '1') return;
    if (typeof HTMLDialogElement !== 'function') return; // navegador muito antigo: segue direto
    evento.preventDefault();
    if (!janela) montarJanela();
    destino = link.href;
    janela.querySelector('.fabrik-whats-erro').hidden = true;
    janela.showModal();
    janela.querySelector('#fabrik-whats-nome').focus();
  });

  /* ---------- Início ---------- */

  window.fabrikSite = { enviarLead: enviarLead, cookies: mostrarAviso };

  function iniciar() {
    document.querySelectorAll('[data-fabrik-cookies]').forEach(function (item) {
      item.addEventListener('click', function (evento) { evento.preventDefault(); mostrarAviso(); });
    });
    var escolha = ler('localStorage', COOKIES);
    if (escolha === 'sim') anuncios(true);
    if (escolha === 'sim') comFabrik(function (fabrik) { if (!fabrik.aceito()) fabrik.consentir(); });
    else if (escolha !== 'nao') mostrarAviso();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
