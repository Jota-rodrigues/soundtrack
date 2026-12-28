package com.soundtrack.mobile;

import android.Manifest;
import android.annotation.SuppressLint;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {

    private volatile boolean hasTrackLoaded = false;
    private volatile boolean isCurrentlyPlaying = false;

    private static final String BACKGROUND_VISIBILITY_SHIM =
        "(function(){" +
        "if(window.__stBgShimInstalled)return;" +
        "window.__stBgShimInstalled=true;" +
        "try{" +
        "Object.defineProperty(document,'hidden',{get:function(){return false;},configurable:true});" +
        "Object.defineProperty(document,'visibilityState',{get:function(){return 'visible';},configurable:true});" +
        "document.addEventListener('visibilitychange',function(e){e.stopImmediatePropagation();},true);" +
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

        MediaPlaybackService.setCommandDispatcher((command) -> {
            runOnUiThread(() -> {
                if (getBridge() != null && getBridge().getWebView() != null) {
                    WebView wv = getBridge().getWebView();
                    String js =
                        "window.dispatchEvent(new CustomEvent('st-native-media-command',{detail:'" +
                        command.replace("'", "") +
                        "'}));";
                    wv.evaluateJavascript(js, null);
                }
            });
        });

        MediaPlaybackService.setNativeStateListener((stateJson) -> {
            runOnUiThread(() -> {
                if (getBridge() != null && getBridge().getWebView() != null) {
                    WebView wv = getBridge().getWebView();
                    String js =
                        "window.dispatchEvent(new CustomEvent('st-native-player-state',{detail:" +
                        stateJson +
                        "}));";
                    wv.evaluateJavascript(js, null);
                }
            });
        });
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

        webView.addJavascriptInterface(new SoundtrackJsBridge(), "SoundtrackAndroidNative");
        webView.postDelayed(() -> webView.evaluateJavascript(BACKGROUND_VISIBILITY_SHIM, null), 1200);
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
        MediaPlaybackService.setNativeStateListener(null);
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
            return true;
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
        public void nativeLoadTrack(
            String youtubeId,
            String title,
            String artist,
            String coverUrl,
            double startSeconds,
            boolean autoplay,
            int volume,
            boolean isMuted
        ) {
            hasTrackLoaded = youtubeId != null && !youtubeId.isEmpty();
            isCurrentlyPlaying = autoplay;

            Intent i = new Intent(MainActivity.this, MediaPlaybackService.class);
            i.setAction(MediaPlaybackService.ACTION_NATIVE_LOAD);
            i.putExtra(MediaPlaybackService.EXTRA_YOUTUBE_ID, youtubeId);
            i.putExtra(MediaPlaybackService.EXTRA_TITLE, title);
            i.putExtra(MediaPlaybackService.EXTRA_ARTIST, artist);
            i.putExtra(MediaPlaybackService.EXTRA_COVER_URL, coverUrl);
            i.putExtra(MediaPlaybackService.EXTRA_START_SECONDS, startSeconds);
            i.putExtra(MediaPlaybackService.EXTRA_AUTOPLAY, autoplay);
            i.putExtra(MediaPlaybackService.EXTRA_VOLUME, volume);
            i.putExtra(MediaPlaybackService.EXTRA_MUTED, isMuted);
            startServiceCompat(i);
        }

        @JavascriptInterface
        public void nativePlay() {
            isCurrentlyPlaying = true;
            Intent i = new Intent(MainActivity.this, MediaPlaybackService.class);
            i.setAction(MediaPlaybackService.ACTION_NATIVE_PLAY);
            startServiceCompat(i);
        }

        @JavascriptInterface
        public void nativePause(boolean fadeOut) {
            isCurrentlyPlaying = false;
            Intent i = new Intent(MainActivity.this, MediaPlaybackService.class);
            i.setAction(MediaPlaybackService.ACTION_NATIVE_PAUSE);
            i.putExtra(MediaPlaybackService.EXTRA_FADE_OUT, fadeOut);
            startServiceCompat(i);
        }

        @JavascriptInterface
        public void nativeSeekTo(double seconds) {
            Intent i = new Intent(MainActivity.this, MediaPlaybackService.class);
            i.setAction(MediaPlaybackService.ACTION_NATIVE_SEEK);
            i.putExtra(MediaPlaybackService.EXTRA_SEEK_SECONDS, seconds);
            startServiceCompat(i);
        }

        @JavascriptInterface
        public void nativeSetVolume(int volume, boolean isMuted) {
            Intent i = new Intent(MainActivity.this, MediaPlaybackService.class);
            i.setAction(MediaPlaybackService.ACTION_NATIVE_VOLUME);
            i.putExtra(MediaPlaybackService.EXTRA_VOLUME, volume);
            i.putExtra(MediaPlaybackService.EXTRA_MUTED, isMuted);
            startServiceCompat(i);
        }

        @JavascriptInterface
        public void nativeStopAudio() {
            isCurrentlyPlaying = false;
            Intent i = new Intent(MainActivity.this, MediaPlaybackService.class);
            i.setAction(MediaPlaybackService.ACTION_NATIVE_STOP_AUDIO);
            startService(i);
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

                hasTrackLoaded = hasTrack;
                isCurrentlyPlaying = playing;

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

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    ContextCompat.startForegroundService(MainActivity.this, serviceIntent);
                } else {
                    startService(serviceIntent);
                }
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
