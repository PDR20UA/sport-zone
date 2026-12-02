package ua.sportpayok.kabinet;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.Arrays;
import java.util.regex.Pattern;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import javax.net.ssl.HttpsURLConnection;

public final class OrderAlerts {
    private static final String BASE_URL = "https://qdwuhqrsvszuwjtemhnt.supabase.co";
    private static final String ORIGIN = "https://pdr20ua.github.io";
    private static final String PREFS = "native_order_alerts";
    private static final String STATE = "encrypted_state";
    private static final String KEY_ALIAS = "ua.sportpayok.kabinet.order_alerts";
    private static final String CHANNEL = "order_alerts";
    private static final String NOTIFICATION_TAG = "native_order_alerts";
    private static final int ORDER_NOTIFICATION = 1;
    private static final int AUTH_NOTIFICATION = 2;
    private static final int JOB_ID = 0x4f524452;
    private static final int PAGE_SIZE = 100;
    private static final int MAX_RESPONSE_BYTES = 1024 * 1024;
    private static final long PERIOD_MS = 15 * 60 * 1000L;
    private static final Pattern ID_PATTERN = Pattern.compile(
            "[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}");
    private static final Pattern TIME_PATTERN = Pattern.compile(
            "\\d{4}-\\d{2}-\\d{2}[T ]\\d{2}:\\d{2}:\\d{2}(?:\\.\\d{1,6})?(?:Z|[+-]\\d{2}(?::?\\d{2})?)");

    private static final Object STATE_LOCK = new Object();
    private static final Object WORK_LOCK = new Object();
    private static long generation;

    private OrderAlerts() {
    }

    public static void enable(Context context, String email, String password) throws Exception {
        Context app = context.getApplicationContext();
        final long operation;
        synchronized (STATE_LOCK) {
            clearLocked(app);
            operation = generation;
        }
        try {
            synchronized (WORK_LOCK) {
                ensureRunning(operation);
                if (email == null || email.trim().isEmpty() || password == null || password.isEmpty()) {
                    throw new IllegalArgumentException("Email and password are required");
                }
                String key = fetchKey();
                ensureRunning(operation);
                JSONObject credentials = new JSONObject();
                credentials.put("email", email.trim());
                credentials.put("password", password);
                Session session = sessionFromResponse(request("POST",
                        BASE_URL + "/auth/v1/token?grant_type=password", key, null,
                        credentials.toString()), null);
                ensureRunning(operation);
                JSONArray baseline = orders(key, session.accessToken, null, true);
                if (baseline.length() > 1) throw new IOException("Invalid baseline response");
                session.cursor = baseline.length() == 0 ? null : cursorFromRow(baseline.getJSONObject(0));
                synchronized (STATE_LOCK) {
                    ensureRunningLocked(operation);
                    saveLocked(app, session);
                    try {
                        scheduleLocked(app);
                    } catch (Exception e) {
                        clearLocked(app);
                        throw e;
                    }
                }
            }
        } catch (Exception e) {
            synchronized (STATE_LOCK) {
                if (generation == operation) clearLocked(app);
            }
            throw e;
        }
    }

    public static void disable(Context context) {
        synchronized (STATE_LOCK) {
            clearLocked(context.getApplicationContext());
        }
    }

    public static boolean isEnabled(Context context) {
        Context app = context.getApplicationContext();
        synchronized (STATE_LOCK) {
            try {
                return loadLocked(app) != null;
            } catch (Exception e) {
                authLostLocked(app);
                return false;
            }
        }
    }

    public static void schedule(Context context) {
        Context app = context.getApplicationContext();
        synchronized (STATE_LOCK) {
            try {
                if (loadLocked(app) != null) scheduleLocked(app);
            } catch (RuntimeException e) {
                throw e;
            } catch (Exception e) {
                authLostLocked(app);
                throw new IllegalStateException("Order alerts need a new login", e);
            }
        }
    }

