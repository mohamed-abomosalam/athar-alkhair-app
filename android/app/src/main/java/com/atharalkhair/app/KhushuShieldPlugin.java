package com.atharalkhair.app;

import android.app.AlarmManager;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.provider.Settings;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "KhushuShield")
public class KhushuShieldPlugin extends Plugin {

    @PluginMethod
    public void checkDndPermission(PluginCall call) {
        NotificationManager nm = (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
        boolean granted = nm != null && nm.isNotificationPolicyAccessGranted();
        JSObject ret = new JSObject();
        ret.put("granted", granted);
        call.resolve(ret);
    }

    @PluginMethod
    public void openDndSettings(PluginCall call) {
        Intent intent = new Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(intent);
        call.resolve();
    }

    @PluginMethod
    public void scheduleShield(PluginCall call) {
        JSArray prayers = call.getArray("windows");
        if (prayers == null) {
            call.reject("Missing windows array");
            return;
        }

        AlarmManager alarmManager = (AlarmManager) getContext().getSystemService(Context.ALARM_SERVICE);
        if (alarmManager == null) {
            call.reject("AlarmManager unavailable");
            return;
        }

        try {
            for (int i = 0; i < prayers.length(); i++) {
                var obj = prayers.getJSONObject(i);
                long startAt = obj.getLong("startAt");
                long endAt = obj.getLong("endAt");
                int reqCode = 5000 + (i * 2);

                Intent silenceIntent = new Intent(getContext(), KhushuReceiver.class);
                silenceIntent.setAction(KhushuReceiver.ACTION_SILENCE);
                PendingIntent silencePi = PendingIntent.getBroadcast(
                    getContext(),
                    reqCode,
                    silenceIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                );

                Intent restoreIntent = new Intent(getContext(), KhushuReceiver.class);
                restoreIntent.setAction(KhushuReceiver.ACTION_RESTORE);
                PendingIntent restorePi = PendingIntent.getBroadcast(
                    getContext(),
                    reqCode + 1,
                    restoreIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                );

                boolean canExact = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || alarmManager.canScheduleExactAlarms();
                if (canExact) {
                    alarmManager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, startAt, silencePi);
                    alarmManager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, endAt, restorePi);
                } else {
                    alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, startAt, silencePi);
                    alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, endAt, restorePi);
                }
            }

            JSObject ret = new JSObject();
            ret.put("scheduled", prayers.length());
            call.resolve(ret);
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }
}
