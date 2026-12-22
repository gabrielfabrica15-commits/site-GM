const menuButton = document.querySelector('.menu-toggle');
const nav = document.querySelector('.main-nav');

menuButton?.addEventListener('click', () => {
  const open = nav.classList.toggle('open');
  menuButton.setAttribute('aria-expanded', String(open));
});

nav?.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
  nav.classList.remove('open');
  menuButton.setAttribute('aria-expanded', 'false');
}));

const observer = new IntersectionObserver(entries => entries.forEach(entry => {
  if (entry.isIntersecting) {
    entry.target.classList.add('visible');
    observer.unobserve(entry.target);
  }
}), { threshold: 0.1 });

document.querySelectorAll('.reveal').forEach(item => observer.observe(item));

const carousel = document.querySelector('.hero-carousel');
if (carousel) {
  const slides = [...carousel.querySelectorAll('.hero-slide')];
  const dots = [...carousel.querySelectorAll('.carousel-dots button')];
  let current = 0;
  let timer;

  const show = index => {
    current = (index + slides.length) % slides.length;
    slides.forEach((slide, i) => {
      const active = i === current;
      slide.classList.toggle('active', active);
      slide.setAttribute('aria-hidden', String(!active));
      slide.tabIndex = active ? 0 : -1;
      dots[i]?.classList.toggle('active', active);
      dots[i]?.setAttribute('aria-current', active ? 'true' : 'false');
    });
  };

  const start = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      show(current + 1);
      start();
    }, current === 0 ? 7600 : 5000);
  };

  carousel.querySelector('.previous')?.addEventListener('click', () => { show(current - 1); start(); });
  carousel.querySelector('.next')?.addEventListener('click', () => { show(current + 1); start(); });
  dots.forEach((dot, i) => dot.addEventListener('click', () => { show(i); start(); }));
  carousel.addEventListener('mouseenter', () => clearTimeout(timer));
  carousel.addEventListener('mouseleave', start);
  carousel.addEventListener('focusin', () => clearTimeout(timer));
  carousel.addEventListener('focusout', start);
  show(0);
  start();
}

const digits = value => String(value || '').replace(/\D/g, '');
const maskPhone = value => {
  const number = digits(value).slice(0, 11);
  return number.length <= 10
    ? number.replace(/^(\d{2})(\d{0,4})(\d{0,4})/, (_, ddd, first, last) =>
      `(${ddd}${first ? `) ${first}` : ''}${last ? `-${last}` : ''}`)
    : number.replace(/^(\d{2})(\d{0,5})(\d{0,4})/, (_, ddd, first, last) =>
      `(${ddd}${first ? `) ${first}` : ''}${last ? `-${last}` : ''}`);
};
const maskCep = value => digits(value).slice(0, 8).replace(/^(\d{5})(\d)/, '$1-$2');

const cepCache = new WeakMap();

async function lookupCep(input) {
  const cep = digits(input?.value);
  const form = input?.form;
  if (!form || cep.length !== 8) return {};
  const cached = cepCache.get(form);
  if (cached?.cep === cep) return cached;
  try {
    const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
    if (!response.ok) throw new Error('CEP indisponível');
    const data = await response.json();
    if (data.erro) throw new Error('CEP não encontrado');
    const address = {
      cep,
      logradouro: data.logradouro || '',
      bairro: data.bairro || '',
      cidade: data.localidade || '',
      uf: data.uf || ''
    };
    cepCache.set(form, address);
    input.dataset.cepOk = cep;
    return address;
  } catch (_) {
    delete input.dataset.cepOk;
    return { cep };
  }
}

document.querySelectorAll('input[name=phone]').forEach(input => {
  input.addEventListener('input', () => { input.value = maskPhone(input.value); });
});

document.querySelectorAll('input[name=cep]').forEach(input => {
  input.addEventListener('input', () => {
    input.value = maskCep(input.value);
    if (digits(input.value).length === 8) lookupCep(input);
  });
  input.addEventListener('blur', () => lookupCep(input));
});