    // Returns false for a transient failure that should be retried.
    public static boolean check(Context context) {
        Context app = context.getApplicationContext();
        synchronized (WORK_LOCK) {
            long operation;
            Session session;
            synchronized (STATE_LOCK) {
                operation = generation;
                try {
                    session = loadLocked(app);
                } catch (Exception e) {
                    authLostLocked(app);
                    return true;
                }
            }
            if (session == null) return true;
            try {
                ensureRunning(operation);
                String key = fetchKey();
                ensureRunning(operation);
                if (session.expiresAt <= System.currentTimeMillis() + 60000L) {
                    session = refresh(app, operation, key, session);
                }
                ensureRunning(operation);
                if (!notificationsEnabled(app)) return true;

                Cursor cursor = session.cursor;
                boolean found = false;
                boolean refreshedAfterUnauthorized = false;
                while (true) {
                    ensureRunning(operation);
                    JSONArray page;
                    try {
                        page = orders(key, session.accessToken, cursor, false);
                    } catch (HttpFailure e) {
                        if (e.status != 401) throw e;
                        if (refreshedAfterUnauthorized) {
                            if (e.isInvalidAccessToken()) throw new AuthFailure();
                            throw e;
                        }
                        session = refresh(app, operation, key, session);
                        refreshedAfterUnauthorized = true;
                        continue;
                    }
                    if (page.length() == 0) break;
                    Cursor previousPage = cursor;
                    for (int i = 0; i < page.length(); i++) {
                        Cursor next = cursorFromRow(page.getJSONObject(i));
                        if (next.sameAs(cursor)) throw new IOException("Non-advancing order page");
                        cursor = next;
                        found = true;
                    }
                    if (cursor.sameAs(previousPage)) throw new IOException("Non-advancing order page");
                }
                if (!found) return true;
                synchronized (STATE_LOCK) {
                    ensureRunningLocked(operation);
                    if (!notificationsEnabled(app)) return true;
                    postNotification(app, ORDER_NOTIFICATION, "Нове замовлення",
                            "Є нові замовлення. Відкрийте кабінет.");
                    if (!notificationsEnabled(app)) return true;
                    session.cursor = cursor;
                    try {
                        saveLocked(app, session);
                    } catch (Exception e) {
                        authLostLocked(app);
                        return true;
                    }
                }
                return true;
            } catch (AuthFailure e) {
                synchronized (STATE_LOCK) {
                    if (generation == operation) authLostLocked(app);
                }
                return true;
            } catch (Exception e) {
                return false;
            }
        }
    }

    private static Session refresh(Context app, long operation, String key, Session old) throws Exception {
        ensureRunning(operation);
        JSONObject body = new JSONObject();
        body.put("refresh_token", old.refreshToken);
        JSONObject response;
        try {
            response = request("POST", BASE_URL + "/auth/v1/token?grant_type=refresh_token",
                    key, null, body.toString());
        } catch (HttpFailure e) {
            if (e.isInvalidSession()) throw new AuthFailure();
            throw e;
        }
        Session updated = sessionFromResponse(response, old.cursor);
        // A received rotated token must be saved even if the job was stopped meanwhile.
        synchronized (STATE_LOCK) {
            if (generation != operation) throw new IOException("Operation cancelled");
            try {
                saveLocked(app, updated);
            } catch (Exception e) {
                authLostLocked(app);
                throw new AuthFailure();
            }
        }
        return updated;
    }

    private static String fetchKey() throws Exception {
        JSONObject config = request("GET", BASE_URL + "/functions/v1/submit-order", null, null, null);
        String key = requiredString(config, "publishableKey");
        if (!key.equals(key.trim())) throw new IOException("Invalid publishable key");
        if (!key.startsWith("sb_publishable_")) {
            String[] parts = key.split("\\.", -1);
            if (parts.length != 3) throw new IOException("Invalid publishable key");
            JSONObject claims = new JSONObject(new String(Base64.decode(parts[1], Base64.URL_SAFE | Base64.NO_WRAP),
                    StandardCharsets.UTF_8));
            if (!"anon".equals(claims.optString("role"))) throw new IOException("Invalid publishable key");
        }
        return key;
    }

