let sesion = null;
try {
  sesion = JSON.parse(localStorage.getItem('kodelo.sesion'));
} catch {}
window.location.replace(sesion?.token ? '/inicio' : '/login');
