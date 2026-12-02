package ua.sportpayok.kabinet;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.text.InputType;
import android.view.KeyEvent;
import android.view.ViewGroup;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONArray;

public class MainActivity extends Activity {

    private static final String START_URL = "https://pdr20ua.github.io/sport-zone/owner/";
    private static final String SITE_HOST = "pdr20ua.github.io";
    private static final long REFRESH_AFTER_MS = 120000;
    private static final int NOTIFICATION_PERMISSION = 100;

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
        page.addJavascriptInterface(new AlertBridge(), "SportPayokAlerts");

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
                Uri uri = Uri.parse(url);
                if ("https".equals(uri.getScheme()) && SITE_HOST.equals(uri.getHost())
                        && ("/sport-zone/owner/".equals(uri.getPath()) || "/sport-zone/owner/index.html".equals(uri.getPath()))) {
                    view.evaluateJavascript("(function(){var b=document.getElementById('logout');"
                            + "if(b&&!b.dataset.nativeAlerts){b.dataset.nativeAlerts='1';"
                            + "b.addEventListener('click',function(){window.SportPayokAlerts.stop();});}})()", null);
                }
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (!request.isForMainFrame()) return;
                lastLoad = 0;
                view.loadData(NO_NETWORK, "text/html; charset=utf-8", null);
            }
        });

        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.VERTICAL);
        layout.setBackgroundColor(Color.parseColor("#0b0c0f"));
        Button alerts = new Button(this);
        alerts.setText("Сповіщення про замовлення");
        alerts.setTextColor(Color.WHITE);
        alerts.setBackgroundColor(Color.parseColor("#25262b"));
        alerts.setAllCaps(false);
        alerts.setOnClickListener(v -> showAlertSettings());
        layout.addView(alerts, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        layout.addView(page, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));
        setContentView(layout);
        page.loadUrl(START_URL);
        lastLoad = System.currentTimeMillis();
    }

    private void showAlertSettings() {
        boolean permitted = OrderAlerts.notificationsEnabled(this);
        if (OrderAlerts.isEnabled(this)) {
            String message = permitted
                    ? "Увімкнено. Телефон перевіряє нові замовлення приблизно кожні 15 хвилин; через енергозбереження може бути пізніше."
                    : "Сповіщення налаштовані, але заборонені в налаштуваннях телефону.";
            AlertDialog.Builder builder = new AlertDialog.Builder(this)
                    .setTitle("Сповіщення про замовлення")
                    .setMessage(message)
                    .setNegativeButton("Закрити", null)
                    .setPositiveButton("Вимкнути", (dialog, which) -> disableAlerts());
            if (!permitted) {
                builder.setNeutralButton("Налаштування телефону", (dialog, which) -> openNotificationSettings());
            }
            builder.show();
            return;
        }
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, NOTIFICATION_PERMISSION);
            return;
        }
        if (!permitted) {
            new AlertDialog.Builder(this)
                    .setMessage("Дозвольте сповіщення для кабінету в налаштуваннях телефону.")
                    .setNegativeButton("Скасувати", null)
                    .setPositiveButton("Налаштування", (dialog, which) -> openNotificationSettings())
                    .show();
            return;
        }
        showAlertLogin();
    }

    private void openNotificationSettings() {
        Intent intent;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            intent = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
            intent.putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName());
        } else {
            intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getPackageName(), null));
        }
        startActivity(intent);
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode != NOTIFICATION_PERMISSION) return;
        if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
            showAlertLogin();
        } else {
            new AlertDialog.Builder(this)
                    .setMessage("Без дозволу телефон не показуватиме нові замовлення. Дозвіл можна надати в налаштуваннях програми.")
                    .setNegativeButton("Закрити", null)
                    .setPositiveButton("Налаштування", (dialog, which) -> openNotificationSettings())
                    .show();
        }
    }

    private void showAlertLogin() {
        String url = page.getUrl();
        if (url == null || !url.startsWith(START_URL)) {
            showAlertLoginDialog("");
            return;
        }
        page.evaluateJavascript("(function(){try{var s=JSON.parse(localStorage.getItem('sportpayok-owner-session')||'{}');"
                + "var e=document.getElementById('email');return s.email||(e&&e.value)||'';}catch(e){return '';}})()", value -> {
            String email = "";
            try {
                JSONArray result = new JSONArray("[" + value + "]");
                if (!result.isNull(0)) email = result.optString(0, "");
            } catch (Exception ignored) {
            }
            showAlertLoginDialog(email);
        });
    }

    private void showAlertLoginDialog(String knownEmail) {
        LinearLayout fields = new LinearLayout(this);
        fields.setOrientation(LinearLayout.VERTICAL);
        int padding = (int) (24 * getResources().getDisplayMetrics().density);
        fields.setPadding(padding, 0, padding, 0);
        TextView hint = new TextView(this);
        hint.setText("Увійдіть ще раз для фонової перевірки. Нові замовлення перевіряються приблизно кожні 15 хвилин; іноді пізніше.");
        fields.addView(hint);
        EditText email = new EditText(this);
        email.setHint("Електронна пошта власника");
        email.setSingleLine(true);
        email.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);
        email.setText(knownEmail);
        fields.addView(email);
        EditText password = new EditText(this);
        password.setHint("Пароль кабінету");
        password.setSingleLine(true);
        password.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
        fields.addView(password);
        AlertDialog dialog = new AlertDialog.Builder(this)
                .setTitle("Увімкнути сповіщення")
                .setView(fields)
                .setNegativeButton("Скасувати", null)
                .setPositiveButton("Увімкнути", null)
                .create();
        dialog.setOnShowListener(ignored -> dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v -> {
            String address = email.getText().toString().trim();
            String secret = password.getText().toString();
            if (address.isEmpty() || secret.isEmpty()) {
                Toast.makeText(this, "Введіть пошту й пароль кабінету.", Toast.LENGTH_SHORT).show();
                return;
            }
            dialog.setCancelable(false);
            dialog.getButton(AlertDialog.BUTTON_POSITIVE).setEnabled(false);
            dialog.getButton(AlertDialog.BUTTON_NEGATIVE).setEnabled(false);
            new Thread(() -> {
                try {
                    OrderAlerts.enable(getApplicationContext(), address, secret);
                    runOnUiThread(() -> {
                        password.getText().clear();
                        if (isFinishing() || isDestroyed()) return;
                        dialog.dismiss();
                        Toast.makeText(this, "Сповіщення ввімкнено.", Toast.LENGTH_LONG).show();
                    });
                } catch (Exception error) {
                    String reason = error instanceof SecurityException ? error.getMessage() : error.getClass().getSimpleName();
                    android.util.Log.e("SportPayok", "Notification setup failed: " + reason);
                    runOnUiThread(() -> {
                        if (isFinishing() || isDestroyed()) return;
                        dialog.setCancelable(true);
                        dialog.getButton(AlertDialog.BUTTON_POSITIVE).setEnabled(true);
                        dialog.getButton(AlertDialog.BUTTON_NEGATIVE).setEnabled(true);
                        Toast.makeText(this, "Не вдалося ввімкнути сповіщення. Перевірте пошту, пароль та інтернет.", Toast.LENGTH_LONG).show();
                    });
                }
            }).start();
        }));
        dialog.show();
    }

    private void disableAlerts() {
        new Thread(() -> {
            OrderAlerts.disable(getApplicationContext());
            runOnUiThread(() -> Toast.makeText(this, "Сповіщення вимкнено.", Toast.LENGTH_SHORT).show());
        }).start();
    }

    public final class AlertBridge {
        @JavascriptInterface
        public void stop() {
            new Thread(() -> OrderAlerts.disable(getApplicationContext())).start();
        }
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
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (page != null) page.loadUrl(START_URL);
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
