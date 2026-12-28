package com.atharalkhair.app;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONArray;
import org.json.JSONObject;

@CapacitorPlugin(name = "NativeAdhan")
public class NativeAdhanPlugin extends Plugin {

    private void scheduleSingleAlarm(
        Context ctx,
        AlarmManager am,
        int requestCode,
        long triggerAtMillis,
        boolean isFajr,
        String title,
        String body
    ) {
        Intent intent = new Intent(ctx, AdhanAlarmReceiver.class);
        intent.setAction(AdhanPlayerHolder.ACTION_ADHAN_ALARM);
        intent.putExtra("isFajr", isFajr);
        intent.putExtra("title", title);
        intent.putExtra("body", body);

        PendingIntent pi = PendingIntent.getBroadcast(
            ctx,
            requestCode,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        boolean canExact = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || am.canScheduleExactAlarms();
        try {
            if (canExact) {
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMillis, pi);
            } else {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMillis, pi);
            }
        } catch (SecurityException se) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMillis, pi);
        }
    }

    @PluginMethod
    public void scheduleTestAdhan(PluginCall call) {
        Context ctx = getContext();
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) {
            call.reject("AlarmManager unavailable");
            return;
        }

        boolean isFajr = Boolean.TRUE.equals(call.getBoolean("isFajr", false));
        String title = call.getString("title", "تجربة صوت الأذان — الشيخ عادل كاتب");
        String body = call.getString("body", "الله أكبر الله أكبر — إشعار تجريبي لصوت الأذان");
        long triggerAt = System.currentTimeMillis() + 5000L;

        scheduleSingleAlarm(ctx, am, 7999, triggerAt, isFajr, title, body);

        JSObject ret = new JSObject();
        ret.put("scheduled", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void scheduleWeeklyPrayers(PluginCall call) {
        Context ctx = getContext();
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) {
            call.reject("AlarmManager unavailable");
            return;
        }

        String rawJson = call.getString("prayersJson", "[]");
        try {
            for (int id = 3001; id <= 3045; id++) {
                Intent cancelIntent = new Intent(ctx, AdhanAlarmReceiver.class);
                cancelIntent.setAction(AdhanPlayerHolder.ACTION_ADHAN_ALARM);
                PendingIntent existing = PendingIntent.getBroadcast(
                    ctx,
                    id,
                    cancelIntent,
                    PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE
                );
                if (existing != null) {
                    am.cancel(existing);
                    existing.cancel();
                }
            }

            JSONArray arr = new JSONArray(rawJson);
            long now = System.currentTimeMillis();
            int count = 0;

            for (int i = 0; i < arr.length(); i++) {
                JSONObject obj = arr.getJSONObject(i);
                int id = obj.optInt("id", 3001 + i);
                long triggerAt = obj.optLong("triggerAt", 0L);
                if (triggerAt <= now) continue;
                boolean isFajr = obj.optBoolean("isFajr", false);
                String title = obj.optString("title", "حان الآن موعد الصلاة");
                String body = obj.optString("body", "بصوت الشيخ عادل كاتب — أثر الخير");
                scheduleSingleAlarm(ctx, am, id, triggerAt, isFajr, title, body);
                count++;
            }

            JSObject ret = new JSObject();
            ret.put("scheduled", count);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }

    @PluginMethod
    public void stopAdhan(PluginCall call) {
        AdhanPlayerHolder.stopAdhan(getContext(), true);
        call.resolve();
    }
}
