import React, { useCallback, useEffect, useState } from 'react';
import {  StyleSheet,  View,  FlatList,  Text,  TouchableOpacity,  ActivityIndicator,} from 'react-native';

import DepartureCard from '../../components/DepartureCard';
import { FavoritesCounter } from '@/components/FavoriteCounter';
import { container } from '@/src/di/container';
import { useStore } from '@/src/store/useStore';
import { Departure } from '@/src/domain/enities/Departure';
import { Stop } from '@/src/domain/enities/Stop';

export default function HomeScreen() {
  const user = useStore((state) => state.user);
  const favoriteStops = useStore((state) => state.favoriteStops);
  const loadFavorites = useStore((state) => state.loadFavorites);

  const [selectedStop, setSelectedStop] = useState<Stop | null>(null);
  const [departures, setDepartures] = useState<Departure[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Pobieranie ulubionych przystanków z SQLite
  useEffect(() => {
    if (user) {
      loadFavorites(container.stopRepository);
    }
  }, [user, loadFavorites]);

  // Jeżeli wybrany przystanek został usunięty z ulubionych,
  // wyczyść jego wybór.
  useEffect(() => {
    if (
        selectedStop &&
        !favoriteStops.some((stop) => stop.stopId === selectedStop.stopId)
    ) {
      setSelectedStop(null);
      setDepartures([]);
    }
  }, [favoriteStops, selectedStop]);

  // Pobieranie rzeczywistych odjazdów z API ZTM
  const fetchDepartures = useCallback(async () => {
    if (!selectedStop) {
      setDepartures([]);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const result = await container.liveDeparturesUseCase.execute(
          selectedStop.stopId
      );

      setDepartures(result);
    } catch (err) {
      console.error('Błąd pobierania odjazdów:', err);
      setError('Nie udało się pobrać odjazdów. Sprawdź połączenie z internetem.');
    } finally {
      setLoading(false);
    }
  }, [selectedStop]);

  // Pierwsze pobranie i automatyczne odświeżanie co 30 sekund
  useEffect(() => {
    if (!selectedStop) {
      setDepartures([]);
      return;
    }

    fetchDepartures();

    const interval = setInterval(() => {
      fetchDepartures();
    }, 30000);

    return () => clearInterval(interval);
  }, [selectedStop, fetchDepartures]);

  return (
      <View style={styles.container}>
        <Text style={styles.header}>Najbliższe odjazdy</Text>

        <FavoritesCounter />

        <Text style={styles.sectionTitle}>
          Wybierz ulubiony przystanek:
        </Text>

        {favoriteStops.length === 0 ? (
            <Text style={styles.infoText}>
              Nie masz jeszcze ulubionych przystanków.
              Dodaj przystanek na mapie.
            </Text>
        ) : (
            <FlatList
                horizontal
                data={favoriteStops}
                keyExtractor={(item) => String(item.stopId)}
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.stopList}
                renderItem={({ item }) => {
                  const isSelected =
                      selectedStop?.stopId === item.stopId;

                  return (
                      <TouchableOpacity
                          style={[
                            styles.stopButton,
                            isSelected && styles.selectedStopButton,
                          ]}
                          onPress={() => setSelectedStop(item)}
                      >
                        <Text
                            style={[
                              styles.stopButtonText,
                              isSelected && styles.selectedStopText,
                            ]}
                        >
                          {item.stopName}
                        </Text>
                      </TouchableOpacity>
                  );
                }}
            />
        )}

        {selectedStop && (
            <Text style={styles.selectedInfo}>
              Odjazdy z: {selectedStop.stopName}
            </Text>
        )}

        {loading && departures.length === 0 && (
            <ActivityIndicator
                size="large"
                color="#2563EB"
                style={styles.loader}
            />
        )}

        {error && (
            <Text style={styles.errorText}>{error}</Text>
        )}

        {!selectedStop && favoriteStops.length > 0 && (
            <Text style={styles.infoText}>
              Wybierz przystanek, aby zobaczyć aktualne odjazdy.
            </Text>
        )}

        {selectedStop && !loading && !error && departures.length === 0 && (
            <Text style={styles.infoText}>
              Brak najbliższych odjazdów dla tego przystanku.
            </Text>
        )}

        <FlatList
            data={departures}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
                <DepartureCard
                    routeId={item.routeNumber.value}
                    headsign={item.headsign}
                    theoreticalTime={item.theoreticalTime}
                    delayInSeconds={item.delay.seconds}
                />
            )}
            contentContainerStyle={{ paddingBottom: 20 }}
            refreshing={loading}
            onRefresh={fetchDepartures}
        />

        {selectedStop && (
            <Text style={styles.refreshInfo}>
              Dane odświeżają się automatycznie co 30 sekund.
            </Text>
        )}
      </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
    backgroundColor: '#F9FAFB',
  },
  header: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 16,
    color: '#1F2937',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
    marginTop: 16,
    marginBottom: 10,
  },
  stopList: {
    paddingBottom: 12,
  },
  stopButton: {
    backgroundColor: '#E5E7EB',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
    marginRight: 8,
  },
  selectedStopButton: {
    backgroundColor: '#2563EB',
  },
  stopButtonText: {
    color: '#374151',
    fontWeight: '500',
  },
  selectedStopText: {
    color: '#FFFFFF',
  },
  selectedInfo: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1F2937',
    marginTop: 12,
    marginBottom: 12,
  },
  infoText: {
    color: '#6B7280',
    marginTop: 12,
    marginBottom: 12,
    lineHeight: 21,
  },
  errorText: {
    color: '#DC2626',
    marginVertical: 12,
  },
  loader: {
    marginVertical: 20,
  },
  refreshInfo: {
    fontSize: 11,
    color: '#9CA3AF',
    textAlign: 'center',
    marginTop: 8,
  },
});