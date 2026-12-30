package com.soundtrack.mobile;

import android.Manifest;
import android.annotation.SuppressLint;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;
import java.util.Collections;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {

    private volatile boolean hasTrackLoaded = false;
    private volatile boolean isCurrentlyPlaying = false;
    private volatile boolean canGoBackInApp = false;

    private static final String BACKGROUND_VISIBILITY_SHIM =
        "(function(){" +
        "if(window.__stBgShimInstalled)return;" +
        "window.__stBgShimInstalled=true;" +
        "try{" +
        "Object.defineProperty(document,'hidden',{get:function(){return false;},configurable:true});" +
        "Object.defineProperty(document,'visibilityState',{get:function(){return 'visible';},configurable:true});" +
        "Object.defineProperty(document,'webkitHidden',{get:function(){return false;},configurable:true});" +
        "Object.defineProperty(document,'webkitVisibilityState',{get:function(){return 'visible';},configurable:true});" +
        "document.addEventListener('visibilitychange',function(e){e.stopImmediatePropagation();},true);" +
        "document.addEventListener('webkitvisibilitychange',function(e){e.stopImmediatePropagation();},true);" +
        "document.addEventListener('pagehide',function(e){e.stopImmediatePropagation();},true);" +
        "}catch(err){}" +
        "})();";

    @Override
    @SuppressLint("SetJavaScriptEnabled")
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);

        getWindow().setStatusBarColor(Color.parseColor("#0A0A0C"));
        getWindow().setNavigationBarColor(Color.parseColor("#0A0A0C"));

        requestNotificationPermissionIfNeeded();
        configureWebViewForBackgroundAudio();
        setupBackButtonHandling();

        MediaPlaybackService.setCommandDispatcher((command) -> {
            runOnUiThread(() -> {
                if (getBridge() != null && getBridge().getWebView() != null) {
                    WebView wv = getBridge().getWebView();
                    String safeCmd = command.replace("'", "");
                    String js =
                        "window.dispatchEvent(new CustomEvent('st-native-media-command',{detail:'" +
                        safeCmd +
                        "'}));";
                    wv.evaluateJavascript(js, null);
                }
            });
        });
    }

    private void setupBackButtonHandling() {
        getOnBackPressedDispatcher().addCallback(
            this,
            new OnBackPressedCallback(true) {
                @Override
                public void handleOnBackPressed() {
                    if (canGoBackInApp && getBridge() != null && getBridge().getWebView() != null) {
                        getBridge().getWebView().evaluateJavascript(
                            "window.dispatchEvent(new CustomEvent('st-android-back'));",
                            null
                        );
                    } else {
                        // Move app to background instead of destroying activity & killing audio
                        moveTaskToBack(true);
                    }
                }
            }
        );
    }

    private void requestNotificationPermissionIfNeeded() {
        if (Build.VERSION.SDK_INT >= 33) {
            if (
                ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) !=
                PackageManager.PERMISSION_GRANTED
            ) {
                ActivityCompat.requestPermissions(
                    this,
                    new String[] { Manifest.permission.POST_NOTIFICATIONS },
                    1001
                );
            }
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void configureWebViewForBackgroundAudio() {
        if (getBridge() == null || getBridge().getWebView() == null) return;
        WebView webView = getBridge().getWebView();
        webView.setBackgroundColor(Color.parseColor("#0A0A0C"));

        WebSettings settings = webView.getSettings();
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setJavaScriptEnabled(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);

        // Strip "; wv" / "Version/4.0" WebView markers so YouTube IFrame treats this identically to Chrome Mobile
        String defaultUa = settings.getUserAgentString();
        if (defaultUa != null && !defaultUa.isEmpty()) {
            String cleanUa = defaultUa
                .replace("; wv)", ")")
                .replace("; wv;", ";")
                .replace("Version/4.0 ", "");
            settings.setUserAgentString(cleanUa);
        }

        // Enable cookies & third-party cookies required by cross-origin YouTube embed iframes
        try {
            CookieManager cookieManager = CookieManager.getInstance();
            cookieManager.setAcceptCookie(true);
            cookieManager.setAcceptThirdPartyCookies(webView, true);
        } catch (Exception ignored) {}

        // Allow cross-origin iframes (YouTube embed) to navigate in-place without adding YouTube to allowNavigation
        // (which would cause Capacitor to inject native-bridge.js into YouTube's iframe)
        getBridge().setWebViewClient(
            new BridgeWebViewClient(getBridge()) {
                @Override
                public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                    if (request != null && !request.isForMainFrame()) {
                        return false;
                    }
                    return super.shouldOverrideUrlLoading(view, request);
                }
            }
        );

        // Inject visibility shim into ALL frames INCLUDING cross-origin YouTube iframes before scripts load!
        try {
            if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
                WebViewCompat.addDocumentStartJavaScript(
                    webView,
                    BACKGROUND_VISIBILITY_SHIM,
                    Collections.singleton("*")
                );
            }
        } catch (Exception ignored) {}

        webView.addJavascriptInterface(new SoundtrackJsBridge(), "SoundtrackAndroidNative");
        webView.postDelayed(() -> webView.evaluateJavascript(BACKGROUND_VISIBILITY_SHIM, null), 1000);
    }

    @Override
    public void onPause() {
        super.onPause();
        keepWebViewAudioAlive();
    }

    @Override
    public void onStop() {
        super.onStop();
        keepWebViewAudioAlive();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (!hasFocus) {
            keepWebViewAudioAlive();
        }
    }

    private void keepWebViewAudioAlive() {
        if (!hasTrackLoaded && !isCurrentlyPlaying && !MediaPlaybackService.isPlaybackActive()) {
            return;
        }
        if (getBridge() != null && getBridge().getWebView() != null) {
            final WebView webView = getBridge().getWebView();
            webView.onResume();
            webView.resumeTimers();
            webView.evaluateJavascript(BACKGROUND_VISIBILITY_SHIM, null);
            webView.postDelayed(() -> {
                if (hasTrackLoaded || isCurrentlyPlaying || MediaPlaybackService.isPlaybackActive()) {
                    webView.onResume();
                    webView.resumeTimers();
                }
            }, 180);
        }
    }

    @Override
    public void onDestroy() {
        MediaPlaybackService.setCommandDispatcher(null);
        super.onDestroy();
    }

    private void startServiceCompat(Intent intent) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            ContextCompat.startForegroundService(MainActivity.this, intent);
        } else {
            startService(intent);
        }
    }

    public class SoundtrackJsBridge {

        @JavascriptInterface
        public boolean hasNativeAudio() {
            // Playback uses the full YouTube IFrame inside BackgroundWebView (avoids YouTube's 1MB 403 cap)
            return false;
        }

        @JavascriptInterface
        public void setCanGoBack(boolean canGoBack) {
            canGoBackInApp = canGoBack;
        }

        @JavascriptInterface
        public String getDeviceName() {
            String model = Build.MODEL != null ? Build.MODEL.trim() : "";
            if (model.toUpperCase().contains("SM-A032") || model.toUpperCase().contains("A03 CORE")) {
                return "Galaxy A03 Core";
            }
            if (!model.isEmpty()) {
                return model;
            }
            return "Soundtrack Android";
        }

        @JavascriptInterface
        public void syncPlaybackState(String stateJson) {
            try {
                JSONObject obj = new JSONObject(stateJson);
                boolean hasTrack = obj.optBoolean("hasTrack", false);
                boolean playing = obj.optBoolean("isPlaying", false);
                String title = obj.optString("title", "Soundtrack");
                String artist = obj.optString("artist", "");
                String coverUrl = obj.optString("coverUrl", "");
                long positionMs = obj.has("positionMs") ? obj.optLong("positionMs", -1L) : -1L;
                long durationMs = obj.has("durationMs") ? obj.optLong("durationMs", 0L) : 0L;

                hasTrackLoaded = hasTrack;
                isCurrentlyPlaying = playing;
                MediaPlaybackService.setPlayingHint(hasTrack, playing);

                runOnUiThread(() -> {
                    if (getBridge() != null && getBridge().getWebView() != null) {
                        getBridge().getWebView().evaluateJavascript(BACKGROUND_VISIBILITY_SHIM, null);
                    }
                });

                if (!hasTrack) {
                    return;
                }

                Intent serviceIntent = new Intent(MainActivity.this, MediaPlaybackService.class);
                serviceIntent.setAction(MediaPlaybackService.ACTION_UPDATE);
                serviceIntent.putExtra(MediaPlaybackService.EXTRA_TITLE, title);
                serviceIntent.putExtra(MediaPlaybackService.EXTRA_ARTIST, artist);
                serviceIntent.putExtra(MediaPlaybackService.EXTRA_COVER_URL, coverUrl);
                serviceIntent.putExtra(MediaPlaybackService.EXTRA_IS_PLAYING, playing);
                serviceIntent.putExtra(MediaPlaybackService.EXTRA_POSITION_MS, positionMs);
                serviceIntent.putExtra(MediaPlaybackService.EXTRA_DURATION_MS, durationMs);
                startServiceCompat(serviceIntent);
            } catch (Exception ignored) {}
        }

        @JavascriptInterface
        public void stopPlaybackService() {
            hasTrackLoaded = false;
            isCurrentlyPlaying = false;
            Intent stopIntent = new Intent(MainActivity.this, MediaPlaybackService.class);
            stopIntent.setAction(MediaPlaybackService.ACTION_STOP);
            startService(stopIntent);
        }
    }
}
