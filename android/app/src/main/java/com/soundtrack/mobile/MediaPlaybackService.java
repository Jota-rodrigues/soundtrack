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
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.support.v4.media.MediaMetadataCompat;
import android.support.v4.media.session.MediaSessionCompat;
import android.support.v4.media.session.PlaybackStateCompat;
import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;

public class MediaPlaybackService extends Service {

    public interface CommandDispatcher {
        void onMediaCommand(String command);
    }

    public static final String CHANNEL_ID = "soundtrack_media_channel";
    public static final int NOTIFICATION_ID = 47291;

    public static final String ACTION_UPDATE = "com.soundtrack.mobile.ACTION_UPDATE";
    public static final String ACTION_PLAY_PAUSE = "com.soundtrack.mobile.ACTION_PLAY_PAUSE";
    public static final String ACTION_NEXT = "com.soundtrack.mobile.ACTION_NEXT";
    public static final String ACTION_PREV = "com.soundtrack.mobile.ACTION_PREV";
    public static final String ACTION_STOP = "com.soundtrack.mobile.ACTION_STOP";

    public static final String EXTRA_TITLE = "extra_title";
    public static final String EXTRA_ARTIST = "extra_artist";
    public static final String EXTRA_COVER_URL = "extra_cover_url";
    public static final String EXTRA_IS_PLAYING = "extra_is_playing";
    public static final String EXTRA_POSITION_MS = "extra_position_ms";
    public static final String EXTRA_DURATION_MS = "extra_duration_ms";

    private static volatile CommandDispatcher commandDispatcher;
    private static volatile boolean activePlayback = false;
    private static volatile boolean currentlyPlaying = false;

    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final ExecutorService artworkExecutor = Executors.newCachedThreadPool();
    private final AtomicInteger coverGeneration = new AtomicInteger(0);

    private MediaSessionCompat mediaSession;
    private AudioManager audioManager;
    private AudioFocusRequest audioFocusRequest;
    private PowerManager.WakeLock wakeLock;
    private WifiManager.WifiLock wifiLock;

    private String currentTitle = "Soundtrack";
    private String currentArtist = "Sincronizado na nuvem";
    private String currentCoverUrl = "";
    private Bitmap currentArtwork = null;
    private boolean isPlaying = false;
    private long currentPositionMs = PlaybackStateCompat.PLAYBACK_POSITION_UNKNOWN;
    private long currentDurationMs = 0L;

    public static void setCommandDispatcher(CommandDispatcher dispatcher) {
        commandDispatcher = dispatcher;
    }

    /** Returns true while a track is actively playing so BackgroundWebView keeps audio alive. */
    public static boolean isPlaybackActive() {
        return activePlayback && currentlyPlaying;
    }

    /** Updates playing flag synchronously from MainActivity to avoid race when user hits Home right after Play. */
    public static void setPlayingHint(boolean hasTrack, boolean playing) {
        activePlayback = hasTrack;
        currentlyPlaying = playing;
    }

    private static void dispatchToWeb(String cmd) {
        CommandDispatcher d = commandDispatcher;
        if (d != null) {
            d.onMediaCommand(cmd);
        }
    }

    private final AudioManager.OnAudioFocusChangeListener audioFocusListener = (focusChange) -> {
        if (focusChange == AudioManager.AUDIOFOCUS_LOSS || focusChange == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) {
            // Only pause on genuine external focus loss (calls / another music app)
            dispatchToWeb("pause");
        } else if (focusChange == AudioManager.AUDIOFOCUS_GAIN) {
            // Focus regained
        }
    };

