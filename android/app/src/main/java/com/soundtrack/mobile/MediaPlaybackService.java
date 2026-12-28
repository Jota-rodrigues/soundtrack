package com.soundtrack.mobile;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.support.v4.media.MediaMetadataCompat;
import android.support.v4.media.session.MediaSessionCompat;
import android.support.v4.media.session.PlaybackStateCompat;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.annotation.OptIn;
import androidx.core.app.NotificationCompat;
import androidx.media3.common.AudioAttributes;
import androidx.media3.common.C;
import androidx.media3.common.MediaItem;
import androidx.media3.common.PlaybackException;
import androidx.media3.common.Player;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.datasource.DefaultHttpDataSource;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.exoplayer.source.MediaSource;
import androidx.media3.exoplayer.source.ProgressiveMediaSource;
import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;
import org.json.JSONArray;
import org.json.JSONObject;

@OptIn(markerClass = UnstableApi.class)
public class MediaPlaybackService extends Service {

    public interface CommandDispatcher {
        void onMediaCommand(String command);
    }

    public interface NativeStateListener {
        void onNativePlayerState(String stateJson);
    }

    public static final String CHANNEL_ID = "soundtrack_media_channel";
    public static final int NOTIFICATION_ID = 47291;

    public static final String ACTION_UPDATE = "com.soundtrack.mobile.ACTION_UPDATE";
    public static final String ACTION_PLAY_PAUSE = "com.soundtrack.mobile.ACTION_PLAY_PAUSE";
    public static final String ACTION_NEXT = "com.soundtrack.mobile.ACTION_NEXT";
    public static final String ACTION_PREV = "com.soundtrack.mobile.ACTION_PREV";
    public static final String ACTION_STOP = "com.soundtrack.mobile.ACTION_STOP";

    public static final String ACTION_NATIVE_LOAD = "com.soundtrack.mobile.ACTION_NATIVE_LOAD";
    public static final String ACTION_NATIVE_PLAY = "com.soundtrack.mobile.ACTION_NATIVE_PLAY";
    public static final String ACTION_NATIVE_PAUSE = "com.soundtrack.mobile.ACTION_NATIVE_PAUSE";
    public static final String ACTION_NATIVE_SEEK = "com.soundtrack.mobile.ACTION_NATIVE_SEEK";
    public static final String ACTION_NATIVE_VOLUME = "com.soundtrack.mobile.ACTION_NATIVE_VOLUME";
    public static final String ACTION_NATIVE_STOP_AUDIO = "com.soundtrack.mobile.ACTION_NATIVE_STOP_AUDIO";

    public static final String EXTRA_TITLE = "extra_title";
    public static final String EXTRA_ARTIST = "extra_artist";
    public static final String EXTRA_COVER_URL = "extra_cover_url";
    public static final String EXTRA_IS_PLAYING = "extra_is_playing";
    public static final String EXTRA_YOUTUBE_ID = "extra_youtube_id";
    public static final String EXTRA_START_SECONDS = "extra_start_seconds";
    public static final String EXTRA_AUTOPLAY = "extra_autoplay";
    public static final String EXTRA_VOLUME = "extra_volume";
    public static final String EXTRA_MUTED = "extra_muted";
    public static final String EXTRA_FADE_OUT = "extra_fade_out";
    public static final String EXTRA_SEEK_SECONDS = "extra_seek_seconds";

    private static final String ANDROID_UA =
        "com.google.android.youtube/20.10.38 (Linux; U; Android 14) gzip";
    private static final String IOS_UA =
        "com.google.ios.youtube/20.10.4 (iPhone16,2; U; CPU iOS 18_3_2 like Mac OS X;)";

    private static volatile CommandDispatcher commandDispatcher;
    private static volatile NativeStateListener nativeStateListener;
    private static volatile boolean activePlayback = false;

    private static class CachedStream {
        final String url;
        final String userAgent;
        final long expiresAtMs;

        CachedStream(String url, String userAgent, long ttlMs) {
            this.url = url;
            this.userAgent = userAgent;
            this.expiresAtMs = System.currentTimeMillis() + ttlMs;
        }
    }

    private final Map<String, CachedStream> streamCache = new ConcurrentHashMap<>();
    private final AtomicInteger loadGeneration = new AtomicInteger(0);
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final ExecutorService artworkExecutor = Executors.newSingleThreadExecutor();
    private final ExecutorService streamExecutor = Executors.newCachedThreadPool();

    private ExoPlayer exoPlayer;
    private MediaSessionCompat mediaSession;
    private PowerManager.WakeLock wakeLock;
    private WifiManager.WifiLock wifiLock;

