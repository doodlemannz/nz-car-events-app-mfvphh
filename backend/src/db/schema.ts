import { pgTable, text, timestamp, boolean, uuid, index } from 'drizzle-orm/pg-core';
import { user } from './auth-schema.js';

/**
 * User Roles Table
 * Tracks user role status: pending (awaiting approval), user (approved), admin
 */
export const userRoles = pgTable('user_roles', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: text('user_id').notNull().unique().references(() => user.id, { onDelete: 'cascade' }),
  role: text('role', { enum: ['pending', 'user', 'admin'] }).default('pending').notNull(),
  approvedAt: timestamp('approved_at'),
  rejectedAt: timestamp('rejected_at'),
  rejectionReason: text('rejection_reason'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().$onUpdate(() => new Date()).notNull(),
}, (table) => [
  index('user_roles_role_idx').on(table.role),
  index('user_roles_user_id_idx').on(table.userId),
]);

/**
 * Car Events Table
 * Stores car event information with verification workflow
 */
export const events = pgTable('events', {
  id: uuid('id').primaryKey().defaultRandom(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  location: text('location').notNull(),
  city: text('city').notNull(),
  category: text('category', {
    enum: ['Car Show', 'Track Day', 'Cruise', 'Car Meet', 'Drift Event', 'Festival', 'Motorsport', 'Autocross', 'Drag Racing', 'Other']
  }).notNull(),
  date: timestamp('date').notNull(),
  endDate: timestamp('end_date').notNull(),
  imageKey: text('image_key'), // Storage key for the event image
  organizerId: text('organizer_id').notNull().references(() => user.id, { onDelete: 'cascade' }),
  verified: boolean('verified').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().$onUpdate(() => new Date()).notNull(),
}, (table) => [
  index('events_organizer_id_idx').on(table.organizerId),
  index('events_verified_idx').on(table.verified),
  index('events_category_idx').on(table.category),
  index('events_date_idx').on(table.date),
]);

/**
 * Adverts Table
 * Stores sponsored content for car events
 */
export const adverts = pgTable('adverts', {
  id: uuid('id').primaryKey().defaultRandom(),
  title: text('title').notNull(),
  imageKey: text('image_key').notNull(), // Storage key for the advert image
  link: text('link').notNull(),
  active: boolean('active').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().$onUpdate(() => new Date()).notNull(),
}, (table) => [
  index('adverts_active_idx').on(table.active),
]);

/**
 * User Profiles Table
 * Stores user profile information including location and car details
 */
export const userProfiles = pgTable('user_profiles', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: text('user_id').notNull().unique().references(() => user.id, { onDelete: 'cascade' }),
  location: text('location').notNull(), // User's location/city in NZ
  carMake: text('car_make'), // Car manufacturer (e.g., "Toyota", "Ford")
  carModel: text('car_model'), // Car model (e.g., "Supra", "Mustang")
  carYear: text('car_year'), // Car year
  carDetails: text('car_details'), // Additional car details
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().$onUpdate(() => new Date()).notNull(),
}, (table) => [
  index('user_profiles_user_id_idx').on(table.userId),
]);