const planCards = [...document.querySelectorAll('.compact-plan')];
const planName = document.querySelector('#selected-plan-name');
const planType = document.querySelector('#selected-plan-type');
const planInput = document.querySelector('#lead-plan');
const planBox = document.querySelector('.selected-plan');
const submit = document.querySelector('#lead-form button[type=submit]');
const status = document.querySelector('#form-status');
const gigaFeature = document.querySelector('.giga-feature');
const leadPanel = document.querySelector('.lead-panel');
const leadName = document.querySelector('#lead-name');
let selectedCard = null;

const goToLead = () => leadPanel?.scrollIntoView({ behavior: 'smooth', block: 'center' });
const clearPlanSelection = () => {
  planCards.forEach(item => {
    item.classList.remove('selected');
    item.setAttribute('aria-checked', 'false');
  });
  gigaFeature?.classList.remove('selected');
};
const setPlanSummary = (name, type) => {
  planName.textContent = name;
  planType.textContent = type;
  planInput.value = name;
  planBox.classList.remove('empty');
  leadPanel?.classList.add('awaiting-details');
  submit.disabled = false;
  status.textContent = 'Pacote selecionado. Preencha seus dados para consultar o valor.';
};
const updateSelectedPlan = card => {
  clearPlanSelection();
  selectedCard = card;
  card.classList.add('selected');
  card.setAttribute('aria-checked', 'true');
  const hasMobile = card.querySelector('.mobile-addon input').checked;
  setPlanSummary(
    `${card.dataset.plan}${hasMobile ? ' + plano de celular' : ''}`,
    hasMobile ? 'Internet fibra + plano de celular' : 'Internet fibra'
  );
};

planCards.forEach(card => {
  card.querySelector('.select-plan')?.addEventListener('click', () => {
    updateSelectedPlan(card);
    goToLead();
  });
  card.querySelector('.mobile-addon input')?.addEventListener('change', () => {
    if (selectedCard === card) updateSelectedPlan(card);
  });
});

const updateGigaSelection = () => {
  clearPlanSelection();
  selectedCard = null;
  gigaFeature.classList.add('selected');
  const entertainment = gigaFeature.querySelector('input[name="giga-entertainment"]:checked').value;
  const hasMobile = gigaFeature.querySelector('input[name="giga-mobile"]').checked;
  setPlanSummary(
    `1 Giga + ${entertainment}${hasMobile ? ' + plano de celular' : ''}`,
    hasMobile ? 'Combo completo com plano de celular' : 'Internet fibra + entretenimento'
  );
};

gigaFeature?.querySelector('.select-giga')?.addEventListener('click', () => {
  updateGigaSelection();
  goToLead();
});

gigaFeature?.querySelectorAll('input[name="giga-entertainment"], input[name="giga-mobile"]').forEach(input => {
  input.addEventListener('change', () => {
    if (gigaFeature.classList.contains('selected')) updateGigaSelection();
  });
});

leadName?.addEventListener('input', () => {
  leadPanel?.classList.toggle('awaiting-details', !leadName.value.trim() && Boolean(planInput.value));
});

window.dataLayer = window.dataLayer || [];
const tracker = window.FabricaTracking?.create({
  // Enquanto o consentimento definitivo não é implantado, a atribuição fica limitada à sessão atual.
  localStorage: window.sessionStorage,
  sessionStorage: window.sessionStorage,
  ttlDays: 1
});

function whatsappUrl(form, type, address) {
  const data = new FormData(form);
  const name = data.get('name') || '';
  const phone = data.get('phone') || '';
  const cep = data.get('cep') || '';
  const place = [address?.logradouro, address?.bairro, address?.cidade, address?.uf]
    .filter(Boolean).join(', ');
  const message = type === 'PLANO'
    ? `Olá! Meu nome é ${name}. Quero saber o valor do plano ${data.get('plan')} da GM Telecom. Meu WhatsApp é ${phone} e meu CEP é ${cep}${place ? ` (${place})` : ''}.`
    : `Olá! Meu nome é ${name}. Quero consultar a cobertura da GM Telecom. Meu WhatsApp é ${phone} e meu CEP é ${cep}${place ? ` (${place})` : ''}.`;
  return `https://wa.me/551141118164?text=${encodeURIComponent(message)}`;
}

