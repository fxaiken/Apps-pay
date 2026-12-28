package app.alinhavo.studio;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.SystemClock;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.Gravity;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;
import androidx.core.content.FileProvider;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.webkit.WebViewAssetLoader;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/** Janela única: mostra a app web que vem dentro do APK e dá-lhe acesso a ficheiros e partilha. */
public final class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final int PICK = 1;
    private static final int MAX_SHARED = 25 * 1024 * 1024;

    private FrameLayout root;
    private WebView web;
    private ValueCallback<Uri[]> chooser;
    private final Map<String, Out> outs = new ConcurrentHashMap<>();
    private volatile Uri shared;
    private int crashes;
    private long lastCrash;

    private static final class Out {
        final File file;
        final String mime;
        Out(File file, String mime) { this.file = file; this.mime = mime; }
    }

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        root = new FrameLayout(this);
        root.setBackgroundColor(getColor(R.color.ground));
        setContentView(root);
        ViewCompat.setOnApplyWindowInsetsListener(root, (v, insets) -> {
            Insets i = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout() | WindowInsetsCompat.Type.ime());
            v.setPadding(i.left, i.top, i.right, i.bottom);
            return WindowInsetsCompat.CONSUMED;
        });
        if (state == null) {
            clean(new File(getCacheDir(), "out"));
            readShare(getIntent());
        }
        if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(0, this::back);
        open();
    }

    private void open() {
        web = new WebView(this);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setBackgroundColor(getColor(R.color.ground));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        WebView.setWebContentsDebuggingEnabled((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0);
        WebViewAssetLoader loader = new WebViewAssetLoader.Builder().addPathHandler("/", new WebViewAssetLoader.AssetsPathHandler(this)).build();
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return loader.shouldInterceptRequest(r.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                // a ponte nativa só existe para a nossa página: tudo o resto abre fora
                if (HOST.equals(r.getUrl().getHost())) return false;
                view(r.getUrl());
                return true;
            }

            @Override
            public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                // o sistema matou a página por falta de memória: reabre em vez de fechar a app
                root.removeView(v);
                v.destroy();
                long now = SystemClock.elapsedRealtime();
                crashes = now - lastCrash < 60_000 ? crashes + 1 : 1;
                lastCrash = now;
                if (crashes < 3) open();
                else broken();
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (chooser != null) chooser.onReceiveValue(null);
                chooser = cb;
                String[] types = p.getAcceptTypes();
                boolean images = types.length > 0 && types[0].startsWith("image");
                Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType(images ? "image/*" : "*/*")
                        .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
                try {
                    startActivityForResult(i, PICK);
                } catch (ActivityNotFoundException e) {
                    chooser = null;
                    return false;
                }
                return true;
            }
        });
        web.addJavascriptInterface(new Bridge(), "AlinhavoNative");
        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        web.loadUrl("https://" + HOST + "/www/index.html");
    }

    /** O WebView do telemóvel cai repetidamente: explica em vez de insistir. */
    private void broken() {
        web = null;
        TextView t = new TextView(this);
        t.setText(R.string.broken);
        t.setTextSize(17);
        t.setGravity(Gravity.CENTER);
        t.setPadding(80, 0, 80, 0);
        t.setOnClickListener(v -> { root.removeAllViews(); crashes = 0; open(); });
        root.addView(t, new FrameLayout.LayoutParams(-1, -1));
    }

    private void js(String code) { if (web != null) web.evaluateJavascript(code, null); }

    @Override
    protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        if (code != PICK || chooser == null) return;
        ArrayList<Uri> uris = new ArrayList<>();
        if (result == RESULT_OK && data != null) {
            ClipData clip = data.getClipData();
            if (clip != null) for (int i = 0; i < clip.getItemCount(); i++) uris.add(clip.getItemAt(i).getUri());
            else if (data.getData() != null) uris.add(data.getData());
        }
        chooser.onReceiveValue(uris.isEmpty() ? null : uris.toArray(new Uri[0]));
        chooser = null;
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        if (readShare(i)) js("window.alinhavoShared&&alinhavoShared()");
    }

    private boolean readShare(Intent i) {
        if (!Intent.ACTION_SEND.equals(i.getAction())) return false;
        Uri u = i.getParcelableExtra(Intent.EXTRA_STREAM);
        // só conteúdo de outras apps: nunca um caminho para os nossos próprios ficheiros
        if (u == null || !"content".equals(u.getScheme()) || (getPackageName() + ".files").equals(u.getAuthority())) return false;
        shared = u;
        return true;
    }

    private void back() {
        if (web == null) { finish(); return; }
        web.evaluateJavascript("!!(window.alinhavoBack&&alinhavoBack())", r -> { if (!"true".equals(r)) moveTaskToBack(true); });
    }

    @Override
    @SuppressLint("GestureBackNavigation") // no Android 13+ trata o OnBackInvokedDispatcher
    @SuppressWarnings("deprecation")
    public void onBackPressed() { back(); }

    @Override
    protected void onPause() { super.onPause(); if (web != null) web.onPause(); }

    @Override
    protected void onResume() { super.onResume(); if (web != null) web.onResume(); }

    @Override
    protected void onDestroy() { root.removeAllViews(); if (web != null) web.destroy(); super.onDestroy(); }

    private void view(Uri u) {
        if (!"https".equals(u.getScheme())) return;
        try { startActivity(new Intent(Intent.ACTION_VIEW, u).addCategory(Intent.CATEGORY_BROWSABLE)); } catch (ActivityNotFoundException ignored) { }
    }

    private static void clean(File dir) {
        File[] list = dir.listFiles();
        if (list != null) for (File f : list) { if (f.isDirectory()) clean(f); f.delete(); }
    }

    private static void copy(InputStream in, OutputStream out) throws IOException {
        byte[] b = new byte[64 * 1024];
        for (int n; (n = in.read(b)) > 0; ) out.write(b, 0, n);
    }

    private void saved(boolean ok) { runOnUiThread(() -> js("window.alinhavoSaved&&alinhavoSaved(" + ok + ")")); }

    private void send(String[] ids, String text) {
        ArrayList<Uri> uris = new ArrayList<>();
        String mime = null;
        for (String id : ids) {
            Out o = outs.remove(id);
            if (o == null) continue;
            uris.add(FileProvider.getUriForFile(this, getPackageName() + ".files", o.file));
            String kind = o.mime.substring(0, o.mime.indexOf('/'));
            mime = mime == null ? o.mime : mime.equals(o.mime) ? mime : mime.startsWith(kind + "/") ? kind + "/*" : "*/*";
        }
        if (uris.isEmpty()) return;
        Intent i = uris.size() == 1 ? new Intent(Intent.ACTION_SEND).putExtra(Intent.EXTRA_STREAM, uris.get(0)) : new Intent(Intent.ACTION_SEND_MULTIPLE).putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris);
        ClipData clip = ClipData.newRawUri(null, uris.get(0));
        for (int k = 1; k < uris.size(); k++) clip.addItem(new ClipData.Item(uris.get(k)));
        i.setType(mime).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION).setClipData(clip);
        if (text != null && !text.isEmpty()) i.putExtra(Intent.EXTRA_TEXT, text);
        startActivity(Intent.createChooser(i, null));
    }

    private final class Bridge {
        @JavascriptInterface
        public String begin(String name, String mime) throws IOException {
            String id = UUID.randomUUID().toString();
            File dir = new File(getCacheDir(), "out/" + id);
            if (!dir.mkdirs()) throw new IOException("mkdir");
            String safe = name.replaceAll("[^\\w.\\-]+", "_");
            outs.put(id, new Out(new File(dir, safe.startsWith(".") ? "ficheiro" + safe : safe), mime.contains("/") ? mime : "application/octet-stream"));
            return id;
        }

        @JavascriptInterface
        public void chunk(String id, String b64) throws IOException {
            Out o = outs.get(id);
            if (o == null) return;
            try (FileOutputStream f = new FileOutputStream(o.file, true)) { f.write(Base64.decode(b64, Base64.DEFAULT)); }
        }

        @JavascriptInterface
        public void save(String id) {
            if (Build.VERSION.SDK_INT < 29) { runOnUiThread(() -> send(new String[] {id}, "")); return; }
            Out o = outs.remove(id);
            if (o == null) { saved(false); return; }
            boolean img = o.mime.startsWith("image/"), vid = o.mime.startsWith("video/");
            ContentValues v = new ContentValues();
            v.put(MediaStore.MediaColumns.DISPLAY_NAME, o.file.getName());
            v.put(MediaStore.MediaColumns.MIME_TYPE, o.mime);
            v.put(MediaStore.MediaColumns.RELATIVE_PATH, (img ? Environment.DIRECTORY_PICTURES : vid ? Environment.DIRECTORY_MOVIES : Environment.DIRECTORY_DOWNLOADS) + "/Alinhavo");
            v.put(MediaStore.MediaColumns.IS_PENDING, 1);
            Uri base = img ? MediaStore.Images.Media.EXTERNAL_CONTENT_URI : vid ? MediaStore.Video.Media.EXTERNAL_CONTENT_URI : MediaStore.Downloads.EXTERNAL_CONTENT_URI;
            Uri u = null;
            try {
                u = getContentResolver().insert(base, v);
                if (u == null) throw new IOException("insert");
                try (InputStream in = new FileInputStream(o.file); OutputStream out = getContentResolver().openOutputStream(u)) { copy(in, out); }
                v.clear();
                v.put(MediaStore.MediaColumns.IS_PENDING, 0);
                getContentResolver().update(u, v, null, null);
                saved(true);
            } catch (IOException | RuntimeException e) {
                if (u != null) getContentResolver().delete(u, null, null);
                saved(false);
            } finally {
                o.file.delete();
            }
        }

        @JavascriptInterface
        public void share(String ids, String text) { runOnUiThread(() -> send(ids.split(","), text)); }

        @JavascriptInterface
        public void shareText(String text) {
            runOnUiThread(() -> startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text), null)));
        }

        @JavascriptInterface
        public void open(String url) { runOnUiThread(() -> view(Uri.parse(url))); }

        /** "mime;base64" da imagem recebida, ou vazio. */
        @JavascriptInterface
        public String takeShared() {
            Uri u = shared;
            shared = null;
            if (u == null) return "";
            String mime = getContentResolver().getType(u);
            if (mime == null || !mime.startsWith("image/")) return "";
            try (InputStream in = getContentResolver().openInputStream(u)) {
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                byte[] b = new byte[64 * 1024];
                for (int n; (n = in.read(b)) > 0; ) { out.write(b, 0, n); if (out.size() > MAX_SHARED) return ""; }
                return mime + ";" + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP);
            } catch (IOException | RuntimeException e) {
                return "";
            }
        }
    }
}
