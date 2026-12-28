package dev.workers.skrally.nestedflow.alerts;

import android.app.Notification;
import android.os.Bundle;
import android.os.Parcelable;
import android.provider.Telephony;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;

/**
 * Android hands this each new notification once the person allows it in
 * settings. All but payments from the apps they ticked are dropped here and go
 * nowhere. What was already on the screen is never read.
 */
public final class PaymentListener extends NotificationListenerService {
    /** A messages app shows its older messages again with each new one. */
    private static final long NEW_MS = 5 * 60_000;

    @Override
    public void onNotificationPosted(StatusBarNotification posted) {
        String app = posted.getPackageName();
        if (AlertSender.address(this) == null || !AlertSender.apps(this).contains(app)) return;
        Notification shown = posted.getNotification();
        if ((shown.flags & Notification.FLAG_GROUP_SUMMARY) != 0) return;

        boolean messagesApp = app.equals(Telephony.Sms.getDefaultSmsPackage(this));
        Bundle words = shown.extras;
        CharSequence title = words.getCharSequence(Notification.EXTRA_TITLE);
        Parcelable[] messages = words.getParcelableArray(Notification.EXTRA_MESSAGES);
        if (messages == null) {
            CharSequence all = words.getCharSequence(Notification.EXTRA_BIG_TEXT);
            pass(title, all != null ? all : words.getCharSequence(Notification.EXTRA_TEXT),
                    shown.when != 0 ? shown.when : posted.getPostTime(), messagesApp);
            return;
        }
        for (Parcelable each : messages) {
            Bundle message = (Bundle) each;
            long time = message.getLong("time");
            if (System.currentTimeMillis() - time < NEW_MS) {
                pass(title, message.getCharSequence("text"), time, messagesApp);
            }
        }
    }

    private void pass(CharSequence title, CharSequence text, long time, boolean messagesApp) {
        String message = (title == null ? "" : title) + "\n" + (text == null ? "" : text);
        if (AlertText.isPayment(message, messagesApp)) AlertSender.send(this, message, time);
    }
}
