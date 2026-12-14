package com.atharalkhair.app;

import android.app.NotificationManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.media.AudioManager;

public class KhushuReceiver extends BroadcastReceiver {
    public static final String ACTION_SILENCE = "com.atharalkhair.app.KHUSHU_SILENCE";
    public static final String ACTION_RESTORE = "com.atharalkhair.app.KHUSHU_RESTORE";
    private static final String PREFS = "athar_khushu_prefs";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null || intent.getAction() == null) return;
        String action = intent.getAction();

        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        AudioManager am = (AudioManager) context.getSystemService(Context.AUDIO_SERVICE);
        SharedPreferences prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);

        if (ACTION_SILENCE.equals(action)) {
            if (am != null) {
                prefs.edit()
                    .putInt("prev_ringer_mode", am.getRingerMode())
                    .apply();
            }
            if (nm != null && nm.isNotificationPolicyAccessGranted()) {
                nm.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_PRIORITY);
            } else if (am != null) {
                try {
                    am.setRingerMode(AudioManager.RINGER_MODE_SILENT);
                } catch (SecurityException ignored) {}
            }
        } else if (ACTION_RESTORE.equals(action)) {
            if (nm != null && nm.isNotificationPolicyAccessGranted()) {
                nm.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_ALL);
            }
            if (am != null) {
                int prev = prefs.getInt("prev_ringer_mode", AudioManager.RINGER_MODE_NORMAL);
                try {
                    am.setRingerMode(prev);
                } catch (SecurityException ignored) {}
            }
        }
    }
}
