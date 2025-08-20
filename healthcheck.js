const axios = require('axios');
const { exec } = require('child_process');

// Configuración
const PORT = process.env.PORT || 3000;
const HEALTH_CHECK_ENDPOINTS = [
  '/api/sismos',
  '/api/suscribir',
  '/'
];

// Función para verificar el estado del servidor
async function verificarServidor() {
  try {
    console.log('🔍 Iniciando verificación del servidor...');
    
    // 1. Verificar si el proceso Node.js está en ejecución
    const procesoNode = await verificarProcesoNode();
    if (!procesoNode) {
      throw new Error('El servidor Node.js no está en ejecución');
    }
    console.log('✅ Servidor Node.js en ejecución');

    // 2. Verificar endpoints
    for (const endpoint of HEALTH_CHECK_ENDPOINTS) {
      await verificarEndpoint(endpoint);
    }

    // 3. Verificar conexión a Twilio (opcional)
    await verificarTwilio();

    console.log('🎉 Todos los chequeos pasaron correctamente');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error en el health check:', error.message);
    process.exit(1);
  }
}

// Verificar proceso Node
function verificarProcesoNode() {
  return new Promise((resolve) => {
    exec('pgrep node', (err) => {
      resolve(!err);
    });
  });
}

// Verificar endpoint
async function verificarEndpoint(endpoint) {
  try {
    const url = `http://localhost:${PORT}${endpoint}`;
    const response = await axios.get(url, { timeout: 5000 });
    
    if (response.status !== 200) {
      throw new Error(`Endpoint ${endpoint} devolvió estado ${response.status}`);
    }
    
    console.log(`✅ Endpoint ${endpoint} funcionando correctamente`);
  } catch (error) {
    throw new Error(`Fallo en ${endpoint}: ${error.message}`);
  }
}

// Verificar Twilio (conexión básica)
async function verificarTwilio() {
  try {
    if (!process.env.TWILIO_ACCOUNT_SID || !process.env.TWILIO_AUTH_TOKEN) {
      console.log('⚠️ Twilio no configurado, omitiendo verificación');
      return;
    }

    const twilio = require('twilio');
    const client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
    
    // Intentamos obtener información de la cuenta
    await client.api.accounts(process.env.TWILIO_ACCOUNT_SID).fetch();
    console.log('✅ Conexión con Twilio establecida correctamente');
  } catch (error) {
    throw new Error(`Error en conexión Twilio: ${error.message}`);
  }
}

// Ejecutar verificación
verificarServidor();