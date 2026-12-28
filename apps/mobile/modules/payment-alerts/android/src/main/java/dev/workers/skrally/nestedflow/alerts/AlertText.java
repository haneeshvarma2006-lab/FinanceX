package dev.workers.skrally.nestedflow.alerts;

import java.util.regex.Pattern;

/**
 * Decides, on the phone, which messages may leave it: only ones that speak of
 * money moving, and never a one-time password. The server reads the payment
 * out of the message (packages/domain/src/finance/alert.ts) and is stricter still.
 */
final class AlertText {
    private static final Pattern AMOUNT =
            Pattern.compile("(\\brs\\.?|\\binr\\.?|₹)\\s*\\d|\\b(debited|credited) (by|for|with) \\d",
                    Pattern.CASE_INSENSITIVE);
    private static final Pattern MOVED =
            Pattern.compile("\\b(debited|credited|spent|sent|paid|received|deposited|refunded|withdrawn|purchase|payment)\\b",
                    Pattern.CASE_INSENSITIVE);
    // A code beside the word OTP, not the "never share your OTP" banks add to everything.
    private static final Pattern PASSWORD =
            Pattern.compile("\\b\\d{4,8}\\b[^.\\n]{0,30}\\b(otp|one[- ]time)\\b|\\b(otp|one[- ]time)\\b[^.\\n]{0,40}\\b\\d{4,8}\\b",
                    Pattern.CASE_INSENSITIVE);
    private static final Pattern BANK =
            Pattern.compile("\\b(a/?c|acct?|account|card|upi|imps|neft|bank|wallet)\\b", Pattern.CASE_INSENSITIVE);

    /** Friends write about money too, so in a messages app a bank, card or account has to be in it. */
    static boolean isPayment(String text, boolean messagesApp) {
        return AMOUNT.matcher(text).find()
                && MOVED.matcher(text).find()
                && !PASSWORD.matcher(text).find()
                && (!messagesApp || BANK.matcher(text).find());
    }

    private AlertText() {}
}
