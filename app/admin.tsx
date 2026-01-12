
import React, { useState, useEffect } from "react";
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Platform,
  Alert,
  TextInput
} from "react-native";
import { useRouter, Stack } from "expo-router";
import { IconSymbol } from "@/components/IconSymbol";
import { colors } from "@/styles/commonStyles";
import { useAuth } from "@/contexts/AuthContext";
import { authenticatedGet, authenticatedPost, BACKEND_URL, getBearerToken } from "@/utils/api";
import * as DocumentPicker from 'expo-document-picker';

interface User {
  id: string;
  name: string;
  email: string;
  role?: string;
  createdAt: string;
}

interface Event {
  id: string;
  title: string;
  description: string;
  location: string;
  city: string;
  date: string;
  organizerName?: string;
  organizerId?: string;
  verified: boolean;
  createdAt: string;
}

export default function AdminScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [pendingUsers, setPendingUsers] = useState<User[]>([]);
  const [pendingEvents, setPendingEvents] = useState<Event[]>([]);
  const [uploading, setUploading] = useState(false);
  const [activeTab, setActiveTab] = useState<'users' | 'events' | 'upload'>('users');

  useEffect(() => {
    if (user) {
      fetchAdminData();
    } else {
      router.replace('/(tabs)/(home)/');
    }
  }, [user]);

  const fetchAdminData = async () => {
    try {
      setLoading(true);

      // Fetch pending users
      const usersData = await authenticatedGet<any[]>('/api/admin/pending-users');
      // Map backend response to frontend format
      const mappedUsers = usersData.map((u: any) => ({
        id: u.userId,
        name: u.userName,
        email: u.userEmail,
        createdAt: u.createdAt,
      }));
      setPendingUsers(mappedUsers);

      // Fetch pending events
      const events = await authenticatedGet<Event[]>('/api/admin/pending-events');
      setPendingEvents(events);
    } catch (error) {
      console.error('Error fetching admin data:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchAdminData();
  };

  const approveUser = async (userId: string) => {
    try {
      await authenticatedPost(`/api/admin/approve-user/${userId}`, {});
      Alert.alert('Success', 'User approved successfully');
      fetchAdminData();
    } catch (error) {
      console.error('Error approving user:', error);
      Alert.alert('Error', 'Failed to approve user');
    }
  };

  const rejectUser = async (userId: string) => {
    Alert.alert(
      'Reject User',
      'Are you sure you want to reject this user? This will delete their account.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reject',
          style: 'destructive',
          onPress: async () => {
            try {
              await authenticatedPost(`/api/admin/reject-user/${userId}`, {});
              Alert.alert('Success', 'User rejected');
              fetchAdminData();
            } catch (error) {
              console.error('Error rejecting user:', error);
              Alert.alert('Error', 'Failed to reject user');
            }
          }
        }
      ]
    );
  };

  const approveEvent = async (eventId: string) => {
    try {
      await authenticatedPost(`/api/admin/approve-event/${eventId}`, {});
      Alert.alert('Success', 'Event approved successfully');
      fetchAdminData();
    } catch (error) {
      console.error('Error approving event:', error);
      Alert.alert('Error', 'Failed to approve event');
    }
  };

  const rejectEvent = async (eventId: string) => {
    Alert.alert(
      'Reject Event',
      'Are you sure you want to reject this event? This will delete it.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reject',
          style: 'destructive',
          onPress: async () => {
            try {
              await authenticatedPost(`/api/admin/reject-event/${eventId}`, {});
              Alert.alert('Success', 'Event rejected');
              fetchAdminData();
            } catch (error) {
              console.error('Error rejecting event:', error);
              Alert.alert('Error', 'Failed to reject event');
            }
          }
        }
      ]
    );
  };

  const pickCSVFile = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'text/csv',
        copyToCacheDirectory: true,
      });

      if (result.canceled) {
        return;
      }

      if (result.assets && result.assets[0]) {
        await uploadCSV(result.assets[0]);
      }
    } catch (error) {
      console.error('Error picking CSV:', error);
      Alert.alert('Error', 'Failed to pick CSV file');
    }
  };

  const uploadCSV = async (file: any) => {
    try {
      setUploading(true);
      
      const token = await getBearerToken();
      
      if (!token) {
        Alert.alert('Error', 'You must be logged in');
        return;
      }

      const formData = new FormData();
      formData.append('csv', {
        uri: file.uri,
        name: file.name,
        type: 'text/csv',
      } as any);

      const response = await fetch(`${BACKEND_URL}/api/admin/bulk-upload-events`, {
        method: 'POST',
        body: formData,
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const result = await response.json();
        Alert.alert(
          'Success', 
          `Created ${result.successCount} events${result.failureCount > 0 ? ` with ${result.failureCount} errors` : ''}`
        );
        fetchAdminData();
      } else {
        const error = await response.text();
        Alert.alert('Error', `Failed to upload CSV: ${error}`);
      }
    } catch (error) {
      console.error('Error uploading CSV:', error);
      Alert.alert('Error', 'Failed to upload CSV file');
    } finally {
      setUploading(false);
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-NZ', { 
      day: 'numeric', 
      month: 'short', 
      year: 'numeric' 
    });
  };

  if (loading) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <Stack.Screen options={{ title: 'Admin Dashboard' }} />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading admin data...</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Stack.Screen 
        options={{ 
          title: 'Admin Dashboard',
          headerStyle: { backgroundColor: colors.backgroundAlt },
          headerTintColor: colors.text,
        }} 
      />

      {/* Tab Selector */}
      <View style={styles.tabContainer}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'users' && styles.activeTab]}
          onPress={() => setActiveTab('users')}
        >
          <IconSymbol 
            ios_icon_name="person" 
            android_material_icon_name="person" 
            size={20} 
            color={activeTab === 'users' ? colors.primary : colors.textSecondary} 
          />
          <Text style={[styles.tabText, activeTab === 'users' && styles.activeTabText]}>
            Users ({pendingUsers.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tab, activeTab === 'events' && styles.activeTab]}
          onPress={() => setActiveTab('events')}
        >
          <IconSymbol 
            ios_icon_name="event" 
            android_material_icon_name="event" 
            size={20} 
            color={activeTab === 'events' ? colors.primary : colors.textSecondary} 
          />
          <Text style={[styles.tabText, activeTab === 'events' && styles.activeTabText]}>
            Events ({pendingEvents.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tab, activeTab === 'upload' && styles.activeTab]}
          onPress={() => setActiveTab('upload')}
        >
          <IconSymbol 
            ios_icon_name="upload" 
            android_material_icon_name="upload" 
            size={20} 
            color={activeTab === 'upload' ? colors.primary : colors.textSecondary} 
          />
          <Text style={[styles.tabText, activeTab === 'upload' && styles.activeTabText]}>
            Bulk Upload
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Pending Users Tab */}
        {activeTab === 'users' && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Pending User Approvals</Text>
            {pendingUsers.length === 0 ? (
              <View style={styles.emptyState}>
                <IconSymbol 
                  ios_icon_name="check-circle" 
                  android_material_icon_name="check-circle" 
                  size={48} 
                  color={colors.success} 
                />
                <Text style={styles.emptyStateText}>No pending users</Text>
              </View>
            ) : (
              <View style={styles.list}>
                {pendingUsers.map((pendingUser, index) => (
                  <React.Fragment key={index}>
                    <View style={styles.card}>
                      <View style={styles.cardHeader}>
                        <View style={styles.userIcon}>
                          <IconSymbol 
                            ios_icon_name="person" 
                            android_material_icon_name="person" 
                            size={24} 
                            color={colors.primary} 
                          />
                        </View>
                        <View style={styles.cardInfo}>
                          <Text style={styles.cardTitle}>{pendingUser.name}</Text>
                          <Text style={styles.cardSubtitle}>{pendingUser.email}</Text>
                          <Text style={styles.cardDate}>
                            Registered: {formatDate(pendingUser.createdAt)}
                          </Text>
                        </View>
                      </View>
                      <View style={styles.cardActions}>
                        <TouchableOpacity
                          style={[styles.actionButton, styles.approveButton]}
                          onPress={() => approveUser(pendingUser.id)}
                        >
                          <IconSymbol 
                            ios_icon_name="check" 
                            android_material_icon_name="check" 
                            size={18} 
                            color={colors.backgroundAlt} 
                          />
                          <Text style={styles.approveButtonText}>Approve</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[styles.actionButton, styles.rejectButton]}
                          onPress={() => rejectUser(pendingUser.id)}
                        >
                          <IconSymbol 
                            ios_icon_name="close" 
                            android_material_icon_name="close" 
                            size={18} 
                            color={colors.backgroundAlt} 
                          />
                          <Text style={styles.rejectButtonText}>Reject</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  </React.Fragment>
                ))}
              </View>
            )}
          </View>
        )}

        {/* Pending Events Tab */}
        {activeTab === 'events' && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Pending Event Approvals</Text>
            {pendingEvents.length === 0 ? (
              <View style={styles.emptyState}>
                <IconSymbol 
                  ios_icon_name="check-circle" 
                  android_material_icon_name="check-circle" 
                  size={48} 
                  color={colors.success} 
                />
                <Text style={styles.emptyStateText}>No pending events</Text>
              </View>
            ) : (
              <View style={styles.list}>
                {pendingEvents.map((event, index) => (
                  <React.Fragment key={index}>
                    <View style={styles.card}>
                      <View style={styles.cardHeader}>
                        <View style={styles.eventIcon}>
                          <IconSymbol 
                            ios_icon_name="event" 
                            android_material_icon_name="event" 
                            size={24} 
                            color={colors.secondary} 
                          />
                        </View>
                        <View style={styles.cardInfo}>
                          <Text style={styles.cardTitle}>{event.title}</Text>
                          <Text style={styles.cardSubtitle} numberOfLines={2}>
                            {event.description}
                          </Text>
                          <View style={styles.eventDetails}>
                            <View style={styles.eventDetail}>
                              <IconSymbol 
                                ios_icon_name="location-on" 
                                android_material_icon_name="location-on" 
                                size={14} 
                                color={colors.textSecondary} 
                              />
                              <Text style={styles.eventDetailText}>{event.city}</Text>
                            </View>
                            <View style={styles.eventDetail}>
                              <IconSymbol 
                                ios_icon_name="calendar-today" 
                                android_material_icon_name="calendar-today" 
                                size={14} 
                                color={colors.textSecondary} 
                              />
                              <Text style={styles.eventDetailText}>{formatDate(event.date)}</Text>
                            </View>
                          </View>
                          {event.organizerName && (
                            <Text style={styles.cardDate}>
                              By: {event.organizerName}
                            </Text>
                          )}
                        </View>
                      </View>
                      <View style={styles.cardActions}>
                        <TouchableOpacity
                          style={[styles.actionButton, styles.approveButton]}
                          onPress={() => approveEvent(event.id)}
                        >
                          <IconSymbol 
                            ios_icon_name="check" 
                            android_material_icon_name="check" 
                            size={18} 
                            color={colors.backgroundAlt} 
                          />
                          <Text style={styles.approveButtonText}>Approve</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[styles.actionButton, styles.rejectButton]}
                          onPress={() => rejectEvent(event.id)}
                        >
                          <IconSymbol 
                            ios_icon_name="close" 
                            android_material_icon_name="close" 
                            size={18} 
                            color={colors.backgroundAlt} 
                          />
                          <Text style={styles.rejectButtonText}>Reject</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  </React.Fragment>
                ))}
              </View>
            )}
          </View>
        )}

        {/* Bulk Upload Tab */}
        {activeTab === 'upload' && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Bulk Upload Events</Text>
            
            <View style={styles.infoBox}>
              <IconSymbol 
                ios_icon_name="info" 
                android_material_icon_name="info" 
                size={20} 
                color={colors.accent} 
              />
              <Text style={styles.infoText}>
                Upload a CSV file with event data. All events will be automatically verified.
              </Text>
            </View>

            <View style={styles.csvFormatBox}>
              <Text style={styles.csvFormatTitle}>CSV Format:</Text>
              <Text style={styles.csvFormatText}>
                title,description,location,city,date,endDate
              </Text>
              <Text style={styles.csvFormatExample}>
                Example:{'\n'}
                "Auckland Car Show","Annual car show","ASB Showgrounds","Auckland","2024-03-15 10:00","2024-03-15 18:00"
              </Text>
            </View>

            <TouchableOpacity
              style={styles.uploadButton}
              onPress={pickCSVFile}
              disabled={uploading}
            >
              {uploading ? (
                <ActivityIndicator size="small" color={colors.backgroundAlt} />
              ) : (
                <>
                  <IconSymbol 
                    ios_icon_name="upload" 
                    android_material_icon_name="upload" 
                    size={24} 
                    color={colors.backgroundAlt} 
                  />
                  <Text style={styles.uploadButtonText}>Select CSV File</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        )}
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
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: colors.backgroundAlt,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    gap: 8,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  activeTab: {
    borderBottomColor: colors.primary,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  activeTabText: {
    color: colors.primary,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  section: {
    gap: 16,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: colors.text,
    marginBottom: 8,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyStateText: {
    fontSize: 16,
    color: colors.textSecondary,
    marginTop: 12,
  },
  list: {
    gap: 12,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 16,
  },
  cardHeader: {
    flexDirection: 'row',
    gap: 12,
  },
  userIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  eventIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardInfo: {
    flex: 1,
    gap: 4,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.text,
  },
  cardSubtitle: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  cardDate: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 4,
  },
  eventDetails: {
    flexDirection: 'row',
    gap: 16,
    marginTop: 4,
  },
  eventDetail: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  eventDetailText: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  cardActions: {
    flexDirection: 'row',
    gap: 12,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 8,
    gap: 6,
  },
  approveButton: {
    backgroundColor: colors.success,
  },
  approveButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.backgroundAlt,
  },
  rejectButton: {
    backgroundColor: colors.danger,
  },
  rejectButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.backgroundAlt,
  },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: colors.card,
    padding: 16,
    borderRadius: 8,
    gap: 12,
    borderWidth: 1,
    borderColor: colors.accent,
  },
  infoText: {
    flex: 1,
    fontSize: 14,
    color: colors.text,
    lineHeight: 20,
  },
  csvFormatBox: {
    backgroundColor: colors.card,
    padding: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 8,
  },
  csvFormatTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
  },
  csvFormatText: {
    fontSize: 13,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    color: colors.accent,
    backgroundColor: colors.background,
    padding: 8,
    borderRadius: 4,
  },
  csvFormatExample: {
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  uploadButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    paddingVertical: 16,
    borderRadius: 12,
    gap: 12,
    boxShadow: '0px 4px 12px rgba(230, 57, 70, 0.3)',
    elevation: 4,
  },
  uploadButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.backgroundAlt,
  },
});