    private static JSONArray orders(String key, String token, Cursor cursor, boolean baseline)
            throws Exception {
        Uri.Builder uri = Uri.parse(BASE_URL + "/rest/v1/orders").buildUpon()
                .appendQueryParameter("select", "id,created_at")
                .appendQueryParameter("order", baseline ? "created_at.desc,id.desc" : "created_at.asc,id.asc")
                .appendQueryParameter("limit", baseline ? "1" : Integer.toString(PAGE_SIZE));
        if (!baseline && cursor != null) {
            uri.appendQueryParameter("or", "(created_at.gt." + cursor.time
                    + ",and(created_at.eq." + cursor.time + ",id.gt." + cursor.id + "))");
        }
        String response = requestText("GET", uri.build().toString(), key, token, null);
        return new JSONArray(response);
    }

    private static JSONObject request(String method, String url, String key, String token, String body)
            throws Exception {
        return new JSONObject(requestText(method, url, key, token, body));
    }

    private static String requestText(String method, String url, String key, String token, String body)
            throws Exception {
        HttpsURLConnection connection = (HttpsURLConnection) new URL(url).openConnection();
        connection.setInstanceFollowRedirects(false);
        connection.setConnectTimeout(15000);
        connection.setReadTimeout(15000);
        connection.setRequestMethod(method);
        connection.setRequestProperty("Accept", "application/json");
        connection.setRequestProperty("Cache-Control", "no-store");
        connection.setRequestProperty("Origin", ORIGIN);
        if (key != null) connection.setRequestProperty("apikey", key);
        if (token != null) connection.setRequestProperty("Authorization", "Bearer " + token);
        try {
            if (body != null) {
                byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
                connection.setDoOutput(true);
                connection.setRequestProperty("Content-Type", "application/json");
                connection.setFixedLengthStreamingMode(bytes.length);
                try (OutputStream out = connection.getOutputStream()) {
                    out.write(bytes);
                }
            }
            int status = connection.getResponseCode();
            if (status < 200 || status >= 300) {
                String code = "";
                InputStream error = connection.getErrorStream();
                if (error != null) {
                    try {
                        JSONObject json = new JSONObject(readResponse(error));
                        code = json.optString("error_code", json.optString("error", json.optString("code", "")));
                    } catch (Exception ignored) {
                    }
                }
                throw new HttpFailure(status, code);
            }
            return readResponse(connection.getInputStream());
        } finally {
            connection.disconnect();
        }
    }

    private static String readResponse(InputStream input) throws IOException {
        try (InputStream in = input; ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[4096];
            int count;
            while ((count = in.read(buffer)) != -1) {
                if (out.size() + count > MAX_RESPONSE_BYTES) throw new IOException("Response too large");
                out.write(buffer, 0, count);
            }
            return new String(out.toByteArray(), StandardCharsets.UTF_8);
        }
    }

    private static Session sessionFromResponse(JSONObject json, Cursor cursor) throws Exception {
        String access = requiredString(json, "access_token");
        String refresh = requiredString(json, "refresh_token");
        long seconds = json.optLong("expires_in", 0);
        if (seconds <= 0 || seconds > 365L * 24 * 60 * 60) {
            throw new IOException("Invalid session expiry");
        }
        return new Session(access, refresh, System.currentTimeMillis() + seconds * 1000L, cursor);
    }

    private static String requiredString(JSONObject json, String name) throws Exception {
        Object value = json.get(name);
        if (!(value instanceof String) || ((String) value).isEmpty()) {
            throw new IOException("Invalid response field");
        }
        return (String) value;
    }

    private static Cursor cursorFromRow(JSONObject row) throws Exception {
        String id = requiredString(row, "id");
        String time = requiredString(row, "created_at");
        if (!ID_PATTERN.matcher(id).matches() || !TIME_PATTERN.matcher(time).matches()) {
            throw new IOException("Invalid order cursor");
        }
        return new Cursor(time, id);
    }

