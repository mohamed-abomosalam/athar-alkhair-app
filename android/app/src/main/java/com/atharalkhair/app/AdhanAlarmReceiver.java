package com.atharalkhair.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class AdhanAlarmReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null) return;
        String action = intent.getAction();
        if (AdhanPlayerHolder.ACTION_STOP_ADHAN.equals(action)) {
            AdhanPlayerHolder.stopAdhan(context, true);
            return;
        }

        if (AdhanPlayerHolder.ACTION_ADHAN_ALARM.equals(action)) {
            boolean isFajr = intent.getBooleanExtra("isFajr", false);
            String title = intent.getStringExtra("title");
            String body = intent.getStringExtra("body");
            AdhanPlayerHolder.startAdhan(context, isFajr, title, body);
        }
    }
}
