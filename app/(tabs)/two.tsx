import React, { useRef, useState } from 'react';
import { StyleSheet, View, Text, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import {WebView, WebViewMessageEvent } from 'react-native-webview';
import {container} from "@/src/di/container";
import {useStore} from "@/src/store/useStore";
import {Coordinates} from "@/src/domain/value-objects/Coordinates";
import {Stop} from "@/src/domain/enities/Stop";
import {GeoBoundingBox} from "@/src/domain/value-objects/GeoBoundingBox";

export default function MapTabScreen() {
    const webViewRef = useRef<WebView<{}> | null>(null);
    const [loadingLoc, setLoadingLoc] = useState(false);

    const latestBoundsRequest = useRef(0);

    const stopsSyncPromise = useRef<Promise<Stop[]> | null>(null);

    const ensureStopsSynced = (): Promise<Stop[]> => {
        if (!stopsSyncPromise.current) {
            stopsSyncPromise.current = container.syncStopsUseCase
                .execute()
                .catch((error) => {
                    stopsSyncPromise.current = null;
                    throw error;
                });
        }

        return stopsSyncPromise.current;
    };

    const handleMapBounds = async (data: any) => {
        try {
            const bounds = data.bounds;

            const bbox = new GeoBoundingBox(
                Number(bounds.minLat),
                Number(bounds.maxLat),
                Number(bounds.minLon),
                Number(bounds.maxLon),
                Number(data.zoom)
            );

            // Zwiększamy numer żądania, aby ignorować nieaktualne wyniki.
            const requestId = ++latestBoundsRequest.current;

            await ensureStopsSynced();
            const stops = await container.visibleStopsUseCase.execute(bbox);

            // Jeśli w międzyczasie przesunięto mapę, ignorujemy starszy wynik.
            if (requestId !== latestBoundsRequest.current) {
                return;
            }

            const markers = stops.map(stop => ({
                stopId: stop.stopId,
                name: stop.stopName,
                lat: stop.coordinates.latitude,
                lon: stop.coordinates.longitude,
                description: stop.stopDesc
            }));

            const jsCode = `
            window.updateStopMarkers(${JSON.stringify(markers)});
            true;
        `;

            webViewRef.current?.injectJavaScript(jsCode);
        } catch (error) {
            console.error('Błąd pobierania widocznych przystanków:', error);
        }
    };

    const handleCenterOnUser = async () => {
        try {
            setLoadingLoc(true);
            const coords = await container.locationService.getCurrentPosition();

            if (!coords) {
                Alert.alert(
                    'Wymagane uprawnienia',
                    'Aplikacja potrzebuje dostępu do lokalizacji, aby wskazać Twoją pozycję na mapie.'
                );
                return;
            }

            const jsCode = `
        if (typeof userMarker !== 'undefined') {
          map.removeLayer(userMarker);
        }
        var userMarker = L.circleMarker([${coords.latitude}, ${coords.longitude}], {
          radius: 9,
          fillColor: '#2563EB',
          color: '#FFFFFF',
          weight: 2,
          opacity: 1,
          fillOpacity: 0.9
        }).addTo(map);
        userMarker.bindPopup("<b>Twoja lokalizacja</b>").openPopup();
        map.setView([${coords.latitude}, ${coords.longitude}], 16);
        true;
      `;

            webViewRef.current?.injectJavaScript(jsCode);
        } catch (error) {
            Alert.alert('Błąd GPS', 'Nie udało się pobrać aktualnej pozycji urządzenia.');
            console.error(error);
        } finally {
            setLoadingLoc(false);
        }
    };

    const handleWebViewMessage = (event: WebViewMessageEvent) => {
        try {
            const data = JSON.parse(event.nativeEvent.data);

            if (data.type === 'MAP_BOUNDS') {
                void handleMapBounds(data);
                return;
            }

            if (data.type === 'ADD_FAVORITE') {
                const raw = data.stop;

                const stopEntity = new Stop(
                    Number(raw.stopId),
                    raw.name,
                    new Coordinates(Number(raw.lat), Number(raw.lon))
                );

                useStore.getState().addFavoriteOptimistic(
                    stopEntity,
                    container.stopRepository
                );

                Alert.alert(
                    'Dodano',
                    `Przystanek ${stopEntity.stopName} został dodany do ulubionych.`
                );
            }
        } catch (err) {
            console.error('Błąd parsowania wiadomości z WebView:', err);
        }
    };

    const mapHtml = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
        <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
        <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
        <style>
          body, html, #map { margin: 0; padding: 0; height: 100%; width: 100%; }
        </style>
      </head>
      <body>
        <div id="map"></div>
        <script>
          var map = L.map('map').setView([54.352, 18.646], 14);
          
          L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19,
            attribution: '© OpenStreetMap'
          }).addTo(map);

          // Warstwa przechowująca dynamiczne markery przystanków.
