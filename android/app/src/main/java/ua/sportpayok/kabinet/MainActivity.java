package ua.sportpayok.kabinet;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.KeyEvent;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

public class MainActivity extends Activity {

    private static final String START_URL = "https://pdr20ua.github.io/sport-zone/owner/";
    private static final String SITE_HOST = "pdr20ua.github.io";
    private static final long REFRESH_AFTER_MS = 120000;

    private WebView page;
    private long lastLoad;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        getWindow().setStatusBarColor(Color.parseColor("#0b0c0f"));

        page = new WebView(this);
        page.setBackgroundColor(Color.parseColor("#0b0c0f"));

        WebSettings settings = page.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMediaPlaybackRequiresUserGesture(false);

        page.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                String scheme = uri.getScheme();
                if (scheme == null) return true;
                if (scheme.equals("http") || scheme.equals("https")) {
                    if (SITE_HOST.equals(uri.getHost())) return false;
                    openExternally(uri);
                    return true;
                }
                if (scheme.equals("tel") || scheme.equals("mailto") || scheme.equals("sms")) {
                    openExternally(uri);
                    return true;
                }
                return true;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                lastLoad = System.currentTimeMillis();
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (!request.isForMainFrame()) return;
                lastLoad = 0;
                view.loadData(NO_NETWORK, "text/html; charset=utf-8", null);
            }
        });

        setContentView(page);
        page.loadUrl(START_URL);
        lastLoad = System.currentTimeMillis();
    }

    private static final String NO_NETWORK =
        "<meta name='viewport' content='width=device-width,initial-scale=1'>"
        + "<body style='margin:0;padding:28px;background:#0b0c0f;color:#f4f3f1;"
        + "font-family:system-ui,sans-serif;font-size:15px;line-height:1.6'>"
        + "<strong style='font-size:19px'>Немає з’єднання</strong>"
        + "<p style='color:#a0a2aa'>Кабінет працює з сервером замовлень, тому потрібен інтернет."
        + " Підключіться до мережі та відкрийте застосунок ще раз.</p></body>";

    private void openExternally(Uri uri) {
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, uri));
        } catch (Exception ignored) {
            // Якщо на телефоні немає програми для такого посилання — нічого не робимо.
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (page != null && System.currentTimeMillis() - lastLoad > REFRESH_AFTER_MS) {
            page.loadUrl(START_URL);
        }
    }

    @Override
    public boolean onKeyDown(int code, KeyEvent event) {
        if (code == KeyEvent.KEYCODE_BACK && page != null && page.canGoBack()) {
            page.goBack();
            return true;
        }
        return super.onKeyDown(code, event);
    }
}
