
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
  TextInput,
  Modal
} from "react-native";
import { useRouter } from "expo-router";
import { IconSymbol } from "@/components/IconSymbol";
import { colors } from "@/styles/commonStyles";
import { useAuth } from "@/contexts/AuthContext";
import { authenticatedGet, authenticatedPut, authenticatedPost } from "@/utils/api";

interface Event {
  id: string;
  title: string;
  description: string;
  location: string;
  city: string;
  date: string;
  category?: string;
  verified: boolean;
  createdAt: string;
}

interface UserProfile {
  id: string;
  name: string;
  email: string;
  role?: string;
  location?: string;
  carMake?: string;
  carModel?: string;
  carYear?: number;
  carDetails?: string;
  createdAt: string;
}

export default function ProfileScreen() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const [myEvents, setMyEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  
  // Profile form fields
  const [location, setLocation] = useState('');
  const [carMake, setCarMake] = useState('');
  const [carModel, setCarModel] = useState('');
  const [carYear, setCarYear] = useState('');
  const [carDetails, setCarDetails] = useState('');

  useEffect(() => {
    if (user) {
      fetchUserData();
    } else {
      setLoading(false);
    }
  }, [user]);

  const fetchUserData = async () => {
    await Promise.all([fetchMyEvents(), fetchUserProfile()]);
  };

  const fetchUserProfile = async () => {
    try {
      const profile = await authenticatedGet<any>('/api/user/profile');
      console.log('User profile fetched:', profile);
      
      // Map the profile data to our UserProfile interface
      const mappedProfile: UserProfile = {
        id: profile.id,
        name: user?.name || '',
        email: user?.email || '',
        role: user?.role || 'user',
        location: profile.location,
        carMake: profile.carMake,
        carModel: profile.carModel,
        carYear: profile.carYear ? parseInt(profile.carYear) : undefined,
        carDetails: profile.carDetails,
        createdAt: profile.createdAt,
      };
      
      setUserProfile(mappedProfile);
      
      // Check if profile is incomplete (no location)
      if (!profile.location) {
        setShowProfileModal(true);
      }
      
      // Pre-fill form fields
      setLocation(profile.location || '');
      setCarMake(profile.carMake || '');
      setCarModel(profile.carModel || '');
      setCarYear(profile.carYear?.toString() || '');
      setCarDetails(profile.carDetails || '');
    } catch (error) {
      console.error('Error fetching user profile:', error);
      // If profile doesn't exist, show modal to create it
      setShowProfileModal(true);
    }
  };

  const fetchMyEvents = async () => {
    if (!user) {
      console.log('No user, skipping fetch');
      return;
    }

    try {
      const data = await authenticatedGet<Event[]>('/api/events/my-events');
      console.log('My events fetched successfully:', data.length, 'events');
      setMyEvents(data);
    } catch (error) {
      console.error('Error fetching my events:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleSaveProfile = async () => {
    if (!location.trim()) {
      Alert.alert('Error', 'Location is required');
      return;
    }

    setEditingProfile(true);
    try {
      const profileData = {
        location: location.trim(),
        carMake: carMake.trim() || undefined,
        carModel: carModel.trim() || undefined,
        carYear: carYear.trim() || undefined,
        carDetails: carDetails.trim() || undefined,
      };

      // Use initialize endpoint if profile doesn't exist, otherwise use update endpoint
      let updatedProfile;
      if (!userProfile?.location) {
        // Profile doesn't exist yet, initialize it
        updatedProfile = await authenticatedPost<any>('/api/user/profile/initialize', profileData);
        console.log('Profile initialized:', updatedProfile);
      } else {
        // Profile exists, update it
        updatedProfile = await authenticatedPut<any>('/api/user/profile', profileData);
        console.log('Profile updated:', updatedProfile);
      }
      
      // Fetch the updated profile to get all fields
      await fetchUserProfile();
      setShowProfileModal(false);
      Alert.alert('Success', 'Profile saved successfully');
    } catch (error) {
      console.error('Error saving profile:', error);
      Alert.alert('Error', 'Failed to save profile. Please try again.');
    } finally {
      setEditingProfile(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    fetchUserData();
  };

  const handleSignOut = async () => {
    await signOut();
    router.replace('/(tabs)/(home)/');
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-NZ', { 
      day: 'numeric', 
      month: 'short', 
      year: 'numeric' 
    });
  };

  if (!user) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={[styles.header, Platform.OS === 'android' && { paddingTop: 48 }]}>
          <Text style={styles.headerTitle}>Profile</Text>
        </View>
        <View style={styles.notLoggedIn}>
          <IconSymbol 
            ios_icon_name="person" 
            android_material_icon_name="person" 
            size={64} 
            color={colors.textSecondary} 
          />
          <Text style={styles.notLoggedInTitle}>Not Logged In</Text>
          <Text style={styles.notLoggedInText}>
            Sign in to manage your events and profile
          </Text>
          <TouchableOpacity 
            style={styles.signInButton}
            onPress={() => router.push('/auth')}
          >
            <Text style={styles.signInButtonText}>Sign In</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, Platform.OS === 'android' && { paddingTop: 48 }]}>
        <Text style={styles.headerTitle}>Profile</Text>
        <View style={styles.headerActions}>
          {user && userProfile?.role === 'admin' && (
            <TouchableOpacity 
              style={styles.adminButton}
              onPress={() => router.push('/admin')}
            >
              <IconSymbol 
                ios_icon_name="settings" 
                android_material_icon_name="settings" 
                size={20} 
                color={colors.primary} 
              />
            </TouchableOpacity>
          )}
          <TouchableOpacity onPress={handleSignOut}>
            <Text style={styles.signOutButton}>Sign Out</Text>
          </TouchableOpacity>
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
        {/* User Info */}
        <View style={styles.userInfo}>
          <View style={styles.avatar}>
            <IconSymbol 
              ios_icon_name="person" 
              android_material_icon_name="person" 
              size={40} 
              color={colors.primary} 
            />
          </View>
          <Text style={styles.userName}>{user.name}</Text>
          <Text style={styles.userEmail}>{user.email}</Text>
          
          {userProfile?.role === 'admin' && (
            <View style={[styles.verifiedBadge, { backgroundColor: colors.primary }]}>
              <IconSymbol 
                ios_icon_name="settings" 
                android_material_icon_name="settings" 
                size={16} 
                color={colors.backgroundAlt} 
              />
              <Text style={[styles.verifiedText, { color: colors.backgroundAlt }]}>Administrator</Text>
            </View>
          )}
          
          {userProfile?.role === 'user' && (
            <View style={styles.verifiedBadge}>
              <IconSymbol 
                ios_icon_name="check-circle" 
                android_material_icon_name="check-circle" 
                size={16} 
                color={colors.success} 
              />
              <Text style={styles.verifiedText}>Verified Organizer</Text>
            </View>
          )}
          
          {userProfile?.role === 'pending' && (
            <View style={[styles.verifiedBadge, { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.pending }]}>
              <IconSymbol 
                ios_icon_name="schedule" 
                android_material_icon_name="schedule" 
                size={16} 
                color={colors.pending} 
              />
              <Text style={[styles.verifiedText, { color: colors.pending }]}>Pending Approval</Text>
            </View>
          )}
        </View>

        {/* Profile Details */}
        {userProfile && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Profile Details</Text>
              <TouchableOpacity onPress={() => setShowProfileModal(true)}>
                <IconSymbol 
                  ios_icon_name="edit" 
                  android_material_icon_name="edit" 
                  size={20} 
                  color={colors.primary} 
                />
              </TouchableOpacity>
            </View>

            <View style={styles.profileDetails}>
              <View style={styles.detailRow}>
                <IconSymbol 
                  ios_icon_name="location-on" 
                  android_material_icon_name="location-on" 
                  size={20} 
                  color={colors.primary} 
                />
                <View style={styles.detailContent}>
                  <Text style={styles.detailLabel}>Location</Text>
                  <Text style={styles.detailValue}>{userProfile.location || 'Not set'}</Text>
                </View>
              </View>

              {(userProfile.carMake || userProfile.carModel) && (
                <View style={styles.detailRow}>
                  <IconSymbol 
                    ios_icon_name="directions-car" 
                    android_material_icon_name="directions-car" 
                    size={20} 
                    color={colors.primary} 
                  />
                  <View style={styles.detailContent}>
                    <Text style={styles.detailLabel}>Vehicle</Text>
                    <Text style={styles.detailValue}>
                      {userProfile.carYear && `${userProfile.carYear} `}
                      {userProfile.carMake} {userProfile.carModel}
                    </Text>
                  </View>
                </View>
              )}

              {userProfile.carDetails && (
                <View style={styles.detailRow}>
                  <IconSymbol 
                    ios_icon_name="info" 
                    android_material_icon_name="info" 
                    size={20} 
                    color={colors.primary} 
                  />
                  <View style={styles.detailContent}>
                    <Text style={styles.detailLabel}>Car Details</Text>
                    <Text style={styles.detailValue}>{userProfile.carDetails}</Text>
                  </View>
                </View>
              )}
            </View>
          </View>
        )}

        {/* My Events Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>My Events</Text>
            <TouchableOpacity onPress={() => router.push('/add-event')}>
              <IconSymbol 
                ios_icon_name="add" 
                android_material_icon_name="add" 
                size={24} 
                color={colors.primary} 
              />
            </TouchableOpacity>
          </View>

          {loading ? (
            <ActivityIndicator size="large" color={colors.primary} style={styles.loader} />
          ) : myEvents.length === 0 ? (
            <View style={styles.emptyState}>
              <IconSymbol 
                ios_icon_name="event" 
                android_material_icon_name="event" 
                size={48} 
                color={colors.textSecondary} 
              />
              <Text style={styles.emptyStateText}>No events yet</Text>
              <TouchableOpacity 
                style={styles.addEventButton}
                onPress={() => router.push('/add-event')}
              >
                <Text style={styles.addEventButtonText}>Add Your First Event</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.eventsList}>
              {myEvents.map((event, index) => (
                <React.Fragment key={index}>
                  <TouchableOpacity
                    style={styles.eventCard}
                    onPress={() => router.push(`/event/${event.id}`)}
                  >
                    <View style={styles.eventCardHeader}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.eventCardTitle}>{event.title}</Text>
                        {event.category && (
                          <Text style={styles.eventCategory}>{event.category}</Text>
                        )}
                      </View>
                      {event.verified ? (
                        <View style={styles.verifiedIcon}>
                          <IconSymbol 
                            ios_icon_name="check-circle" 
                            android_material_icon_name="check-circle" 
                            size={20} 
                            color={colors.highlight} 
                          />
                        </View>
                      ) : (
                        <View style={styles.pendingIcon}>
                          <IconSymbol 
                            ios_icon_name="schedule" 
                            android_material_icon_name="schedule" 
                            size={20} 
                            color={colors.secondary} 
                          />
                        </View>
                      )}
                    </View>
                    <Text style={styles.eventCardDescription} numberOfLines={2}>
                      {event.description}
                    </Text>
                    <View style={styles.eventCardFooter}>
                      <View style={styles.eventCardInfo}>
                        <IconSymbol 
                          ios_icon_name="calendar-today" 
                          android_material_icon_name="calendar-today" 
                          size={14} 
                          color={colors.textSecondary} 
                        />
                        <Text style={styles.eventCardDate}>{formatDate(event.date)}</Text>
                      </View>
                      <View style={styles.eventCardInfo}>
                        <IconSymbol 
                          ios_icon_name="location-on" 
                          android_material_icon_name="location-on" 
                          size={14} 
                          color={colors.textSecondary} 
                        />
                        <Text style={styles.eventCardLocation}>{event.city}</Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                </React.Fragment>
              ))}
            </View>
          )}
        </View>

        {/* Bottom padding for floating tab bar */}
        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Profile Edit Modal */}
      <Modal
        visible={showProfileModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => !userProfile?.location && setShowProfileModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {userProfile?.location ? 'Edit Profile' : 'Complete Your Profile'}
              </Text>
              {userProfile?.location && (
                <TouchableOpacity onPress={() => setShowProfileModal(false)}>
                  <IconSymbol 
                    ios_icon_name="close" 
                    android_material_icon_name="close" 
                    size={24} 
                    color={colors.text} 
                  />
                </TouchableOpacity>
              )}
            </View>

            {!userProfile?.location && (
              <Text style={styles.modalSubtitle}>
                Please set your location to continue. Car details are optional.
              </Text>
            )}

            <ScrollView style={styles.modalScroll} showsVerticalScrollIndicator={false}>
              <View style={styles.formGroup}>
                <Text style={styles.label}>Location *</Text>
                <TextInput
                  style={styles.input}
                  value={location}
                  onChangeText={setLocation}
                  placeholder="e.g., Auckland, Wellington, Christchurch"
                  placeholderTextColor={colors.textSecondary}
                />
              </View>

              <Text style={styles.sectionDivider}>Car Details (Optional)</Text>

              <View style={styles.formGroup}>
                <Text style={styles.label}>Make</Text>
                <TextInput
                  style={styles.input}
                  value={carMake}
                  onChangeText={setCarMake}
                  placeholder="e.g., Toyota, Ford, Nissan"
                  placeholderTextColor={colors.textSecondary}
                />
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.label}>Model</Text>
                <TextInput
                  style={styles.input}
                  value={carModel}
                  onChangeText={setCarModel}
                  placeholder="e.g., Supra, Mustang, Skyline"
                  placeholderTextColor={colors.textSecondary}
                />
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.label}>Year</Text>
                <TextInput
                  style={styles.input}
                  value={carYear}
                  onChangeText={setCarYear}
                  placeholder="e.g., 1998"
                  placeholderTextColor={colors.textSecondary}
                  keyboardType="numeric"
                />
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.label}>Additional Details</Text>
                <TextInput
                  style={[styles.input, styles.textArea]}
                  value={carDetails}
                  onChangeText={setCarDetails}
                  placeholder="e.g., Modifications, color, etc."
                  placeholderTextColor={colors.textSecondary}
                  multiline
                  numberOfLines={4}
                  textAlignVertical="top"
                />
              </View>
            </ScrollView>

            <TouchableOpacity 
              style={styles.saveButton}
              onPress={handleSaveProfile}
              disabled={editingProfile}
            >
              {editingProfile ? (
                <ActivityIndicator size="small" color={colors.backgroundAlt} />
              ) : (
                <Text style={styles.saveButtonText}>Save Profile</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 20,
    backgroundColor: colors.backgroundAlt,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: colors.text,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  adminButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.card,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  signOutButton: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.primary,
  },
  notLoggedIn: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  notLoggedInTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.text,
    marginTop: 16,
  },
  notLoggedInText: {
    fontSize: 16,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: 8,
  },
  signInButton: {
    backgroundColor: colors.primary,
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: 24,
    marginTop: 24,
  },
  signInButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.backgroundAlt,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  userInfo: {
    alignItems: 'center',
    padding: 32,
    backgroundColor: colors.backgroundAlt,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  userName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.text,
  },
  userEmail: {
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: 4,
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    marginTop: 12,
    gap: 6,
  },
  verifiedText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.success,
  },
  section: {
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: colors.text,
  },
  profileDetails: {
    gap: 16,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  detailContent: {
    flex: 1,
  },
  detailLabel: {
    fontSize: 13,
    color: colors.textSecondary,
    marginBottom: 4,
  },
  detailValue: {
    fontSize: 16,
    color: colors.text,
    fontWeight: '500',
  },
  loader: {
    marginVertical: 40,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyStateText: {
    fontSize: 16,
    color: colors.textSecondary,
    marginTop: 12,
  },
  addEventButton: {
    backgroundColor: colors.primary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 20,
    marginTop: 16,
  },
  addEventButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.backgroundAlt,
  },
  eventsList: {
    gap: 12,
  },
  eventCard: {
    backgroundColor: colors.card,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    boxShadow: '0px 2px 8px rgba(0, 0, 0, 0.05)',
    elevation: 2,
  },
  eventCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  eventCardTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: colors.text,
  },
  eventCategory: {
    fontSize: 13,
    color: colors.primary,
    marginTop: 4,
    fontWeight: '500',
  },
  verifiedIcon: {
    marginLeft: 8,
  },
  pendingIcon: {
    marginLeft: 8,
  },
  eventCardDescription: {
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 20,
    marginBottom: 12,
  },
  eventCardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  eventCardInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  eventCardDate: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  eventCardLocation: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: colors.background,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.text,
  },
  modalSubtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: 24,
  },
  modalScroll: {
    maxHeight: 400,
  },
  sectionDivider: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
    marginTop: 8,
    marginBottom: 16,
  },
  formGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 8,
  },
  input: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: colors.text,
  },
  textArea: {
    minHeight: 100,
    paddingTop: 12,
  },
  saveButton: {
    backgroundColor: colors.primary,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 16,
  },
  saveButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.backgroundAlt,
  },
});
