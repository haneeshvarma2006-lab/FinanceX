package dev.workers.skrally.nestedflow;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.DownloadManager;
import android.app.NotificationManager;
import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.ContentValues;
import android.content.DialogInterface;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.provider.Settings;
import android.view.View;
import android.webkit.CookieManager;
import android.webkit.DownloadListener;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

/**
 * The app's one screen. It shows the app's own pages and nothing else: any
 * other site opens in the browser.
 */
public final class MainActivity extends Activity {
    private static final int PICK_FILE = 1;
    private static final String OFFLINE =
            "<meta name=viewport content='width=device-width'><style>body{font:16px sans-serif;margin:0;"
                    + "height:90vh;display:grid;place-content:center;text-align:center;background:#f9fafb;color:#111316}"
                    + "a{background:#1045d9;color:#fff;padding:14px 24px;border-radius:10px;text-decoration:none}</style>"
                    + "<h2>No connection</h2><p>Check your internet, then try again.</p><p><a href='%s'>Try again</a></p>";

    private WebView web;
    private String origin;
    private ValueCallback<Uri[]> picking;
    /** Where the camera was told to put its picture. */
    private Uri photo;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        origin = getString(R.string.origin);
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.bar));
        setContentView(web);

        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        // Tells the website it is inside the app, and whether this build can read alerts.
        settings.setUserAgentString(settings.getUserAgentString() + " NestedFlowApp/1"
                + (readsAlerts() ? " reads-alerts" : ""));
        web.setWebViewClient(new Pages());
        web.setWebChromeClient(new Files());
        web.setDownloadListener(new Downloads());

        if (state == null || web.restoreState(state) == null) web.loadUrl(origin + "/today");
    }

    private boolean readsAlerts() {
        return getResources().getBoolean(R.bool.reads_alerts);
    }

    @Override
    protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        web.saveState(state);
    }

    @Override
    protected void onPause() {
        super.onPause();
        // Android may end the app at any time now: keep the person signed in.
        CookieManager.getInstance().flush();
    }

    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else moveTaskToBack(true);
    }

    private void open(Intent intent) {
        try {
            startActivity(intent);
        } catch (ActivityNotFoundException none) {
            Toast.makeText(this, "No app on this phone can open that", Toast.LENGTH_LONG).show();
        }
    }

    private final class Pages extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri link = request.getUrl();
            if (link.toString().startsWith(origin + "/")) return false;
            if ("nestedflow".equals(link.getScheme())) {
                if (request.isForMainFrame()) trackAlerts(link.getQueryParameter("address"));
            } else if ("https".equals(link.getScheme()) || "mailto".equals(link.getScheme())) {
                open(new Intent(Intent.ACTION_VIEW, link));
            }
            return true;
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            if (!request.isForMainFrame()) return;
            String retry = request.getUrl().toString().replace("'", "%27");
            view.loadDataWithBaseURL(retry, OFFLINE.replace("%s", retry), "text/html", "utf-8", retry);
        }

        @Override
        public void onPageFinished(WebView view, String url) {
            // The bars around the page follow its light or dark theme.
            view.evaluateJavascript("document.querySelector('meta[name=theme-color]')?.content",
                    new ValueCallback<String>() {
                        @Override
                        public void onReceiveValue(String colour) {
                            if (colour.matches("\"#[0-9a-fA-F]{6}\"")) paintBars(Color.parseColor(colour.substring(1, 8)));
                        }
                    });
        }
    }

    private void paintBars(int colour) {
        getWindow().setStatusBarColor(colour);
        getWindow().setNavigationBarColor(colour);
        web.setBackgroundColor(colour);
        web.setSystemUiVisibility(Color.luminance(colour) < 0.5 ? 0
                : View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
    }

    /**
     * The website asks for payments to be tracked from this phone.
     * shortcut: one account per phone, match the card or account number in the
     * message if people want several.
     */
    private void trackAlerts(String address) {
        if (!readsAlerts()) return;
        if (address != null && address.startsWith(origin + "/api/capture/")) AlertSender.setAddress(this, address);

        final ComponentName listener = new ComponentName(this, AlertListener.class);
        if (getSystemService(NotificationManager.class).isNotificationListenerAccessGranted(listener)) {
            Toast.makeText(this, "This phone is connected", Toast.LENGTH_LONG).show();
            return;
        }
        new AlertDialog.Builder(this)
                .setTitle("Read payment messages?")
                .setMessage("Android will ask you to let this app read your notifications.\n\n"
                        + "It looks only at your messages app and payment apps. Messages about a payment are sent to "
                        + "your account, and the payment is saved. Everything else, and every one-time password, "
                        + "stays on your phone.\n\nYou can turn this off at any time.")
                .setNegativeButton("Not now", null)
                .setPositiveButton("Continue", new DialogInterface.OnClickListener() {
                    @Override
                    public void onClick(DialogInterface dialog, int which) {
                        open(Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
                                ? new Intent(Settings.ACTION_NOTIFICATION_LISTENER_DETAIL_SETTINGS)
                                        .putExtra(Settings.EXTRA_NOTIFICATION_LISTENER_COMPONENT_NAME,
                                                listener.flattenToString())
                                : new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS));
                    }
                })
                .show();
    }

    /** Bank statements from the phone's files, bill photos from the camera or gallery. */
    private final class Files extends WebChromeClient {
        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
            if (picking != null) picking.onReceiveValue(null);
            picking = callback;
            Intent intent;
            if (params.isCaptureEnabled()) {
                ContentValues values = new ContentValues();
                values.put(MediaStore.Images.Media.DISPLAY_NAME, "bill-" + System.currentTimeMillis() + ".jpg");
                values.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
                photo = getContentResolver().insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values);
                intent = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, photo);
            } else {
                boolean image = params.getAcceptTypes().length > 0 && params.getAcceptTypes()[0].startsWith("image/");
                // Phones label CSV files in many ways, so statements are not filtered by type.
                intent = new Intent(Intent.ACTION_GET_CONTENT)
                        .addCategory(Intent.CATEGORY_OPENABLE)
                        .setType(image ? "image/*" : "*/*");
            }
            try {
                startActivityForResult(intent, PICK_FILE);
            } catch (ActivityNotFoundException none) {
                Toast.makeText(MainActivity.this, "No app on this phone can do that", Toast.LENGTH_LONG).show();
                onActivityResult(PICK_FILE, RESULT_CANCELED, null);
            }
            return true;
        }
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        if (request != PICK_FILE) return;
        Uri picked = result != RESULT_OK ? null : photo != null ? photo : data == null ? null : data.getData();
        // A picture nobody took: leave no empty file in the gallery.
        if (photo != null && picked == null) getContentResolver().delete(photo, null, null);
        photo = null;
        if (picking != null) picking.onReceiveValue(picked == null ? null : new Uri[] {picked});
        picking = null;
    }

    private final class Downloads implements DownloadListener {
        @Override
        public void onDownloadStart(String url, String agent, String disposition, String type, long length) {
            // Only the app's own files: the request carries the person's sign-in.
            if (!url.startsWith(origin + "/")) return;
            String name = URLUtil.guessFileName(url, disposition, type);
            getSystemService(DownloadManager.class).enqueue(new DownloadManager.Request(Uri.parse(url))
                    .addRequestHeader("Cookie", CookieManager.getInstance().getCookie(url))
                    .addRequestHeader("User-Agent", agent)
                    .setMimeType(type)
                    .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                    .setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, name));
            Toast.makeText(MainActivity.this, "Saving " + name + " to Downloads", Toast.LENGTH_LONG).show();
        }
    }
}