    private String currentTitle = "Soundtrack";
    private String currentArtist = "Sincronizado na nuvem";
    private String currentCoverUrl = "";
    private Bitmap currentArtwork = null;
    private boolean isPlaying = false;

    private volatile boolean nativeModeActive = false;
    private volatile String activeYoutubeId = "";
    private volatile float targetVolume = 0.8f;
    private volatile boolean isMuted = false;
    private volatile boolean isFadingOut = false;
    private volatile double lastMetadataDurationSec = 0;

    private final Runnable progressTicker = new Runnable() {
        @Override
        public void run() {
            if (!nativeModeActive || exoPlayer == null) return;
            boolean playingNow = exoPlayer.isPlaying();
            emitNativeState(playingNow ? "playing" : (exoPlayer.getPlaybackState() == Player.STATE_BUFFERING ? "buffering" : "paused"));
            updateMediaSessionPosition();
            if (playingNow || exoPlayer.getPlaybackState() == Player.STATE_BUFFERING) {
                mainHandler.postDelayed(this, 250);
            }
        }
    };

    private Runnable activeFadeRunnable = null;

    public static void setCommandDispatcher(CommandDispatcher dispatcher) {
        commandDispatcher = dispatcher;
    }

    public static void setNativeStateListener(NativeStateListener listener) {
        nativeStateListener = listener;
    }

    public static boolean isPlaybackActive() {
        return activePlayback;
    }

    private static void dispatchToWeb(String cmd) {
        CommandDispatcher d = commandDispatcher;
        if (d != null) {
            d.onMediaCommand(cmd);
        }
    }

    @Override
    public void onCreate() {
        super.onCreate();
        createNotificationChannel();

        PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
        if (pm != null) {
            wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "Soundtrack:MediaWakeLock");
            wakeLock.setReferenceCounted(false);
        }

        WifiManager wm = (WifiManager) getApplicationContext().getSystemService(Context.WIFI_SERVICE);
        if (wm != null) {
            wifiLock = wm.createWifiLock(WifiManager.WIFI_MODE_FULL_HIGH_PERF, "Soundtrack:MediaWifiLock");
            wifiLock.setReferenceCounted(false);
        }

        AudioAttributes audioAttributes = new AudioAttributes.Builder()
            .setUsage(C.USAGE_MEDIA)
            .setContentType(C.AUDIO_CONTENT_TYPE_MUSIC)
            .build();

        exoPlayer = new ExoPlayer.Builder(this)
            .setAudioAttributes(audioAttributes, true)
            .setHandleAudioBecomingNoisy(true)
            .build();

        exoPlayer.addListener(
            new Player.Listener() {
                @Override
                public void onPlaybackStateChanged(int playbackState) {
                    if (!nativeModeActive) return;
                    if (playbackState == Player.STATE_BUFFERING) {
                        emitNativeState("buffering");
                        scheduleProgressTicker();
                    } else if (playbackState == Player.STATE_READY) {
                        long durMs = exoPlayer.getDuration();
                        if (durMs > 0 && durMs != C.TIME_UNSET) {
                            lastMetadataDurationSec = durMs / 1000.0;
                        }
                        boolean playingNow = exoPlayer.getPlayWhenReady();
                        isPlaying = playingNow;
                        emitNativeState(playingNow ? "playing" : "paused");
                        updateSessionAndNotification();
                        if (playingNow) {
                            scheduleProgressTicker();
                        }
                    } else if (playbackState == Player.STATE_ENDED) {
                        isPlaying = false;
                        releaseLocks();
                        emitNativeState("ended");
                        updateSessionAndNotification();
                    } else if (playbackState == Player.STATE_IDLE) {
                        emitNativeState("idle");
                    }
                }

                @Override
                public void onIsPlayingChanged(boolean isPlayingNow) {
                    if (!nativeModeActive || isFadingOut) return;
                    isPlaying = isPlayingNow;
                    if (isPlayingNow) {
                        acquireLocks();
                        scheduleProgressTicker();
                    } else if (exoPlayer.getPlaybackState() != Player.STATE_BUFFERING) {
                        releaseLocks();
                    }
                    emitNativeState(isPlayingNow ? "playing" : "paused");
                    updateSessionAndNotification();
                }

                @Override
                public void onPlayerError(@NonNull PlaybackException error) {
                    if (!nativeModeActive) return;
                    if (!activeYoutubeId.isEmpty()) {
                        streamCache.remove(activeYoutubeId);
                    }
                    isPlaying = false;
                    releaseLocks();
                    emitNativeState("error");
                    updateSessionAndNotification();
                }
            }
        );