    @Override
    public void onCreate() {
        super.onCreate();
        createNotificationChannel();

        audioManager = (AudioManager) getSystemService(Context.AUDIO_SERVICE);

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

        mediaSession = new MediaSessionCompat(this, "SoundtrackMediaSession");
        mediaSession.setCallback(
            new MediaSessionCompat.Callback() {
                @Override
                public void onPlay() {
                    dispatchToWeb("play");
                }

                @Override
                public void onPause() {
                    dispatchToWeb("pause");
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
                    dispatchToWeb("stop");
                }

                @Override
                public void onSeekTo(long pos) {
                    dispatchToWeb("seek:" + Math.max(0L, pos / 1000L));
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
            dispatchToWeb("toggle");
            return START_STICKY;
        } else if (ACTION_NEXT.equals(action)) {
            dispatchToWeb("next");
            return START_STICKY;
        } else if (ACTION_PREV.equals(action)) {
            dispatchToWeb("prev");
            return START_STICKY;
        } else if (ACTION_STOP.equals(action)) {
            activePlayback = false;
            currentlyPlaying = false;
            releaseAudioFocus();
            releaseLocks();
            stopForeground(true);
            stopSelf();
            return START_NOT_STICKY;
        }

        if (ACTION_UPDATE.equals(action)) {
            String title = intent.getStringExtra(EXTRA_TITLE);
            String artist = intent.getStringExtra(EXTRA_ARTIST);
            String coverUrl = intent.getStringExtra(EXTRA_COVER_URL);
            boolean playing = intent.getBooleanExtra(EXTRA_IS_PLAYING, false);
            long posMs = intent.getLongExtra(EXTRA_POSITION_MS, PlaybackStateCompat.PLAYBACK_POSITION_UNKNOWN);
            long durMs = intent.getLongExtra(EXTRA_DURATION_MS, 0L);

            if (title != null && !title.isEmpty()) currentTitle = title;
            if (artist != null) currentArtist = artist;
            if (posMs >= 0L) currentPositionMs = posMs;
            if (durMs > 0L) currentDurationMs = durMs;

            isPlaying = playing;
            activePlayback = true;
            currentlyPlaying = playing;

            if (playing) {
                requestAudioFocus();
                acquireLocks();
            } else {
                releaseLocks();
            }

            // Always reset stale artwork IMMEDIATELY when coverUrl changes so an older track's cover never lingers!
            String nextCover = coverUrl != null ? coverUrl.trim() : "";
            if (!nextCover.equals(currentCoverUrl)) {
                currentCoverUrl = nextCover;
                currentArtwork = null;
                int gen = coverGeneration.incrementAndGet();
                if (!nextCover.isEmpty()) {
                    loadArtworkAsync(nextCover, gen);
                }
            }

            updateSessionAndNotification();
        }

        return START_STICKY;
    }

    private void loadArtworkAsync(final String urlStr, final int gen) {
        artworkExecutor.execute(() -> {
            Bitmap bmp = downloadBitmapFollowingRedirects(urlStr, 0);
            if (bmp == null) {
                // Retry once after brief pause on flaky mobile connection
                try {
                    Thread.sleep(600);
                } catch (InterruptedException ignored) {
                    return;
                }
                if (gen != coverGeneration.get()) return;
                bmp = downloadBitmapFollowingRedirects(urlStr, 0);
            }
            if (bmp != null) {
                final Bitmap finalBmp = scaleArtworkIfNeeded(bmp);
                mainHandler.post(() -> {
                    if (gen == coverGeneration.get() && urlStr.equals(currentCoverUrl)) {
                        currentArtwork = finalBmp;
                        updateSessionAndNotification();
                    }
                });
            }
        });
    }

    @Nullable
    private Bitmap downloadBitmapFollowingRedirects(String urlStr, int depth) {
        if (depth > 4) return null;
        HttpURLConnection conn = null;
        try {
            URL url = new URL(urlStr);
            conn = (HttpURLConnection) url.openConnection();
            conn.setInstanceFollowRedirects(true);
            conn.setConnectTimeout(8000);
            conn.setReadTimeout(8000);
            conn.setRequestProperty("User-Agent", "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/124.0.0.0 Mobile Safari/537.36");
            conn.setDoInput(true);
            conn.connect();

            int code = conn.getResponseCode();
            if (code == HttpURLConnection.HTTP_MOVED_PERM ||
                code == HttpURLConnection.HTTP_MOVED_TEMP ||
                code == HttpURLConnection.HTTP_SEE_OTHER ||
                code == 307 || code == 308) {
                String location = conn.getHeaderField("Location");
                if (location != null && !location.isEmpty()) {
                    URL resolved = new URL(url, location);
                    return downloadBitmapFollowingRedirects(resolved.toString(), depth + 1);
                }
            }
            if (code < 200 || code >= 300) return null;

            try (InputStream is = conn.getInputStream()) {
                return BitmapFactory.decodeStream(is);
            }
        } catch (Exception ignored) {
            return null;
        } finally {
            if (conn != null) conn.disconnect();
        }
    }

    private Bitmap scaleArtworkIfNeeded(Bitmap src) {
        int maxDim = 512;
        int w = src.getWidth();
        int h = src.getHeight();
        if (w <= maxDim && h <= maxDim) return src;
        float ratio = Math.min((float) maxDim / w, (float) maxDim / h);
        return Bitmap.createScaledBitmap(src, Math.max(1, Math.round(w * ratio)), Math.max(1, Math.round(h * ratio)), true);
    }

    private void updateSessionAndNotification() {
        long actions =
            PlaybackStateCompat.ACTION_PLAY |
            PlaybackStateCompat.ACTION_PAUSE |
            PlaybackStateCompat.ACTION_PLAY_PAUSE |
            PlaybackStateCompat.ACTION_SKIP_TO_NEXT |
            PlaybackStateCompat.ACTION_SKIP_TO_PREVIOUS |
            PlaybackStateCompat.ACTION_SEEK_TO |
            PlaybackStateCompat.ACTION_STOP;

        PlaybackStateCompat state = new PlaybackStateCompat.Builder()
            .setActions(actions)
            .setState(
                isPlaying ? PlaybackStateCompat.STATE_PLAYING : PlaybackStateCompat.STATE_PAUSED,
                currentPositionMs,
                isPlaying ? 1.0f : 0.0f
            )
            .build();
        mediaSession.setPlaybackState(state);

        MediaMetadataCompat.Builder metaBuilder = new MediaMetadataCompat.Builder()
            .putString(MediaMetadataCompat.METADATA_KEY_TITLE, currentTitle)
            .putString(MediaMetadataCompat.METADATA_KEY_ARTIST, currentArtist)
            .putString(MediaMetadataCompat.METADATA_KEY_ALBUM, "Soundtrack");

        if (currentDurationMs > 0L) {
            metaBuilder.putLong(MediaMetadataCompat.METADATA_KEY_DURATION, currentDurationMs);
        }

        // Explicitly pass null bitmap when cleared so Android doesn't cache the previous track's art
        metaBuilder.putBitmap(MediaMetadataCompat.METADATA_KEY_ALBUM_ART, currentArtwork);
        metaBuilder.putBitmap(MediaMetadataCompat.METADATA_KEY_ART, currentArtwork);
        metaBuilder.putBitmap(MediaMetadataCompat.METADATA_KEY_DISPLAY_ICON, currentArtwork);
        if (!currentCoverUrl.isEmpty()) {
            metaBuilder.putString(MediaMetadataCompat.METADATA_KEY_ALBUM_ART_URI, currentCoverUrl);
            metaBuilder.putString(MediaMetadataCompat.METADATA_KEY_ART_URI, currentCoverUrl);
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

    private void requestAudioFocus() {
        if (audioManager == null) return;
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                if (audioFocusRequest == null) {
                    AudioAttributes attrs = new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_MEDIA)
                        .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                        .build();
                    audioFocusRequest = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
                        .setAudioAttributes(attrs)
                        .setOnAudioFocusChangeListener(audioFocusListener)
                        .setWillPauseWhenDucked(false)
                        .build();
                }
                audioManager.requestAudioFocus(audioFocusRequest);
            } else {
                audioManager.requestAudioFocus(
                    audioFocusListener,
                    AudioManager.STREAM_MUSIC,
                    AudioManager.AUDIOFOCUS_GAIN
                );
            }
        } catch (Exception ignored) {}
    }

    private void releaseAudioFocus() {
        if (audioManager == null) return;
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && audioFocusRequest != null) {
                audioManager.abandonAudioFocusRequest(audioFocusRequest);
            } else {
                audioManager.abandonAudioFocus(audioFocusListener);
            }
        } catch (Exception ignored) {}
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
        currentlyPlaying = false;
        releaseAudioFocus();
        releaseLocks();
        artworkExecutor.shutdownNow();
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
