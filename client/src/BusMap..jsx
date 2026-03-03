// src/BusMap.jsx
import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import axios from 'axios';
import L from 'leaflet';

// Fix for default marker icons in React-Leaflet
import icon from 'leaflet/dist/images/marker-icon.png';
import iconShadow from 'leaflet/dist/images/marker-shadow.png';

let DefaultIcon = L.icon({
    iconUrl: icon,
    shadowUrl: iconShadow,
    iconSize: [25, 41],
    iconAnchor: [12, 41]
});
L.Marker.prototype.options.icon = DefaultIcon;

const BusMap = () => {
    const [stops, setStops] = useState([]);

    // Center map roughly on Trivandrum (based on your coordinates)
    const centerPosition = [8.55, 76.90]; 

    useEffect(() => {
        // Fetch data from your PHP API
        axios.get('http://localhost/BusApi/bus_api.php')
            .then((response) => {
                if (response.data.success) {
                    setStops(response.data.data);
                }
            })
            .catch((error) => console.error("Error fetching stops:", error));
    }, []);

    return (
        <div style={{ height: "100vh", width: "100%" }}>
            <MapContainer center={centerPosition} zoom={12} style={{ height: "100%", width: "100%" }}>
                <TileLayer
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    attribution='&copy; OpenStreetMap contributors'
                />
                
                {stops.map((stop) => (
                    <Marker 
                        key={stop.id} 
                        position={[stop.lat, stop.lng]}
                    >
                        <Popup>
                            <strong>{stop.name}</strong><br />
                            Route: {stop.route}<br />
                            Fee: ₹{stop.fee}
                        </Popup>
                    </Marker>
                ))}
            </MapContainer>
        </div>
    );
};

export default BusMap;