        mediaSession = new MediaSessionCompat(this, "SoundtrackMediaSession");
        mediaSession.setCallback(
            new MediaSessionCompat.Callback() {
                @Override
                public void onPlay() {
                    if (commandDispatcher != null) {
                        dispatchToWeb("play");
                    } else if (nativeModeActive && exoPlayer != null) {
                        resumeNativePlayback();
                    }
                }

                @Override
                public void onPause() {
                    if (commandDispatcher != null) {
                        dispatchToWeb("pause");
                    } else if (nativeModeActive && exoPlayer != null) {
                        pauseNativePlayback(true);
                    }
                }

                @Override
                public void onSkipToNext() {
                    dispatchToWeb("next");
                }

                @Override
                public void onSkipToPrevious() {
                    dispatchToWeb("prev");
                }

                @Override
                public void onStop() {
                    if (commandDispatcher != null) {
                        dispatchToWeb("stop");
                    } else if (nativeModeActive && exoPlayer != null) {
                        pauseNativePlayback(false);
                    }
                }

                @Override
                public void onSeekTo(long pos) {
                    if (nativeModeActive && exoPlayer != null) {
                        exoPlayer.seekTo(Math.max(0L, pos));
                        emitNativeState(exoPlayer.isPlaying() ? "playing" : "paused");
                        updateMediaSessionPosition();
                    }
                }
            }
        );
        mediaSession.setActive(true);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null || intent.getAction() == null) {
            return START_STICKY;
        }

        String action = intent.getAction();
        if (ACTION_PLAY_PAUSE.equals(action)) {
            if (commandDispatcher != null) {
                dispatchToWeb("toggle");
            } else if (nativeModeActive && exoPlayer != null) {
                if (exoPlayer.isPlaying()) pauseNativePlayback(true);
                else resumeNativePlayback();
            }
            return START_STICKY;
        } else if (ACTION_NEXT.equals(action)) {
            dispatchToWeb("next");
            return START_STICKY;
        } else if (ACTION_PREV.equals(action)) {
            dispatchToWeb("prev");
            return START_STICKY;
        } else if (ACTION_STOP.equals(action)) {
            activePlayback = false;
            nativeModeActive = false;
            stopExoPlayerInternal();
            releaseLocks();
            stopForeground(true);
            stopSelf();
            return START_NOT_STICKY;
        } else if (ACTION_NATIVE_STOP_AUDIO.equals(action)) {
            nativeModeActive = false;
            cancelFadeOut();
            mainHandler.removeCallbacks(progressTicker);
            stopExoPlayerInternal();
            return START_STICKY;
        } else if (ACTION_NATIVE_LOAD.equals(action)) {
            String youtubeId = intent.getStringExtra(EXTRA_YOUTUBE_ID);
            String title = intent.getStringExtra(EXTRA_TITLE);
            String artist = intent.getStringExtra(EXTRA_ARTIST);
            String coverUrl = intent.getStringExtra(EXTRA_COVER_URL);
            double startSeconds = intent.getDoubleExtra(EXTRA_START_SECONDS, 0.0);
            boolean autoplay = intent.getBooleanExtra(EXTRA_AUTOPLAY, true);
            int volumeInt = intent.getIntExtra(EXTRA_VOLUME, 80);
            boolean muted = intent.getBooleanExtra(EXTRA_MUTED, false);

            if (title != null && !title.isEmpty()) currentTitle = title;
            if (artist != null && !artist.isEmpty()) currentArtist = artist;
            if (coverUrl != null && !coverUrl.isEmpty() && !coverUrl.equals(currentCoverUrl)) {
                currentCoverUrl = coverUrl;
                loadArtworkAsync(coverUrl);
            }

            targetVolume = Math.max(0f, Math.min(1f, volumeInt / 100f));
            isMuted = muted;
            activePlayback = true;
            nativeModeActive = true;
            isPlaying = autoplay;

            if (autoplay) acquireLocks();
            else releaseLocks();

            updateSessionAndNotification();
            if (youtubeId != null && !youtubeId.isEmpty()) {
                loadAndPlayNativeTrack(youtubeId, startSeconds, autoplay);
            }
            return START_STICKY;
        } else if (ACTION_NATIVE_PLAY.equals(action)) {
            nativeModeActive = true;
            resumeNativePlayback();
            return START_STICKY;
        } else if (ACTION_NATIVE_PAUSE.equals(action)) {
            boolean fadeOut = intent.getBooleanExtra(EXTRA_FADE_OUT, true);
            pauseNativePlayback(fadeOut);
            return START_STICKY;
        } else if (ACTION_NATIVE_SEEK.equals(action)) {
            double seekSec = intent.getDoubleExtra(EXTRA_SEEK_SECONDS, 0.0);
            if (exoPlayer != null && nativeModeActive) {
                exoPlayer.seekTo(Math.max(0L, (long) (seekSec * 1000.0)));
                emitNativeState(exoPlayer.isPlaying() ? "playing" : "paused");
                updateMediaSessionPosition();
            }
            return START_STICKY;
        } else if (ACTION_NATIVE_VOLUME.equals(action)) {
            int volumeInt = intent.getIntExtra(EXTRA_VOLUME, 80);
            boolean muted = intent.getBooleanExtra(EXTRA_MUTED, false);
            targetVolume = Math.max(0f, Math.min(1f, volumeInt / 100f));
            isMuted = muted;
            if (exoPlayer != null && !isFadingOut) {
                exoPlayer.setVolume(isMuted ? 0f : targetVolume);
            }
            return START_STICKY;
        }

        if (ACTION_UPDATE.equals(action)) {
            String title = intent.getStringExtra(EXTRA_TITLE);
            String artist = intent.getStringExtra(EXTRA_ARTIST);
            String coverUrl = intent.getStringExtra(EXTRA_COVER_URL);
            boolean playing = intent.getBooleanExtra(EXTRA_IS_PLAYING, false);

            if (title != null && !title.isEmpty()) currentTitle = title;
            if (artist != null && !artist.isEmpty()) currentArtist = artist;
            if (!nativeModeActive) {
                isPlaying = playing;
                if (playing) acquireLocks();
                else releaseLocks();
            }
            activePlayback = true;

            if (coverUrl != null && !coverUrl.isEmpty() && !coverUrl.equals(currentCoverUrl)) {
                currentCoverUrl = coverUrl;
                loadArtworkAsync(coverUrl);
            }

            updateSessionAndNotification();
        }

        return START_STICKY;
    }

    private void loadAndPlayNativeTrack(final String youtubeId, final double startSeconds, final boolean autoplay) {
        final int gen = loadGeneration.incrementAndGet();
        activeYoutubeId = youtubeId;
        lastMetadataDurationSec = 0;

        cancelFadeOut();
        if (exoPlayer != null) {
            exoPlayer.stop();
            exoPlayer.clearMediaItems();
        }

        if (autoplay) {
            emitNativeState("buffering");
        }

        CachedStream cached = streamCache.get(youtubeId);
        if (cached != null && System.currentTimeMillis() < cached.expiresAtMs) {
            prepareExoPlayer(youtubeId, cached, startSeconds, autoplay, gen);
            return;
        }

        streamExecutor.execute(() -> {
            CachedStream resolved = resolveYouTubeAudioStream(youtubeId);
            mainHandler.post(() -> {
                if (gen != loadGeneration.get() || !nativeModeActive) {
                    return;
                }
                if (resolved == null) {
                    isPlaying = false;
                    releaseLocks();
                    emitNativeState("error");
                    updateSessionAndNotification();
                    return;
                }
                streamCache.put(youtubeId, resolved);
                prepareExoPlayer(youtubeId, resolved, startSeconds, autoplay, gen);
            });
        });
    }

    private void prepareExoPlayer(
        String youtubeId,
        CachedStream stream,
        double startSeconds,
        boolean autoplay,
        int gen
    ) {
        if (exoPlayer == null || gen != loadGeneration.get() || !nativeModeActive) return;

        DefaultHttpDataSource.Factory dataSourceFactory = new DefaultHttpDataSource.Factory()
            .setUserAgent(stream.userAgent)
            .setAllowCrossProtocolRedirects(true)
            .setConnectTimeoutMs(10000)
            .setReadTimeoutMs(15000);

        MediaSource mediaSource = new ProgressiveMediaSource.Factory(dataSourceFactory)
            .createMediaSource(MediaItem.fromUri(stream.url));

        long startMs = Math.max(0L, (long) (startSeconds * 1000.0));
        exoPlayer.setVolume(isMuted ? 0f : targetVolume);
        exoPlayer.setMediaSource(mediaSource, startMs);
        exoPlayer.setPlayWhenReady(autoplay);
        exoPlayer.prepare();

        if (autoplay) {
            acquireLocks();
            scheduleProgressTicker();
        }
    }

    private void resumeNativePlayback() {
        if (exoPlayer == null) return;
        cancelFadeOut();
        isPlaying = true;
        acquireLocks();
        exoPlayer.setVolume(isMuted ? 0f : targetVolume);
        exoPlayer.setPlayWhenReady(true);
        exoPlayer.play();
        emitNativeState("playing");
        scheduleProgressTicker();
        updateSessionAndNotification();
    }

    private void pauseNativePlayback(boolean fadeOut) {
        if (exoPlayer == null) return;
        cancelFadeOut();
        isPlaying = false;
        releaseLocks();
        mainHandler.removeCallbacks(progressTicker);

        float startVol = isMuted ? 0f : targetVolume;
        if (!fadeOut || startVol <= 0.01f || !exoPlayer.isPlaying()) {
            exoPlayer.setPlayWhenReady(false);
            exoPlayer.pause();
            exoPlayer.setVolume(isMuted ? 0f : targetVolume);
            emitNativeState("paused");
            updateSessionAndNotification();
            return;
        }

        // Smooth 0.4s exponential fade-out before pausing
        isFadingOut = true;
        final long startMs = System.currentTimeMillis();
        final long durationMs = 400L;
        emitNativeState("paused");
        updateSessionAndNotification();

        activeFadeRunnable = new Runnable() {
            @Override
            public void run() {
                if (!isFadingOut || exoPlayer == null) return;
                long elapsed = System.currentTimeMillis() - startMs;
                float progress = Math.min(1f, elapsed / (float) durationMs);
                float eased = (float) Math.pow(1f - progress, 1.45);
                exoPlayer.setVolume(Math.max(0f, startVol * eased));
                if (progress < 1f) {
                    mainHandler.postDelayed(this, 25);
                } else {
                    isFadingOut = false;
                    activeFadeRunnable = null;
                    exoPlayer.setPlayWhenReady(false);
                    exoPlayer.pause();
                    exoPlayer.setVolume(isMuted ? 0f : targetVolume);
                }
            }
        };
        mainHandler.post(activeFadeRunnable);
    }

    private void cancelFadeOut() {
        isFadingOut = false;
        if (activeFadeRunnable != null) {
            mainHandler.removeCallbacks(activeFadeRunnable);
            activeFadeRunnable = null;
        }
        if (exoPlayer != null) {
            exoPlayer.setVolume(isMuted ? 0f : targetVolume);
        }
    }

    private void stopExoPlayerInternal() {
        loadGeneration.incrementAndGet();
        if (exoPlayer != null) {
            exoPlayer.setPlayWhenReady(false);
            exoPlayer.stop();
            exoPlayer.clearMediaItems();
        }
    }

    private void scheduleProgressTicker() {
        mainHandler.removeCallbacks(progressTicker);
        mainHandler.postDelayed(progressTicker, 250);
    }

    private void emitNativeState(String state) {
        NativeStateListener listener = nativeStateListener;
        if (listener == null || !nativeModeActive) return;
        try {
            double posSec = exoPlayer != null ? Math.max(0.0, exoPlayer.getCurrentPosition() / 1000.0) : 0.0;
            long durMs = exoPlayer != null ? exoPlayer.getDuration() : C.TIME_UNSET;
            double durSec = (durMs > 0 && durMs != C.TIME_UNSET) ? (durMs / 1000.0) : lastMetadataDurationSec;

            JSONObject obj = new JSONObject();
            obj.put("youtubeId", activeYoutubeId);
            obj.put("state", state);
            obj.put("isPlaying", isPlaying);
            obj.put("isBuffering", "buffering".equals(state));
            obj.put("positionSec", posSec);
            obj.put("durationSec", durSec);
            obj.put("generation", loadGeneration.get());
            listener.onNativePlayerState(obj.toString());
        } catch (Exception ignored) {}
    }

    @Nullable
    private CachedStream resolveYouTubeAudioStream(String youtubeId) {
        CachedStream androidRes = queryInnerTube(
            youtubeId,
            "ANDROID",
            "20.10.38",
            ANDROID_UA,
            34,
            null
        );
        if (androidRes != null) return androidRes;

        CachedStream iosRes = queryInnerTube(
            youtubeId,
            "IOS",
            "20.10.4",
            IOS_UA,
            0,
            "iPhone16,2"
        );
        if (iosRes != null) return iosRes;

        CachedStream pipedRes = queryPiped(youtubeId);
        if (pipedRes != null) return pipedRes;

        return queryInvidious(youtubeId);
    }

    @Nullable
    private CachedStream queryPiped(String youtubeId) {
        String[] hosts = {
            "https://pipedapi.kavin.rocks",
            "https://api.piped.private.coffee"
        };
        for (String host : hosts) {
            HttpURLConnection conn = null;
            try {
                URL url = new URL(host + "/streams/" + youtubeId);
                conn = (HttpURLConnection) url.openConnection();
                conn.setRequestMethod("GET");
                conn.setConnectTimeout(6000);
                conn.setReadTimeout(6000);
                conn.setRequestProperty("User-Agent", "Soundtrack/1.0");
                if (conn.getResponseCode() < 200 || conn.getResponseCode() >= 300) continue;

                StringBuilder sb = new StringBuilder();
                try (BufferedReader reader = new BufferedReader(new InputStreamReader(conn.getInputStream(), StandardCharsets.UTF_8))) {
                    String line;
                    while ((line = reader.readLine()) != null) sb.append(line);
                }
                JSONObject resp = new JSONObject(sb.toString());
                JSONArray audioStreams = resp.optJSONArray("audioStreams");
                if (audioStreams == null) continue;

                String bestUrl = null;
                int bestScore = -1;
                for (int i = 0; i < audioStreams.length(); i++) {
                    JSONObject fmt = audioStreams.optJSONObject(i);
                    if (fmt == null) continue;
                    String streamUrl = fmt.optString("url", "");
                    String mime = fmt.optString("mimeType", "");
                    if (streamUrl.isEmpty()) continue;
                    int bitrate = fmt.optInt("bitrate", 0);
                    int score = (bitrate / 1000) + (mime.contains("audio/mp4") ? 5000 : 1000);
                    if (score > bestScore) {
                        bestScore = score;
                        bestUrl = streamUrl;
                    }
                }
                if (bestUrl != null) {
                    return new CachedStream(bestUrl, "Soundtrack/1.0", 25L * 60L * 1000L);
                }
            } catch (Exception ignored) {
            } finally {
                if (conn != null) conn.disconnect();
            }
        }
        return null;
    }

    @Nullable
    private CachedStream queryInvidious(String youtubeId) {
        String[] hosts = {
            "https://inv.nadeko.net",
            "https://yewtu.be"
        };
        for (String host : hosts) {
            HttpURLConnection conn = null;
            try {
                URL url = new URL(host + "/api/v1/videos/" + youtubeId);
                conn = (HttpURLConnection) url.openConnection();
                conn.setRequestMethod("GET");
                conn.setConnectTimeout(6000);
                conn.setReadTimeout(6000);
                conn.setRequestProperty("User-Agent", "Soundtrack/1.0");
                if (conn.getResponseCode() < 200 || conn.getResponseCode() >= 300) continue;

                StringBuilder sb = new StringBuilder();
                try (BufferedReader reader = new BufferedReader(new InputStreamReader(conn.getInputStream(), StandardCharsets.UTF_8))) {
                    String line;
                    while ((line = reader.readLine()) != null) sb.append(line);
                }
                JSONObject resp = new JSONObject(sb.toString());
                JSONArray formats = resp.optJSONArray("adaptiveFormats");
                if (formats == null) continue;

                String bestUrl = null;
                int bestScore = -1;
                for (int i = 0; i < formats.length(); i++) {
                    JSONObject fmt = formats.optJSONObject(i);
                    if (fmt == null) continue;
                    String streamUrl = fmt.optString("url", "");
                    String type = fmt.optString("type", "");
                    if (streamUrl.isEmpty() || !type.startsWith("audio/")) continue;
                    int bitrate = fmt.optInt("bitrate", 0);
                    int score = (bitrate / 1000) + (type.contains("audio/mp4") ? 5000 : 1000);
                    if (score > bestScore) {
                        bestScore = score;
                        bestUrl = streamUrl;
                    }
                }
                if (bestUrl != null) {
                    return new CachedStream(bestUrl, "Soundtrack/1.0", 25L * 60L * 1000L);
                }
            } catch (Exception ignored) {
            } finally {
                if (conn != null) conn.disconnect();
            }
        }
        return null;
    }

    @Nullable
    private CachedStream queryInnerTube(
        String youtubeId,
        String clientName,
        String clientVersion,
        String userAgent,
        int androidSdk,
        @Nullable String deviceModel
    ) {
        HttpURLConnection conn = null;
        try {
            URL url = new URL("https://www.youtube.com/youtubei/v1/player?prettyPrint=false");
            conn = (HttpURLConnection) url.openConnection();
            conn.setRequestMethod("POST");
            conn.setConnectTimeout(8000);
            conn.setReadTimeout(8000);
            conn.setDoOutput(true);
            conn.setRequestProperty("Content-Type", "application/json");
            conn.setRequestProperty("User-Agent", userAgent);

            JSONObject client = new JSONObject();
            client.put("clientName", clientName);
            client.put("clientVersion", clientVersion);
            client.put("hl", "pt");
            client.put("gl", "BR");
            if (androidSdk > 0) client.put("androidSdkVersion", androidSdk);
            if (deviceModel != null) client.put("deviceModel", deviceModel);

            JSONObject context = new JSONObject();
            context.put("client", client);

            JSONObject body = new JSONObject();
            body.put("context", context);
            body.put("videoId", youtubeId);
            body.put("contentCheckOk", true);
            body.put("racyCheckOk", true);

            try (OutputStream os = conn.getOutputStream()) {
                os.write(body.toString().getBytes(StandardCharsets.UTF_8));
            }

            if (conn.getResponseCode() < 200 || conn.getResponseCode() >= 300) {
                return null;
            }

            StringBuilder sb = new StringBuilder();
            try (BufferedReader reader = new BufferedReader(new InputStreamReader(conn.getInputStream(), StandardCharsets.UTF_8))) {
                String line;
                while ((line = reader.readLine()) != null) {
                    sb.append(line);
                }
            }

            JSONObject resp = new JSONObject(sb.toString());
            JSONObject playability = resp.optJSONObject("playabilityStatus");
            if (playability == null || !"OK".equals(playability.optString("status"))) {
                return null;
            }

            JSONObject streamingData = resp.optJSONObject("streamingData");
            if (streamingData == null) return null;

            JSONArray adaptive = streamingData.optJSONArray("adaptiveFormats");
            if (adaptive == null) return null;

            String bestUrl = null;
            int bestScore = -1;

            for (int i = 0; i < adaptive.length(); i++) {
                JSONObject fmt = adaptive.optJSONObject(i);
                if (fmt == null) continue;
                String mime = fmt.optString("mimeType", "");
                String streamUrl = fmt.optString("url", "");
                if (!mime.startsWith("audio/") || streamUrl.isEmpty()) continue;

                int itag = fmt.optInt("itag", 0);
                int bitrate = fmt.optInt("bitrate", 0);
                int score = bitrate / 1000;
                // Strongly prefer standard AAC M4A itag 140 (universal Android hardware decode)
                if (itag == 140) score += 10000;
                else if (mime.contains("audio/mp4")) score += 5000;
                else if (itag == 251) score += 3000;

                if (score > bestScore) {
                    bestScore = score;
                    bestUrl = streamUrl;
                }
            }

            if (bestUrl == null) return null;
            // Cache audio stream URL for 30 minutes
            return new CachedStream(bestUrl, userAgent, 30L * 60L * 1000L);
        } catch (Exception ignored) {
            return null;
        } finally {
            if (conn != null) conn.disconnect();
        }
    }

    private void loadArtworkAsync(final String urlStr) {
        artworkExecutor.execute(() -> {
            try {
                URL url = new URL(urlStr);
                HttpURLConnection conn = (HttpURLConnection) url.openConnection();
                conn.setConnectTimeout(6000);
                conn.setReadTimeout(6000);
                conn.setDoInput(true);
                conn.connect();
                try (InputStream is = conn.getInputStream()) {
                    Bitmap bmp = BitmapFactory.decodeStream(is);
                    if (bmp != null && urlStr.equals(currentCoverUrl)) {
                        currentArtwork = bmp;
                        mainHandler.post(this::updateSessionAndNotification);
                    }
                }
            } catch (Exception ignored) {}
        });
    }

    private void updateMediaSessionPosition() {
        if (mediaSession == null) return;
        long actions =
            PlaybackStateCompat.ACTION_PLAY |
            PlaybackStateCompat.ACTION_PAUSE |
            PlaybackStateCompat.ACTION_PLAY_PAUSE |
            PlaybackStateCompat.ACTION_SKIP_TO_NEXT |
            PlaybackStateCompat.ACTION_SKIP_TO_PREVIOUS |
            PlaybackStateCompat.ACTION_SEEK_TO |
            PlaybackStateCompat.ACTION_STOP;

        long posMs = (nativeModeActive && exoPlayer != null)
            ? Math.max(0L, exoPlayer.getCurrentPosition())
            : PlaybackStateCompat.PLAYBACK_POSITION_UNKNOWN;

        PlaybackStateCompat state = new PlaybackStateCompat.Builder()
            .setActions(actions)
            .setState(
                isPlaying ? PlaybackStateCompat.STATE_PLAYING : PlaybackStateCompat.STATE_PAUSED,
                posMs,
                isPlaying ? 1.0f : 0.0f
            )
            .build();
        mediaSession.setPlaybackState(state);
    }

    private void updateSessionAndNotification() {
        updateMediaSessionPosition();

        MediaMetadataCompat.Builder metaBuilder = new MediaMetadataCompat.Builder()
            .putString(MediaMetadataCompat.METADATA_KEY_TITLE, currentTitle)
            .putString(MediaMetadataCompat.METADATA_KEY_ARTIST, currentArtist)
            .putString(MediaMetadataCompat.METADATA_KEY_ALBUM, "Soundtrack");

        if (nativeModeActive && exoPlayer != null) {
            long durMs = exoPlayer.getDuration();
            if (durMs > 0 && durMs != C.TIME_UNSET) {
                metaBuilder.putLong(MediaMetadataCompat.METADATA_KEY_DURATION, durMs);
            }
        }

        if (currentArtwork != null) {
            metaBuilder.putBitmap(MediaMetadataCompat.METADATA_KEY_ALBUM_ART, currentArtwork);
        }
        mediaSession.setMetadata(metaBuilder.build());

        Notification notification = buildNotification();
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                startForeground(
                    NOTIFICATION_ID,
                    notification,
                    ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
                );
            } else {
                startForeground(NOTIFICATION_ID, notification);
            }
        } catch (Exception e) {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) {
                nm.notify(NOTIFICATION_ID, notification);
            }
        }
    }

    private PendingIntent buildServiceActionIntent(String action, int requestCode) {
        Intent i = new Intent(this, MediaPlaybackService.class);
        i.setAction(action);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        return PendingIntent.getService(this, requestCode, i, flags);
    }

    private Notification buildNotification() {
        Intent openIntent = new Intent(this, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int openFlags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            openFlags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent contentIntent = PendingIntent.getActivity(this, 100, openIntent, openFlags);

        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_media_play)
            .setContentTitle(currentTitle)
            .setContentText(currentArtist)
            .setSubText("Soundtrack")
            .setContentIntent(contentIntent)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setOngoing(isPlaying)
            .setOnlyAlertOnce(true)
            .setColor(0xFFE11D48)
            .addAction(
                android.R.drawable.ic_media_previous,
                "Anterior",
                buildServiceActionIntent(ACTION_PREV, 101)
            )
            .addAction(
                isPlaying ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play,
                isPlaying ? "Pausar" : "Reproduzir",
                buildServiceActionIntent(ACTION_PLAY_PAUSE, 102)
            )
            .addAction(
                android.R.drawable.ic_media_next,
                "Próxima",
                buildServiceActionIntent(ACTION_NEXT, 103)
            )
            .setStyle(
                new androidx.media.app.NotificationCompat.MediaStyle()
                    .setMediaSession(mediaSession.getSessionToken())
                    .setShowActionsInCompactView(0, 1, 2)
            );

        if (currentArtwork != null) {
            builder.setLargeIcon(currentArtwork);
        }

        return builder.build();
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                "Reprodução Soundtrack",
                NotificationManager.IMPORTANCE_LOW
            );
            channel.setDescription("Controles de mídia em segundo plano e tela de bloqueio");
            channel.setShowBadge(false);
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null) {
                nm.createNotificationChannel(channel);
            }
        }
    }

    private void acquireLocks() {
        try {
            if (wakeLock != null && !wakeLock.isHeld()) {
                wakeLock.acquire();
            }
            if (wifiLock != null && !wifiLock.isHeld()) {
                wifiLock.acquire();
            }
        } catch (Exception ignored) {}
    }

    private void releaseLocks() {
        try {
            if (wakeLock != null && wakeLock.isHeld()) {
                wakeLock.release();
            }
            if (wifiLock != null && wifiLock.isHeld()) {
                wifiLock.release();
            }
        } catch (Exception ignored) {}
    }

    @Override
    public void onDestroy() {
        activePlayback = false;
        nativeModeActive = false;
        cancelFadeOut();
        mainHandler.removeCallbacks(progressTicker);
        releaseLocks();
        if (exoPlayer != null) {
            exoPlayer.release();
            exoPlayer = null;
        }
        artworkExecutor.shutdownNow();
        streamExecutor.shutdownNow();
        if (mediaSession != null) {
            mediaSession.setActive(false);
            mediaSession.release();
        }
        super.onDestroy();
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