    private static void scheduleLocked(Context app) {
        JobScheduler scheduler = (JobScheduler) app.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        if (scheduler == null) throw new IllegalStateException("JobScheduler unavailable");
        JobInfo job = new JobInfo.Builder(JOB_ID, new ComponentName(app, OrderCheckService.class))
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                .setPeriodic(PERIOD_MS)
                .setPersisted(true)
                .build();
        if (scheduler.schedule(job) != JobScheduler.RESULT_SUCCESS) {
            throw new IllegalStateException("Could not schedule order alerts");
        }
    }

    private static SharedPreferences preferences(Context app) {
        return app.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    private static KeyStore keyStore() throws Exception {
        KeyStore store = KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        return store;
    }

    private static SecretKey encryptionKey(boolean create) throws Exception {
        KeyStore store = keyStore();
        SecretKey key = (SecretKey) store.getKey(KEY_ALIAS, null);
        if (key == null && create) {
            KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
            generator.init(new KeyGenParameterSpec.Builder(KEY_ALIAS,
                    KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                    .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                    .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                    .setKeySize(256)
                    .build());
            key = generator.generateKey();
        }
        if (key == null) throw new IOException("Session key unavailable");
        return key;
    }

    private static void saveLocked(Context app, Session session) throws Exception {
        JSONObject json = new JSONObject();
        json.put("access_token", session.accessToken);
        json.put("refresh_token", session.refreshToken);
        json.put("expires_at", session.expiresAt);
        if (session.cursor == null) {
            json.put("cursor", JSONObject.NULL);
        } else {
            JSONObject cursor = new JSONObject();
            cursor.put("created_at", session.cursor.time);
            cursor.put("id", session.cursor.id);
            json.put("cursor", cursor);
        }
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE, encryptionKey(true));
        byte[] iv = cipher.getIV();
        if (iv.length != 12) throw new IOException("Invalid encryption IV");
        byte[] encrypted = cipher.doFinal(json.toString().getBytes(StandardCharsets.UTF_8));
        byte[] packed = new byte[1 + iv.length + encrypted.length];
        packed[0] = 1;
        System.arraycopy(iv, 0, packed, 1, iv.length);
        System.arraycopy(encrypted, 0, packed, 1 + iv.length, encrypted.length);
        if (!preferences(app).edit().putString(STATE, Base64.encodeToString(packed, Base64.NO_WRAP)).commit()) {
            throw new IOException("Could not save order alert session");
        }
    }

    private static Session loadLocked(Context app) throws Exception {
        String value = preferences(app).getString(STATE, null);
        if (value == null) return null;
        byte[] packed = Base64.decode(value, Base64.NO_WRAP);
        if (packed.length < 1 + 12 + 16 || packed[0] != 1) throw new IOException("Invalid stored session");
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE, encryptionKey(false),
                new GCMParameterSpec(128, Arrays.copyOfRange(packed, 1, 13)));
        JSONObject json = new JSONObject(new String(cipher.doFinal(packed, 13, packed.length - 13),
                StandardCharsets.UTF_8));
        if (!json.has("cursor")) throw new IOException("Missing baseline");
        Cursor cursor = json.isNull("cursor") ? null : cursorFromRow(json.getJSONObject("cursor"));
        long expiry = json.getLong("expires_at");
        if (expiry <= 0) throw new IOException("Invalid stored expiry");
        return new Session(requiredString(json, "access_token"),
                requiredString(json, "refresh_token"), expiry, cursor);
    }

