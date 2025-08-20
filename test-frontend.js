const puppeteer = require('puppeteer');
const { expect } = require('chai');

describe('Pruebas del Frontend', function() {
  this.timeout(10000); // Aumentar timeout para pruebas
  
  let browser;
  let page;

  before(async () => {
    browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox']
    });
    page = await browser.newPage();
  });

  after(async () => {
    await browser.close();
  });

  it('Debería cargar la página principal correctamente', async () => {
    await page.goto('http://localhost:3000', { waitUntil: 'networkidle2' });
    const titulo = await page.title();
    expect(titulo).to.include('Monitoreo Sísmico');
  });

  it('Debería mostrar el estado actual', async () => {
    const estado = await page.$eval('#current-status', el => el.textContent);
    expect(estado).to.be.oneOf(['Normal', 'Alerta']);
  });

  it('Debería cargar la lista de sismos', async () => {
    await page.waitForSelector('#earthquake-data tr');
    const sismos = await page.$$('#earthquake-data tr');
    expect(sismos.length).to.be.greaterThan(0);
  });

  it('Debería mostrar la magnitud y profundidad correctamente', async () => {
    const magnitud = await page.$eval('#last-magnitude', el => el.textContent);
    const profundidad = await page.$eval('#last-depth', el => el.textContent);
    
    expect(parseFloat(magnitud)).to.be.a('number');
    expect(parseFloat(profundidad)).to.be.a('number');
  });

  it('Debería manejar la suscripción por WhatsApp', async () => {
    // Mock de la función prompt
    await page.evaluateOnNewDocument(() => {
      window.prompt = () => '+593987654321';
    });

    await page.goto('http://localhost:3000', { waitUntil: 'networkidle2' });
    await page.click('#boton-whatsapp');
    
    // Verificar que se haya guardado en localStorage
    const suscriptores = await page.evaluate(() => {
      return JSON.parse(localStorage.getItem('suscriptoresWhatsApp')) || [];
    });
    expect(suscriptores).to.include('+593987654321');
  });
});