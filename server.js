require('dotenv').config();
const express = require('express');
const cors = require('cors');
const axios = require('axios');
const twilio = require('twilio');
const bodyParser = require('body-parser');
const path = require('path');
const fs = require('fs');

const app = express();

// Configurar CORS
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

// Configuración
const CONFIG = {
    twilioAccountSid: process.env.TWILIO_ACCOUNT_SID,
    twilioAuthToken: process.env.TWILIO_AUTH_TOKEN,
    whatsappNumber: process.env.WHATSAPP_NUMBER || '+593984001305',
    magnitudMinimaAlerta: 2.0,
    coordenadasCotopaxi: [-0.683, -78.437],
    radioAlerta: 50 // km
};

// Middleware
app.use(bodyParser.json());
app.use(express.static(__dirname));

// Base de datos simple de suscriptores
let suscriptores = [];

// Cargar suscriptores desde archivo
try {
    const data = fs.readFileSync('suscriptores.json', 'utf8');
    suscriptores = JSON.parse(data);
} catch (err) {
    console.log('Creando nuevo archivo de suscriptores...');
    guardarSuscriptores();
}

// Cliente Twilio
const clienteTwilio = twilio(CONFIG.twilioAccountSid, CONFIG.twilioAuthToken);

// Rutas API
app.post('/api/suscribir', async (req, res) => {
    const { telefono } = req.body;

    if (!telefono || !/^\+593\d{9}$/.test(telefono)) {
        return res.status(400).json({ error: 'Número de WhatsApp ecuatoriano inválido.' });
    }

    // Cargar suscriptores
    let suscriptores = [];
    try {
        suscriptores = JSON.parse(fs.readFileSync('suscriptores.json', 'utf8'));
    } catch { suscriptores = []; }

    if (!suscriptores.includes(telefono)) {
        suscriptores.push(telefono);
        fs.writeFileSync('suscriptores.json', JSON.stringify(suscriptores, null, 2));

        // Enviar mensaje de confirmación por WhatsApp usando Twilio
        try {
            await twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN)
                .messages.create({
                    body: '¡Te has suscrito correctamente a las alertas sísmicas del Volcán Cotopaxi!',
                    from: `whatsapp:${process.env.WHATSAPP_NUMBER}`,
                    to: `whatsapp:${telefono}`
                });
        } catch (err) {
            console.error('Error enviando confirmación:', err.message);
        }
    }

    res.json({ exito: true, mensaje: 'Suscripción exitosa' });
});

app.post('/api/cancelar-suscripcion', (req, res) => {
    const { telefono } = req.body;
    
    suscriptores = suscriptores.filter(sub => sub !== telefono);
    guardarSuscriptores();
    
    res.json({ exito: true, mensaje: 'Suscripción cancelada' });
});

// Webhook para WhatsApp
app.post('/api/webhook-whatsapp', (req, res) => {
    const mensaje = req.body.Body.toLowerCase();
    const telefono = req.body.From;
    
    if (mensaje.includes('stop') || mensaje.includes('cancelar')) {
        suscriptores = suscriptores.filter(sub => sub !== telefono);
        guardarSuscriptores();
        
        clienteTwilio.messages.create({
            body: 'Has sido dado de baja de las alertas sísmicas. Para suscribirte nuevamente visita nuestro sitio web.',
            from: `whatsapp:${CONFIG.whatsappNumber}`,
            to: telefono
        });
    }
    
    res.send('<Response></Response>');
});

// Función para enviar confirmación
function enviarMensajeConfirmacion(telefono) {
    const mensaje = `
        ✅ Te has suscrito a las alertas sísmicas del volcán Cotopaxi.
        
        Recibirás notificaciones cuando se detecten sismos mayores a ${CONFIG.magnitudMinimaAlerta} Richter
        en un radio de ${CONFIG.radioAlerta} km alrededor del volcán.
        
        Para cancelar la suscripción responda STOP.
    `;
    
    clienteTwilio.messages.create({
        body: mensaje,
        from: `whatsapp:${CONFIG.whatsappNumber}`,
        to: `whatsapp:${telefono}`
    }).catch(err => console.error('Error enviando confirmación:', err));
}

// Guardar suscriptores en archivo
function guardarSuscriptores() {
    fs.writeFileSync('suscriptores.json', JSON.stringify(suscriptores, null, 2));
    console.log('Suscriptores actualizados:', suscriptores);
}

// Helper: Validar número de teléfono
function esNumeroTelefonoValido(telefono) {
    return /^\+[1-9]\d{1,14}$/.test(telefono);
}

// Helper: Formatear fecha
function formatearFecha(fecha) {
    return fecha.toLocaleString('es-EC', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
    });
}

// Nueva ruta de verificación de salud del servidor
app.get('/api/health', (req, res) => {
    res.json({ 
        status: 'ok',
        version: '1.0.0',
        uptime: process.uptime()
    });
});

// Ruta para obtener los 50 sismos más recientes desde la API del USGS (zona Cotopaxi)
app.get('/api/sismos', async (req, res) => {
    try {
        const latitude = -0.677;
        const longitude = -78.436;
        const maxradiuskm = 100; // Más amplio para captar más sismos
        const starttime = '2024-01-01'; // Fecha antigua para asegurar más resultados
        const minmagnitude = 0.0;
        const limit = 50;
        const orderby = 'time';

        const url = `https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&latitude=${latitude}&longitude=${longitude}&maxradiuskm=${maxradiuskm}&starttime=${starttime}&minmagnitude=${minmagnitude}&limit=${limit}&orderby=${orderby}`;

        const response = await axios.get(url);

        const sismos = response.data.features.map(sismo => ({
            fecha: new Date(sismo.properties.time).toLocaleString('es-EC'),
            magnitud: sismo.properties.mag,
            profundidad: sismo.geometry.coordinates[2],
            ubicacion: sismo.properties.place
        }));

        res.json({ sismos });
    } catch (error) {
        console.error('Error al obtener datos sísmicos:', error.message);
        res.status(500).json({ error: 'Error al obtener datos sísmicos' });
    }
});

// Ruta para el frontend - DEBE IR AL FINAL
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// Iniciar servidor
app.listen(4000, () => {
    console.log('Servidor escuchando en http://localhost:4000');
});

// Suscribir automáticamente el número +593958623782 al iniciar el servidor
const telefonoTest = '+593958623782';
if (!suscriptores.includes(telefonoTest)) {
    suscriptores.push(telefonoTest);
    enviarMensajeConfirmacion(telefonoTest);
    guardarSuscriptores();
    console.log(`Suscrito automáticamente el número: ${telefonoTest}`);
}