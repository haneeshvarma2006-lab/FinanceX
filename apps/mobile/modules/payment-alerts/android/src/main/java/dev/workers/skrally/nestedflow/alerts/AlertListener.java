package dev.workers.skrally.nestedflow.alerts;

import android.app.Notification;
import android.content.ComponentName;
import android.os.Bundle;
import android.os.Parcelable;
import android.provider.Telephony;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;

/**
 * Android hands this every notification once the person allows it in the
 * phone's settings. All but payment messages, from the messages app and the
 * payment apps below, are dropped here and go nowhere.
 */
public final class AlertListener extends NotificationListenerService {
    private static final Set<String> PAYMENT_APPS = new HashSet<>(Arrays.asList(
            "com.google.android.apps.nbu.paisa.user", // Google Pay
            "com.phonepe.app",
            "net.one97.paytm",
            "in.org.npci.upiapp", // BHIM
            "com.dreamplug.androidapp", // CRED
            "in.amazon.mShop.android.shopping"));
    /** An unread message can sit in a conversation for days: only new ones count. */
    private static final long FRESH_MS = 10 * 60_000;

    @Override
    public void onNotificationPosted(StatusBarNotification posted) {
        if (AlertSender.address(this) == null) return;
        boolean sms = posted.getPackageName().equals(Telephony.Sms.getDefaultSmsPackage(this));
        if (!sms && !PAYMENT_APPS.contains(posted.getPackageName())) return;

        Notification n = posted.getNotification();
        if ((n.flags & Notification.FLAG_GROUP_SUMMARY) != 0) return;
        Bundle extras = n.extras;
        CharSequence title = extras.getCharSequence(Notification.EXTRA_TITLE);

        // A conversation carries its last few messages, each with its own time.
        Parcelable[] messages = extras.getParcelableArray(Notification.EXTRA_MESSAGES);
        if (messages != null && messages.length > 0) {
            for (Parcelable message : messages) {
                Bundle m = (Bundle) message;
                pass(title, m.getCharSequence("text"), m.getLong("time"), sms);
            }
            return;
        }
        CharSequence text = extras.getCharSequence(Notification.EXTRA_BIG_TEXT);
        if (text == null) text = extras.getCharSequence(Notification.EXTRA_TEXT);
        pass(title, text, n.when > 0 ? n.when : posted.getPostTime(), sms);
    }

    private void pass(CharSequence title, CharSequence text, long time, boolean sms) {
        if (System.currentTimeMillis() - time > FRESH_MS) return;
        String message = (title == null ? "" : title) + "\n" + (text == null ? "" : text);
        if (AlertText.isPayment(message, sms)) AlertSender.send(this, message, time);
    }

    @Override
    public void onListenerDisconnected() {
        requestRebind(new ComponentName(this, AlertListener.class));
    }
}
