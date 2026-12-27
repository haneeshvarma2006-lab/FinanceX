package dev.workers.skrally.nestedflow.alerts;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.provider.Telephony;
import android.telephony.SmsMessage;

/**
 * Android hands this each new SMS once the person taps Allow. All but messages
 * about a payment are dropped here and go nowhere. Older messages are never read.
 */
public final class SmsReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        // Other apps cannot send this one, but they can name this receiver in one of their own.
        if (!Telephony.Sms.Intents.SMS_RECEIVED_ACTION.equals(intent.getAction())) return;
        if (AlertSender.address(context) == null) return;
        SmsMessage[] parts = Telephony.Sms.Intents.getMessagesFromIntent(intent);
        if (parts == null || parts.length == 0 || parts[0] == null) return;
        // A long message arrives in pieces.
        StringBuilder text = new StringBuilder().append(parts[0].getOriginatingAddress()).append('\n');
        for (SmsMessage part : parts) {
            if (part != null && part.getMessageBody() != null) text.append(part.getMessageBody());
        }
        String message = text.toString();
        if (AlertText.isPayment(message)) {
            AlertSender.send(context, message, parts[0].getTimestampMillis());
        }
    }
}
