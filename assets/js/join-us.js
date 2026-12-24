/* Join the team page: the form shows the questions that fit the chosen role */
(function () {
  var form = document.querySelector('.ju form'), phone = document.getElementById('ju-phone');
  function fit() {
    var role = form.querySelector('[name=Role]:checked').dataset.role, abroad = role === 'global';
    form.querySelectorAll('[data-for]').forEach(function (box) {
      var on = box.dataset.for.split(' ').indexOf(role) > -1;
      box.hidden = !on;
      box.querySelector('input,select').disabled = !on;
    });
    phone.previousElementSibling.textContent = abroad ? 'Mobile or WhatsApp number' : 'Mobile number';
    phone.placeholder = abroad ? 'Include your country code' : '09XX XXX XXXX';
  }
  form.addEventListener('change', function (e) { if (e.target.name === 'Role') fit(); });
  document.querySelectorAll('.ju-card [data-role]').forEach(function (a) {
    a.addEventListener('click', function () { form.querySelector('[name=Role][data-role=' + a.dataset.role + ']').checked = true; fit(); });
  });
  window.addEventListener('pageshow', fit);
  fit();
})();
