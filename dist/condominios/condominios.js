const condoForm = document.querySelector('#condo-coverage-form');
const phoneField = condoForm?.elements.phone;
const cepField = condoForm?.elements.cep;
const formStatus = document.querySelector('.condo-form-status');

phoneField?.addEventListener('input', () => {
  const digits = phoneField.value.replace(/\D/g, '').slice(0, 11);
  phoneField.value = digits.length > 10
    ? digits.replace(/(\d{2})(\d{5})(\d{0,4})/, '($1) $2-$3')
    : digits.replace(/(\d{2})(\d{4})(\d{0,4})/, '($1) $2-$3');
});

cepField?.addEventListener('input', () => {
  const digits = cepField.value.replace(/\D/g, '').slice(0, 8);
  cepField.value = digits.replace(/(\d{5})(\d{0,3})/, '$1-$2');
});

condoForm?.addEventListener('submit', event => {
  event.preventDefault();
  if (!condoForm.reportValidity()) return;

  const data = new FormData(condoForm);
  const phoneDigits = String(data.get('phone')).replace(/\D/g, '');
  const cepDigits = String(data.get('cep')).replace(/\D/g, '');

  if (phoneDigits.length < 10 || cepDigits.length !== 8) {
    formStatus.textContent = 'Confira o WhatsApp e o CEP antes de continuar.';
    return;
  }

  const message = [
    'Olá! Vim pela página de Condomínios da GM Telecom e gostaria de consultar a cobertura.',
    '',
    `Nome: ${data.get('name')}`,
    `WhatsApp: ${data.get('phone')}`,
    `CEP: ${data.get('cep')}`,
    `Perfil: ${data.get('profile')}`,
    `Condomínio: ${data.get('condominium')}`
  ].join('\n');

  formStatus.textContent = 'Abrindo o WhatsApp com os dados da consulta...';
  // Fabrik: grava o lead com a origem da visita (fabrik-site.js); o WhatsApp abre sem esperar.
  window.fabrikSite?.enviarLead({ nome: data.get('name'), telefone: data.get('phone'), plano: 'Condomínio' }, 'formulario');
  window.open(`https://wa.me/551141118164?text=${encodeURIComponent(message)}`, '_blank', 'noopener');
});
