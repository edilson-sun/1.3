// Configuración
const CONFIG = {
    endpointApi: 'http://localhost:4000/api/sismos',
    intervaloActualizacion: 60000,
    coordenadasCotopaxi: [-0.683, -78.437],
    radioAlerta: 50,
};

const tbody = document.getElementById('earthquake-data');
const mapDiv = document.getElementById('map');
const whatsappBtn = document.getElementById('whatsapp-btn');

async function cargarSismosRecientes() {
    try {
        tbody.innerHTML = '<tr><td colspan="4">Cargando datos...</td></tr>';
        const response = await fetch(CONFIG.endpointApi);
        const data = await response.json();
        if (Array.isArray(data.sismos) && data.sismos.length > 0) {
            tbody.innerHTML = data.sismos.map(sismo => `
                <tr>
                    <td>${sismo.fecha}</td>
                    <td>${sismo.magnitud}</td>
                    <td>${sismo.profundidad} km</td>
                    <td>${sismo.ubicacion}</td>
                </tr>
            `).join('');
            mostrarSismosEnMapa(data.sismos);
            actualizarEstadoVolcan(data.sismos);
        } else {
            tbody.innerHTML = '<tr><td colspan="4">No hay sismos recientes en este momento.</td></tr>';
            mostrarSismosEnMapa([]);
            actualizarEstadoVolcan([]);
        }
    } catch (error) {
        tbody.innerHTML = '<tr><td colspan="4">Error al cargar datos sísmicos.</td></tr>';
        mostrarSismosEnMapa([]);
        actualizarEstadoVolcan([]);
    }
}

function mostrarSismosEnMapa(sismos) {
    if (!mapDiv._leaflet_id) {
        // Inicializa el mapa solo una vez
        window.mapa = L.map('map').setView(CONFIG.coordenadasCotopaxi, 8);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '© OpenStreetMap contributors'
        }).addTo(window.mapa);
        L.marker(CONFIG.coordenadasCotopaxi).addTo(window.mapa)
            .bindPopup('Volcán Cotopaxi').openPopup();
    }
    // Limpia marcadores previos
    if (window.sismosLayer) {
        window.mapa.removeLayer(window.sismosLayer);
    }
    if (sismos.length > 0) {
        window.sismosLayer = L.layerGroup(
            sismos.map(sismo => L.marker([
                // Extrae lat/lon de la ubicación si está disponible
                ...extraerLatLon(sismo.ubicacion)
            ]).bindPopup(
                `<b>${sismo.fecha}</b><br>Mag: ${sismo.magnitud}<br>Prof: ${sismo.profundidad} km<br>${sismo.ubicacion}`
            ))
        ).addTo(window.mapa);
    }
}

function extraerLatLon(ubicacion) {
    // Si la ubicación contiene "of", intenta extraer la ciudad y buscar coordenadas
    // Aquí puedes mejorar con una base de datos de ciudades si lo necesitas
    return CONFIG.coordenadasCotopaxi;
}

// Suscripción WhatsApp solo para Ecuador
whatsappBtn.addEventListener('click', async () => {
    let telefono = prompt('Ingrese su número de WhatsApp ecuatoriano (ejemplo: 0958623782):');
    if (!telefono) return;
    telefono = telefono.trim().replace(/\D/g, '');
    if (/^09\d{8}$/.test(telefono)) {
        telefono = '+593' + telefono.slice(1);
    } else {
        alert('Su número no es de Ecuador o el formato es incorrecto. Ejemplo válido: 0958623782');
        return;
    }
    const response = await fetch('http://localhost:4000/api/suscribir', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ telefono })
    });
    const data = await response.json();
    if (data.exito) {
        alert('¡Suscripción exitosa! Recibirá alertas por WhatsApp.');
    } else {
        alert('Error: ' + (data.error || 'No se pudo suscribir.'));
    }
});

function actualizarEstadoVolcan(sismos) {
    const statusCard = document.querySelector('.status-card');
    const estado = document.getElementById('current-status');
    const magnitudElem = document.getElementById('last-magnitude');
    const profundidadElem = document.getElementById('last-depth');

    if (!sismos || sismos.length === 0) {
        estado.textContent = 'Estado: Sin datos recientes';
        magnitudElem.textContent = 'Magnitud: -';
        profundidadElem.textContent = 'Profundidad: -';
        return;
    }

    // Estado normal si no hay sismos significativos
    estado.textContent = 'Estado: Normal';

    // Último sismo (el más reciente)
    const ultimo = sismos[0];
    magnitudElem.textContent = `Magnitud: ${ultimo.magnitud}`;
    profundidadElem.textContent = `Profundidad: ${ultimo.profundidad} km`;
}

// Actualiza los datos cada minuto
window.addEventListener('DOMContentLoaded', () => {
    cargarSismosRecientes();
    setInterval(cargarSismosRecientes, CONFIG.intervaloActualizacion);
});