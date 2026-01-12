
import React, { useState, useEffect } from "react";
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  TouchableOpacity, 
  RefreshControl,
  Image,
  ActivityIndicator,
  Platform
} from "react-native";
import { useRouter } from "expo-router";
import { useTheme } from "@react-navigation/native";
import { IconSymbol } from "@/components/IconSymbol";
import { colors } from "@/styles/commonStyles";
import { useAuth } from "@/contexts/AuthContext";
import { apiGet, authenticatedGet } from "@/utils/api";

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
  organizerId?: string;
  verified: boolean;
  createdAt: string;
}

export default function HomeScreen() {
  const theme = useTheme();
  const router = useRouter();
  const { user } = useAuth();
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [userRole, setUserRole] = useState<string>('user');

  const fetchEvents = async () => {
    try {
      const data = await apiGet<Event[]>('/api/events');
      console.log('Events fetched successfully:', data.length, 'events');
      setEvents(data);
    } catch (error) {
      console.error('Error fetching events:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchEvents();
    if (user) {
      fetchUserRole();
    }
  }, [user]);

  const fetchUserRole = async () => {
    try {
      // Get role from user context if available
      if (user?.role) {
        setUserRole(user.role);
      } else {
        // Fallback to default role
        setUserRole('user');
      }
    } catch (error) {
      console.error('Error fetching user role:', error);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchEvents();
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-NZ', { 
      weekday: 'short',
      day: 'numeric', 
      month: 'short', 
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
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading events...</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, Platform.OS === 'android' && { paddingTop: 48 }]}>
        <View style={styles.headerContent}>
          <View style={styles.logoContainer}>
            <View style={styles.logoIcon}>
              <IconSymbol 
                ios_icon_name="directions-car" 
                android_material_icon_name="directions-car" 
                size={28} 
                color={colors.primary} 
              />
            </View>
            <View>
              <Text style={styles.headerTitle}>NZ Car Culture</Text>
              <Text style={styles.headerSubtitle}>Events Across Aotearoa</Text>
            </View>
          </View>
          {user && userRole !== 'pending' && (
            <TouchableOpacity 
              style={styles.addButton}
              onPress={() => router.push('/add-event')}
            >
              <IconSymbol 
                ios_icon_name="add" 
                android_material_icon_name="add" 
                size={24} 
                color={colors.background} 
              />
            </TouchableOpacity>
          )}
        </View>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
        showsVerticalScrollIndicator={false}
      >
        {!user && (
          <TouchableOpacity 
            style={styles.loginPrompt}
            onPress={() => router.push('/auth')}
          >
            <IconSymbol 
              ios_icon_name="person" 
              android_material_icon_name="person" 
              size={24} 
              color={colors.primary} 
            />
            <View style={styles.loginPromptText}>
              <Text style={styles.loginPromptTitle}>Sign in to add events</Text>
              <Text style={styles.loginPromptSubtitle}>Create an account to submit your own car events</Text>
            </View>
            <IconSymbol 
              ios_icon_name="arrow-forward" 
              android_material_icon_name="arrow-forward" 
              size={20} 
              color={colors.textSecondary} 
            />
          </TouchableOpacity>
        )}

        {user && userRole === 'pending' && (
          <View style={styles.pendingPrompt}>
            <IconSymbol 
              ios_icon_name="schedule" 
              android_material_icon_name="schedule" 
              size={24} 
              color={colors.pending} 
            />
            <View style={styles.loginPromptText}>
              <Text style={styles.pendingPromptTitle}>Account Pending Approval</Text>
              <Text style={styles.loginPromptSubtitle}>
                Your account is awaiting administrator approval. You&apos;ll be able to create events once approved.
              </Text>
            </View>
          </View>
        )}

        {events.length === 0 ? (
          <View style={styles.emptyState}>
            <IconSymbol 
              ios_icon_name="event" 
              android_material_icon_name="event" 
              size={64} 
              color={colors.textSecondary} 
            />
            <Text style={styles.emptyStateTitle}>No events yet</Text>
            <Text style={styles.emptyStateText}>
              Be the first to add a car event!
            </Text>
          </View>
        ) : (
          <View style={styles.eventsContainer}>
            {events.map((event, index) => (
              <React.Fragment key={index}>
                <TouchableOpacity
                  style={styles.eventCard}
                  onPress={() => router.push(`/event/${event.id}`)}
                  activeOpacity={0.7}
                >
                  {event.imageUrl && (
                    <Image 
                      source={{ uri: event.imageUrl }} 
                      style={styles.eventImage}
                      resizeMode="cover"
                    />
                  )}
                  <View style={styles.eventContent}>
                    <View style={styles.eventHeader}>
                      <View style={styles.dateContainer}>
                        <IconSymbol 
                          ios_icon_name="calendar-today" 
                          android_material_icon_name="calendar-today" 
                          size={16} 
                          color={colors.primary} 
                        />
                        <Text style={styles.eventDate}>{formatDate(event.date)}</Text>
                      </View>
                      <View style={styles.timeContainer}>
                        <IconSymbol 
                          ios_icon_name="access-time" 
                          android_material_icon_name="access-time" 
                          size={16} 
                          color={colors.textSecondary} 
                        />
                        <Text style={styles.eventTime}>{formatTime(event.date)}</Text>
                      </View>
                    </View>
                    
                    <View style={styles.titleRow}>
                      <Text style={styles.eventTitle}>{event.title}</Text>
                      {event.category && (
                        <View style={styles.categoryBadge}>
                          <Text style={styles.categoryText}>{event.category}</Text>
                        </View>
                      )}
                    </View>
                    
                    <Text style={styles.eventDescription} numberOfLines={2}>
                      {event.description}
                    </Text>
                    
                    <View style={styles.eventFooter}>
                      <View style={styles.locationContainer}>
                        <IconSymbol 
                          ios_icon_name="location-on" 
                          android_material_icon_name="location-on" 
                          size={16} 
                          color={colors.textSecondary} 
                        />
                        <Text style={styles.eventLocation}>{event.city}</Text>
                      </View>
                      <Text style={styles.eventOrganizer}>by {event.organizerName}</Text>
                    </View>
                  </View>
                </TouchableOpacity>
              </React.Fragment>
            ))}
          </View>
        )}

        {/* Bottom padding for floating tab bar */}
        <View style={{ height: 100 }} />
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
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: colors.textSecondary,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 20,
    backgroundColor: colors.backgroundAlt,
    borderBottomWidth: 2,
    borderBottomColor: colors.primary,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  logoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  logoIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: colors.primary,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.text,
    letterSpacing: 0.5,
  },
  headerSubtitle: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
    fontStyle: 'italic',
  },
  addButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    boxShadow: '0px 4px 12px rgba(230, 57, 70, 0.4)',
    elevation: 6,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  loginPrompt: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    padding: 16,
    borderRadius: 12,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: colors.border,
    boxShadow: '0px 2px 8px rgba(0, 0, 0, 0.05)',
    elevation: 2,
  },
  loginPromptText: {
    flex: 1,
    marginLeft: 12,
  },
  loginPromptTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
  },
  loginPromptSubtitle: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  pendingPrompt: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    padding: 16,
    borderRadius: 12,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: colors.pending,
    boxShadow: '0px 2px 8px rgba(252, 191, 73, 0.2)',
    elevation: 2,
  },
  pendingPromptTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.pending,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyStateTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: colors.text,
    marginTop: 16,
  },
  emptyStateText: {
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: 8,
    textAlign: 'center',
  },
  eventsContainer: {
    gap: 16,
  },
  eventCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    boxShadow: '0px 4px 16px rgba(230, 57, 70, 0.15)',
    elevation: 4,
  },
  eventImage: {
    width: '100%',
    height: 200,
    backgroundColor: colors.border,
  },
  eventContent: {
    padding: 16,
  },
  eventHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  dateContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  eventDate: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primary,
  },
  timeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  eventTime: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  titleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
    gap: 8,
  },
  eventTitle: {
    flex: 1,
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.text,
  },
  categoryBadge: {
    backgroundColor: colors.accent,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  categoryText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.primary,
    textTransform: 'uppercase',
  },
  eventDescription: {
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 20,
    marginBottom: 12,
  },
  eventFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  locationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  eventLocation: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  eventOrganizer: {
    fontSize: 13,
    color: colors.textSecondary,
    fontStyle: 'italic',
  },
});
