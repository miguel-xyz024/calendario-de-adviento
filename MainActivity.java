package com.paramiprincesa.adviento;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.regex.Pattern;

public final class MainActivity extends Activity {
    private static final String SITE = "appassets.androidplatform.net";
    private static final String PATH_PREFIX = "/calendar/";
    private static final String ENTRY = "https://" + SITE + PATH_PREFIX + "index.html";
    private static final String CSP = "default-src 'none'; script-src 'self'; "
            + "style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; "
            + "base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
    private static final Pattern FILE = Pattern.compile("(?:fotos/)?[a-zA-Z0-9_.-]+");
    private static final Pattern PHOTO = Pattern.compile("fotos/dia-(?:0[1-9]|1[0-9]|2[0-4])\\.(?:jpe?g|png|webp|avif|gif)");
    private static final int SAVE_PHOTO = 101;
    private static final ExecutorService io = Executors.newSingleThreadExecutor();
    private static final Map<String, String> TYPES;

    static {
        Map<String, String> types = new HashMap<>();
        types.put("html", "text/html");
        types.put("css", "text/css");
        types.put("js", "text/javascript");
        types.put("json", "application/json");
        types.put("webmanifest", "application/manifest+json");
        types.put("svg", "image/svg+xml");
        types.put("jpg", "image/jpeg");
        types.put("jpeg", "image/jpeg");
        types.put("png", "image/png");
        types.put("webp", "image/webp");
        types.put("avif", "image/avif");
        types.put("gif", "image/gif");
        TYPES = Collections.unmodifiableMap(types);
    }

    private WebView page;
    private String pendingPhoto;

    @Override
    public void onCreate(Bundle instance) {
        super.onCreate(instance);
        if (instance != null) pendingPhoto = instance.getString("pendingPhoto");
        page = new WebView(this);
        page.setBackgroundColor(Color.rgb(53, 66, 48));
        WebSettings settings = page.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSupportMultipleWindows(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setBlockNetworkLoads(true);
        page.addJavascriptInterface(new Recuerdos(), "CalendarioAndroid");
        page.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !ENTRY.equals(request.getUrl().toString());
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return serveAsset(request);
            }
        });
        setContentView(page);
        page.loadUrl(ENTRY);
    }

    @Override
    protected void onSaveInstanceState(Bundle state) {
        state.putString("pendingPhoto", pendingPhoto);
        super.onSaveInstanceState(state);
    }

    private WebResourceResponse serveAsset(WebResourceRequest request) {
        Uri uri = request.getUrl();
        String path = uri.getPath();
        if (!"GET".equals(request.getMethod()) || !"https".equals(uri.getScheme())
                || !SITE.equals(uri.getEncodedAuthority()) || path == null
                || !path.startsWith(PATH_PREFIX)) {
            return unavailable();
        }
        String file = path.substring(PATH_PREFIX.length());
        if (!FILE.matcher(file).matches()) return unavailable();
        String mime = mimeType(file);
        if (mime == null) return unavailable();
        try {
            InputStream content = getAssets().open("calendar/" + file);
            Map<String, String> headers = new HashMap<>();
            headers.put("Content-Security-Policy", CSP);
            headers.put("X-Content-Type-Options", "nosniff");
            return new WebResourceResponse(mime, mime.startsWith("image/") ? null : "UTF-8",
                    200, "OK", headers, content);
        } catch (IOException missingAsset) {
            return unavailable();
        }
    }

    private static String mimeType(String file) {
        return TYPES.get(file.substring(file.lastIndexOf('.') + 1));
    }

    private static WebResourceResponse unavailable() {
        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found",
                Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
    }

    @Override
    public void onBackPressed() {
        page.evaluateJavascript("(function(){const dialog=document.querySelector('dialog[open]');"
                + "if(!dialog)return false;dialog.close();return true})()", result -> {
            if (!"true".equals(result)) super.onBackPressed();
        });
    }

    public final class Recuerdos {
        @JavascriptInterface
        public void guardarRecuerdo(String path) {
            if (path == null || !PHOTO.matcher(path).matches()) return;
            runOnUiThread(() -> chooseDestination(path));
        }
    }

    private void chooseDestination(String path) {
        if (pendingPhoto != null || isFinishing()) return;
        Intent picker = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        picker.addCategory(Intent.CATEGORY_OPENABLE);
        picker.setType(mimeType(path));
        picker.putExtra(Intent.EXTRA_TITLE, "Recuerdo-" + path.substring("fotos/".length()));
        pendingPhoto = path;
        try {
            startActivityForResult(picker, SAVE_PHOTO);
        } catch (android.content.ActivityNotFoundException error) {
            pendingPhoto = null;
            Toast.makeText(this, "No se encontró la app de Archivos.", Toast.LENGTH_SHORT).show();
        }
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != SAVE_PHOTO) return;
        String path = pendingPhoto;
        pendingPhoto = null;
        if (resultCode != RESULT_OK || data == null || data.getData() == null || path == null) return;
        Uri target = data.getData();
        io.execute(() -> copyPhoto(path, target));
    }

    private void copyPhoto(String path, Uri target) {
        String message;
        try (InputStream photo = getAssets().open("calendar/" + path);
             OutputStream result = getContentResolver().openOutputStream(target, "wt")) {
            if (result == null) throw new IOException("No output");
            byte[] buffer = new byte[8192];
            int size;
            while ((size = photo.read(buffer)) != -1) result.write(buffer, 0, size);
            message = "Recuerdo guardado.";
        } catch (IOException | SecurityException error) {
            message = "No pudimos guardar el recuerdo.";
        }
        String feedback = message;
        runOnUiThread(() -> Toast.makeText(this, feedback, Toast.LENGTH_SHORT).show());
    }

    @Override
    protected void onDestroy() {
        if (page != null) {
            setContentView(new android.widget.FrameLayout(this));
            page.removeJavascriptInterface("CalendarioAndroid");
            page.destroy();
        }
        super.onDestroy();
    }
}