    private static void clearLocked(Context app) {
        generation++;
        JobScheduler scheduler = (JobScheduler) app.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        if (scheduler != null) scheduler.cancel(JOB_ID);
        boolean removed = preferences(app).edit().clear().commit();
        Exception keyError = null;
        try {
            keyStore().deleteEntry(KEY_ALIAS);
        } catch (Exception e) {
            keyError = e;
        }
        NotificationManager manager = (NotificationManager) app.getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager != null) {
            manager.cancel(NOTIFICATION_TAG, ORDER_NOTIFICATION);
            manager.cancel(NOTIFICATION_TAG, AUTH_NOTIFICATION);
        }
        if (!removed || keyError != null) {
            throw new IllegalStateException("Could not remove the order alert session", keyError);
        }
    }

    private static void authLostLocked(Context app) {
        clearLocked(app);
        try {
            if (notificationsEnabled(app)) {
                postNotification(app, AUTH_NOTIFICATION, "Увійдіть знову",
                        "Щоб отримувати сповіщення про замовлення, увійдіть знову.");
            }
        } catch (Exception ignored) {
        }
    }

    public static boolean notificationsEnabled(Context app) {
        NotificationManager manager = (NotificationManager) app.getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager == null || !manager.areNotificationsEnabled()) return false;
        if (Build.VERSION.SDK_INT >= 33
                && app.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            return false;
        }
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel channel = manager.getNotificationChannel(CHANNEL);
            if (channel == null) {
                channel = new NotificationChannel(CHANNEL, "Замовлення", NotificationManager.IMPORTANCE_DEFAULT);
                manager.createNotificationChannel(channel);
                channel = manager.getNotificationChannel(CHANNEL);
            }
            if (channel == null || channel.getImportance() == NotificationManager.IMPORTANCE_NONE) return false;
        }
        return true;
    }

    private static void postNotification(Context app, int id, String title, String text) {
        Intent intent = new Intent(app, MainActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pending = PendingIntent.getActivity(app, 0, intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder builder = Build.VERSION.SDK_INT >= 26
                ? new Notification.Builder(app, CHANNEL) : new Notification.Builder(app);
        int icon = app.getApplicationInfo().icon;
        if (icon == 0) icon = android.R.drawable.ic_dialog_info;
        Notification notification = builder.setSmallIcon(icon)
                .setContentTitle(title)
                .setContentText(text)
                .setContentIntent(pending)
                .setAutoCancel(true)
                .setVisibility(Notification.VISIBILITY_PRIVATE)
                .build();
        NotificationManager manager = (NotificationManager) app.getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager == null) throw new IllegalStateException("NotificationManager unavailable");
        manager.notify(NOTIFICATION_TAG, id, notification);
    }

    private static void ensureRunning(long operation) throws IOException {
        synchronized (STATE_LOCK) {
            ensureRunningLocked(operation);
        }
    }

    private static void ensureRunningLocked(long operation) throws IOException {
        if (generation != operation || Thread.currentThread().isInterrupted()) {
            throw new IOException("Operation cancelled");
        }
    }

    private static final class Cursor {
        final String time;
        final String id;

        Cursor(String time, String id) {
            this.time = time;
            this.id = id;
        }

        boolean sameAs(Cursor other) {
            return other != null && time.equals(other.time) && id.equalsIgnoreCase(other.id);
        }
    }

    private static final class Session {
        final String accessToken;
        final String refreshToken;
        final long expiresAt;
        Cursor cursor;

        Session(String accessToken, String refreshToken, long expiresAt, Cursor cursor) {
            this.accessToken = accessToken;
            this.refreshToken = refreshToken;
            this.expiresAt = expiresAt;
            this.cursor = cursor;
        }
    }

    private static final class HttpFailure extends IOException {
        final int status;
        final String code;

        HttpFailure(int status, String code) {
            super("Order alert server returned HTTP " + status);
            this.status = status;
            this.code = code;
        }

        boolean isInvalidAccessToken() {
            return "PGRST301".equals(code) || "PGRST303".equals(code)
                    || "bad_jwt".equals(code) || "jwt_expired".equals(code);
        }

        boolean isInvalidSession() {
            if (status != 400 && status != 401 && status != 403) return false;
            return "refresh_token_not_found".equals(code)
                    || "refresh_token_already_used".equals(code)
                    || "session_not_found".equals(code)
                    || "session_expired".equals(code)
                    || "user_not_found".equals(code)
                    || "user_banned".equals(code)
                    || "invalid_refresh_token".equals(code)
                    || "invalid_grant".equals(code);
        }
    }

    private static final class AuthFailure extends Exception {
    }
}
