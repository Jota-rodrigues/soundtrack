package com.soundtrack.mobile;

import android.content.Context;
import android.util.AttributeSet;
import android.view.View;
import com.getcapacitor.CapacitorWebView;

/**
 * Keeps Chromium's AwContents reporting View.VISIBLE and prevents WebView.onPause()/pauseTimers()
 * while Soundtrack audio is actively playing in the foreground MediaPlaybackService.
 * This allows the real YouTube IFrame (with full PO Token / SABR support, exact duration,
 * and zero 1MB 403 caps) to continue playing seamlessly in the background and with the screen off.
 */
public class BackgroundWebView extends CapacitorWebView {

    public BackgroundWebView(Context context, AttributeSet attrs) {
        super(context, attrs);
    }

    @Override
    protected void onWindowVisibilityChanged(int visibility) {
        if (visibility != View.VISIBLE && MediaPlaybackService.isPlaybackActive()) {
            super.onWindowVisibilityChanged(View.VISIBLE);
            return;
        }
        super.onWindowVisibilityChanged(visibility);
    }

    @Override
    public void onPause() {
        if (MediaPlaybackService.isPlaybackActive()) {
            return;
        }
        super.onPause();
    }

    @Override
    public void pauseTimers() {
        if (MediaPlaybackService.isPlaybackActive()) {
            return;
        }
        super.pauseTimers();
    }
}
