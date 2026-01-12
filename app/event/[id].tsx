
import React, { useState, useEffect } from "react";
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  Image,
  ActivityIndicator,
  TouchableOpacity,
  Alert,
  Platform
} from "react-native";
import { useLocalSearchParams, useRouter, Stack } from "expo-router";
import { IconSymbol } from "@/components/IconSymbol";
import { colors } from "@/styles/commonStyles";
import { useAuth } from "@/contexts/AuthContext";
import { apiGet, authenticatedDelete } from "@/utils/api";

interface Event {
  id: string;
  title: string;
  description: string;
  location: string;
  city: string;
  date: string;
  endDate?: string;
  category?: string;
  imageUrl?: string | null;
  organizerName: string;
  organizerId: string;
  verified: boolean;
  createdAt: string;
}

export default function EventDetailScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { user } = useAuth();
  const [event, setEvent] = useState<Event | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchEvent();
  }, [id]);

  const fetchEvent = async () => {
    try {
      const data = await apiGet<Event>(`/api/events/${id}`);
      console.log('Event fetched successfully:', data);
      setEvent(data);
    } catch (error) {
      console.error('Error fetching event:', error);
      Alert.alert('Error', 'Failed to load event details');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = () => {
    Alert.alert(
      'Delete Event',
      'Are you sure you want to delete this event?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const result = await authenticatedDelete<{ message: string }>(`/api/events/${id}`);
              console.log('Event deleted successfully:', result);
              Alert.alert('Success', 'Event deleted successfully', [
                { text: 'OK', onPress: () => router.back() }
              ]);
            } catch (error) {
              console.error('Error deleting event:', error);
              Alert.alert('Error', 'Failed to delete event');
            }
          },
        },
      ]
    );
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-NZ', { 
      weekday: 'long',
      day: 'numeric', 
      month: 'long', 
      year: 'numeric' 
    });
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString('en-NZ', { 
      hour: '2-digit', 
      minute: '2-digit' 
    });
  };

  if (loading) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <Stack.Screen options={{ title: 'Loading...' }} />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </View>
    );
  }

  if (!event) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <Stack.Screen options={{ title: 'Event Not Found' }} />
        <View style={styles.loadingContainer}>
          <Text style={styles.errorText}>Event not found</Text>
        </View>
      </View>
    );
  }

  const isOrganizer = user?.id === event.organizerId;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Stack.Screen 
        options={{ 
          title: event.title,
          headerRight: () => isOrganizer ? (
            <TouchableOpacity onPress={handleDelete} style={styles.deleteButton}>
              <IconSymbol 
                ios_icon_name="delete" 
                android_material_icon_name="delete" 
                size={24} 
                color={colors.primary} 
              />
            </TouchableOpacity>
          ) : null
        }} 
      />
      
      <ScrollView 
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {event.imageUrl && (
          <Image 
            source={{ uri: event.imageUrl }} 
            style={styles.eventImage}
            resizeMode="cover"
          />
        )}

        <View style={styles.content}>
          <View style={styles.badgeRow}>
            {!event.verified && (
              <View style={styles.pendingBadge}>
                <IconSymbol 
                  ios_icon_name="schedule" 
                  android_material_icon_name="schedule" 
                  size={16} 
                  color={colors.secondary} 
                />
                <Text style={styles.pendingText}>Pending Verification</Text>
              </View>
            )}
            {event.category && (
              <View style={styles.categoryBadge}>
                <Text style={styles.categoryText}>{event.category}</Text>
              </View>
            )}
          </View>

          <Text style={styles.title}>{event.title}</Text>

          <View style={styles.infoSection}>
            <View style={styles.infoRow}>
              <IconSymbol 
                ios_icon_name="calendar-today" 
                android_material_icon_name="calendar-today" 
                size={24} 
                color={colors.primary} 
              />
              <View style={styles.infoText}>
                <Text style={styles.infoLabel}>Date</Text>
                <Text style={styles.infoValue}>{formatDate(event.date)}</Text>
              </View>
            </View>

            <View style={styles.infoRow}>
              <IconSymbol 
                ios_icon_name="access-time" 
                android_material_icon_name="access-time" 
                size={24} 
                color={colors.primary} 
              />
              <View style={styles.infoText}>
                <Text style={styles.infoLabel}>Time</Text>
                <Text style={styles.infoValue}>{formatTime(event.date)}</Text>
              </View>
            </View>

            <View style={styles.infoRow}>
              <IconSymbol 
                ios_icon_name="location-on" 
                android_material_icon_name="location-on" 
                size={24} 
                color={colors.primary} 
              />
              <View style={styles.infoText}>
                <Text style={styles.infoLabel}>Location</Text>
                <Text style={styles.infoValue}>{event.location}</Text>
                <Text style={styles.infoSubValue}>{event.city}</Text>
              </View>
            </View>

            <View style={styles.infoRow}>
              <IconSymbol 
                ios_icon_name="person" 
                android_material_icon_name="person" 
                size={24} 
                color={colors.primary} 
              />
              <View style={styles.infoText}>
                <Text style={styles.infoLabel}>Organizer</Text>
                <Text style={styles.infoValue}>{event.organizerName}</Text>
              </View>
            </View>
          </View>

          <View style={styles.descriptionSection}>
            <Text style={styles.sectionTitle}>About This Event</Text>
            <Text style={styles.description}>{event.description}</Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    fontSize: 16,
    color: colors.textSecondary,
  },
  deleteButton: {
    marginRight: 8,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  eventImage: {
    width: '100%',
    height: 300,
    backgroundColor: colors.border,
  },
  content: {
    padding: 20,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  pendingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
    borderWidth: 1,
    borderColor: colors.pending,
  },
  pendingText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.pending,
  },
  categoryBadge: {
    backgroundColor: colors.accent,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  categoryText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.primary,
    textTransform: 'uppercase',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: colors.text,
    marginBottom: 24,
  },
  infoSection: {
    gap: 20,
    marginBottom: 32,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 16,
  },
  infoText: {
    flex: 1,
  },
  infoLabel: {
    fontSize: 13,
    color: colors.textSecondary,
    marginBottom: 4,
  },
  infoValue: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
  },
  infoSubValue: {
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: 2,
  },
  descriptionSection: {
    paddingTop: 24,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.text,
    marginBottom: 12,
  },
  description: {
    fontSize: 16,
    color: colors.text,
    lineHeight: 24,
  },
});
