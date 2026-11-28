import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useStore } from '@/src/store/useStore';

export function FavoritesCounter() {
    const count = useStore((state) => state.favoriteStops.length);

    return (
        <View style={styles.counterBox}>
            <Text style={styles.counterText}>Zapisane ulubione: {count}</Text>
        </View>
    );
}

const styles = StyleSheet.create({
    counterBox: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        backgroundColor: '#E5E7EB',
        padding: 12,
        borderRadius: 8,
        marginBottom: 16,
    },
    counterText: {
        fontWeight: 'bold',
        color: '#374151',
        fontSize: 14,
    },
});