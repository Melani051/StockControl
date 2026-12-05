
import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = 'https://stockcontrol-melani.onrender.com';

export const options = {
  vus: 5,
  duration: '30s',
};

export default function () {

  // Revisar la página principal
  const pagina = http.get(BASE_URL);

  check(pagina, {
    'La página principal responde correctamente':
      (r) => r.status >= 200 && r.status < 400,
  });

  // Revisar el funcionamiento del servidor
  const health = http.get(`${BASE_URL}/health`);

  check(health, {
    'El servidor responde correctamente':
      (r) => r.status === 200,
  });

  sleep(1);
}

