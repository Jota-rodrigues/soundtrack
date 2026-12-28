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
import android.os.IBinder;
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

    private static volatile CommandDispatcher commandDispatcher;
    private static volatile boolean activePlayback = false;

    private MediaSessionCompat mediaSession;
    private PowerManager.WakeLock wakeLock;
    private WifiManager.WifiLock wifiLock;
    private final ExecutorService artworkExecutor = Executors.newSingleThreadExecutor();

    private String currentTitle = "Soundtrack";
    private String currentArtist = "Sincronizado na nuvem";
    private String currentCoverUrl = "";
    private Bitmap currentArtwork = null;
    private boolean isPlaying = false;

    public static void setCommandDispatcher(CommandDispatcher dispatcher) {
        commandDispatcher = dispatcher;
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

            if (title != null && !title.isEmpty()) currentTitle = title;
            if (artist != null && !artist.isEmpty()) currentArtist = artist;
            isPlaying = playing;
            activePlayback = true;

            if (playing) {
                acquireLocks();
            } else {
                releaseLocks();
            }

            if (coverUrl != null && !coverUrl.isEmpty() && !coverUrl.equals(currentCoverUrl)) {
                currentCoverUrl = coverUrl;
                loadArtworkAsync(coverUrl);
            }

            updateSessionAndNotification();
        }

        return START_STICKY;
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
                        updateSessionAndNotification();
                    }
                }
            } catch (Exception ignored) {
                // Keep previous or fallback icon if artwork download fails
            }
        });
    }

    private void updateSessionAndNotification() {
        long actions =
            PlaybackStateCompat.ACTION_PLAY |
            PlaybackStateCompat.ACTION_PAUSE |
            PlaybackStateCompat.ACTION_PLAY_PAUSE |
            PlaybackStateCompat.ACTION_SKIP_TO_NEXT |
            PlaybackStateCompat.ACTION_SKIP_TO_PREVIOUS |
            PlaybackStateCompat.ACTION_STOP;

        PlaybackStateCompat state = new PlaybackStateCompat.Builder()
            .setActions(actions)
            .setState(
                isPlaying ? PlaybackStateCompat.STATE_PLAYING : PlaybackStateCompat.STATE_PAUSED,
                PlaybackStateCompat.PLAYBACK_POSITION_UNKNOWN,
                isPlaying ? 1.0f : 0.0f
            )
            .build();
        mediaSession.setPlaybackState(state);

        MediaMetadataCompat.Builder metaBuilder = new MediaMetadataCompat.Builder()
            .putString(MediaMetadataCompat.METADATA_KEY_TITLE, currentTitle)
            .putString(MediaMetadataCompat.METADATA_KEY_ARTIST, currentArtist)
            .putString(MediaMetadataCompat.METADATA_KEY_ALBUM, "Soundtrack");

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
