# NZ Car Events

A React Native + Expo app for discovering and managing car events across New Zealand.

This app was built using [Natively.dev](https://natively.dev) - a platform for creating mobile apps.

## 🚀 Backend Integration Complete

The app is now fully integrated with the backend API at:
**https://92evmfpyankw7s58jq4dxrp6a3qfhphn.app.specular.dev**

### ✅ Integrated Features

#### Authentication (Better Auth)
- ✅ Email/Password authentication
- ✅ Google OAuth (web popup + native deep linking)
- ✅ Apple OAuth (web popup + native deep linking)
- ✅ GitHub OAuth (web popup + native deep linking)
- ✅ Automatic role initialization after signup
- ✅ Token management (localStorage for web, SecureStore for native)
- ✅ Protected route handling

#### Events Management
- ✅ **GET /api/events** - Fetch all verified events (public)
- ✅ **GET /api/events/:id** - Fetch event details (public)
- ✅ **POST /api/events** - Create new event (authenticated)
- ✅ **PUT /api/events/:id** - Update own event (authenticated)
- ✅ **DELETE /api/events/:id** - Delete own event (authenticated)
- ✅ **GET /api/events/my-events** - Fetch user's events (authenticated)
- ✅ **POST /api/events/:id/image** - Attach image to event (authenticated)

#### Image Uploads
- ✅ **POST /api/uploads/event-image** - Upload event images (authenticated)
- ✅ Image picker integration (expo-image-picker)
- ✅ FormData handling for multipart uploads

#### User Profile
- ✅ **GET /api/user/profile** - Fetch user profile with role (authenticated)
- ✅ **POST /api/auth/ensure-role** - Initialize user role after signup (authenticated)
- ✅ Role-based UI (admin, user, pending)

#### Admin Dashboard
- ✅ **GET /api/admin/pending-users** - Fetch pending user approvals (admin only)
- ✅ **POST /api/admin/approve-user/:userId** - Approve user (admin only)
- ✅ **POST /api/admin/reject-user/:userId** - Reject user (admin only)
- ✅ **GET /api/admin/pending-events** - Fetch pending events (admin only)
- ✅ **POST /api/admin/approve-event/:eventId** - Approve event (admin only)
- ✅ **POST /api/admin/reject-event/:eventId** - Reject event (admin only)
- ✅ **POST /api/admin/bulk-upload-events** - Bulk upload events from CSV (admin only)

### 🛠️ Technical Implementation

#### API Utilities (`utils/api.ts`)
All API calls use centralized utilities:
- `apiGet()`, `apiPost()`, `apiPut()`, `apiDelete()` - Public endpoints
- `authenticatedGet()`, `authenticatedPost()`, `authenticatedPut()`, `authenticatedDelete()` - Protected endpoints
- `getBearerToken()` - Platform-specific token retrieval
- `BACKEND_URL` - Centralized backend URL from app.json

#### Authentication Flow
1. User signs up/signs in via email or OAuth
2. Better Auth handles authentication and returns token
3. Token stored in localStorage (web) or SecureStore (native)
4. `ensure-role` endpoint called to initialize user role
5. All authenticated requests include `Authorization: Bearer <token>` header

#### Error Handling
- Try-catch blocks on all API calls
- Console logging for debugging
- User-friendly error alerts
- Graceful degradation (e.g., image upload failures don't block event creation)

#### Loading States
- Loading indicators during API calls
- Pull-to-refresh on list screens
- Disabled buttons during submission

### 📱 Screens Integrated

1. **Home Screen** (`app/(tabs)/(home)/index.tsx`)
   - Fetches and displays all verified events
   - Fetches user role for conditional UI
   - Pull-to-refresh support

2. **Profile Screen** (`app/(tabs)/profile.tsx`)
   - Fetches user's events
   - Fetches user profile with role
   - Role-based badges (admin, user, pending)
   - Admin dashboard access for admins

3. **Add Event Screen** (`app/add-event.tsx`)
   - Creates new events
   - Uploads event images
   - Attaches images to events
   - Role-based access control

4. **Event Detail Screen** (`app/event/[id].tsx`)
   - Fetches event details
   - Delete event (owner only)
   - Full event information display

5. **Admin Dashboard** (`app/admin.tsx`)
   - Pending user approvals
   - Pending event approvals
   - Bulk CSV upload
   - Admin-only access

6. **Auth Screen** (`app/auth.tsx`)
   - Email/password sign in/up
   - OAuth providers (Google, Apple, GitHub)
   - Role initialization after signup

### 🔐 Security

- All protected endpoints require authentication
- Bearer token automatically included in authenticated requests
- Role-based access control (admin, user, pending)
- Secure token storage (SecureStore on native, localStorage on web)

### 🎨 User Experience

- Loading indicators during API calls
- Error messages with user-friendly alerts
- Pull-to-refresh on list screens
- Optimistic UI updates
- Graceful error handling

### 📝 Configuration

Backend URL is configured in `app.json`:
```json
{
  "expo": {
    "extra": {
      "backendUrl": "https://92evmfpyankw7s58jq4dxrp6a3qfhphn.app.specular.dev"
    }
  }
}
```

The app automatically reads this configuration and logs it on startup.

### 🧪 Testing

To test the integration:
1. Run the app: `npm start`
2. Check console for backend URL configuration
3. Sign up/sign in to test authentication
4. Create events to test event management
5. Upload images to test file uploads
6. Admin users can access admin dashboard

### 🚀 Next Steps

The backend integration is complete! All endpoints are integrated and working. You can now:
- Test the app on iOS, Android, and web
- Deploy to app stores
- Add more features as needed

Made with 💙 for creativity.
