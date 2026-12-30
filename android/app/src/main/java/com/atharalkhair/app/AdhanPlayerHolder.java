package com.atharalkhair.app;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.res.AssetFileDescriptor;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.os.Build;
import android.os.PowerManager;
import androidx.core.app.NotificationCompat;

public class AdhanPlayerHolder {
    public static final String CHANNEL_ID = "adhan_heads_up_v4";
    public static final int NOTIFICATION_ID = 7001;
    public static final String ACTION_ADHAN_ALARM = "com.atharalkhair.app.ACTION_ADHAN_ALARM";
    public static final String ACTION_STOP_ADHAN = "com.atharalkhair.app.ACTION_STOP_ADHAN";

    private static MediaPlayer mediaPlayer;
    private static PowerManager.WakeLock wakeLock;
    private static BroadcastReceiver hardwareStopReceiver;

    public static synchronized void startAdhan(
        Context context,
        boolean isFajr,
        String title,
        String body
    ) {
        stopAdhan(context, false);

        Context appContext = context.getApplicationContext();

        try {
            PowerManager pm = (PowerManager) appContext.getSystemService(Context.POWER_SERVICE);
            if (pm != null) {
                wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "atharalkhair:AdhanWakeLock");
                wakeLock.acquire(4 * 60 * 1000L);
            }
        } catch (Exception ignored) {
        }

        postHeadsUpNotification(appContext, title, body);
        registerHardwareStopReceiver(appContext);

        startRawMediaPlayer(appContext, isFajr, true);
    }

    public static synchronized void playPreview(Context context, boolean isFajr) {
        stopAdhan(context, false);
        Context appContext = context.getApplicationContext();
        registerHardwareStopReceiver(appContext);
        startRawMediaPlayer(appContext, isFajr, false);
    }

    private static void startRawMediaPlayer(Context appContext, boolean isFajr, boolean isAlarm) {
        try {
            int resId = isFajr ? R.raw.adhan_adel_katib_fajr : R.raw.adhan_adel_katib;
            AssetFileDescriptor afd = appContext.getResources().openRawResourceFd(resId);
            if (afd != null) {
                MediaPlayer mp = new MediaPlayer();
                mp.setAudioAttributes(
                    new AudioAttributes.Builder()
                        .setUsage(isAlarm ? AudioAttributes.USAGE_ALARM : AudioAttributes.USAGE_MEDIA)
                        .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                        .build()
                );
                mp.setDataSource(afd.getFileDescriptor(), afd.getStartOffset(), afd.getLength());
                afd.close();
                mp.setOnCompletionListener(player -> stopAdhan(appContext, true));
                mp.setOnErrorListener((player, what, extra) -> {
                    stopAdhan(appContext, false);
                    return true;
                });
                mp.prepare();
                mp.start();
                mediaPlayer = mp;
            }
        } catch (Exception ignored) {
        }
    }

    private static void postHeadsUpNotification(Context appContext, String title, String body) {
        NotificationManager nm = (NotificationManager) appContext.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                "تنبيهات الأذان ومواقيت الصلاة",
                NotificationManager.IMPORTANCE_HIGH
            );
            channel.setDescription("تنبيهات الأذان بصوت الشيخ عادل كاتب");
            channel.enableVibration(true);
            channel.setSound(null, null);
            channel.setLockscreenVisibility(NotificationCompat.VISIBILITY_PUBLIC);
            nm.createNotificationChannel(channel);
        }

        Intent openIntent = new Intent(appContext, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        openIntent.putExtra("stop_adhan", true);
        PendingIntent contentPi = PendingIntent.getActivity(
            appContext,
            7101,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        Intent stopIntent = new Intent(appContext, AdhanAlarmReceiver.class);
        stopIntent.setAction(ACTION_STOP_ADHAN);
        PendingIntent stopPi = PendingIntent.getBroadcast(
            appContext,
            7102,
            stopIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        NotificationCompat.Builder builder = new NotificationCompat.Builder(appContext, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_athar)
            .setColor(0xFF0F5132)
            .setContentTitle(title != null && !title.isEmpty() ? title : "حان الآن موعد الصلاة")
            .setContentText(body != null && !body.isEmpty() ? body : "بصوت الشيخ عادل كاتب — أثر الخير")
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setAutoCancel(true)
            .setDefaults(NotificationCompat.DEFAULT_VIBRATE)
            .setContentIntent(contentPi)
            .setDeleteIntent(stopPi)
            .addAction(0, "إيقاف الأذان", stopPi);

        nm.notify(NOTIFICATION_ID, builder.build());
    }

    private static void registerHardwareStopReceiver(Context appContext) {
        if (hardwareStopReceiver != null) return;
        hardwareStopReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                stopAdhan(appContext, true);
            }
        };
        IntentFilter filter = new IntentFilter();
        filter.addAction(Intent.ACTION_SCREEN_OFF);
        filter.addAction("android.media.VOLUME_CHANGED_ACTION");
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            appContext.registerReceiver(hardwareStopReceiver, filter, Context.RECEIVER_NOT_EXPORTED);
        } else {
            appContext.registerReceiver(hardwareStopReceiver, filter);
        }
    }

    public static synchronized void stopAdhan(Context context, boolean notifyWebView) {
        boolean wasPlaying = mediaPlayer != null;

        if (mediaPlayer != null) {
            try {
                if (mediaPlayer.isPlaying()) {
                    mediaPlayer.stop();
                }
                mediaPlayer.release();
            } catch (Exception ignored) {
            }
            mediaPlayer = null;
        }

        if (wakeLock != null) {
            try {
                if (wakeLock.isHeld()) {
                    wakeLock.release();
                }
            } catch (Exception ignored) {
            }
            wakeLock = null;
        }

        if (hardwareStopReceiver != null && context != null) {
            try {
                context.getApplicationContext().unregisterReceiver(hardwareStopReceiver);
            } catch (Exception ignored) {
            }
            hardwareStopReceiver = null;
        }

        if (context != null) {
            try {
                NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
                if (nm != null) {
                    nm.cancel(NOTIFICATION_ID);
                }
            } catch (Exception ignored) {
            }
        }

        if (notifyWebView && wasPlaying) {
            MainActivity.dispatchAdhanStoppedToWebView();
        }
    }
}
