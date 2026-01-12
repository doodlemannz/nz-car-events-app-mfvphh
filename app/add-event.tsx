
import React, { useState, useEffect } from "react";
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  TextInput,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Platform,
  Image,
  Modal
} from "react-native";
import { useRouter, Stack } from "expo-router";
import { IconSymbol } from "@/components/IconSymbol";
import { colors } from "@/styles/commonStyles";
import { useAuth } from "@/contexts/AuthContext";
import { authenticatedGet, authenticatedPost, apiGet, BACKEND_URL } from "@/utils/api";
import * as ImagePicker from 'expo-image-picker';
import DateTimePicker from '@react-native-community/datetimepicker';
import { getBearerToken } from "@/utils/api";

const CATEGORIES = [
  "Car Show",
  "Track Day",
  "Cruise",
  "Car Meet",
  "Drift Event",
  "Festival",
  "Motorsport",
  "Autocross",
  "Drag Racing",
  "Other"
];

export default function AddEventScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [city, setCity] = useState('');
  const [category, setCategory] = useState('');
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [date, setDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [userRole, setUserRole] = useState<string>('user');
  const [categories, setCategories] = useState<string[]>(CATEGORIES);

  useEffect(() => {
    fetchUserRole();
    fetchCategories();
  }, []);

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

  const fetchCategories = async () => {
    try {
      const data = await apiGet<string[]>('/api/events/categories');
      if (data && data.length > 0) {
        setCategories(data);
      }
    } catch (error) {
      console.error('Error fetching categories:', error);
      // Use default categories if fetch fails
    }
  };

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [16, 9],
      quality: 0.8,
    });

    if (!result.canceled && result.assets[0]) {
      setImageUri(result.assets[0].uri);
    }
  };

  const uploadImage = async (uri: string): Promise<{ url: string; key: string } | null> => {
    try {
      setUploading(true);
      const formData = new FormData();
      
      // Create file object for upload
      const filename = uri.split('/').pop() || 'image.jpg';
      const match = /\.(\w+)$/.exec(filename);
      const type = match ? `image/${match[1]}` : 'image/jpeg';

      formData.append('image', {
        uri,
        name: filename,
        type,
      } as any);

      console.log('Uploading image to:', `${BACKEND_URL}/api/uploads/event-image`);
      
      // Get the bearer token from storage
      const token = await getBearerToken();
      
      if (!token) {
        console.error('No auth token found');
        Alert.alert('Error', 'You must be logged in to upload images');
        return null;
      }
      
      const response = await fetch(`${BACKEND_URL}/api/uploads/event-image`, {
        method: 'POST',
        body: formData,
        headers: {
          'Authorization': `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        console.error('Failed to upload image:', response.status);
        const errorText = await response.text();
        console.error('Error response:', errorText);
        return null;
      }
      
      const data = await response.json();
      console.log('Image uploaded successfully:', data);
      return { url: data.url, key: data.key };
    } catch (error) {
      console.error('Error uploading image:', error);
      return null;
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async () => {
    if (!title.trim() || !description.trim() || !location.trim() || !city.trim() || !category) {
      Alert.alert('Error', 'Please fill in all required fields including category');
      return;
    }

    if (!user) {
      Alert.alert('Error', 'You must be logged in to add an event');
      return;
    }

    if (userRole === 'pending') {
      Alert.alert(
        'Account Pending Approval', 
        'Your account is awaiting administrator approval. You will be able to create events once your account is approved.'
      );
      return;
    }

    setSubmitting(true);

    try {
      // Step 1: Create the event first
      const eventData = {
        title: title.trim(),
        description: description.trim(),
        location: location.trim(),
        city: city.trim(),
        category: category,
        date: date.toISOString(),
        endDate: date.toISOString(), // Using same date for now, can be enhanced later
      };

      console.log('Creating event:', eventData);
      const newEvent = await authenticatedPost<{ id: string; message: string }>('/api/events', eventData);
      console.log('Event created successfully:', newEvent);

      // Step 2: If there's an image, upload it and attach to the event
      if (imageUri && newEvent.id) {
        const uploadResult = await uploadImage(imageUri);
        
        if (uploadResult && uploadResult.key) {
          console.log('Attaching image to event:', newEvent.id);
          try {
            await authenticatedPost(`/api/events/${newEvent.id}/image`, { imageKey: uploadResult.key });
            console.log('Image attached successfully');
          } catch (error) {
            console.error('Failed to attach image:', error);
            // Don't fail the whole operation if image attachment fails
          }
        }
      }

      Alert.alert(
        'Success', 
        'Your event has been submitted and is pending verification.',
        [{ text: 'OK', onPress: () => router.back() }]
      );
    } catch (error) {
      console.error('Error creating event:', error);
      Alert.alert('Error', 'Failed to create event. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const onDateChange = (event: any, selectedDate?: Date) => {
    setShowDatePicker(false);
    if (selectedDate) {
      setDate(selectedDate);
    }
  };

  const onTimeChange = (event: any, selectedTime?: Date) => {
    setShowTimePicker(false);
    if (selectedTime) {
      const newDate = new Date(date);
      newDate.setHours(selectedTime.getHours());
      newDate.setMinutes(selectedTime.getMinutes());
      setDate(newDate);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Stack.Screen 
        options={{ 
          title: 'Add Event',
          headerRight: () => (
            <TouchableOpacity 
              onPress={handleSubmit} 
              disabled={submitting}
              style={styles.submitButton}
            >
              {submitting ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <Text style={styles.submitButtonText}>Submit</Text>
              )}
            </TouchableOpacity>
          )
        }} 
      />
      
      <ScrollView 
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.form}>
          <View style={styles.infoBox}>
            <IconSymbol 
              ios_icon_name="info" 
              android_material_icon_name="info" 
              size={20} 
              color={colors.primary} 
            />
            <Text style={styles.infoText}>
              Your event will be reviewed before appearing publicly
            </Text>
          </View>

          {/* Image Upload */}
          <View style={styles.formGroup}>
            <Text style={styles.label}>Event Image (Optional)</Text>
            <TouchableOpacity 
              style={styles.imageUpload}
              onPress={pickImage}
              disabled={uploading}
            >
              {imageUri ? (
                <Image source={{ uri: imageUri }} style={styles.uploadedImage} />
              ) : (
                <View style={styles.uploadPlaceholder}>
                  <IconSymbol 
                    ios_icon_name="camera" 
                    android_material_icon_name="camera" 
                    size={32} 
                    color={colors.textSecondary} 
                  />
                  <Text style={styles.uploadText}>Tap to add image</Text>
                </View>
              )}
            </TouchableOpacity>
          </View>

          {/* Title */}
          <View style={styles.formGroup}>
            <Text style={styles.label}>Event Title *</Text>
            <TextInput
              style={styles.input}
              value={title}
              onChangeText={setTitle}
              placeholder="e.g., Auckland Car Show 2024"
              placeholderTextColor={colors.textSecondary}
            />
          </View>

          {/* Category */}
          <View style={styles.formGroup}>
            <Text style={styles.label}>Category *</Text>
            <TouchableOpacity 
              style={styles.categoryButton}
              onPress={() => setShowCategoryModal(true)}
            >
              <Text style={category ? styles.categoryButtonTextSelected : styles.categoryButtonText}>
                {category || 'Select a category'}
              </Text>
              <IconSymbol 
                ios_icon_name="arrow-drop-down" 
                android_material_icon_name="arrow-drop-down" 
                size={24} 
                color={colors.textSecondary} 
              />
            </TouchableOpacity>
          </View>

          {/* Description */}
          <View style={styles.formGroup}>
            <Text style={styles.label}>Description *</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={description}
              onChangeText={setDescription}
              placeholder="Describe your event..."
              placeholderTextColor={colors.textSecondary}
              multiline
              numberOfLines={6}
              textAlignVertical="top"
            />
          </View>

          {/* Location */}
          <View style={styles.formGroup}>
            <Text style={styles.label}>Venue/Address *</Text>
            <TextInput
              style={styles.input}
              value={location}
              onChangeText={setLocation}
              placeholder="e.g., ASB Showgrounds, 217 Green Lane West"
              placeholderTextColor={colors.textSecondary}
            />
          </View>

          {/* City */}
          <View style={styles.formGroup}>
            <Text style={styles.label}>City *</Text>
            <TextInput
              style={styles.input}
              value={city}
              onChangeText={setCity}
              placeholder="e.g., Auckland"
              placeholderTextColor={colors.textSecondary}
            />
          </View>

          {/* Date */}
          <View style={styles.formGroup}>
            <Text style={styles.label}>Date *</Text>
            <TouchableOpacity 
              style={styles.dateButton}
              onPress={() => setShowDatePicker(true)}
            >
              <IconSymbol 
                ios_icon_name="calendar-today" 
                android_material_icon_name="calendar-today" 
                size={20} 
                color={colors.primary} 
              />
              <Text style={styles.dateButtonText}>
                {date.toLocaleDateString('en-NZ', { 
                  weekday: 'short',
                  day: 'numeric', 
                  month: 'short', 
                  year: 'numeric' 
                })}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Time */}
          <View style={styles.formGroup}>
            <Text style={styles.label}>Time *</Text>
            <TouchableOpacity 
              style={styles.dateButton}
              onPress={() => setShowTimePicker(true)}
            >
              <IconSymbol 
                ios_icon_name="access-time" 
                android_material_icon_name="access-time" 
                size={20} 
                color={colors.primary} 
              />
              <Text style={styles.dateButtonText}>
                {date.toLocaleTimeString('en-NZ', { 
                  hour: '2-digit', 
                  minute: '2-digit' 
                })}
              </Text>
            </TouchableOpacity>
          </View>

          {showDatePicker && (
            <DateTimePicker
              value={date}
              mode="date"
              display="default"
              onChange={onDateChange}
              minimumDate={new Date()}
            />
          )}

          {showTimePicker && (
            <DateTimePicker
              value={date}
              mode="time"
              display="default"
              onChange={onTimeChange}
            />
          )}
        </View>
      </ScrollView>

      {/* Category Selection Modal */}
      <Modal
        visible={showCategoryModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowCategoryModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Category</Text>
              <TouchableOpacity onPress={() => setShowCategoryModal(false)}>
                <IconSymbol 
                  ios_icon_name="close" 
                  android_material_icon_name="close" 
                  size={24} 
                  color={colors.text} 
                />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.categoryList} showsVerticalScrollIndicator={false}>
              {categories.map((cat, index) => (
                <React.Fragment key={index}>
                  <TouchableOpacity
                    style={[
                      styles.categoryItem,
                      category === cat && styles.categoryItemSelected
                    ]}
                    onPress={() => {
                      setCategory(cat);
                      setShowCategoryModal(false);
                    }}
                  >
                    <Text style={[
                      styles.categoryItemText,
                      category === cat && styles.categoryItemTextSelected
                    ]}>
                      {cat}
                    </Text>
                    {category === cat && (
                      <IconSymbol 
                        ios_icon_name="check" 
                        android_material_icon_name="check" 
                        size={20} 
                        color={colors.primary} 
                      />
                    )}
                  </TouchableOpacity>
                </React.Fragment>
              ))}
            </ScrollView>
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
  submitButton: {
    marginRight: 16,
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.primary,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  form: {
    padding: 20,
  },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.backgroundAlt,
    padding: 12,
    borderRadius: 8,
    marginBottom: 24,
    gap: 8,
    borderWidth: 1,
    borderColor: colors.accent,
  },
  infoText: {
    flex: 1,
    fontSize: 13,
    color: colors.text,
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
    minHeight: 120,
    paddingTop: 12,
  },
  categoryButton: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: 12,
  },
  categoryButtonText: {
    fontSize: 16,
    color: colors.textSecondary,
  },
  categoryButtonTextSelected: {
    fontSize: 16,
    color: colors.text,
    fontWeight: '500',
  },
  imageUpload: {
    width: '100%',
    height: 200,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: colors.card,
    borderWidth: 2,
    borderColor: colors.border,
    borderStyle: 'dashed',
  },
  uploadedImage: {
    width: '100%',
    height: '100%',
  },
  uploadPlaceholder: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  uploadText: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  dateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: 12,
    gap: 12,
  },
  dateButtonText: {
    fontSize: 16,
    color: colors.text,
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
    maxHeight: '70%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.text,
  },
  categoryList: {
    maxHeight: 400,
  },
  categoryItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderRadius: 8,
    marginBottom: 8,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  categoryItemSelected: {
    backgroundColor: colors.backgroundAlt,
    borderColor: colors.primary,
  },
  categoryItemText: {
    fontSize: 16,
    color: colors.text,
  },
  categoryItemTextSelected: {
    fontWeight: '600',
    color: colors.primary,
  },
});
