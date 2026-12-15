// Expo belongs to mobile/. Keep accidental `npx expo start` runs at the web root
// from serving Expo's default entry point instead of the actual mobile app.
throw new Error(
  'La app Expo está en mobile/. Desde la raíz ejecuta npm run mobile, o entra en mobile/ antes de usar Expo CLI.',
);
