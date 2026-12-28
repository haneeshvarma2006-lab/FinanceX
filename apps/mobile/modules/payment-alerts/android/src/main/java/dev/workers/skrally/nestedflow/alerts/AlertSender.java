package dev.workers.skrally.nestedflow.alerts;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.PersistableBundle;
import java.io.IOException;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Sends one payment message to the account's private address. Android holds
 * the job until there is a connection and tries again if it fails.
 */
public final class AlertSender extends JobService {
    /** Some phones hand a message over twice: the same one goes once. */
    private static final Set<Integer> SENT = Collections.newSetFromMap(
            new LinkedHashMap<Integer, Boolean>() {
                @Override
                protected boolean removeEldestEntry(Map.Entry<Integer, Boolean> eldest) {
                    return size() > 200;
                }
            });
    private static final ExecutorService WORKER = Executors.newSingleThreadExecutor();

    private static SharedPreferences store(Context context) {
        return context.getSharedPreferences("alerts", MODE_PRIVATE);
    }

    static String address(Context context) {
        return store(context).getString("address", null);
    }

    static void setAddress(Context context, String address) {
        store(context).edit().putString("address", address).apply();
    }

    /** The apps the person ticked: nothing is read from any other. */
    static Set<String> apps(Context context) {
        return store(context).getStringSet("apps", Collections.<String>emptySet());
    }

    static void setApps(Context context, Set<String> apps) {
        store(context).edit().putStringSet("apps", apps).apply();
    }

    static synchronized void send(Context context, String message, long time) {
        int id = (message + time).hashCode();
        if (!SENT.add(id)) return;
        PersistableBundle extras = new PersistableBundle();
        extras.putString("message", message);
        context.getSystemService(JobScheduler.class).schedule(
                new JobInfo.Builder(id, new ComponentName(context, AlertSender.class))
                        .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                        .setExtras(extras)
                        .build());
    }

    @Override
    public boolean onStartJob(final JobParameters job) {
        WORKER.execute(new Runnable() {
            @Override
            public void run() {
                jobFinished(job, !delivered(job.getExtras().getString("message")));
            }
        });
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters job) {
        return true;
    }

    private boolean delivered(String message) {
        String address = address(this);
        if (address == null) return true;
        try {
            HttpURLConnection request = (HttpURLConnection) new URL(address).openConnection();
            try {
                request.setConnectTimeout(20_000);
                request.setReadTimeout(20_000);
                request.setDoOutput(true);
                request.setRequestProperty("Content-Type", "text/plain; charset=utf-8");
                try (OutputStream body = request.getOutputStream()) {
                    body.write(message.getBytes(StandardCharsets.UTF_8));
                }
                int status = request.getResponseCode();
                // Turned off or replaced on the website: nothing leaves the phone any more.
                if (status == 404 && address.equals(address(this))) setAddress(this, null);
                return status != 429 && status < 500;
            } finally {
                request.disconnect();
            }
        } catch (IOException offline) {
            return false;
        }
    }
}