var stopMarkers = L.layerGroup().addTo(map);

// Funkcja aktualizująca markery na podstawie danych z React Native.
window.updateStopMarkers = function(stops) {
    stopMarkers.clearLayers();

    stops.forEach(function(stop) {
        var marker = L.marker([stop.lat, stop.lon]);

        var popupContent = document.createElement('div');

        var title = document.createElement('b');
        title.textContent = stop.name;
        popupContent.appendChild(title);

        if (stop.description) {
            var description = document.createElement('p');
            description.textContent = stop.description;
            popupContent.appendChild(description);
        }

        var button = document.createElement('button');
        button.textContent = 'Dodaj do ulubionych';
        button.style.marginTop = '8px';

        button.onclick = function() {
            window.ReactNativeWebView.postMessage(JSON.stringify({
                type: 'ADD_FAVORITE',
                stop: {
                    stopId: stop.stopId,
                    name: stop.name,
                    lat: stop.lat,
                    lon: stop.lon
                }
            }));
        };

        popupContent.appendChild(button);

        marker.bindPopup(popupContent);
        stopMarkers.addLayer(marker);
    });
};

// Przekazywanie aktualnego obszaru mapy do React Native.
function sendMapBounds() {
    var bounds = map.getBounds();

    window.ReactNativeWebView.postMessage(JSON.stringify({
        type: 'MAP_BOUNDS',
        bounds: {
            minLat: bounds.getSouth(),
            maxLat: bounds.getNorth(),
            minLon: bounds.getWest(),
            maxLon: bounds.getEast()
        },
        zoom: map.getZoom()
    }));
}

// Pobranie przystanków po uruchomieniu mapy i zmianie jej obszaru.
map.on('moveend', sendMapBounds);
map.whenReady(sendMapBounds);
        </script>
      </body>
    </html>
  `;

    return (
        <View style={styles.container}>
            <WebView<{}>
                ref={webViewRef}
                originWhitelist={['*']}
                source={{ html: mapHtml }}
                style={styles.map}
                onMessage={handleWebViewMessage}
            />

            <TouchableOpacity
                style={styles.fabButton}
                onPress={handleCenterOnUser}
                disabled={loadingLoc}
            >
                {loadingLoc ? (
                    <ActivityIndicator color="#FFFFFF" />
                ) : (
                    <Text style={styles.fabText}>
                        Moja lokalizacja
                    </Text>
                )}
            </TouchableOpacity>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    map: {
        width: '100%',
        height: '100%',
    },
    fabButton: {
        position: 'absolute',
        bottom: 24,
        right: 24,
        backgroundColor: '#2563EB',
        paddingVertical: 12,
        paddingHorizontal: 16,
        borderRadius: 24,
        elevation: 4,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 4,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
    },
    fabText: {
        color: '#FFFFFF',
        fontWeight: 'bold',
        fontSize: 14,
    },
});