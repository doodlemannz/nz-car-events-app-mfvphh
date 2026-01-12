import { StyleSheet, ViewStyle, TextStyle } from 'react-native';

export const colors = {
  // NZ Car Culture Theme - Bold racing colors with black accents
  primary: '#E63946',      // Racing Red - main action color
  secondary: '#F77F00',    // Burnt Orange - secondary actions
  accent: '#FCBF49',       // Golden Yellow - highlights
  background: '#0A0A0A',   // Deep Black - main background
  backgroundAlt: '#1A1A1A', // Dark Gray - cards and surfaces
  text: '#FFFFFF',         // White - primary text
  textSecondary: '#B0B0B0', // Light Gray - secondary text
  card: '#1F1F1F',         // Charcoal - card backgrounds
  highlight: '#06D6A0',    // Teal Green - success/verified
  border: '#2A2A2A',       // Dark border
  warning: '#F77F00',      // Orange - warnings
  danger: '#E63946',       // Red - errors/delete
  success: '#06D6A0',      // Green - success
  pending: '#FCBF49',      // Yellow - pending status
};

export const buttonStyles = StyleSheet.create({
  instructionsButton: {
    backgroundColor: colors.primary,
    alignSelf: 'center',
    width: '100%',
  },
  backButton: {
    backgroundColor: colors.backgroundAlt,
    alignSelf: 'center',
    width: '100%',
  },
});

export const commonStyles = StyleSheet.create({
  wrapper: {
    backgroundColor: colors.background,
    width: '100%',
    height: '100%',
  },
  container: {
    flex: 1,
    backgroundColor: colors.background,
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    maxWidth: 800,
    width: '100%',
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    textAlign: 'center',
    color: colors.text,
    marginBottom: 10
  },
  text: {
    fontSize: 16,
    fontWeight: '500',
    color: colors.text,
    marginBottom: 8,
    lineHeight: 24,
    textAlign: 'center',
  },
  section: {
    width: '100%',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  buttonContainer: {
    width: '100%',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  card: {
    backgroundColor: colors.backgroundAlt,
    borderColor: colors.grey,
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    marginVertical: 8,
    width: '100%',
    boxShadow: '0px 2px 3px rgba(0, 0, 0, 0.1)',
    elevation: 2,
  },
  icon: {
    width: 60,
    height: 60,
    tintColor: "white",
  },
});
