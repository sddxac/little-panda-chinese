package com.littlepanda.chinese;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.AssetFileDescriptor;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.pdf.PdfRenderer;
import android.media.MediaPlayer;
import android.media.MediaRecorder;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.Build;
import android.os.ParcelFileDescriptor;
import android.provider.Settings;
import android.provider.OpenableColumns;
import android.view.KeyEvent;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import com.google.android.gms.tasks.Tasks;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.chinese.ChineseTextRecognizerOptions;
import com.tom_roush.pdfbox.android.PDFBoxResourceLoader;
import com.tom_roush.pdfbox.pdmodel.PDDocument;
import com.tom_roush.pdfbox.text.PDFTextStripper;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.security.MessageDigest;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.atomic.AtomicReference;

/** Little Panda Chinese: WebView shell + native audio/record/import bridge.
 *  Patterns reused from Kids Learning Park (same family of apps). */
public class MainActivity extends Activity {
    private WebView webView;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private MediaPlayer player;
    private MediaRecorder recorder;
    private volatile boolean recording = false;
    private File recFile;
    private volatile int audioGen = 0;
    private static final int REQ_IMPORT = 41;
    private static final int REQ_MIC = 42;
    private volatile boolean importCancelled = false;
    private volatile boolean updateCancelled = false;
    private volatile HttpURLConnection updateConn = null;
    private volatile boolean updateInFlight = false;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        webView = new WebView(this);
        webView.setBackgroundColor(Color.rgb(23, 54, 40));
        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        webView.setWebChromeClient(new WebChromeClient());
        webView.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest req) {
                Uri u = req.getUrl();
                if (u != null && "littlepanda.local".equals(u.getHost())) {
                    String path = u.getPath();
                    if (path == null) path = "/index.html";
                    try {
                        if (path.startsWith("/mybooks/")) {
                            File f = new File(getFilesDir(), path.substring(1));
                            String canon = f.getCanonicalPath();
                            if (!canon.startsWith(new File(getFilesDir(), "mybooks").getCanonicalPath()))
                                return new WebResourceResponse("text/plain", "utf-8", 403, "Forbidden", null,
                                        new ByteArrayInputStream(new byte[0]));
                            return new WebResourceResponse(mime(path), null, new FileInputStream(f));
                        }
                        String asset = "www" + path;
                        return new WebResourceResponse(mime(path), "utf-8", getAssets().open(asset));
                    } catch (Exception e) {
                        return new WebResourceResponse("text/plain", "utf-8", 404, "Not found", null,
                                new ByteArrayInputStream(new byte[0]));
                    }
                }
                return super.shouldInterceptRequest(v, req);
            }
        });
        webView.addJavascriptInterface(new Bridge(), "AndroidBridge");
        setContentView(webView);
        webView.loadUrl("https://littlepanda.local/index.html");
        io.execute(() -> { try { PDFBoxResourceLoader.init(getApplicationContext()); } catch (Exception ignored) {} });
    }

    private String mime(String p) {
        if (p.endsWith(".html")) return "text/html";
        if (p.endsWith(".js")) return "text/javascript";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".mp3")) return "audio/mpeg";
        if (p.endsWith(".jpg") || p.endsWith(".jpeg")) return "image/jpeg";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".svg")) return "image/svg+xml";
        if (p.endsWith(".json")) return "application/json";
        if (p.endsWith(".webmanifest")) return "application/manifest+json";
        return "application/octet-stream";
    }

    @Override public boolean onKeyDown(int code, KeyEvent e) {
        if (code == KeyEvent.KEYCODE_BACK) {
            webView.evaluateJavascript("window.__back && window.__back()", null);
            return true;
        }
        return super.onKeyDown(code, e);
    }

    private void js(final String script) { ui.post(() -> webView.evaluateJavascript(script, null)); }
    private static String q(String s) { return JSONObject.quote(s == null ? "" : s); }

    private synchronized void stopPlayer() {
        audioGen++;
        if (player != null) {
            try { player.stop(); } catch (Exception ignored) {}
            try { player.release(); } catch (Exception ignored) {}
            player = null;
        }
    }

    private void playFile(File f, float rate) {
        stopPlayer();
        final int gen = audioGen;
        try {
            player = new MediaPlayer();
            player.setDataSource(f.getAbsolutePath());
            player.setOnPreparedListener(mp -> {
                try { if (rate != 1f) mp.setPlaybackParams(mp.getPlaybackParams().setSpeed(rate)); } catch (Exception ignored) {}
                mp.start();
            });
            player.setOnCompletionListener(mp -> { if (gen == audioGen) js("window.__clipDone && window.__clipDone(true)"); });
            player.setOnErrorListener((mp, w, x) -> { if (gen == audioGen) js("window.__clipDone && window.__clipDone(false)"); return true; });
            player.prepareAsync();
        } catch (Exception e) { js("window.__clipDone && window.__clipDone(false)"); }
    }

    public class Bridge {
        @JavascriptInterface public boolean isNative() { return true; }
        @JavascriptInterface public String version() { return "1.9"; }

        @JavascriptInterface public void playClip(String path, float rate) {
            ui.post(() -> {
                stopPlayer();
                final int gen = audioGen;
                try {
                    AssetFileDescriptor afd = getAssets().openFd("www/" + path);
                    player = new MediaPlayer();
                    player.setDataSource(afd.getFileDescriptor(), afd.getStartOffset(), afd.getLength());
                    player.setOnPreparedListener(mp -> {
                        try { if (rate != 1f) mp.setPlaybackParams(mp.getPlaybackParams().setSpeed(rate)); } catch (Exception ignored) {}
                        mp.start();
                    });
                    player.setOnCompletionListener(mp -> { if (gen == audioGen) js("window.__clipDone && window.__clipDone(true)"); });
                    player.setOnErrorListener((mp, w, x) -> { if (gen == audioGen) js("window.__clipDone && window.__clipDone(false)"); return true; });
                    player.prepareAsync();
                } catch (Exception e) { js("window.__clipDone && window.__clipDone(false)"); }
            });
        }

        /** Online TTS fallback (unofficial Google endpoint). Audio is
         *  cached in persistent app storage (files/tts, SHA-256 name),
         *  so downloaded online stories/rhymes/poems keep their
         *  narration offline; cacheTts() pre-downloads it at download
         *  time instead of only on first play (v1.8). */
        private File ttsFile(String text, String lang) throws Exception {
            File dir = new File(getFilesDir(), "tts"); dir.mkdirs();
            byte[] d = MessageDigest.getInstance("SHA-256")
                    .digest((lang + "\n" + text).getBytes(StandardCharsets.UTF_8));
            StringBuilder hex = new StringBuilder();
            for (byte b : d) hex.append(String.format(Locale.US, "%02x", b));
            return new File(dir, hex + ".mp3");
        }
        private File downloadTts(String text, String lang) throws Exception {
            File f = ttsFile(text, lang);
            if (f.exists() && f.length() > 1000) return f;
            File legacy = new File(new File(getCacheDir(), "tts"),
                    Math.abs((text + lang).hashCode()) + ".mp3");
            if (legacy.exists() && legacy.length() > 1000) {
                try (InputStream in = new FileInputStream(legacy);
                     FileOutputStream out = new FileOutputStream(f)) {
                    byte[] buf = new byte[8192]; int n;
                    while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                }
                if (f.length() > 1000) return f;
            }
            String tl = "zh".equals(lang) ? "zh-CN" : "en-GB";
            String q = text.length() > 180 ? text.substring(0, 180) : text;
            String url = "https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=" + tl
                    + "&q=" + URLEncoder.encode(q, "UTF-8");
            HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
            c.setRequestProperty("User-Agent", "Mozilla/5.0");
            c.setConnectTimeout(8000); c.setReadTimeout(10000);
            int code = c.getResponseCode();
            if (code < 200 || code >= 300) throw new Exception("HTTP " + code);
            File tmp = new File(f.getParentFile(), f.getName() + ".tmp");
            try (InputStream in = c.getInputStream();
                 FileOutputStream out = new FileOutputStream(tmp)) {
                byte[] buf = new byte[8192]; int n;
                while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            }
            if (tmp.length() <= 1000 || !tmp.renameTo(f)) {
                tmp.delete(); throw new Exception("tts-too-small");
            }
            return f;
        }
        @JavascriptInterface public void speakOnline(final String text, final String lang, final float rate) {
            io.execute(() -> {
                try {
                    File f = downloadTts(text, lang == null ? "zh" : lang);
                    ui.post(() -> playFile(f, rate));
                } catch (Exception e) { js("window.__clipDone && window.__clipDone(false)"); }
            });
        }
        /** Pre-cache one narration line; replies via __nativeCb. */
        @JavascriptInterface public void cacheTts(final String text, final String lang,
                                                 final String callbackId) {
            io.execute(() -> {
                try {
                    downloadTts(text, lang == null ? "zh" : lang);
                    sendCallback(callbackId, "{\"ok\":true}");
                } catch (Exception e) {
                    sendCallback(callbackId, "{\"ok\":false}");
                }
            });
        }

        /** Online narration clips (v1.9): deterministic
         *  content/audio/<id>-<n>.mp3 in the repo (Azure child voice),
         *  raced GitHub raw vs Gitee raw, cached in persistent
         *  files/online-audio so saved items narrate offline. A
         *  missing/failed clip falls back to the online TTS endpoint. */
        private File onlineAudioFile(String path) throws Exception {
            if (path == null || !path.matches("content/audio/[a-z0-9-]+\\.mp3"))
                throw new Exception("bad-audio-path");
            File dir = new File(getFilesDir(), "online-audio"); dir.mkdirs();
            return new File(dir, path.substring("content/audio/".length()));
        }
        private boolean looksLikeMp3(File f) {
            if (f.length() <= 500) return false;
            try (InputStream in = new FileInputStream(f)) {
                byte[] h = new byte[3];
                if (in.read(h) != 3) return false;
                if (h[0] == 'I' && h[1] == 'D' && h[2] == '3') return true;
                return (h[0] & 0xFF) == 0xFF && (h[1] & 0xE0) == 0xE0;
            } catch (Exception e) { return false; }
        }
        private File fetchOnlineAudioFrom(String url, File tmp) throws Exception {
            HttpURLConnection c = openFollowingRedirects(url);
            int code = c.getResponseCode();
            if (code < 200 || code >= 300) throw new Exception("HTTP " + code);
            try (InputStream in = c.getInputStream();
                 FileOutputStream out = new FileOutputStream(tmp)) {
                byte[] buf = new byte[16384]; int n; long total = 0;
                while ((n = in.read(buf)) > 0) {
                    total += n;
                    if (total > 5L * 1024 * 1024) throw new Exception("too-large");
                    out.write(buf, 0, n);
                }
            }
            if (!looksLikeMp3(tmp)) { tmp.delete(); throw new Exception("not-mp3"); }
            return tmp;
        }
        private File downloadOnlineAudio(String path) throws Exception {
            File f = onlineAudioFile(path);
            if (looksLikeMp3(f)) return f;
            String[] bases = {
                "https://raw.githubusercontent.com/sddxac/little-panda-chinese/main/",
                "https://gitee.com/sddxac/little-panda-chinese/raw/master/"};
            final AtomicReference<File> winner = new AtomicReference<>();
            final CountDownLatch latch = new CountDownLatch(bases.length);
            for (int i = 0; i < bases.length; i++) {
                final String url = bases[i] + path;
                final File tmp = new File(f.getParentFile(),
                        f.getName() + ".tmp" + i);
                new Thread(() -> {
                    try {
                        File got = fetchOnlineAudioFrom(url, tmp);
                        synchronized (winner) {
                            if (winner.get() == null) winner.set(got);
                            else got.delete();
                        }
                    } catch (Exception ignored) {
                        tmp.delete();
                    } finally { latch.countDown(); }
                }).start();
            }
            long deadline = System.currentTimeMillis() + 45000;
            while (winner.get() == null && latch.getCount() > 0
                    && System.currentTimeMillis() < deadline)
                Thread.sleep(50);
            File got = winner.get();
            if (got == null) throw new Exception("audio-sources-failed");
            if (f.exists()) f.delete();
            if (!got.renameTo(f)) { got.delete(); throw new Exception("rename-failed"); }
            return f;
        }
        @JavascriptInterface public void playOnlineAudio(final String path,
                final String text, final String lang, final float rate) {
            io.execute(() -> {
                try {
                    File f = downloadOnlineAudio(path);
                    ui.post(() -> playFile(f, rate));
                } catch (Exception e) {
                    try { /* missing clip -> online TTS fallback */
                        File f = downloadTts(text == null ? "" : text,
                                lang == null ? "zh" : lang);
                        ui.post(() -> playFile(f, rate));
                    } catch (Exception e2) {
                        js("window.__clipDone && window.__clipDone(false)");
                    }
                }
            });
        }
        /** Pre-cache one online narration clip; replies via __nativeCb. */
        @JavascriptInterface public void cacheOnlineAudio(final String path,
                final String callbackId) {
            io.execute(() -> {
                try {
                    downloadOnlineAudio(path);
                    sendCallback(callbackId, "{\"ok\":true}");
                } catch (Exception e) {
                    sendCallback(callbackId, "{\"ok\":false}");
                }
            });
        }

        @JavascriptInterface public void stopAudio() { ui.post(MainActivity.this::stopPlayer); }

        @JavascriptInterface public void startRecord() {
            if (checkSelfPermission(android.Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                requestPermissions(new String[]{android.Manifest.permission.RECORD_AUDIO}, REQ_MIC);
                js("window.__recError && window.__recError('permission')");
                return;
            }
            ui.post(() -> {
                try {
                    stopPlayer();
                    recFile = new File(getFilesDir(), "recording.m4a");
                    recorder = new MediaRecorder();
                    recorder.setAudioSource(MediaRecorder.AudioSource.MIC);
                    recorder.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4);
                    recorder.setAudioEncoder(MediaRecorder.AudioEncoder.AAC);
                    recorder.setOutputFile(recFile.getAbsolutePath());
                    recorder.prepare(); recorder.start(); recording = true;
                    js("window.__recStarted && window.__recStarted()");
                } catch (Exception e) { js("window.__recError && window.__recError('start')"); }
            });
        }

        @JavascriptInterface public void stopRecord() {
            ui.post(() -> {
                try { if (recorder != null) { recorder.stop(); recorder.release(); recorder = null; } }
                catch (Exception ignored) { recorder = null; }
                recording = false;
                js("window.__recStopped && window.__recStopped()");
            });
        }

        @JavascriptInterface public void playRecording(float rate) {
            File f = new File(getFilesDir(), "recording.m4a");
            if (f.exists()) ui.post(() -> playFile(f, rate));
            else js("window.__clipDone && window.__clipDone(false)");
        }

        @JavascriptInterface public void importBook() {
            importCancelled = false;
            Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
            i.addCategory(Intent.CATEGORY_OPENABLE);
            i.setType("*/*");
            i.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"application/pdf", "image/*"});
            i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
            try { startActivityForResult(i, REQ_IMPORT); }
            catch (Exception e) { js("window.__importDone && window.__importDone(null,'no-picker')"); }
        }

        @JavascriptInterface public void cancelImport() { importCancelled = true; }

        @JavascriptInterface public String listMyBooks() {
            try {
                JSONArray arr = new JSONArray();
                File root = new File(getFilesDir(), "mybooks");
                File[] dirs = root.listFiles();
                if (dirs != null) for (File d : dirs) {
                    File meta = new File(d, "meta.json");
                    if (meta.exists()) arr.put(new JSONObject(readFile(meta)));
                }
                return arr.toString();
            } catch (Exception e) { return "[]"; }
        }

        @JavascriptInterface public void deleteMyBook(String id) {
            io.execute(() -> {
                File d = new File(new File(getFilesDir(), "mybooks"), id.replaceAll("[^A-Za-z0-9_-]", ""));
                deleteTree(d);
                js("window.__bookDeleted && window.__bookDeleted()");
            });
        }


        /** Fetch JSON text for update check / online catalog (v1.7
         *  dual-source race). Native because Gitee raw sends no CORS
         *  header, so WebView fetch() cannot read it. Host-whitelisted,
         *  redirects re-checked hop by hop. */
        @JavascriptInterface
        public void fetchText(final String url, final String callbackId) {
            new Thread(() -> {
                try {
                    if (!hostAllowed(url)) {
                        sendCallback(callbackId, "{\"error\":\"host not allowed\"}");
                        return;
                    }
                    HttpURLConnection c = openFollowingRedirects(url);
                    int code = c.getResponseCode();
                    if (code < 200 || code >= 300) {
                        sendCallback(callbackId, "{\"error\":\"HTTP " + code + "\"}");
                        return;
                    }
                    StringBuilder sb = new StringBuilder();
                    try (BufferedReader br = new BufferedReader(new InputStreamReader(
                            c.getInputStream(), StandardCharsets.UTF_8))) {
                        char[] buf = new char[16384]; int n;
                        while ((n = br.read(buf)) > 0) {
                            sb.append(buf, 0, n);
                            if (sb.length() > 5 * 1024 * 1024)
                                throw new Exception("too-large");
                        }
                    }
                    sendCallback(callbackId, sb.toString());
                } catch (Exception e) {
                    sendCallback(callbackId, "{\"error\":"
                            + q(String.valueOf(e.getMessage())) + "}");
                }
            }).start();
        }

        @JavascriptInterface public void cancelUpdateDownload() {
            updateCancelled = true;
            HttpURLConnection c = updateConn;
            if (c != null) try { c.disconnect(); } catch (Exception ignored) {}
        }

        @JavascriptInterface public void openInstallSettings() {
            ui.post(() -> {
                try {
                    startActivity(new Intent(
                            Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                            Uri.parse("package:" + getPackageName())));
                } catch (Exception ignored) {
                    try { startActivity(new Intent(Settings.ACTION_SECURITY_SETTINGS)); }
                    catch (Exception ignored2) {}
                }
            });
        }

        /** Download update APK from own GitHub release (allowlisted
         *  hosts, redirects re-checked), report progress, verify size,
         *  then hand to system installer (user confirms install). */
        @JavascriptInterface
        public void downloadUpdate(final String url, final long expectedSize) {
            if (updateInFlight) {
                js("window.__updateDone && window.__updateDone(false,'already-running')");
                return;
            }
            if (Build.VERSION.SDK_INT >= 26
                    && !getPackageManager().canRequestPackageInstalls()) {
                js("window.__updateDone && window.__updateDone(false,'install-not-allowed')");
                return;
            }
            updateInFlight = true;
            updateCancelled = false;
            new Thread(() -> {
                File out = new File(getCacheDir(), ApkProvider.FILE_NAME);
                try {
                    if (!updateHostAllowed(url)) throw new Exception("host-not-allowed");
                    HttpURLConnection c = openUpdate(url);
                    updateConn = c;
                    int code = c.getResponseCode();
                    if (code < 200 || code >= 300) throw new Exception("HTTP " + code);
                    long total = c.getContentLengthLong();
                    if (total <= 0) total = expectedSize;
                    long done = 0; int lastPct = -1;
                    try (InputStream in = c.getInputStream();
                         FileOutputStream fos = new FileOutputStream(out)) {
                        byte[] buf = new byte[65536]; int n;
                        while ((n = in.read(buf)) > 0) {
                            if (updateCancelled) throw new InterruptedException();
                            done += n;
                            if (done > 200L * 1024 * 1024) throw new Exception("too-large");
                            fos.write(buf, 0, n);
                            if (total > 0) {
                                int pct = (int) Math.min(100, done * 100 / total);
                                if (pct != lastPct) {
                                    lastPct = pct;
                                    js("window.__updateProgress && window.__updateProgress(" + pct + ")");
                                }
                            }
                        }
                    }
                    if (updateCancelled) throw new InterruptedException();
                    if (expectedSize > 0 && out.length() != expectedSize) {
                        out.delete(); throw new Exception("size-mismatch");
                    }
                    js("window.__updateProgress && window.__updateProgress(100)");
                    launchInstaller(out);
                    js("window.__updateDone && window.__updateDone(true,null)");
                } catch (InterruptedException e) {
                    out.delete();
                    js("window.__updateDone && window.__updateDone(false,'cancelled')");
                } catch (Exception e) {
                    if (updateCancelled) {
                        out.delete();
                        js("window.__updateDone && window.__updateDone(false,'cancelled')");
                    } else {
                        js("window.__updateDone && window.__updateDone(false,"
                                + q(String.valueOf(e.getMessage())) + ")");
                    }
                } finally {
                    updateConn = null;
                    updateInFlight = false;
                }
            }).start();
        }

        @JavascriptInterface public void exitApp() { finish(); }
        @JavascriptInterface public void openUrl(String url) {
            if (url == null || !(url.startsWith("https://github.com/sddxac/little-panda-chinese/")
                    || url.startsWith("https://gitee.com/sddxac/little-panda-chinese/")
                    || url.startsWith("https://sddxac.github.io/little-panda-chinese/"))) return;
            ui.post(() -> { try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); }
                catch (Exception ignored) {} });
        }
    }


    // v1.7: GitHub + Gitee China mirror. Verified 2026-12-29 on the
    // Kids mirror: gitee.com/.../raw/... 302 -> raw.giteeusercontent.com;
    // releases/download/... 302 -> gitee.com/attach_files/... 302 ->
    // foruda.gitee.com (subdomain of gitee.com, listed explicitly too).
    private static final String[] ALLOWED_HOSTS = {
            "raw.githubusercontent.com",
            "github.com",
            "release-assets.githubusercontent.com",
            "objects.githubusercontent.com",
            "gitee.com",
            "raw.giteeusercontent.com",
            "foruda.gitee.com"
    };

    private boolean hostAllowed(String urlStr) {
        try {
            URL u = new URL(urlStr);
            if (!"https".equalsIgnoreCase(u.getProtocol())) return false;
            String host = u.getHost().toLowerCase(Locale.US);
            for (String h : ALLOWED_HOSTS) {
                if (host.equals(h) || host.endsWith("." + h)) return true;
            }
            return false;
        } catch (Exception e) {
            return false;
        }
    }

    private void sendCallback(final String callbackId, final String payload) {
        js("window.__nativeCb && window.__nativeCb("
                + q(callbackId) + "," + q(payload) + ")");
    }

    // GET with manual redirects (max 5 hops), every hop re-checked
    // against ALLOWED_HOSTS so a mirror cannot bounce us elsewhere.
    private HttpURLConnection openFollowingRedirects(String urlStr) throws Exception {
        String cur = urlStr;
        for (int hop = 0; hop <= 5; hop++) {
            if (!hostAllowed(cur)) throw new Exception("host not allowed");
            HttpURLConnection c = (HttpURLConnection) new URL(cur).openConnection();
            c.setInstanceFollowRedirects(false);
            c.setRequestProperty("User-Agent", "LittlePandaChinese");
            c.setConnectTimeout(15000); c.setReadTimeout(30000);
            int code = c.getResponseCode();
            if (code >= 300 && code < 400) {
                String loc = c.getHeaderField("Location");
                c.disconnect();
                if (loc == null) throw new Exception("bad-redirect");
                cur = new URL(new URL(cur), loc).toString();
                continue;
            }
            return c;
        }
        throw new Exception("too-many-redirects");
    }

    private boolean updateHostAllowed(String urlStr) {
        try {
            URL u = new URL(urlStr);
            if (!"https".equals(u.getProtocol())) return false;
            String h = u.getHost();
            if ("github.com".equals(h) || "gitee.com".equals(h)) {
                return u.getPath().startsWith("/sddxac/little-panda-chinese/");
            }
            return "release-assets.githubusercontent.com".equals(h)
                    || "objects.githubusercontent.com".equals(h)
                    || "raw.giteeusercontent.com".equals(h)
                    || "foruda.gitee.com".equals(h)
                    || h.endsWith(".gitee.com");
        } catch (Exception e) { return false; }
    }

    private HttpURLConnection openUpdate(String urlStr) throws Exception {
        String cur = urlStr;
        for (int hop = 0; hop < 6; hop++) {
            if (!updateHostAllowed(cur)) throw new Exception("host-not-allowed");
            HttpURLConnection c = (HttpURLConnection) new URL(cur).openConnection();
            c.setInstanceFollowRedirects(false);
            c.setRequestProperty("User-Agent", "LittlePandaChinese update");
            c.setConnectTimeout(20000); c.setReadTimeout(120000);
            int code = c.getResponseCode();
            if (code >= 300 && code < 400) {
                String loc = c.getHeaderField("Location");
                c.disconnect();
                if (loc == null) throw new Exception("bad-redirect");
                cur = new URL(new URL(cur), loc).toString();
                continue;
            }
            return c;
        }
        throw new Exception("too-many-redirects");
    }

    private void launchInstaller(File apk) {
        ui.post(() -> {
            try {
                Uri uri = new Uri.Builder().scheme("content")
                        .authority(ApkProvider.AUTHORITY)
                        .appendPath(ApkProvider.FILE_NAME).build();
                Intent i = new Intent(Intent.ACTION_VIEW);
                i.setDataAndType(uri, "application/vnd.android.package-archive");
                i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION
                        | Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(i);
            } catch (Exception ignored) {}
        });
    }

    private String readFile(File f) throws Exception {
        try (FileInputStream in = new FileInputStream(f)) {
            byte[] b = new byte[(int) f.length()]; int off = 0, n;
            while ((n = in.read(b, off, b.length - off)) > 0) off += n;
            return new String(b, 0, off, "UTF-8");
        }
    }
    private void deleteTree(File f) {
        if (f.isDirectory()) { File[] c = f.listFiles(); if (c != null) for (File x : c) deleteTree(x); }
        f.delete();
    }
    private String displayName(Uri u) {
        try (Cursor c = getContentResolver().query(u, null, null, null, null)) {
            if (c != null && c.moveToFirst()) {
                int i = c.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (i >= 0) return c.getString(i);
            }
        } catch (Exception ignored) {}
        return "My Book";
    }

    @Override protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req != REQ_IMPORT) return;
        if (res != RESULT_OK || data == null) { js("window.__importDone && window.__importDone(null,'cancelled')"); return; }
        final List<Uri> uris = new ArrayList<>();
        if (data.getClipData() != null) {
            for (int i = 0; i < data.getClipData().getItemCount(); i++) uris.add(data.getClipData().getItemAt(i).getUri());
        } else if (data.getData() != null) uris.add(data.getData());
        if (uris.isEmpty()) { js("window.__importDone && window.__importDone(null,'empty')"); return; }
        io.execute(() -> doImport(uris));
    }

    private void progress(int done, int total, String stage) {
        js("window.__importProgress && window.__importProgress(" + done + "," + total + "," + q(stage) + ")");
    }

    private void doImport(List<Uri> uris) {
        String id = "b" + System.currentTimeMillis();
        File dir = new File(new File(getFilesDir(), "mybooks"), id);
        dir.mkdirs();
        JSONArray pages = new JSONArray();
        String title = displayName(uris.get(0)).replaceAll("\\.[A-Za-z0-9]+$", "")
                .replaceAll("[_\\-]+", " ").replaceAll("\\s+", " ").trim()
                .replaceAll("(?i)\\s+[0-9a-f]{8,}(\\s+[0-9a-f]{4,})*$", "")
                .replaceAll("\\s+\\d{10,}$", "").trim();
        if (title.isEmpty()) title = "My Book";
        int[] ocrStats = {0, 0}; // attempted, failed
        TextRecognizer recognizer = null;
        try {
            recognizer = TextRecognition.getClient(new ChineseTextRecognizerOptions.Builder().build());
            int pageNo = 0;
            for (Uri uri : uris) {
                if (importCancelled) throw new InterruptedException();
                String type = getContentResolver().getType(uri);
                if (type != null && type.contains("pdf")) {
                    // text layer first
                    List<String> texts = new ArrayList<>();
                    try (InputStream in = getContentResolver().openInputStream(uri);
                         PDDocument doc = PDDocument.load(in)) {
                        PDFTextStripper stripper = new PDFTextStripper();
                        for (int i = 0; i < doc.getNumberOfPages(); i++) {
                            stripper.setStartPage(i + 1); stripper.setEndPage(i + 1);
                            texts.add(stripper.getText(doc).trim());
                        }
                    } catch (Exception ignored) {}
                    try (ParcelFileDescriptor fd = getContentResolver().openFileDescriptor(uri, "r");
                         PdfRenderer renderer = new PdfRenderer(fd)) {
                        int total = Math.min(renderer.getPageCount(), 60);
                        for (int i = 0; i < total; i++) {
                            if (importCancelled) throw new InterruptedException();
                            progress(i, total, "pages");
                            try (PdfRenderer.Page page = renderer.openPage(i)) {
                                int w = 1200, h = Math.max(1, w * page.getHeight() / page.getWidth());
                                Bitmap bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
                                bmp.eraseColor(Color.WHITE);
                                page.render(bmp, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY);
                                String text = i < texts.size() ? texts.get(i) : "";
                                if (text.length() < 2) { ocrStats[0]++; text = ocr(recognizer, bmp); if (text == null) { ocrStats[1]++; text = ""; } }
                                savePage(dir, pages, pageNo++, bmp, text);
                                bmp.recycle();
                            }
                        }
                    }
                } else {
                    progress(pageNo, uris.size(), "pages");
                    try (InputStream in = getContentResolver().openInputStream(uri)) {
                        Bitmap bmp = BitmapFactory.decodeStream(in);
                        if (bmp == null) continue;
                        if (bmp.getWidth() > 1400) {
                            int h = bmp.getHeight() * 1400 / bmp.getWidth();
                            bmp = Bitmap.createScaledBitmap(bmp, 1400, h, true);
                        }
                        ocrStats[0]++; String text = ocr(recognizer, bmp); if (text == null) { ocrStats[1]++; text = ""; }
                        savePage(dir, pages, pageNo++, bmp, text);
                        bmp.recycle();
                    }
                }
                if (pageNo >= 60) break;
            }
            if (pages.length() == 0) throw new Exception("no-pages");
            if (ocrStats[0] > 0 && ocrStats[1] == ocrStats[0]) {
                boolean anyText = false;
                for (int i = 0; i < pages.length(); i++)
                    if (pages.getJSONObject(i).optString("text").length() >= 2) anyText = true;
                if (!anyText) throw new Exception("ocr-failed");
            }
            JSONObject meta = new JSONObject();
            meta.put("id", id); meta.put("title", title); meta.put("pages", pages);
            meta.put("importedAt", System.currentTimeMillis());
            if (ocrStats[1] > 0) meta.put("ocrFailed", ocrStats[1]);
            try (FileOutputStream out = new FileOutputStream(new File(dir, "meta.json"))) {
                out.write(meta.toString().getBytes("UTF-8"));
            }
            js("window.__importDone && window.__importDone(" + q(meta.toString()) + ",null)");
        } catch (InterruptedException e) {
            deleteTree(dir);
            js("window.__importDone && window.__importDone(null,'cancelled')");
        } catch (Exception e) {
            deleteTree(dir);
            js("window.__importDone && window.__importDone(null," + q(String.valueOf(e.getMessage())) + ")");
        } finally {
            if (recognizer != null) try { recognizer.close(); } catch (Exception ignored) {}
        }
    }

    private void savePage(File dir, JSONArray pages, int idx, Bitmap bmp, String text) throws Exception {
        String name = "page" + idx + ".jpg";
        try (FileOutputStream out = new FileOutputStream(new File(dir, name))) {
            bmp.compress(Bitmap.CompressFormat.JPEG, 82, out);
        }
        JSONObject p = new JSONObject();
        p.put("img", name); p.put("text", text == null ? "" : text.trim());
        pages.put(p);
    }

    /** Returns recognised text, or null on engine failure/timeout
     *  (distinct from a genuinely blank page returning ""). */
    private String ocr(TextRecognizer recognizer, Bitmap bmp) {
        try {
            InputImage img = InputImage.fromBitmap(bmp, 0);
            String text = Tasks.await(recognizer.process(img), 60, TimeUnit.SECONDS).getText();
            return text == null ? "" : text;
        } catch (Exception e) { return null; }
    }

    /** Leaving the app must not leave the microphone running. */
    @Override protected void onPause() {
        if (recording && recorder != null) {
            try { recorder.stop(); } catch (Exception ignored) {}
            try { recorder.release(); } catch (Exception ignored) {}
            recorder = null; recording = false;
        }
        super.onPause();
    }

    @Override protected void onDestroy() {
        stopPlayer();
        if (recorder != null) { try { recorder.release(); } catch (Exception ignored) {} }
        super.onDestroy();
    }
}
