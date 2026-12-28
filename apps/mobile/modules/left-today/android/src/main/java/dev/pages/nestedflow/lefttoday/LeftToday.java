package dev.pages.nestedflow.lefttoday;

import java.text.NumberFormat;
import java.util.Locale;

/** The words on the home screen. No Android in here, so that plain java can test it. */
public final class LeftToday {
    public final String amount;
    public final String note;

    private LeftToday(String amount, String note) {
        this.amount = amount;
        this.note = note;
    }

    /**
     * The app gives the numbers of the day it was last open. On a later day nobody has looked,
     * so today's share is worked out again from what was free then, spread over the days left.
     * Days are counted from 1 January 1970: Android 7 has no java.time.
     */
    public static LeftToday on(
            long today,
            long counted,
            long left,
            long free,
            long until,
            boolean payday,
            String symbol,
            long unit) {
        long days = until - today;
        if (today < counted || days <= 0) {
            return new LeftToday("–", payday ? "Payday! Open the app" : "Open the app");
        }
        boolean fresh = today == counted;
        long minor = fresh ? left : Math.max(0, free) / days;
        String amount =
                symbol + NumberFormat.getIntegerInstance(Locale.forLanguageTag("en-IN")).format(minor / unit);
        String note =
                !fresh && today - counted > 3
                        ? "Open the app to update"
                        : payday ? days + (days == 1 ? " day" : " days") + " to payday" : "after your bills";
        return new LeftToday(amount, note);
    }
}