async function sendLead(form, action, address) {
  const data = Object.fromEntries(new FormData(form));
  const requestId = tracker?.newRequestId() || `lead_${Date.now()}_${Math.random().toString(16).slice(2)}`;
  const tracking = tracker?.snapshot({ consent: 'pending', consent_version: 'gm-pending' }) || {};
  const plan = data.plan || 'Consulta de cobertura';
  const payload = {
    ...data,
    ...address,
    plan,
    acao: action,
    origem: action === 'PLANO' ? 'Site GM Telecom - Plano' : 'Site GM Telecom - Cobertura',
    requestId,
    pagina: location.href,
    tracking
  };

  tracker?.event('generate_lead', {
    request_id: requestId,
    plano: plan,
    tipo_formulario: action.toLowerCase()
  });

  const endpoint = window.GM_LEADS?.endpoint?.trim();
  if (!endpoint) return { queued: false, payload };
  const body = JSON.stringify(payload);
  if (navigator.sendBeacon) {
    const queued = navigator.sendBeacon(
      endpoint,
      new Blob([body], { type: 'text/plain;charset=UTF-8' })
    );
    if (!queued) throw new Error('Falha ao registrar lead');
  } else {
    await fetch(endpoint, {
      method: 'POST',
      mode: 'no-cors',
      keepalive: true,
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body
    });
  }
  return { queued: true, payload };
}

// Fabrik: grava o lead com a origem da visita (fabrik-site.js). A planilha continua recebendo.
function sendToFabrik(form, action) {
  if (!window.fabrikSite) return Promise.resolve(false);
  const data = new FormData(form);
  const plano = action === 'PLANO' ? String(data.get('plan') || '') : 'Consulta de cobertura';
  return window.fabrikSite.enviarLead({ nome: data.get('name'), telefone: data.get('phone'), plano }, 'formulario', 2500);
}

async function handleFormSubmit(event, action) {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.reportValidity()) return;
  const button = form.querySelector('button[type=submit]');
  const formStatus = action === 'PLANO' ? status : form.querySelector('.coverage-status');
  button.disabled = true;
  formStatus.textContent = 'Registrando sua solicitação…';
  const fabrik = sendToFabrik(form, action);
  const address = await lookupCep(form.elements.cep);
  try {
    const result = await sendLead(form, action, address);
    formStatus.textContent = result.queued
      ? 'Solicitação registrada. Abrindo o WhatsApp para você consultar o valor…'
      : 'Abrindo o WhatsApp para você consultar o valor…';
  } catch (_) {
    formStatus.textContent = 'Abrindo o WhatsApp para você consultar o valor. O registro automático será conferido.';
  }
  await fabrik;
  window.location.href = whatsappUrl(form, action, address);
  window.setTimeout(() => { button.disabled = false; }, 1200);
}

document.querySelector('#lead-form')?.addEventListener('submit', event => handleFormSubmit(event, 'PLANO'));
document.querySelector('#coverage-form')?.addEventListener('submit', event => handleFormSubmit(event, 'COBERTURA'));

// Logos de produtos: se a imagem não carregar, mostra o nome como etiqueta
document.querySelectorAll('.product-logos img, .giga-choice img').forEach(img => {
  const fallback = () => {
    const tag = document.createElement('b');
    tag.className = 'logo-fallback';
    tag.textContent = img.alt;
    img.replaceWith(tag);
  };
  if (img.complete && img.naturalWidth === 0) fallback();
  else img.addEventListener('error', fallback, { once: true });
});
