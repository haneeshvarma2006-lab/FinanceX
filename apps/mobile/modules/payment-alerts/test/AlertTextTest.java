package dev.workers.skrally.nestedflow.alerts;

/** Run by CI with plain java: see .github/workflows/android.yml. */
public final class AlertTextTest {
    public static void main(String[] args) {
        check(true, "Sent Rs.250.00\nFrom HDFC Bank A/C *1234\nTo SWIGGY");
        check(true, "Dear UPI user A/C X1234 debited by 20.0 on date 23Dec26 trf to RAVI");
        check(true, "Rs 80 debited from A/c XX1234 to TEA STALL. Never share your OTP or PIN.");
        check(false, "482913 is the OTP for Rs 500 spent on your card at AMAZON");
        check(false, "OTP for payment of Rs 500 is 482913");
        check(false, "I sent you Rs 500 for lunch, ok?");
        check(false, "Your bank account statement is ready");
        check(false, "Get flat 50% off today");
    }

    private static void check(boolean expected, String text) {
        if (AlertText.isPayment(text) != expected) throw new AssertionError(text);
    }
}
