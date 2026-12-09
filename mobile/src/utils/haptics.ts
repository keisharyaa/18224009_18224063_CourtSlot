import * as Haptics from 'expo-haptics';

/** Haptic ringan. Selalu aman dipanggil (gagal diam di web/simulator). */
export const haptics = {
  tap() {
    Haptics.selectionAsync().catch(() => {});
  },
  light() {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  },
  success() {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  },
  warning() {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
  },
  error() {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
  },
};
