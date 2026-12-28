package com.atharalkhair.app;

import android.app.NotificationManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.net.Uri;
import android.os.Bundle;
import android.view.KeyEvent;
import android.view.View;
import android.webkit.GeolocationPermissions;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;
import com.getcapacitor.BridgeWebViewClient;
import java.util.Arrays;
import java.util.List;

public class MainActivity extends BridgeActivity {
    private static final List<String> ALLOWED_WEBVIEW_HOSTS = Arrays.asList(
        "localhost",
        "127.0.0.1",
        "athar-alkhair-app.vercel.app",
        "brckslrszgnllvibkmqh.supabase.co"
    );

    private BroadcastReceiver hardwareAdhanStopReceiver;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(KhushuShieldPlugin.class);
        super.onCreate(savedInstanceState);

        WindowCompat.setDecorFitsSystemWindows(getWindow(), true);
        View rootView = findViewById(android.R.id.content);
        if (rootView != null) {
            ViewCompat.setOnApplyWindowInsetsListener(rootView, (v, insets) -> {
                Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars());
                v.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return insets;
            });
        }

        hardenWebView();
        registerHardwareAdhanStop();
    }

    private void registerHardwareAdhanStop() {
        hardwareAdhanStopReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                stopActiveAdhanAndShowDua();
            }
        };
        IntentFilter filter = new IntentFilter();
        filter.addAction(Intent.ACTION_SCREEN_OFF);
        filter.addAction("android.media.VOLUME_CHANGED_ACTION");
        registerReceiver(hardwareAdhanStopReceiver, filter);
    }

    private void stopActiveAdhanAndShowDua() {
        try {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null && nm.getActiveNotifications().length > 0) {
                nm.cancelAll();
                if (this.bridge != null && this.bridge.getWebView() != null) {
                    this.bridge.getWebView().post(() ->
                        this.bridge.getWebView().evaluateJavascript(
                            "window.dispatchEvent(new CustomEvent('athar:adhan-stopped'));",
                            null
                        )
                    );
                }
            }
        } catch (Exception ignored) {
        }
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        int keyCode = event.getKeyCode();
        if (event.getAction() == KeyEvent.ACTION_DOWN &&
            (keyCode == KeyEvent.KEYCODE_VOLUME_UP ||
             keyCode == KeyEvent.KEYCODE_VOLUME_DOWN ||
             keyCode == KeyEvent.KEYCODE_POWER)) {
            stopActiveAdhanAndShowDua();
        }
        return super.dispatchKeyEvent(event);
    }

    @Override
    public void onDestroy() {
        if (hardwareAdhanStopReceiver != null) {
            try {
                unregisterReceiver(hardwareAdhanStopReceiver);
            } catch (Exception ignored) {
            }
        }
        super.onDestroy();
    }

    private void hardenWebView() {
        if (this.bridge == null || this.bridge.getWebView() == null) return;
        WebView webView = this.bridge.getWebView();
        WebSettings settings = webView.getSettings();
        settings.setAllowFileAccess(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);

        webView.setWebChromeClient(new BridgeWebChromeClient(this.bridge) {
            @Override
            public void onGeolocationPermissionsShowPrompt(
                String origin,
                GeolocationPermissions.Callback callback
            ) {
                callback.invoke(origin, true, false);
            }
        });

        webView.setWebViewClient(new BridgeWebViewClient(this.bridge) {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (uri == null) return false;
                String scheme = uri.getScheme() != null ? uri.getScheme().toLowerCase() : "";
                String host = uri.getHost() != null ? uri.getHost().toLowerCase() : "";

                if ("tel".equals(scheme) || "mailto".equals(scheme) || "wa.me".equals(host) || "api.whatsapp.com".equals(host)) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, uri));
                    } catch (Exception ignored) {
                    }
                    return true;
                }

                if ("https".equals(scheme) && ALLOWED_WEBVIEW_HOSTS.contains(host)) {
                    return super.shouldOverrideUrlLoading(view, request);
                }

                if ("capacitor".equals(scheme) || "atharalkhair".equals(scheme)) {
                    return super.shouldOverrideUrlLoading(view, request);
                }

                return true;
            }
        });
    }
}
