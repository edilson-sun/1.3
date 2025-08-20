const { execSync } = require('child_process');

console.log('Verificando configuración...');

try {
  // Verificar Node.js
  const nodeVersion = execSync('node -v').toString().trim();
  console.log(`✅ Node.js ${nodeVersion}`);

  // Verificar npm
  const npmVersion = execSync('npm -v').toString().trim();
  console.log(`✅ npm ${npmVersion}`);

  // Verificar Twilio
  try {
    require('twilio');
    console.log('✅ Twilio instalado');
  } catch {
    console.log('❌ Twilio no instalado');
    console.log('Ejecuta: npm install twilio@4.17.0');
  }

  // Verificar .env
  require('dotenv').config();
  if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) {
    console.log('✅ Variables de Twilio configuradas');
  } else {
    console.log('❌ Faltan variables de Twilio en .env');
  }

} catch (error) {
  console.error('Error en verificación:', error);
}