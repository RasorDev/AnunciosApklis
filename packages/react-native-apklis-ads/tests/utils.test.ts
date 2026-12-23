import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { buildAppUrl, buildCatalogUrl, expandTemplate } from '../src/utils/template';
import { extractHttpsHostname, isHttpsUrl } from '../src/utils/url';

describe('plantillas de URL', () => {
  it('sustituye todas las apariciones de cada marcador', () => {
    assert.equal(
      expandTemplate('{a}-{b}-{a}', { a: 'x', b: 'y' }),
      'x-y-x',
    );
  });

  it('construye la URL paginada del catálogo', () => {
    assert.equal(
      buildCatalogUrl(
        'https://api.apklis.cu/v2/application/?owner_username={username}&limit={limit}&offset={offset}',
        'peterr',
        50,
        100,
      ),
      'https://api.apklis.cu/v2/application/?owner_username=peterr&limit=50&offset=100',
    );
  });

  it('construye la URL de la ficha de la app', () => {
    assert.equal(
      buildAppUrl('https://www.apklis.cu/application/{package}', 'cu.peterr.movicash'),
      'https://www.apklis.cu/application/cu.peterr.movicash',
    );
  });
});

describe('validación de URL HTTPS', () => {
  it('acepta hosts públicos y localhost con ruta o query', () => {
    assert.equal(isHttpsUrl('https://api.apklis.cu/v2/application/?x=1'), true);
    assert.equal(isHttpsUrl('https://localhost:8080/a'), true);
  });

  it('rechaza esquemas inseguros, credenciales y espacios', () => {
    assert.equal(isHttpsUrl('http://api.apklis.cu/'), false);
    assert.equal(isHttpsUrl('https://user:pass@api.apklis.cu/'), false);
    assert.equal(isHttpsUrl('https://api.apklis.cu/a b'), false);
    assert.equal(isHttpsUrl('javascript:alert(1)'), false);
  });

  it('extrae el host en minúsculas', () => {
    assert.equal(extractHttpsHostname('https://CDN.Apklis.cu/icon.png'), 'cdn.apklis.cu');
    assert.equal(extractHttpsHostname('https://apklis.cu:443/icon.png'), 'apklis.cu');
    assert.equal(extractHttpsHostname('https://apklis.cu'), 'apklis.cu');
    assert.equal(extractHttpsHostname('http://apklis.cu'), null);
  });
});
