package dev.pages.nestedflow.lefttoday;

import java.time.LocalDate;

/** Run by CI with plain java: see .github/workflows/android.yml. */
public final class LeftTodayTest {
    public static void main(String[] args) {
        // ₹420 left on the 24th, with ₹11,000 free until the 1st.
        check("2026-10-24", "₹420", "8 days to payday");
        check("2026-10-25", "₹1,571", "7 days to payday");
        check("2026-10-31", "₹11,000", "Open the app to update");
        check("2026-11-01", "–", "Payday! Open the app");
        check("2026-10-23", "–", "Payday! Open the app");
    }

    private static long day(String date) {
        return LocalDate.parse(date).toEpochDay();
    }

    private static void check(String today, String amount, String note) {
        LeftToday seen = LeftToday.on(
                day(today), day("2026-10-24"), 42_000, 1_100_000,
                day("2026-11-01"), true, "₹", 100);
        if (!seen.amount.equals(amount) || !seen.note.equals(note)) {
            throw new AssertionError(today + ": " + seen.amount + ", " + seen.note);
        }
    }
}
